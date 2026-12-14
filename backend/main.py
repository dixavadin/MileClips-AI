from __future__ import annotations
import os, re, json, uuid, shutil, subprocess, sys
from pathlib import Path
from urllib.parse import urlparse
from typing import Optional
from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "output"
INPUTS = ROOT / "inputs"
MUSIC = ROOT / "assets" / "music"
for folder in (OUTPUT, INPUTS, MUSIC):
    folder.mkdir(parents=True, exist_ok=True)

JOBS: dict[str, dict] = {}
app = FastAPI(title="MileClips AI Local API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["null", "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ProcessRequest(BaseModel):
    source: Optional[str] = None
    file_name: Optional[str] = None
    clips: int = Field(default=5, ge=1, le=20)
    min_seconds: int = Field(default=20, ge=10, le=180)
    max_seconds: int = Field(default=60, ge=15, le=180)
    captions: bool = True
    face_tracking: bool = True
    music: bool = False
    music_file: Optional[str] = None
    language: str = "pt"


def run(cmd: list[str], timeout: int = 3600):
    process = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if process.returncode != 0:
        raise RuntimeError((process.stderr or process.stdout or "Falha no comando")[-3000:])
    return process.stdout


def probe(path: Path) -> dict:
    raw = run([
        "ffprobe", "-v", "error", "-show_entries",
        "format=duration:stream=codec_type,width,height", "-of", "json", str(path)
    ])
    data = json.loads(raw)
    duration = float(data.get("format", {}).get("duration", 0) or 0)
    video = next((stream for stream in data.get("streams", []) if stream.get("codec_type") == "video"), {})
    if duration <= 0 or not video:
        raise RuntimeError("Arquivo sem faixa de vídeo válida.")
    return {"duration": duration, "width": int(video.get("width", 0)), "height": int(video.get("height", 0))}


def download_source(url: str, jobdir: Path) -> Path:
    # yt-dlp deve ser usado somente com conteúdo que o usuário tem autorização para baixar.
    template = str(jobdir / "source.%(ext)s")
    run([
        sys.executable, "-m", "yt_dlp", "--no-playlist",
        "-f", "bv*[height<=1080]+ba/b[height<=1080]",
        "--merge-output-format", "mp4", "-o", template, url
    ], timeout=7200)
    found = [p for p in jobdir.glob("source.*") if p.suffix.lower() in (".mp4", ".mkv", ".webm", ".mov")]
    if not found:
        raise RuntimeError("Download não gerou arquivo de vídeo. Verifique a URL e suas permissões.")
    return found[0]


def transcribe(video: Path, language: str):
    try:
        from faster_whisper import WhisperModel
        model_name = os.getenv("WHISPER_MODEL_PATH") or os.getenv("MILECLIPS_WHISPER_MODEL", "base")
        model = WhisperModel(
            model_name, device="cpu", compute_type="int8",
            download_root=str(ROOT / "models" / "whisper")
        )
        segments, _info = model.transcribe(
            str(video), language=language if language != "auto" else None,
            vad_filter=True, word_timestamps=False
        )
        return [
            {"start": float(segment.start), "end": float(segment.end), "text": segment.text.strip()}
            for segment in segments if segment.text.strip()
        ]
    except Exception:
        # Mantém o pipeline disponível; a UI deve informar que a transcrição não foi obtida.
        return []


def viral_score(text: str, duration: float, has_face: bool) -> int:
    words = re.findall(r"[\wÀ-ÿ']+", text.lower())
    hooks = {"como", "por", "segredo", "nunca", "melhor", "pior", "erro", "incrível",
             "verdade", "ninguém", "atenção", "descubra", "impressionante", "resultado"}
    hook_count = sum(1 for word in words if word in hooks)
    question = 1 if "?" in text else 0
    length_score = min(len(words) / 35, 1.0)
    pace = min(len(words) / max(duration, 1) / 2.5, 1.0)
    return max(1, min(99, int(28 + hook_count * 7 + question * 8 + length_score * 25 + pace * 15 + (8 if has_face else 0))))


def choose_segments(duration: float, segments: list[dict], count: int, min_s: int, max_s: int):
    if max_s < min_s:
        max_s = min_s
    candidates = []
    if segments:
        for segment in segments:
            start = max(0.0, segment["start"] - 1.5)
            end = min(duration, start + max_s)
            if end - start < min_s:
                start = max(0.0, end - min_s)
            block = [item for item in segments if item["start"] < end and item["end"] > start]
            text = " ".join(item["text"] for item in block)
            if end - start >= min_s and text:
                candidates.append({
                    "start": start, "end": end, "text": text,
                    "score": viral_score(text, end - start, False)
                })
    if not candidates:
        span = min(max_s, max(min_s, duration / max(count, 1)))
        span = min(span, duration)
        for index in range(count * 3):
            start = max(0, min(duration - span, (duration - span) * index / max(count * 3 - 1, 1)))
            candidates.append({
                "start": start, "end": start + span, "text": "",
                "score": max(20, 65 - abs(index - count) * 3)
            })
    candidates.sort(key=lambda item: item["score"], reverse=True)
    chosen = []
    for candidate in candidates:
        if all(candidate["end"] <= item["start"] or candidate["start"] >= item["end"] for item in chosen):
            chosen.append(candidate)
        if len(chosen) >= count:
            break
    if len(chosen) < count:
        for candidate in candidates:
            if candidate not in chosen:
                chosen.append(candidate)
            if len(chosen) >= count:
                break
    return sorted(chosen[:count], key=lambda item: item["start"])


def face_center(video: Path, start: float, end: float, width: int, height: int):
    try:
        import cv2
        capture = cv2.VideoCapture(str(video))
        capture.set(cv2.CAP_PROP_POS_MSEC, ((start + end) / 2) * 1000)
        ok, frame = capture.read()
        capture.release()
        if not ok:
            return None
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        cascade = cv2.CascadeClassifier(str(Path(cv2.data.haarcascades) / "haarcascade_frontalface_default.xml"))
        faces = cascade.detectMultiScale(gray, 1.1, 4, minSize=(40, 40))
        if len(faces):
            x, _y, face_w, _face_h = max(faces, key=lambda rect: rect[2] * rect[3])
            return max(0, min(1, (x + face_w / 2) / width))
    except Exception:
        pass
    return None


def ass_time(seconds: float):
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    remaining = seconds % 60
    return f"{hours}:{minutes:02d}:{remaining:05.2f}"


def make_ass(path: Path, items: list[dict]):
    header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,66,&H00FFFFFF,&H0000FFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,4,2,2,70,70,250,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    rows = []
    for item in items:
        text = item["text"].replace("{", "(").replace("}", ")").replace("\\", "")
        if text:
            rows.append(f"Dialogue: 0,{ass_time(item['start'])},{ass_time(item['end'])},Default,,0,0,0,,{text}")
    path.write_text(header + "\n".join(rows), encoding="utf-8")


def render_clip(video: Path, clip: dict, dest: Path, info: dict, captions: bool,
                transcript: list, music: Optional[Path], center: Optional[float]):
    start, end = clip["start"], clip["end"]
    width, height = info["width"], info["height"]
    if center is not None:
        crop_width = min(width, int(height * 9 / 16))
        x = max(0, min(width - crop_width, int(center * width - crop_width / 2)))
        video_filter = f"crop={crop_width}:{height}:{x}:0,scale=1080:1920"
    else:
        video_filter = "crop='min(iw,ih*9/16)':ih,scale=1080:1920"
    clip_subtitles = [
        {"start": max(0, item["start"] - start), "end": min(end - start, item["end"] - start), "text": item["text"]}
        for item in transcript if item["start"] < end and item["end"] > start
    ]
    if captions and clip_subtitles:
        ass_path = dest.with_suffix(".ass")
        make_ass(ass_path, clip_subtitles)
        escaped = ass_path.as_posix().replace(":", r"\:")
        video_filter += f",ass='{escaped}'"
    command = ["ffmpeg", "-y", "-ss", str(start), "-i", str(video)]
    if music and music.exists():
        command += [
            "-stream_loop", "-1", "-i", str(music), "-t", str(end - start),
            "-filter_complex",
            f"[0:v]{video_filter}[v];[0:a]volume=1.0[a0];[1:a]volume=0.12[a1];[a0][a1]amix=inputs=2:duration=first[a]",
            "-map", "[v]", "-map", "[a]"
        ]
    else:
        command += ["-t", str(end - start), "-vf", video_filter, "-map", "0:v:0", "-map", "0:a?"]
    command += [
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
        "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(dest)
    ]
    run(command, timeout=7200)


def process_job(job_id: str, request: ProcessRequest):
    job = JOBS[job_id]
    job["status"] = "processing"
    try:
        job_dir = INPUTS / job_id
        job_dir.mkdir(parents=True, exist_ok=True)
        if request.file_name:
            source = INPUTS / request.file_name
            if not source.exists() or source.parent != INPUTS:
                raise RuntimeError("Arquivo enviado não encontrado.")
        elif request.source:
            video_url = request.source.strip()
            parsed_url = urlparse(video_url)
            hostname = (parsed_url.hostname or "").lower()
            valid_youtube_host = (
                hostname == "youtu.be"
                or hostname.endswith(".youtu.be")
                or hostname == "youtube.com"
                or hostname.endswith(".youtube.com")
            )
            if parsed_url.scheme not in ("http", "https") or not valid_youtube_host:
                raise RuntimeError("Informe uma URL válida do YouTube.")
            source = download_source(video_url, job_dir)
        else:
            raise RuntimeError("Selecione um arquivo ou informe uma URL.")
        job["progress"] = 10
        job["message"] = "Analisando vídeo e transcrevendo localmente"
        info = probe(source)
        transcript = transcribe(source, request.language) if request.captions else []
        job["progress"] = 35
        candidates = choose_segments(info["duration"], transcript, min(request.clips * 3, 20), request.min_seconds, request.max_seconds)
        if not candidates:
            raise RuntimeError("Não foi possível encontrar trechos válidos neste vídeo.")
        for index, item in enumerate(candidates):
            item.update(id=index, start=round(float(item["start"]), 2), end=round(float(item["end"]), 2))
            item["duration"] = round(item["end"] - item["start"], 2)
            item["score"] = int(item.get("score", 50))
            item["text"] = item.get("text", "")[:1800]
        music = Path(request.music_file) if request.music_file else None
        if request.music and not music:
            tracks = list(MUSIC.glob("*.mp3")) + list(MUSIC.glob("*.wav")) + list(MUSIC.glob("*.m4a"))
            music = tracks[0] if tracks else None
        if music and MUSIC not in music.resolve().parents:
            raise RuntimeError("A trilha precisa estar dentro de assets/music.")
        job["_source"] = str(source)
        job["_info"] = info
        job["_transcript"] = transcript
        job["_request"] = request.model_dump()
        job["_music"] = str(music) if music and request.music else None
        job.update(status="review_required", progress=45,
                   message="Candidatos prontos. Revise e escolha os cortes.",
                   candidates=candidates, requested_clips=request.clips,
                   source_name=source.name, transcript_available=bool(transcript))
    except Exception as exc:
        job.update(status="error", error=str(exc), message="Falha na análise local")


def render_selected_job(job_id: str, candidate_ids: list[int]):
    job = JOBS[job_id]
    try:
        request = ProcessRequest(**job["_request"])
        source, info, transcript = Path(job["_source"]), job["_info"], job["_transcript"]
        music = Path(job["_music"]) if job.get("_music") else None
        selected = [item for item in job["candidates"] if item["id"] in candidate_ids]
        results = []
        for index, clip in enumerate(selected, 1):
            center = face_center(source, clip["start"], clip["end"], info["width"], info["height"]) if request.face_tracking else None
            score = viral_score(clip.get("text", ""), clip["end"] - clip["start"], center is not None)
            destination = OUTPUT / f"{job_id}_corte_{index:02d}.mp4"
            render_clip(source, clip, destination, info, request.captions, transcript, music, center)
            results.append({"name": destination.name,
                "url": f"/outputs/{destination.name}",
                "download_url": f"/outputs/{destination.name}/download",
                "start": round(clip["start"], 1), "end": round(clip["end"], 1),
                "duration": round(clip["end"] - clip["start"], 1),
                "viral_score": score, "transcript": clip.get("text", "")[:500]})
            job["progress"] = 45 + int(55 * index / len(selected))
            job["message"] = f"Renderizando corte {index}/{len(selected)}"
        job.update(status="completed", progress=100, message="Cortes renderizados", clips=results)
    except Exception as exc:
        job.update(status="error", error=str(exc), message="Falha ao renderizar os cortes")


@app.get("/health")
def health():
    ffmpeg_ok = shutil.which("ffmpeg") is not None
    ffprobe_ok = shutil.which("ffprobe") is not None
    missing = [name for name, available in (("FFmpeg", ffmpeg_ok), ("FFprobe", ffprobe_ok)) if not available]
    return {
        "status": "ok" if not missing else "degraded",
        "app": "MileClips AI", "local": True,
        "ffmpeg": ffmpeg_ok, "ffprobe": ffprobe_ok,
        "missing": missing,
        "message": "Backend pronto." if not missing else "Dependências ausentes: " + ", ".join(missing)
    }


@app.get("/music")
def music_list():
    return {"tracks": [path.name for path in MUSIC.iterdir() if path.suffix.lower() in (".mp3", ".wav", ".m4a")]}


@app.post("/upload")
async def upload(file: UploadFile = File(...)):
    extension = Path(file.filename or "").suffix.lower()
    if extension not in (".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"):
        raise HTTPException(400, "Formato de vídeo não suportado.")
    name = f"{uuid.uuid4().hex}{extension}"
    destination = INPUTS / name
    with destination.open("wb") as output_file:
        shutil.copyfileobj(file.file, output_file)
    return {"file_name": name, "original_name": file.filename}


@app.post("/jobs")
def create_job(request: ProcessRequest, background_tasks: BackgroundTasks):
    job_id = uuid.uuid4().hex[:12]
    JOBS[job_id] = {"id": job_id, "status": "queued", "progress": 0, "message": "Na fila", "clips": []}
    background_tasks.add_task(process_job, job_id, request)
    return JOBS[job_id]


@app.get("/jobs/{job_id}")
def get_job(job_id: str):
    if job_id not in JOBS:
        raise HTTPException(404, "Processamento não encontrado.")
    return {key: value for key, value in JOBS[job_id].items() if not key.startswith("_")}


@app.post("/jobs/{job_id}/finalize")
def finalize_job(job_id: str, payload: dict, background_tasks: BackgroundTasks):
    if job_id not in JOBS:
        raise HTTPException(404, "Processamento não encontrado.")
    job = JOBS[job_id]
    if job.get("status") != "review_required":
        raise HTTPException(409, "Este projeto não está aguardando seleção.")
    ids = payload.get("candidate_ids")
    if not isinstance(ids, list) or not ids or len(ids) > 20 or any(type(value) is not int for value in ids):
        raise HTTPException(400, "Lista de candidatos inválida.")
    valid = {item["id"] for item in job.get("candidates", [])}
    if len(set(ids)) != len(ids) or not set(ids).issubset(valid):
        raise HTTPException(400, "A seleção contém candidatos inválidos.")
    if len(ids) > job.get("requested_clips", 20):
        raise HTTPException(400, "A seleção excede a quantidade configurada.")
    job.update(status="rendering", progress=45, message="Renderizando cortes selecionados")
    background_tasks.add_task(render_selected_job, job_id, ids)
    return {"id": job_id, "status": "rendering", "candidate_ids": ids}


@app.get("/outputs")
def outputs():
    return {"files": [{"name": path.name, "size": path.stat().st_size,
                       "url": f"/outputs/{path.name}",
                       "download_url": f"/outputs/{path.name}/download"}
                      for path in OUTPUT.glob("*.mp4") if path.is_file()]}


def get_output_file(filename: str) -> Path:
    # Aceita somente nomes simples de MP4 gerados pelo próprio aplicativo.
    if Path(filename).name != filename or not re.fullmatch(r"[a-f0-9]{12}_corte_[0-9]{2}\.mp4", filename):
        raise HTTPException(400, "Nome de arquivo inválido.")
    path = OUTPUT / filename
    if not path.is_file():
        raise HTTPException(404, "Corte não encontrado.")
    return path


@app.get("/outputs/{filename}")
def preview_output(filename: str):
    path = get_output_file(filename)
    return FileResponse(path, media_type="video/mp4",
                        headers={"Accept-Ranges": "bytes", "Cache-Control": "no-store"})


@app.get("/outputs/{filename}/download")
def download_output(filename: str):
    path = get_output_file(filename)
    return FileResponse(path, media_type="video/mp4", filename=filename,
                        headers={"Cache-Control": "no-store"})


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765)
