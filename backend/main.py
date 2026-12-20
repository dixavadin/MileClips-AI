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
IMAGE_ASSETS = OUTPUT / ".image_assets"
# Cookies are private local credentials; keep them outside the repository.
if os.name == "nt":
    USER_DATA = Path(os.getenv("APPDATA", str(Path.home()))) / "MileClips AI"
else:
    USER_DATA = Path.home() / ".config" / "MileClips AI"
USER_DATA.mkdir(parents=True, exist_ok=True)
YOUTUBE_COOKIES = USER_DATA / "youtube_cookies.txt"
YOUTUBE_SETTINGS = USER_DATA / "youtube_settings.json"
YOUTUBE_BROWSERS = {"edge", "chrome", "firefox"}


def get_youtube_browser() -> str:
    try:
        settings = json.loads(YOUTUBE_SETTINGS.read_text(encoding="utf-8"))
        browser = str(settings.get("browser", "edge")).lower()
        return browser if browser in YOUTUBE_BROWSERS else "edge"
    except (OSError, ValueError, TypeError):
        return "edge"
for folder in (OUTPUT, INPUTS, MUSIC, IMAGE_ASSETS):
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


def cleanup_job_temp_files(job_id: str, job: dict):
    """Remove temporários do job, preservando os vídeos finais."""
    try:
        job_dir = (INPUTS / job_id).resolve()
        inputs_root = INPUTS.resolve()
        if job_dir.parent == inputs_root and job_dir.exists():
            shutil.rmtree(job_dir, ignore_errors=True)
    except Exception:
        pass
    source_value = job.get("_source")
    if source_value:
        try:
            source = Path(source_value).resolve()
            inputs_root = INPUTS.resolve()
            if source.parent == inputs_root and source.is_file():
                source.unlink(missing_ok=True)
        except Exception:
            pass
    for key in ("_source", "_transcript", "_info", "_music", "transcript"):
        job.pop(key, None)


class ProcessRequest(BaseModel):
    source: Optional[str] = None
    file_name: Optional[str] = None
    clips: int = Field(default=5, ge=1, le=10)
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
    streams = data.get("streams", [])
    video = next((stream for stream in streams if stream.get("codec_type") == "video"), {})
    if duration <= 0 or not video:
        raise RuntimeError("Arquivo sem faixa de vídeo válida.")
    has_audio = any(stream.get("codec_type") == "audio" for stream in streams)
    return {"duration": duration, "width": int(video.get("width", 0)),
            "height": int(video.get("height", 0)), "has_audio": has_audio}


def download_source(url: str, jobdir: Path) -> Path:
    # yt-dlp deve ser usado somente com conteúdo que o usuário tem autorização para baixar.
    template = str(jobdir / "source.%(ext)s")
    command = [
        sys.executable, "-m", "yt_dlp", "--no-playlist",
        "--js-runtimes", "node",
        "-f", "bv*[height<=1080]+ba/b[height<=1080]",
        "--merge-output-format", "mp4", "-o", template
    ]
    if YOUTUBE_COOKIES.is_file():
        command += ["--cookies", str(YOUTUBE_COOKIES)]
    else:
        # Reutiliza a sessão local do navegador; o yt-dlp lê os cookies no próprio computador.
        command += ["--cookies-from-browser", get_youtube_browser()]
    command.append(url)
    run(command, timeout=7200)
    found = [p for p in jobdir.glob("source.*") if p.suffix.lower() in (".mp4", ".mkv", ".webm", ".mov")]
    if not found:
        raise RuntimeError("Download não gerou arquivo de vídeo. Verifique a URL e suas permissões.")
    return found[0]


def transcribe(video: Path, language: str):
    model_name = os.getenv("WHISPER_MODEL_PATH") or os.getenv("MILECLIPS_WHISPER_MODEL", "base")
    try:
        from faster_whisper import WhisperModel
        model = WhisperModel(
            model_name, device="cpu", compute_type="int8",
            download_root=str(ROOT / "models" / "whisper")
        )
        detected_language = language if language != "auto" else None
        segments, _info = model.transcribe(
            str(video), language=detected_language,
            vad_filter=True, word_timestamps=True
        )
        transcript = []
        for segment in segments:
            text = segment.text.strip()
            if not text:
                continue
            words = [
                {"start": float(word.start), "end": float(word.end), "text": word.word}
                for word in (segment.words or [])
                if word.start is not None and word.end is not None and word.word.strip()
            ]
            transcript.append({
                "start": float(segment.start), "end": float(segment.end),
                "text": text, "words": words
            })

        # O VAD pode eliminar falas baixas ou áudio com ruído. Tenta novamente sem VAD.
        if not transcript:
            segments, _info = model.transcribe(
                str(video), language=detected_language,
                vad_filter=False, word_timestamps=True
            )
            for segment in segments:
                text = segment.text.strip()
                if not text:
                    continue
                words = [
                    {"start": float(word.start), "end": float(word.end), "text": word.word}
                    for word in (segment.words or [])
                    if word.start is not None and word.end is not None and word.word.strip()
                ]
                transcript.append({
                    "start": float(segment.start), "end": float(segment.end),
                    "text": text, "words": words
                })

        if not transcript:
            raise RuntimeError(
                "O Whisper foi iniciado, mas não reconheceu fala. Verifique se o vídeo contém "
                "áudio audível e se o idioma selecionado está correto."
            )
        return transcript
    except Exception as exc:
        detail = f"{type(exc).__name__}: {exc}"
        log_path = ROOT / "backend" / "whisper-error.log"
        try:
            import traceback
            log_path.write_text(traceback.format_exc(), encoding="utf-8")
        except Exception:
            pass
        raise RuntimeError(
            f"Falha na transcrição local (modelo: {model_name}). {detail}. "
            f"Consulte backend/whisper-error.log para o diagnóstico completo."
        ) from exc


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
    """Build candidate windows on transcript sentence boundaries, not arbitrary timestamps."""
    if max_s < min_s:
        max_s = min_s
    ordered = sorted(segments, key=lambda item: item["start"])
    candidates = []
    sentence_end = re.compile(r"""[.!?…]["'”’)}\]]*$""")
    if ordered:
        for first in range(len(ordered)):
            previous = ordered[first - 1] if first else None
            gap_before = ordered[first]["start"] - previous["end"] if previous else 999
            previous_closed = bool(previous and sentence_end.search(previous["text"].strip()))
            if first and not previous_closed and gap_before < 0.75:
                continue
            start = max(0.0, float(ordered[first]["start"]) - 0.25)
            for last in range(first, len(ordered)):
                end = min(duration, float(ordered[last]["end"]) + 0.25)
                span = end - start
                if span > max_s:
                    break
                if span < min_s:
                    continue
                following = ordered[last + 1] if last + 1 < len(ordered) else None
                gap_after = following["start"] - ordered[last]["end"] if following else 999
                closed_end = bool(sentence_end.search(ordered[last]["text"].strip())) or gap_after >= 0.75 or following is None
                if not closed_end:
                    continue
                block = ordered[first:last + 1]
                text = " ".join(item["text"].strip() for item in block if item["text"].strip())
                if not text:
                    continue
                score = viral_score(text, span, False)
                if previous_closed or first == 0 or gap_before >= 0.75:
                    score += 4
                if sentence_end.search(ordered[last]["text"].strip()):
                    score += 7
                candidates.append({
                    "start": round(start, 2), "end": round(end, 2),
                    "text": text, "score": min(99, score),
                    "start_complete": bool(previous_closed or first == 0 or gap_before >= 0.75),
                    "end_complete": bool(sentence_end.search(ordered[last]["text"].strip()))
                })
    if not candidates:
        # Fallback: keep Whisper segment boundaries instead of cutting at arbitrary max-duration offsets.
        for first, segment in enumerate(ordered):
            start = max(0.0, float(segment["start"]) - 0.25)
            for last in range(first, len(ordered)):
                end = min(duration, float(ordered[last]["end"]) + 0.25)
                if end - start > max_s:
                    break
                if end - start < min_s:
                    continue
                block = ordered[first:last + 1]
                text = " ".join(item["text"].strip() for item in block if item["text"].strip())
                if text:
                    candidates.append({"start": round(start, 2), "end": round(end, 2),
                                       "text": text, "score": viral_score(text, end - start, False),
                                       "start_complete": first == 0, "end_complete": True})
    if not candidates:
        span = min(max_s, max(min_s, duration / max(count, 1)))
        span = min(span, duration)
        for index in range(count * 3):
            start = max(0, min(duration - span, (duration - span) * index / max(count * 3 - 1, 1)))
            candidates.append({"start": start, "end": start + span, "text": "",
                               "score": max(20, 65 - abs(index - count) * 3),
                               "start_complete": False, "end_complete": False})
    candidates.sort(key=lambda item: (item["score"], item.get("end_complete", False)), reverse=True)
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


def make_caption_cues(transcript: list[dict], max_line_chars: int = 32) -> list[dict]:
    """Create readable two-line caption cues timed from Whisper word timestamps."""
    cues = []
    for segment in transcript:
        words = segment.get("words") or []
        if not words:
            text = str(segment.get("text", "")).strip()
            if text:
                lines = []
                current = ""
                for token in text.split():
                    candidate = (current + " " + token).strip()
                    if len(candidate) > max_line_chars and current:
                        lines.append(current)
                        current = token
                    else:
                        current = candidate
                if current:
                    lines.append(current)
                for offset in range(0, len(lines), 2):
                    cues.append({
                        "start": float(segment["start"]), "end": float(segment["end"]),
                        "text": "\n".join(lines[offset:offset + 2]), "style": segment.get("style", {})
                    })
            continue

        group = []
        line = ""
        line_count = 1
        cue_start = None
        cue_end = None

        def flush():
            nonlocal group, line, line_count, cue_start, cue_end
            if group:
                cues.append({
                    "start": max(0.0, float(cue_start)),
                    "end": max(float(cue_start) + 0.08, float(cue_end)),
                    "text": "\n".join(group), "style": segment.get("style", {})
                })
            group, line, line_count = [], "", 1
            cue_start = cue_end = None

        for word in words:
            token = str(word["text"]).strip()
            if not token:
                continue
            candidate = (line + " " + token).strip()
            if len(candidate) > max_line_chars and line:
                if line_count == 2:
                    group.append(line)
                    flush()
                    candidate = token
                else:
                    group.append(line)
                    line = token
                    line_count = 2
                    cue_end = float(word["end"])
                    continue
            if cue_start is None:
                cue_start = float(word["start"])
            line = candidate
            cue_end = float(word["end"])
        if line:
            group.append(line)
        flush()
    return cues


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
        text = item["text"].replace("{", "(").replace("}", ")").replace("\\", "").replace("\r", "").replace("\n", r"\N")
        style = item.get("style") or {}
        font_size = max(12, min(96, int(style.get("font_size", 66) or 30)))
        font_name = str(style.get("font_family", "Arial"))[:48].replace(",", "")
        color = str(style.get("color", "#FFFFFF"))
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", color): color = "#FFFFFF"
        red, green, blue = color[1:3], color[3:5], color[5:7]
        position = str(style.get("position", "bottom"))
        alignment = {"top": 8, "center": 5, "bottom": 2}.get(position, 2)
        placement = r"\\an" + str(alignment) + (r"\\pos(540,220)" if position == "top" else r"\\pos(540,960)" if position == "center" else r"\\pos(540,1650)")
        override = f"{{\\fs{font_size}\\fn{font_name}\\c&H00{blue}{green}{red}&{placement}}}"
        if text:
            rows.append(f"Dialogue: 0,{ass_time(item['start'])},{ass_time(item['end'])},Default,,0,0,0,,{override}{text}")
    path.write_text(header + "\n".join(rows), encoding="utf-8")


def render_clip(video: Path, clip: dict, dest: Path, info: dict, captions: bool,
                transcript: list, music: Optional[Path], blur_background: bool,
                edit_settings: Optional[dict] = None, text_overlays: Optional[list] = None,
                image_overlays: Optional[list] = None):
    start, end = float(clip["start"]), float(clip["end"])
    clip_duration = max(0.1, end - start)
    if blur_background:
        video_graph = (
            "[0:v]split=2[bg][fg];"
            "[bg]scale=1080:1920:force_original_aspect_ratio=increase,"
            "crop=1080:1920,boxblur=24:12[bgblur];"
            "[fg]scale=1080:1920:force_original_aspect_ratio=decrease[fgfit];"
            "[bgblur][fgfit]overlay=(W-w)/2:(H-h)/2,setsar=1"
        )
    else:
        video_graph = (
            "[0:v]scale=1080:1920:force_original_aspect_ratio=decrease,"
            "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1"
        )
    caption_cues = make_caption_cues(transcript)
    clip_subtitles = [
        {"start": max(0, item["start"] - start),
         "end": min(clip_duration, item["end"] - start),
         "text": item["text"], "style": item.get("style", {})}
        for item in caption_cues if item["start"] < end and item["end"] > start
    ]
    overlay_cues = [
        {"start": max(0, float(item["start"]) - start),
         "end": min(clip_duration, float(item["end"]) - start),
         "text": str(item.get("text", "")),
         "style": {**(item.get("style") or {}), "position": (item.get("style") or {}).get("position", "center")}}
        for item in (text_overlays or []) if float(item.get("start", 0)) < end and float(item.get("end", 0)) > start
    ]
    if (captions and clip_subtitles) or overlay_cues:
        ass_path = dest.with_suffix(".ass")
        make_ass(ass_path, (clip_subtitles if captions else []) + overlay_cues)
        escaped = ass_path.as_posix().replace(":", r"\:")
        video_graph += f",ass='{escaped}'"

    edit_settings = edit_settings or {}
    fade_in = max(0.0, min(10.0, float(edit_settings.get("fade_in", 0) or 0)))
    fade_out = max(0.0, min(10.0, float(edit_settings.get("fade_out", 0) or 0)))
    brightness = max(-1.0, min(1.0, float(edit_settings.get("brightness", 0) or 0)))
    contrast = max(0.0, min(2.0, float(edit_settings.get("contrast", 1) or 1)))
    saturation = max(0.0, min(3.0, float(edit_settings.get("saturation", 1) or 1)))
    effect = str(edit_settings.get("effect", "none"))
    if effect not in {"none", "grayscale", "sepia", "fade", "zoom", "slide", "vivid", "warm", "cool", "cinematic", "invert", "mirror", "blur", "sharpen"}:
        effect = "none"
    original_volume = max(0.0, min(2.0, float(edit_settings.get("original_volume", 1) or 0)))
    music_volume = max(0.0, min(1.0, float(edit_settings.get("music_volume", 0.12) or 0)))
    # Fade In/Out pertencem exclusivamente à faixa de áudio escolhida.
    # Nunca adicionamos filtros de fade ao grafo de vídeo.
    fade_target = "music"  # Fade é exclusivo da faixa de áudio adicionada.
    audio_fades = []
    if fade_in:
        amount = min(fade_in, clip_duration)
        audio_fades.append(f"afade=t=in:st=0:d={amount:.3f}")
    if fade_out:
        amount = min(fade_out, clip_duration)
        start_at = max(0.0, clip_duration - amount)
        audio_fades.append(f"afade=t=out:st={start_at:.3f}:d={amount:.3f}")
    original_fade_filter = ("," + ",".join(audio_fades)) if audio_fades and fade_target == "original" else ""
    music_fade_filter = ("," + ",".join(audio_fades)) if audio_fades and fade_target == "music" else ""
    color_filter = f",eq=brightness={brightness:.3f}:contrast={contrast:.3f}:saturation={saturation:.3f}"
    if effect == "grayscale": color_filter += ",hue=s=0"
    elif effect == "sepia": color_filter += ",colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131"
    elif effect == "zoom": color_filter += ",scale=iw*1.08:ih*1.08,crop=1080:1920"
    elif effect == "slide": color_filter += ",crop=iw:ih:x='(in_w-out_w)*t/2':y=0"
    elif effect == "vivid": color_filter += ",eq=contrast=1.12:saturation=1.5"
    elif effect == "warm": color_filter += ",colorbalance=rs=0.08:gs=0.025:bs=-0.06"
    elif effect == "cool": color_filter += ",colorbalance=rs=-0.06:gs=0.015:bs=0.08"
    elif effect == "cinematic": color_filter += ",eq=contrast=1.22:saturation=0.82:brightness=-0.025"
    elif effect == "invert": color_filter += ",negate"
    elif effect == "mirror": color_filter += ",hflip"
    elif effect == "blur": color_filter += ",gblur=sigma=2"
    elif effect == "sharpen": color_filter += ",unsharp=5:5:0.8:3:3:0.4"
    # Fade In/Out nunca é aplicado ao stream de vídeo.
    video_filter = video_graph + color_filter + ",format=yuv420p[v]"

    command = ["ffmpeg", "-y", "-ss", str(start), "-i", str(video)]
    has_music = bool(music and music.exists())
    if has_music:
        command += ["-stream_loop", "-1", "-i", str(music)]
    image_inputs = []
    image_base_index = 2 if has_music else 1
    for item in (image_overlays or []):
        image_path = Path(str(item.get("path", ""))).resolve()
        if image_path.is_file() and IMAGE_ASSETS.resolve() in image_path.parents:
            image_inputs.append((item, image_path, image_base_index + len(image_inputs)))
            command += ["-loop", "1", "-i", str(image_path)]
    filters = [video_filter]
    current_video = "v"
    for image_index, (item, image_path, input_index) in enumerate(image_inputs):
        style = item.get("style") or {}
        width = max(2, min(100, float(style.get("width", 22)))) * 10.8
        x = max(0, min(100, float(style.get("x", 72)))) * 10.8
        y = max(0, min(100, float(style.get("y", 78)))) * 19.2
        opacity = max(0.0, min(1.0, float(style.get("opacity", 1))))
        effect = str(style.get("effect", "none"))
        if effect not in {"none", "fade", "zoom", "grayscale"}: effect = "none"
        local_start = max(0.0, float(item.get("start", 0)))
        local_end = min(clip_duration, float(item.get("end", clip_duration)))
        if local_end <= local_start: continue
        image_label = f"img{image_index}"
        filters.append(f"[{input_index}:v]format=rgba,scale={int(width)}:-1, colorchannelmixer=aa={opacity:.3f}[{image_label}]")
        next_label = f"vimg{image_index}"
        enable = f"between(t,{local_start:.3f},{local_end:.3f})"
        if effect == "fade":
            filters.append(f"[{image_label}]fade=t=in:st={local_start:.3f}:d=0.35:alpha=1,fade=t=out:st={max(local_start,local_end-0.35):.3f}:d=0.35:alpha=1[{image_label}f]")
            image_label += "f"
        elif effect == "zoom":
            filters.append(f"[{image_label}]scale=w='iw*(1+0.08*sin(2*PI*t))':h=-1:eval=frame[{image_label}z]")
            image_label += "z"
        elif effect == "grayscale":
            filters.append(f"[{image_label}]hue=s=0[{image_label}g]")
            image_label += "g"
        filters.append(f"[{current_video}][{image_label}]overlay=x='min(W-w,max(0,{x:.1f}))':y='min(H-h,max(0,{y:.1f}))':enable='{enable}':eof_action=pass[{next_label}]")
        current_video = next_label
    if current_video != "v": filters.append(f"[{current_video}]format=yuv420p[vout]")
    video_map = "vout" if current_video != "v" else "v"
    has_source_audio = bool(info.get("has_audio")) and not bool(edit_settings.get("mute_original_audio", False))
    if has_music and has_source_audio:
        audio_graph = (
            f"[0:a]atrim=duration={clip_duration:.3f},asetpts=PTS-STARTPTS,volume={original_volume:.3f}{original_fade_filter}[a0];"
            f"[1:a]atrim=duration={clip_duration:.3f},asetpts=PTS-STARTPTS,volume={music_volume:.3f}{music_fade_filter}[a1];"
            f"[a0][a1]amix=inputs=2:duration=longest:dropout_transition=0,"
            f"atrim=duration={clip_duration:.3f},asetpts=PTS-STARTPTS[a]"
        )
    elif has_music:
        audio_graph = (
            f"[1:a]atrim=duration={clip_duration:.3f},asetpts=PTS-STARTPTS,"
            f"volume={music_volume:.3f},apad=pad_dur={clip_duration:.3f},"
            f"atrim=duration={clip_duration:.3f}{music_fade_filter}[a]"
        )
    elif has_source_audio:
        audio_graph = (
            f"[0:a]apad=pad_dur={clip_duration:.3f},atrim=duration={clip_duration:.3f},"
            f"volume={original_volume:.3f},asetpts=PTS-STARTPTS"
            + original_fade_filter + "[a]"
        )
    else:
        audio_graph = ""
    if audio_graph:
        filters.append(audio_graph)
    command += ["-t", str(clip_duration), "-filter_complex", ";".join(filters), "-map", f"[{video_map}]"]
    if audio_graph:
        command += ["-map", "[a]", "-c:a", "aac", "-b:a", "128k"]
    else:
        command += ["-an"]
    command += ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
                "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(dest)]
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
        # Registra a origem para removê-la também se probe/transcrição falhar.
        job["_source"] = str(source)
        job["progress"] = 10
        job["message"] = "Analisando vídeo e transcrevendo localmente"
        info = probe(source)
        # A transcrição é obrigatória para a seleção automática do ChatGPT,
        # mesmo quando o usuário desativa a exibição de legendas no vídeo final.
        transcript = transcribe(source, request.language)
        if not transcript:
            raise RuntimeError("A transcrição local não foi obtida. Verifique o áudio, o idioma e a instalação do Whisper.")
        job["progress"] = 35
        candidates = []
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
                   message="Transcrição concluída. O ChatGPT vai identificar os assuntos e definir a duração de cada corte.",
                   candidates=candidates, requested_clips=request.clips,
                   source_duration=info["duration"],
                   source_name=source.name, transcript_available=bool(transcript))
    except Exception as exc:
        job.update(status="error", error=str(exc), message="Falha na análise local")
        # Preserve all source and intermediate assets until final video export succeeds.


def render_selected_job(job_id: str, candidate_ids: list[int]):
    job = JOBS[job_id]
    try:
        request = ProcessRequest(**job["_request"])
        source, info, transcript = Path(job["_source"]), job["_info"], job["_transcript"]
        music = Path(job["_music"]) if job.get("_music") else None
        selected = [item for item in job["candidates"] if item["id"] in candidate_ids]
        results = []
        for index, clip in enumerate(selected, 1):
            score = viral_score(clip.get("text", ""), clip["end"] - clip["start"], False)
            destination = OUTPUT / f"{job_id}_corte_{index:02d}.mp4"
            # O arquivo do corte contém somente imagem e áudio. As legendas ficam
            # como metadados independentes e são sobrepostas na prévia do editor.
            render_clip(source, clip, destination, info, False, transcript, music, request.face_tracking)
            clip_subtitles = [
                {"start": round(max(0, item["start"] - clip["start"]), 3),
                 "end": round(min(clip["end"] - clip["start"], item["end"] - clip["start"]), 3),
                 "text": item["text"]}
                for item in make_caption_cues(transcript)
                if item["start"] < clip["end"] and item["end"] > clip["start"]
            ]
            metadata_path = destination.with_suffix(".captions.json")
            metadata_path.write_text(json.dumps({
                "job_id": job_id, "source": str(source), "clip": clip, "info": info,
                "captions": request.captions, "music": str(music) if music else None,
                "face_tracking": request.face_tracking, "captions": request.captions,
                "subtitles": clip_subtitles, "captions_pending_render": True
            }, ensure_ascii=False), encoding="utf-8")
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
        # Remove apenas saídas parciais; vídeos já finalizados não são apagados.
        for partial in OUTPUT.glob(f"{job_id}_corte_*"):
            try:
                if partial.is_file():
                    partial.unlink(missing_ok=True)
            except Exception:
                pass
        job.update(status="error", error=str(exc), message="Falha ao renderizar os cortes")
    finally:
        # Preserve source and intermediate assets until final video export succeeds.
        pass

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


@app.post("/settings/youtube-browser/verify")
def verify_youtube_browser():
    browser = get_youtube_browser()
    command = [
        sys.executable, "-m", "yt_dlp",
        "--cookies-from-browser", browser,
        "--flat-playlist", "--playlist-end", "1",
        "--dump-single-json", "--no-warnings",
        "https://www.youtube.com/feed/history"
    ]
    try:
        output = run(command, timeout=60)
        payload = json.loads(output.strip().splitlines()[-1])
        if payload.get("_type") not in ("playlist", "multi_video", None):
            raise RuntimeError("O YouTube não confirmou uma sessão autenticada.")
        return {"connected": True, "browser": browser,
                "message": "Conectado ao YouTube."}
    except Exception as exc:
        detail = str(exc)
        lowered = detail.lower()
        if "could not copy chrome cookie database" in lowered or "permissionerror" in lowered:
            message = ("Não foi possível ler os cookies porque o navegador está bloqueando o arquivo. "
                       "Feche todas as janelas do navegador e também os processos em segundo plano; "
                       "depois tente verificar novamente.")
        elif "failed to decrypt" in lowered or "decrypt" in lowered:
            message = ("O Windows não permitiu descriptografar os cookies deste navegador. "
                       "Use a opção avançada para importar cookies.txt ou tente outro navegador.")
        else:
            message = ("Não foi possível confirmar a autenticação. Entre no YouTube pelo navegador "
                       "selecionado, feche-o completamente e tente novamente. Detalhe: " + detail[-700:])
        raise HTTPException(400, message) from exc


@app.get("/settings/youtube-browser")
def youtube_browser_status():
    return {"browser": get_youtube_browser(), "message": "Sessão do navegador selecionada para autenticação."}


@app.post("/settings/youtube-browser")
def save_youtube_browser(payload: dict):
    browser = str(payload.get("browser", "")).lower()
    if browser not in YOUTUBE_BROWSERS:
        raise HTTPException(400, "Selecione Edge, Chrome ou Firefox.")
    temporary = YOUTUBE_SETTINGS.with_suffix(".tmp")
    temporary.write_text(json.dumps({"browser": browser}), encoding="utf-8")
    temporary.replace(YOUTUBE_SETTINGS)
    return {"browser": browser, "message": f"Navegador selecionado: {browser.title()}."}


@app.get("/settings/youtube-cookies")
def youtube_cookies_status():
    return {"configured": YOUTUBE_COOKIES.is_file(),
            "message": "Cookies locais configurados." if YOUTUBE_COOKIES.is_file()
            else "Nenhum arquivo de cookies configurado."}


@app.post("/settings/youtube-cookies")
async def upload_youtube_cookies(file: UploadFile = File(...)):
    if Path(file.filename or "").suffix.lower() != ".txt":
        raise HTTPException(400, "Selecione um arquivo .txt exportado no formato Netscape.")
    raw = await file.read(5 * 1024 * 1024 + 1)
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(413, "O arquivo de cookies excede 5 MB.")
    try:
        content = raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(400, "O arquivo precisa estar em texto UTF-8.") from exc
    if "youtube.com" not in content.lower() or not any(
        marker in content for marker in ("# Netscape HTTP Cookie File", "# HTTP Cookie File")
    ):
        raise HTTPException(400, "Arquivo inválido. Exporte os cookies no formato Netscape e inclua cookies do YouTube.")
    temporary = YOUTUBE_COOKIES.with_suffix(".tmp")
    temporary.write_text(content, encoding="utf-8", newline="\\n")
    temporary.replace(YOUTUBE_COOKIES)
    return {"configured": True, "message": "Cookies do YouTube salvos somente neste computador."}


@app.delete("/settings/youtube-cookies")
def delete_youtube_cookies():
    if YOUTUBE_COOKIES.exists():
        YOUTUBE_COOKIES.unlink()
    return {"configured": False, "message": "Cookies locais removidos."}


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



@app.get("/jobs/{job_id}/transcript")
def get_job_transcript(job_id: str):
    job = JOBS.get(job_id)
    if not job or not job.get("_transcript"):
        raise HTTPException(404, "Transcrição deste processamento não está disponível.")
    return {"transcript": job["_transcript"]}

@app.get("/jobs/{job_id}/source")
def preview_job_source(job_id: str):
    job = JOBS.get(job_id)
    if not job or not job.get("_source"):
        raise HTTPException(404, "Vídeo original desta análise não está disponível.")
    source = Path(job["_source"]).resolve()
    allowed_roots = (INPUTS.resolve(),)
    if not source.is_file() or not any(source == root or root in source.parents for root in allowed_roots):
        raise HTTPException(404, "Vídeo original não encontrado.")
    import mimetypes
    return FileResponse(source, media_type=mimetypes.guess_type(source.name)[0] or "application/octet-stream",
                        headers={"Cache-Control": "no-store", "Accept-Ranges": "bytes"})


@app.get("/jobs/{job_id}/candidates/{candidate_id}/preview")
def preview_candidate(job_id: str, candidate_id: int):
    job = JOBS.get(job_id)
    if not job or job.get("status") != "review_required":
        raise HTTPException(404, "Análise não está disponível para pré-visualização.")
    candidate = next((item for item in job.get("candidates", []) if item.get("id") == candidate_id), None)
    if not candidate:
        raise HTTPException(404, "Candidato não encontrado.")
    source = Path(job.get("_source", "")).resolve()
    if not source.is_file() or not any(source == root or root in source.parents for root in (INPUTS.resolve(),)):
        raise HTTPException(404, "Vídeo original não encontrado.")
    preview_dir = INPUTS / job_id / "previews"
    preview_dir.mkdir(parents=True, exist_ok=True)
    preview_path = preview_dir / f"candidate_{candidate_id:02d}.mp4"
    if not preview_path.is_file():
        duration = max(0.1, float(candidate["end"]) - float(candidate["start"]))
        command = [
            "ffmpeg", "-y", "-i", str(source),
            "-ss", str(float(candidate["start"])), "-t", str(duration),
            "-map", "0:v:0", "-map", "0:a?",
            "-vf", "scale=720:1280:force_original_aspect_ratio=decrease,"
                   "pad=720:1280:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "25",
            "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart",
            str(preview_path)
        ]
        try:
            run(command, timeout=1800)
        except Exception as exc:
            if preview_path.exists():
                preview_path.unlink()
            raise HTTPException(500, f"Não foi possível gerar a prévia: {exc}") from exc
    return FileResponse(preview_path, media_type="video/mp4",
                        headers={"Cache-Control": "no-store", "Accept-Ranges": "bytes"})


@app.get("/jobs/{job_id}")
def get_job(job_id: str):
    if job_id not in JOBS:
        raise HTTPException(404, "Processamento não encontrado.")
    return {key: value for key, value in JOBS[job_id].items() if not key.startswith("_")}


@app.post("/jobs/merge")
def merge_jobs(payload: dict):
    job_ids = payload.get("job_ids")
    if not isinstance(job_ids, list) or not 1 <= len(job_ids) <= 5 or len(set(job_ids)) != len(job_ids):
        raise HTTPException(400, "Informe de 1 a 5 processamentos para reunir.")
    jobs = [JOBS.get(str(job_id)) for job_id in job_ids]
    if any(not item or item.get("status") != "completed" for item in jobs):
        raise HTTPException(409, "Todos os vídeos precisam terminar de renderizar antes de reunir os cortes.")
    primary_id = str(job_ids[0])
    merged = []
    index = 0
    for source_index, child in enumerate(jobs):
        for clip in child.get("clips", []):
            index += 1
            old_video = OUTPUT / clip["name"]
            old_meta = old_video.with_suffix(".captions.json")
            if not old_video.is_file() or not old_meta.is_file():
                raise HTTPException(404, f"Arquivos do corte {clip['name']} não encontrados.")
            new_name = f"{primary_id}_corte_{index:02d}.mp4"
            new_video = OUTPUT / new_name
            new_meta = new_video.with_suffix(".captions.json")
            if old_video != new_video:
                old_video.replace(new_video)
                old_meta.replace(new_meta)
            metadata = json.loads(new_meta.read_text(encoding="utf-8"))
            metadata["job_id"] = primary_id
            metadata["source_index"] = source_index
            metadata["source_label"] = f"URL {source_index + 1}"
            new_meta.write_text(json.dumps(metadata, ensure_ascii=False), encoding="utf-8")
            merged.append({**clip, "name": new_name, "url": f"/outputs/{new_name}",
                           "download_url": f"/outputs/{new_name}/download",
                           "source_index": source_index, "source_label": f"URL {source_index + 1}"})
    primary = JOBS[primary_id]
    primary.update(status="completed", progress=100, message=f"{len(merged)} cortes reunidos em um único projeto.",
                   clips=merged, requested_clips=len(merged), source_count=len(jobs))
    return {key: value for key, value in primary.items() if not key.startswith("_")}


@app.post("/jobs/{job_id}/finalize")
def finalize_job(job_id: str, payload: dict, background_tasks: BackgroundTasks):
    if job_id not in JOBS:
        raise HTTPException(404, "Processamento não encontrado.")
    job = JOBS[job_id]
    if job.get("status") != "review_required":
        raise HTTPException(409, "Este projeto não está aguardando seleção.")
    clips = payload.get("clips")
    if not isinstance(clips, list) or not clips or len(clips) > 10:
        raise HTTPException(400, "Lista de cortes inválida.")
    if len(clips) != job.get("requested_clips"):
        raise HTTPException(400, "A quantidade de cortes enviados difere da quantidade solicitada.")
    duration = float(job.get("_info", {}).get("duration", 0))
    transcript = job.get("_transcript", [])
    validated = []
    for index, clip in enumerate(clips):
        if not isinstance(clip, dict):
            raise HTTPException(400, "Formato de corte inválido.")
        start, end = clip.get("start"), clip.get("end")
        if not isinstance(start, (int, float)) or not isinstance(end, (int, float)):
            raise HTTPException(400, "Os timestamps precisam ser numéricos.")
        if start < 0 or end <= start or end > duration + 0.5 or end - start < 5:
            raise HTTPException(400, "Intervalo de corte inválido ou curto demais para preservar o contexto.")
        if end - start > 90:
            raise HTTPException(400, "Cada corte deve ter no máximo 90 segundos. A seleção precisa ser refeita.")
        text = " ".join(item["text"] for item in transcript if item["start"] < end and item["end"] > start)
        validated.append({"id": index, "start": round(float(start), 2), "end": round(float(end), 2),
                          "duration": round(float(end - start), 2), "text": text[:1800],
                          "score": int(clip.get("score", 80))})
    validated.sort(key=lambda item: item["start"])
    for previous, current in zip(validated, validated[1:]):
        if current["start"] < previous["end"]:
            raise HTTPException(400, "Os cortes selecionados se sobrepõem.")
    job["candidates"] = validated
    job.update(status="rendering", progress=45, message="ChatGPT definiu os assuntos e a duração. Renderizando cortes completos.")
    background_tasks.add_task(render_selected_job, job_id, [item["id"] for item in validated])
    return {"id": job_id, "status": "rendering", "clips": len(validated)}




FINAL_ASSETS = OUTPUT / "project_assets"
FINAL_ASSETS.mkdir(parents=True, exist_ok=True)
FINAL_TRANSITIONS = {
    "cut": {"label": "Corte seco", "fade": 0.0},
    "fade": {"label": "Fade para preto", "fade": 2.0},
    "soft": {"label": "Fade suave", "fade": 2.0},
    "dissolve": {"label": "Dissolver", "xfade": "fade"},
    "slide_left": {"label": "Deslizar para esquerda", "xfade": "slideleft"},
    "slide_right": {"label": "Deslizar para direita", "xfade": "slideright"},
    "slide_up": {"label": "Deslizar para cima", "xfade": "slideup"},
    "slide_down": {"label": "Deslizar para baixo", "xfade": "slidedown"},
    "circle": {"label": "Íris circular", "xfade": "circleopen"},
    "circle_close": {"label": "Fechar íris", "xfade": "circleclose"},
    "diagonal": {"label": "Diagonal", "xfade": "diagtl"},
    "zoom_transition": {"label": "Zoom de transição", "xfade": "zoomin"},
}


def project_metadata(job_id: str):
    files = sorted(OUTPUT.glob(f"{job_id}_corte_*.captions.json"))
    if not files:
        raise HTTPException(404, "Projeto ou cortes não encontrados.")
    clips = []
    for metadata_path in files:
        data = json.loads(metadata_path.read_text(encoding="utf-8"))
        video_path = metadata_path.with_name(metadata_path.name.replace(".captions.json", ".mp4"))
        if video_path.is_file():
            clips.append((video_path, data))
    return clips


@app.get("/projects")
def list_projects():
    project_ids = set()
    for item in OUTPUT.glob("*_corte_*.captions.json"):
        match = re.match(r"([a-f0-9]{12})_corte_", item.name)
        if match:
            project_ids.add(match.group(1))
    for item in OUTPUT.glob("*_final.json"):
        match = re.match(r"([a-f0-9]{12})_final\.json$", item.name)
        if match:
            project_ids.add(match.group(1))
    projects = []
    for job_id in sorted(project_ids, reverse=True):
        files = sorted(OUTPUT.glob(f"{job_id}_corte_*.captions.json"))
        active = 0
        approved = 0
        for metadata_path in files:
            try:
                data = json.loads(metadata_path.read_text(encoding="utf-8"))
                if not data.get("deleted", False):
                    active += 1
                    approved += int(bool(data.get("approved", False)))
            except (OSError, ValueError):
                continue
        final_path = OUTPUT / f"{job_id}_video_final.mp4"
        projects.append({"id": job_id, "clips": active, "approved": approved,
                         "final_ready": final_path.is_file(),
                         "editable": bool(files), "name": f"Projeto {job_id}"})
    return {"projects": projects}


@app.delete("/projects/{job_id}")
def delete_project(job_id: str):
    if not re.fullmatch(r"[a-f0-9]{12}", job_id):
        raise HTTPException(400, "Identificador de projeto inválido.")

    # Remove only files and folders explicitly owned by this project ID.
    project_files = list(OUTPUT.glob(f"{job_id}_*"))
    project_input_dir = (INPUTS / job_id).resolve()
    inputs_root = INPUTS.resolve()
    if project_input_dir.parent != inputs_root:
        raise HTTPException(400, "Caminho de projeto inválido.")

    removed_files = 0
    for path in project_files:
        try:
            if path.is_file() or path.is_symlink():
                path.unlink(missing_ok=True)
                removed_files += 1
            elif path.is_dir():
                shutil.rmtree(path)
        except OSError as exc:
            raise HTTPException(500, f"Não foi possível remover {path.name}: {exc}") from exc

    shutil.rmtree(FINAL_ASSETS / job_id, ignore_errors=True)
    if project_input_dir.exists():
        shutil.rmtree(project_input_dir, ignore_errors=True)
    JOBS.pop(job_id, None)
    return {"message": "Projeto e arquivos associados removidos.", "removed_files": removed_files}


@app.post("/projects/{job_id}/clips")
async def add_project_clip(job_id: str, file: UploadFile = File(...)):
    if not re.fullmatch(r"[a-f0-9]{12}", job_id):
        raise HTTPException(400, "Identificador de projeto inválido.")
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in (".mp4", ".mov", ".mkv", ".webm", ".m4v"):
        raise HTTPException(400, "Envie um vídeo MP4, MOV, MKV, WEBM ou M4V.")
    existing_metadata = sorted(OUTPUT.glob(f"{job_id}_corte_*.captions.json"))
    used_indexes = []
    for item in existing_metadata:
        match = re.search(r"_corte_(\d{2})\.captions\.json$", item.name)
        if match:
            used_indexes.append(int(match.group(1)))
    next_index = max(used_indexes, default=-1) + 1
    if next_index > 99:
        raise HTTPException(409, "O projeto atingiu o limite de 100 vídeos na timeline.")
    project_dir = (INPUTS / job_id).resolve()
    if project_dir.parent != INPUTS.resolve():
        raise HTTPException(400, "Caminho de projeto inválido.")
    project_dir.mkdir(parents=True, exist_ok=True)
    source = project_dir / f"added_video_{next_index:02d}{suffix}"
    temporary = source.with_suffix(source.suffix + ".tmp")
    total = 0
    try:
        with temporary.open("wb") as target:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > 2 * 1024 * 1024 * 1024:
                    raise HTTPException(413, "O vídeo excede o limite de 2 GB.")
                target.write(chunk)
        info = probe(temporary)
        temporary.replace(source)
        duration = float(info["duration"])
        clip = {"start": 0.0, "end": duration, "text": Path(file.filename or "Novo vídeo").stem}
        destination = OUTPUT / f"{job_id}_corte_{next_index:02d}.mp4"
        run(["ffmpeg", "-y", "-i", str(source), "-c:v", "libx264", "-preset", "ultrafast", "-crf", "25", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(destination)], timeout=7200)
        metadata = {
            "job_id": job_id, "source": str(source), "clip": clip, "base_clip": clip,
            "info": info, "captions": True, "music": None, "face_tracking": False,
            "subtitles": [], "text_overlays": [], "edit_settings": {},
            "approved": False, "deleted": False, "added_to_timeline": True
        }
        destination.with_suffix(".captions.json").write_text(
            json.dumps(metadata, ensure_ascii=False), encoding="utf-8"
        )
        order_path = OUTPUT / f"{job_id}_order.json"
        order = json.loads(order_path.read_text(encoding="utf-8")) if order_path.is_file() else [
            path.name.replace(".captions.json", ".mp4") for path in existing_metadata
        ]
        order.append(destination.name)
        order_path.write_text(json.dumps(order), encoding="utf-8")
        return {"clip": {"name": destination.name, "url": f"/outputs/{destination.name}",
                         "download_url": f"/outputs/{destination.name}/download",
                         "start": 0, "end": duration, "duration": round(duration, 2),
                         "transcript": clip["text"], "viral_score": 0},
                "message": "Vídeo adicionado à timeline. Ajustes, textos e legendas serão incluídos na exportação final."}
    except HTTPException:
        temporary.unlink(missing_ok=True)
        raise
    except Exception as exc:
        temporary.unlink(missing_ok=True)
        source.unlink(missing_ok=True)
        (OUTPUT / f"{job_id}_corte_{next_index:02d}.mp4").unlink(missing_ok=True)
        (OUTPUT / f"{job_id}_corte_{next_index:02d}.captions.json").unlink(missing_ok=True)
        raise HTTPException(400, f"Não foi possível adicionar o vídeo: {exc}") from exc


@app.get("/projects/{job_id}")
def get_project(job_id: str):
    if not re.fullmatch(r"[a-f0-9]{12}", job_id):
        raise HTTPException(400, "Identificador de projeto inválido.")
    files = sorted(OUTPUT.glob(f"{job_id}_corte_*.captions.json"))
    order_path = OUTPUT / f"{job_id}_order.json"
    if order_path.is_file():
        saved_order = json.loads(order_path.read_text(encoding="utf-8"))
        order_index = {name: index for index, name in enumerate(saved_order)}
        files.sort(key=lambda item: order_index.get(item.name.replace(".captions.json", ".mp4"), len(order_index)))
    clips = []
    for metadata_path in files:
        video_path = metadata_path.with_name(metadata_path.name.replace(".captions.json", ".mp4"))
        if not video_path.is_file():
            continue
        data = json.loads(metadata_path.read_text(encoding="utf-8"))
        clip = data.get("clip", {})
        clips.append({"name": video_path.name, "url": f"/outputs/{video_path.name}",
                      "download_url": f"/outputs/{video_path.name}/download",
                      "start": clip.get("start", 0), "end": clip.get("end", 0),
                      "duration": round(float(clip.get("end", 0)) - float(clip.get("start", 0)), 1),
                      "transcript": str(clip.get("text", ""))[:500],
                      "viral_score": 0})
    if not clips and not (OUTPUT / f"{job_id}_video_final.mp4").is_file():
        raise HTTPException(404, "Projeto não encontrado.")
    status_file = OUTPUT / f"{job_id}_final_status.json"
    final_status = json.loads(status_file.read_text(encoding="utf-8")) if status_file.is_file() else {"status": "not_started"}
    return {"id": job_id, "status": "completed", "progress": 100,
            "message": "Projeto carregado do armazenamento local.", "clips": clips,
            "final_status": final_status, "editable": bool(clips)}


@app.put("/projects/{job_id}/order")
def update_project_order(job_id: str, payload: dict):
    if not re.fullmatch(r"[a-f0-9]{12}", job_id):
        raise HTTPException(400, "Identificador de projeto inválido.")
    requested = payload.get("clips")
    existing = [path.name.replace(".captions.json", ".mp4")
                for path in sorted(OUTPUT.glob(f"{job_id}_corte_*.captions.json"))]
    if not isinstance(requested, list) or len(requested) != len(existing) or set(requested) != set(existing):
        raise HTTPException(400, "A ordem deve conter exatamente todos os cortes do projeto.")
    (OUTPUT / f"{job_id}_order.json").write_text(json.dumps(requested), encoding="utf-8")
    return {"clips": requested, "message": "Ordem dos cortes salva."}


@app.get("/projects/{job_id}/transitions")
def list_project_transitions(job_id: str):
    # Transições nativas do FFmpeg; não dependem de downloads ou APIs externas.
    return {"transitions": [{"id": key, **value} for key, value in FINAL_TRANSITIONS.items()]}


@app.post("/projects/{job_id}/assets/{kind}")
async def upload_project_asset(job_id: str, kind: str, file: UploadFile = File(...)):
    if not re.fullmatch(r"[a-f0-9]{12}", job_id) or kind not in ("intro", "credits", "audio"):
        raise HTTPException(400, "Projeto ou tipo de recurso inválido.")
    suffix = Path(file.filename or "").suffix.lower()
    if kind == "audio":
        if suffix not in (".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac"):
            raise HTTPException(400, "Envie um áudio MP3, WAV, M4A, AAC, OGG ou FLAC.")
    elif suffix not in (".mp4", ".mov", ".mkv", ".webm"):
        raise HTTPException(400, "Envie um vídeo MP4, MOV, MKV ou WEBM.")
    folder = FINAL_ASSETS / job_id
    folder.mkdir(parents=True, exist_ok=True)
    destination = folder / f"{kind}{suffix}"
    temporary = destination.with_suffix(destination.suffix + ".tmp")
    total = 0
    try:
        with temporary.open("wb") as output_file:
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > 2 * 1024 * 1024 * 1024:
                    raise HTTPException(413, "O vídeo excede o limite de 2 GB.")
                output_file.write(chunk)
        if kind == "audio":
            run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(temporary)])
        else:
            probe(temporary)
    except HTTPException:
        temporary.unlink(missing_ok=True)
        raise
    except Exception as exc:
        temporary.unlink(missing_ok=True)
        raise HTTPException(400, f"Vídeo inválido: {exc}") from exc
    for old in folder.glob(f"{kind}.*"):
        if old != temporary and old != destination:
            old.unlink(missing_ok=True)
    temporary.replace(destination)
    return {"kind": kind, "file": destination.name, "message": "Recurso salvo no projeto."}


def render_final_project(job_id: str, settings: dict):
    clips = project_metadata(job_id)
    order_path = OUTPUT / f"{job_id}_order.json"
    if order_path.is_file():
        saved_order = json.loads(order_path.read_text(encoding="utf-8"))
        order_index = {name: index for index, name in enumerate(saved_order)}
        clips.sort(key=lambda item: order_index.get(item[0].name, len(order_index)))
    active = [(path, data) for path, data in clips if not data.get("deleted", False)]
    if not active:
        raise RuntimeError("O projeto não possui cortes ativos.")
    unapproved = [path.name for path, data in active if not data.get("approved", False)]
    if unapproved:
        raise RuntimeError("Todos os cortes ativos precisam estar confirmados antes da exportação.")
    transition = settings.get("transition", "cut")
    if transition not in FINAL_TRANSITIONS:
        raise RuntimeError("Transição inválida.")
    folder = FINAL_ASSETS / job_id
    segments = []
    segment_transition_settings = []
    asset_effects = settings.get("asset_effects", {}) or {}
    asset_transitions = settings.get("asset_transitions", {}) or {}
    for kind in ("intro",):
        found = next(iter(folder.glob(f"{kind}.*")), None) if folder.exists() else None
        if found and found.is_file():
            segments.append(found)
            segment_transition_settings.append({
                "transition_after": str(asset_transitions.get(kind, "cut")),
                "effect": str(asset_effects.get(kind, "none")),
                "is_asset": True
            })
    work = folder / "render" if folder.exists() else FINAL_ASSETS / job_id / "render"
    work.mkdir(parents=True, exist_ok=True)
    # Os cortes intermediários são sempre independentes das legendas.
    # Na exportação final, cada corte é composto uma única vez com a faixa
    # de legendas salva no JSON, respeitando os ajustes de edição.
    rendered_clips = []
    for clip_index, (clip_path, metadata) in enumerate(active):
        source_video = Path(metadata.get("source", "")).resolve()
        if not source_video.is_file() or not any(source_video == root or root in source_video.parents for root in (INPUTS.resolve(),)):
            raise RuntimeError(f"Não foi possível localizar o vídeo original para montar {clip_path.name}.")
        original_clip = metadata.get("base_clip", metadata.get("clip", {}))
        if not original_clip or "start" not in original_clip or "end" not in original_clip:
            raise RuntimeError(f"Metadados de origem inválidos para {clip_path.name}.")
        edit_settings = metadata.get("edit_settings", {})
        trim_start = float(edit_settings.get("trim_start", 0) or 0)
        trim_end = float(edit_settings.get("trim_end", 0) or 0)
        edited_clip = {**original_clip,
                       "start": float(original_clip["start"]) + trim_start,
                       "end": float(original_clip["end"]) - trim_end}
        transcript = [
            {"start": float(item["start"]) + float(original_clip["start"]),
             "end": float(item["end"]) + float(original_clip["start"]),
             "text": str(item.get("text", "")), "style": item.get("style", {})}
            for item in metadata.get("subtitles", []) if str(item.get("text", "")).strip()
        ]
        text_overlays = [
            {"start": float(item["start"]) + float(original_clip["start"]),
             "end": float(item["end"]) + float(original_clip["start"]),
             "text": str(item.get("text", "")), "style": item.get("style", {})}
            for item in metadata.get("text_overlays", []) if str(item.get("text", "")).strip()
        ]
        image_overlays = [{**item, "start": max(0.0, float(item.get("start", 0)) - trim_start), "end": max(0.0, float(item.get("end", 0)) - trim_start), "path": str((IMAGE_ASSETS / str(metadata.get("job_id", "")) / str(item.get("file", ""))).resolve())}
                          for item in metadata.get("image_overlays", []) if float(item.get("end", 0)) > trim_start and float(item.get("start", 0)) < (float(original_clip["end"]) - float(original_clip["start"]) - trim_end)]
        music = Path(metadata["music"]) if metadata.get("music") and Path(metadata["music"]).is_file() else None
        final_clip_path = work / f"final_composite_{clip_index:02d}.mp4"
        previous_transition = "cut"
        if clip_index > 0:
            previous_settings = active[clip_index - 1][1].get("edit_settings", {})
            previous_transition = str(previous_settings.get("transition_after", "cut"))
        edit_settings = {**edit_settings, "transition_in": previous_transition,
                         "transition_out": str(edit_settings.get("transition_after", "cut"))}
        render_clip(source_video, edited_clip, final_clip_path, metadata["info"],
                    bool(metadata.get("captions", True)), transcript, music,
                    bool(metadata.get("face_tracking", True)), edit_settings=edit_settings,
                    text_overlays=text_overlays, image_overlays=image_overlays)
        rendered_clips.append(final_clip_path)
        segment_transition_settings.append(metadata.get("edit_settings", {}) or {})
    segments.extend(rendered_clips)
    # A transição configurada para CRÉDITOS pertence à saída do último corte,
    # pois ela representa a passagem CORTE FINAL → CRÉDITOS.
    if rendered_clips and segment_transition_settings:
        segment_transition_settings[len(segments) - 1]["transition_after"] = str(asset_transitions.get("credits", "cut"))
    if folder.exists():
        found = next(iter(folder.glob("credits.*")), None)
        if found and found.is_file():
            segments.append(found)
            segment_transition_settings.append({
                "transition_after": str(asset_transitions.get("credits", "cut")),
                "effect": str(asset_effects.get("credits", "none")),
                "is_asset": True
            })
    normalized = []
    fade = FINAL_TRANSITIONS[transition]["fade"]
    for index, source in enumerate(segments):
        info = probe(source)
        duration = info["duration"]
        filters = ["scale=1080:1920:force_original_aspect_ratio=decrease",
                   "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=black", "setsar=1", "fps=30"]
        asset_settings = segment_transition_settings[index] if index < len(segment_transition_settings) else {}
        asset_effect = str(asset_settings.get("effect", "none")) if asset_settings.get("is_asset") else "none"
        if asset_effect == "grayscale": filters.append("hue=s=0")
        elif asset_effect == "sepia": filters.append("colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131")
        elif asset_effect == "vivid": filters.append("eq=contrast=1.12:saturation=1.5")
        elif asset_effect == "warm": filters.append("colorbalance=rs=0.08:gs=0.025:bs=-0.06")
        elif asset_effect == "cool": filters.append("colorbalance=rs=-0.06:gs=0.015:bs=0.08")
        elif asset_effect == "cinematic": filters.append("eq=contrast=1.22:saturation=0.82:brightness=-0.025")
        elif asset_effect == "invert": filters.append("negate")
        elif asset_effect == "mirror": filters.append("hflip")
        elif asset_effect == "blur": filters.append("gblur=sigma=2")
        elif asset_effect == "sharpen": filters.append("unsharp=5:5:0.8:3:3:0.4")
        elif asset_effect == "zoom": filters.append("scale=iw*1.08:ih*1.08,crop=1080:1920")
        elif asset_effect == "fade": filters.append("eq=brightness=-0.08")
        if fade > 0 and index > 0:
            filters.append(f"fade=t=in:st=0:d={min(fade, duration / 2):.3f}")
        if fade > 0 and index < len(segments) - 1:
            filters.append(f"fade=t=out:st={max(0, duration - fade):.3f}:d={min(fade, duration / 2):.3f}")
        target = work / f"segment_{index:02d}.mp4"
        command = ["ffmpeg", "-y", "-i", str(source)]
        if not info.get("has_audio"):
            command += ["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"]
            command += ["-map", "0:v:0", "-map", "1:a:0", "-shortest"]
        else:
            command += ["-map", "0:v:0", "-map", "0:a:0?", "-af", "aresample=async=1:first_pts=0"]
        command += ["-vf", ",".join(filters), "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
                    "-c:a", "aac", "-b:a", "128k", "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart", str(target)]
        run(command, timeout=7200)
        normalized.append(target)
    final_path = OUTPUT / f"{job_id}_video_final.mp4"
    # Monta transições individuais definidas no último corte de cada passagem.
    # Todos os segmentos já possuem áudio (silêncio é inserido quando necessário),
    # permitindo sincronizar a passagem visual e o áudio com acrossfade.
    if len(normalized) == 1:
        shutil.copy2(normalized[0], final_path)
    else:
        transition_duration = 2.0
        inputs = []
        for item in normalized:
            inputs += ["-i", str(item)]
        filters = []
        video_label = "0:v"
        audio_label = "0:a"
        accumulated_duration = probe(normalized[0])["duration"]
        for index in range(1, len(normalized)):
            previous_settings = segment_transition_settings[index - 1] if index - 1 < len(segment_transition_settings) else {}
            transition_id = str(previous_settings.get("transition_after", "cut"))
            transition_config = FINAL_TRANSITIONS.get(transition_id, FINAL_TRANSITIONS["cut"])
            xfade_name = transition_config.get("xfade")
            next_video = f"{index}:v"
            next_audio = f"{index}:a"
            if xfade_name:
                duration = min(transition_duration, accumulated_duration / 2, probe(normalized[index])["duration"] / 2)
                offset = max(0.0, accumulated_duration - duration)
                out_video = f"v{index}"
                out_audio = f"a{index}"
                filters.append(f"[{video_label}][{next_video}]xfade=transition={xfade_name}:duration={duration:.3f}:offset={offset:.3f}[{out_video}]")
                filters.append(f"[{audio_label}][{next_audio}]acrossfade=d={duration:.3f}:c1=tri:c2=tri[{out_audio}]")
                video_label, audio_label = out_video, out_audio
                accumulated_duration += probe(normalized[index])["duration"] - duration
            else:
                # Corte seco: concatena o par mantendo áudio e vídeo sincronizados.
                out_video = f"vc{index}"
                out_audio = f"ac{index}"
                filters.append(f"[{video_label}][{next_video}]concat=n=2:v=1:a=0[{out_video}]")
                filters.append(f"[{audio_label}][{next_audio}]concat=n=2:v=0:a=1[{out_audio}]")
                video_label, audio_label = out_video, out_audio
                accumulated_duration += probe(normalized[index])["duration"]
        run(["ffmpeg", "-y", *inputs, "-filter_complex", ";".join(filters),
             "-map", f"[{video_label}]", "-map", f"[{audio_label}]",
             "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
             "-c:a", "aac", "-b:a", "128k", "-pix_fmt", "yuv420p",
             "-movflags", "+faststart", str(final_path)], timeout=7200)
    audio_asset = next(iter(folder.glob("audio.*")), None) if folder.exists() else None
    if audio_asset and audio_asset.is_file():
        mixed_path = final_path.with_name(final_path.stem + "_audio.mp4")
        audio_offset = max(0.0, float(settings.get("audio_offset", 0) or 0))
        audio_duration = max(0.1, float(settings.get("audio_duration", 0) or 0))
        audio_volume = max(0.0, min(2.0, float(settings.get("audio_volume", 0.18) or 0)))
        audio_muted = bool(settings.get("audio_muted", False))
        if audio_muted:
            shutil.copy2(final_path, mixed_path)
        else:
            delay_ms = int(audio_offset * 1000)
            # O fade escolhido para "Áudio / música adicionada" deve ser aplicado
            # nesta faixa final (a música da timeline), não no áudio interno dos cortes.
            music_fades = []
            timeline_cursor = 0.0
            for _, metadata in active:
                clip_settings = metadata.get("edit_settings", {}) or {}
                clip_length = max(0.0, float(metadata.get("clip", {}).get("end", 0) or 0)
                                  - float(metadata.get("clip", {}).get("start", 0) or 0)
                                  - float(clip_settings.get("trim_start", 0) or 0)
                                  - float(clip_settings.get("trim_end", 0) or 0))
                # Fade aplicado exclusivamente à faixa de áudio adicionada.
                fade_in_duration = max(0.0, min(10.0, float(clip_settings.get("fade_in", 0) or 0)))
                fade_out_duration = max(0.0, min(10.0, float(clip_settings.get("fade_out", 0) or 0)))
                # Os fades são calculados no tempo da faixa antes do adelay.
                # Assim, o silêncio inicial causado pelo posicionamento não consome o fade.
                track_clip_start = timeline_cursor
                if fade_in_duration > 0:
                    music_fades.append(f"afade=t=in:st={track_clip_start:.3f}:d={min(fade_in_duration, clip_length):.3f}")
                if fade_out_duration > 0:
                    duration = min(fade_out_duration, clip_length)
                    music_fades.append(f"afade=t=out:st={max(track_clip_start, track_clip_start + clip_length - duration):.3f}:d={duration:.3f}")
                timeline_cursor += clip_length
            music_fade_chain = ("," + ",".join(music_fades)) if music_fades else ""
            mix_filter = (
                f"[0:a]aresample=async=1:first_pts=0,volume=1.0[original];"
                f"[1:a]aresample=async=1:first_pts=0,atrim=start=0:duration={audio_duration:.3f},"
                f"asetpts=PTS-STARTPTS,volume={audio_volume:.3f}{music_fade_chain},"
                f"adelay={delay_ms}|{delay_ms}[music];"
                "[original][music]amix=inputs=2:duration=first:dropout_transition=2,"
                "alimiter=limit=0.95[mix]"
            )
            run(["ffmpeg", "-y", "-i", str(final_path), "-stream_loop", "-1", "-i", str(audio_asset),
                 "-filter_complex", mix_filter,
                 "-map", "0:v:0", "-map", "[mix]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                 "-shortest", "-movflags", "+faststart", str(mixed_path)], timeout=7200)
        mixed_path.replace(final_path)
    if not final_path.is_file() or final_path.stat().st_size <= 0:
        raise RuntimeError("O FFmpeg não gerou um arquivo final válido.")
    probe(final_path)
    (OUTPUT / f"{job_id}_final.json").write_text(json.dumps({
        "job_id": job_id, "file": final_path.name, "transition": transition,
        "segments": [item.name for item in segments], "completed": True
    }, ensure_ascii=False), encoding="utf-8")
    return final_path


@app.post("/projects/{job_id}/render")
def render_project(job_id: str, payload: dict, background_tasks: BackgroundTasks):
    if not re.fullmatch(r"[a-f0-9]{12}", job_id):
        raise HTTPException(400, "Identificador de projeto inválido.")
    clips = project_metadata(job_id)
    active = [(path, data) for path, data in clips if not data.get("deleted", False)]
    if not active:
        raise HTTPException(409, "Não há cortes ativos.")
    if any(not data.get("approved", False) for _, data in active):
        raise HTTPException(409, "Confirme todos os cortes ativos antes de montar o vídeo final.")
    settings = {"transition": payload.get("transition", "cut"),
                "audio_offset": payload.get("audio_offset", 0),
                "audio_duration": payload.get("audio_duration", 0),
                "audio_volume": payload.get("audio_volume", 0.18),
                "audio_muted": payload.get("audio_muted", False)}
    if settings["transition"] not in FINAL_TRANSITIONS:
        raise HTTPException(400, "Transição não reconhecida.")
    state_path = OUTPUT / f"{job_id}_final_status.json"
    state_path.write_text(json.dumps({"status": "rendering", "progress": 0}, ensure_ascii=False), encoding="utf-8")
    def task():
        try:
            result = render_final_project(job_id, settings)
            state_path.write_text(json.dumps({"status": "completed", "progress": 100,
                                              "file": result.name,
                                              "download_url": f"/projects/{job_id}/download"}, ensure_ascii=False), encoding="utf-8")
        except Exception as exc:
            state_path.write_text(json.dumps({"status": "error", "error": str(exc)}, ensure_ascii=False), encoding="utf-8")
    background_tasks.add_task(task)
    return {"status": "rendering", "message": "Montagem final iniciada."}


@app.get("/projects/{job_id}/status")
def final_project_status(job_id: str):
    state_path = OUTPUT / f"{job_id}_final_status.json"
    if not state_path.is_file():
        return {"status": "not_started"}
    return json.loads(state_path.read_text(encoding="utf-8"))


@app.get("/projects/{job_id}/download")
def download_final_project(job_id: str):
    if not re.fullmatch(r"[a-f0-9]{12}", job_id):
        raise HTTPException(400, "Identificador inválido.")
    path = OUTPUT / f"{job_id}_video_final.mp4"
    if not path.is_file():
        raise HTTPException(404, "Vídeo final ainda não foi gerado.")
    return FileResponse(path, media_type="video/mp4", filename=path.name)


@app.post("/projects/{job_id}/cleanup")
def cleanup_project(job_id: str, payload: dict):
    if payload.get("confirm") is not True:
        raise HTTPException(400, "A limpeza exige confirmação explícita.")
    final_path = OUTPUT / f"{job_id}_video_final.mp4"
    if not final_path.is_file():
        raise HTTPException(409, "A limpeza só é permitida após a exportação final.")
    clips = project_metadata(job_id)
    job = {"_source": clips[0][1].get("source")}
    cleanup_job_temp_files(job_id, job)
    for path, _ in clips:
        path.unlink(missing_ok=True)
        path.with_suffix(".captions.json").unlink(missing_ok=True)
        path.with_suffix(".ass").unlink(missing_ok=True)
    shutil.rmtree(FINAL_ASSETS / job_id, ignore_errors=True)
    return {"message": "Arquivos intermediários, intro, créditos e recursos temporários removidos. O vídeo final foi preservado."}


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


@app.post("/outputs/{filename}/images")
async def upload_timeline_image(filename: str, file: UploadFile = File(...)):
    output = get_output_file(filename)
    metadata_path = output.with_suffix(".captions.json")
    if not metadata_path.is_file():
        raise HTTPException(404, "Os dados deste corte não foram encontrados. Reabra o projeto e tente novamente.")
    data = json.loads(metadata_path.read_text(encoding="utf-8"))
    original_name = Path(file.filename or "imagem").name
    extension = Path(original_name).suffix.lower().lstrip(".")
    allowed = {"png": "png", "jpg": "jpg", "jpeg": "jpg", "webp": "webp", "gif": "gif"}
    if extension not in allowed:
        mime_extensions = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif"}
        extension = mime_extensions.get(file.content_type or "", "")
    if extension not in {"png", "jpg", "jpeg", "webp", "gif"}:
        raise HTTPException(400, "Formato não suportado. Escolha PNG, JPG, WEBP ou GIF.")
    raw = await file.read(12 * 1024 * 1024 + 1)
    if not raw or len(raw) > 12 * 1024 * 1024:
        raise HTTPException(400, "A imagem deve ter conteúdo e até 12 MB.")
    # Confere assinatura do arquivo para evitar gravar conteúdo que não seja imagem.
    signatures = {
        "png": raw.startswith(b"\\x89PNG\\r\\n\\x1a\\n"),
        "jpg": raw.startswith(b"\\xff\\xd8\\xff"),
        "jpeg": raw.startswith(b"\\xff\\xd8\\xff"),
        "webp": len(raw) >= 12 and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP",
        "gif": raw.startswith((b"GIF87a", b"GIF89a")),
    }
    if not signatures.get(extension, False):
        raise HTTPException(400, "O arquivo selecionado não parece ser uma imagem válida.")
    file_name = uuid.uuid4().hex + "." + allowed.get(extension, extension)
    folder = IMAGE_ASSETS / str(data.get("job_id", ""))
    folder.mkdir(parents=True, exist_ok=True)
    (folder / file_name).write_bytes(raw)
    return {"file": file_name, "url": f"/outputs/{filename}/images/{file_name}", "name": original_name, "size": len(raw)}


@app.get("/outputs/{filename}/images/{image_name}")
def get_timeline_image(filename: str, image_name: str):
    output = get_output_file(filename)
    metadata_path = output.with_suffix(".captions.json")
    if not metadata_path.is_file() or not re.fullmatch(r"[a-f0-9]{32}\.(png|jpg|jpeg|webp|gif)", image_name):
        raise HTTPException(404, "Imagem não encontrada.")
    data = json.loads(metadata_path.read_text(encoding="utf-8"))
    path = (IMAGE_ASSETS / str(data.get("job_id", "")) / image_name).resolve()
    if IMAGE_ASSETS.resolve() not in path.parents or not path.is_file():
        raise HTTPException(404, "Imagem não encontrada.")
    return FileResponse(path, headers={"Cache-Control":"no-store"})


@app.get("/outputs/{filename}/captions")
def get_output_captions(filename: str):
    output = get_output_file(filename)
    metadata_path = output.with_suffix(".captions.json")
    if not metadata_path.is_file():
        raise HTTPException(404, "Dados de legenda não disponíveis para este corte.")
    data = json.loads(metadata_path.read_text(encoding="utf-8"))
    captions_enabled = bool(data.get("captions", True))
    return {"captions": captions_enabled,
            "subtitles": data.get("subtitles", []) if captions_enabled else [],
            "text_overlays": data.get("text_overlays", []),
            "image_overlays": data.get("image_overlays", []),
            "approved": bool(data.get("approved", False)),
            "deleted": bool(data.get("deleted", False)),
            "edit_settings": data.get("edit_settings", {})}


@app.put("/outputs/{filename}/captions")
def update_output_captions(filename: str, payload: dict):
    output = get_output_file(filename)
    metadata_path = output.with_suffix(".captions.json")
    if not metadata_path.is_file():
        raise HTTPException(404, "Dados de legenda não disponíveis para este corte.")
    data = json.loads(metadata_path.read_text(encoding="utf-8"))
    if "approved" in payload:
        data["approved"] = bool(payload["approved"])
    if "deleted" in payload:
        data["deleted"] = bool(payload["deleted"])
    if "edit_settings" in payload:
        settings = payload["edit_settings"]
        if not isinstance(settings, dict):
            raise HTTPException(400, "Configurações de edição inválidas.")
        fade_in = float(settings.get("fade_in", 0) or 0)
        fade_out = float(settings.get("fade_out", 0) or 0)
        fade_target = str(settings.get("fade_target", "original"))
        if fade_target not in {"original", "music"}:
            raise HTTPException(400, "Faixa de áudio do fade inválida.")
        if not 0 <= fade_in <= 10 or not 0 <= fade_out <= 10:
            raise HTTPException(400, "Fade deve estar entre 0 e 10 segundos.")
        trim_start = float(settings.get("trim_start", 0) or 0)
        trim_end = float(settings.get("trim_end", 0) or 0)
        clip_duration = float(data["clip"]["end"]) - float(data["clip"]["start"])
        if trim_start < 0 or trim_end < 0 or trim_start + trim_end >= clip_duration - 5:
            raise HTTPException(400, "O corte deve preservar pelo menos 5 segundos de vídeo.")
        transition_after = str(settings.get("transition_after", data.get("edit_settings", {}).get("transition_after", "cut")))
        if transition_after not in FINAL_TRANSITIONS:
            raise HTTPException(400, "Transição individual inválida.")
        brightness = float(settings.get("brightness", 0) or 0)
        contrast = float(settings.get("contrast", 1) or 1)
        saturation = float(settings.get("saturation", 1) or 1)
        original_volume = float(settings.get("original_volume", 1) or 0)
        music_volume = float(settings.get("music_volume", 0.12) or 0)
        if not -1 <= brightness <= 1 or not 0 <= contrast <= 2 or not 0 <= saturation <= 3:
            raise HTTPException(400, "Ajustes de cor fora dos limites permitidos.")
        if not 0 <= original_volume <= 2 or not 0 <= music_volume <= 1:
            raise HTTPException(400, "Volume fora dos limites permitidos.")
        data["edit_settings"] = {"fade_in": fade_in, "fade_out": fade_out, "fade_target": fade_target,
                                 "trim_start": trim_start, "trim_end": trim_end,
                                 "transition_after": transition_after,
                                 "mute_original_audio": bool(settings.get("mute_original_audio", False)),
                                 "brightness": brightness, "contrast": contrast,
                                 "saturation": saturation, "original_volume": original_volume,
                                 "music_volume": music_volume,
                                 "effect": str(settings.get("effect", "none")) if str(settings.get("effect", "none")) in {"none", "grayscale", "sepia", "fade", "zoom", "slide", "vivid", "warm", "cool", "cinematic", "invert", "mirror", "blur", "sharpen"} else "none"}
    if "image_overlays" in payload:
        overlays = payload.get("image_overlays")
        if not isinstance(overlays, list) or len(overlays) > 100:
            raise HTTPException(400, "A faixa de imagens aceita até 100 elementos.")
        cleaned_images = []
        clip_duration = float(data["clip"]["end"]) - float(data["clip"]["start"])
        for item in overlays:
            file_name = str(item.get("file", ""))
            if not re.fullmatch(r"[a-f0-9]{32}\.(png|jpg|jpeg|webp|gif)", file_name):
                raise HTTPException(400, "Arquivo de imagem inválido.")
            if not (IMAGE_ASSETS / str(data.get("job_id", "")) / file_name).is_file():
                raise HTTPException(404, "Imagem da sobreposição não encontrada.")
            start_at, end_at = float(item.get("start", 0)), float(item.get("end", 0))
            style = item.get("style") or {}
            if start_at < 0 or end_at <= start_at or end_at > clip_duration:
                raise HTTPException(400, "Tempo da imagem inválido ou fora do corte.")
            width, x, y = float(style.get("width", 22)), float(style.get("x", 72)), float(style.get("y", 78))
            opacity = float(style.get("opacity", 1))
            effect = str(style.get("effect", "none"))
            if not 2 <= width <= 100 or not 0 <= x <= 100 or not 0 <= y <= 100 or not 0 <= opacity <= 1 or effect not in {"none", "fade", "zoom", "grayscale"}:
                raise HTTPException(400, "Tamanho, posição ou efeito da imagem inválido.")
            cleaned_images.append({"file": file_name, "start": round(start_at, 3), "end": round(end_at, 3),
                                   "style": {"width": width, "x": x, "y": y, "opacity": opacity, "effect": effect}})
        data["image_overlays"] = cleaned_images
    if "text_overlays" in payload:
        overlays = payload.get("text_overlays")
        if not isinstance(overlays, list) or len(overlays) > 100:
            raise HTTPException(400, "A faixa de texto aceita até 100 elementos.")
        cleaned_overlays = []
        clip_duration = float(data["clip"]["end"]) - float(data["clip"]["start"])
        for item in overlays:
            if not isinstance(item, dict):
                raise HTTPException(400, "Elemento de texto inválido.")
            text_value = str(item.get("text", "")).strip()
            if not text_value or len(text_value) > 500:
                raise HTTPException(400, "O texto livre deve ter entre 1 e 500 caracteres.")
            start_at, end_at = float(item.get("start", 0)), float(item.get("end", 0))
            if start_at < 0 or end_at <= start_at or end_at > clip_duration:
                raise HTTPException(400, "Tempo do texto livre inválido ou fora do corte.")
            style = item.get("style") or {}
            if not isinstance(style, dict):
                raise HTTPException(400, "Estilo do texto livre inválido.")
            font_size = int(style.get("font_size", 66) or 30)
            color = str(style.get("color", "#FFFFFF"))
            font_family = str(style.get("font_family", "Arial"))[:48]
            position = str(style.get("position", "center"))
            if not 12 <= font_size <= 96 or not re.fullmatch(r"#[0-9A-Fa-f]{6}", color):
                raise HTTPException(400, "Tamanho ou cor do texto livre inválido.")
            if not re.fullmatch(r"[A-Za-z0-9 ._-]+", font_family) or position not in ("top", "center", "bottom"):
                raise HTTPException(400, "Fonte ou posição do texto livre inválida.")
            cleaned_overlays.append({"start": round(start_at, 3), "end": round(end_at, 3),
                "text": text_value, "style": {"font_size": font_size, "color": color.upper(),
                "font_family": font_family, "position": position}})
        data["text_overlays"] = cleaned_overlays
    if "subtitles" not in payload:
        data["captions_pending_render"] = True if "text_overlays" in payload else data.get("captions_pending_render", False)
        temp_metadata = metadata_path.with_name(metadata_path.name + ".tmp")
        temp_metadata.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        temp_metadata.replace(metadata_path)
        return {"message": "Texto livre salvo. Será aplicado somente na exportação final.",
                "text_overlays": data.get("text_overlays", []), "saved": True}
    subtitles = payload.get("subtitles")
    if not isinstance(subtitles, list) or len(subtitles) > 500:
        raise HTTPException(400, "A faixa aceita até 500 blocos de legenda.")
    cleaned = []
    for index, item in enumerate(subtitles):
        text = str(item.get("text", "")).strip()
        if len(text) > 500:
            raise HTTPException(400, "Cada bloco de legenda deve ter até 500 caracteres.")
        original = data.get("subtitles", [])[index] if index < len(data.get("subtitles", [])) else {"start": 0, "end": 2, "style": {}}
        style = item.get("style", original.get("style", {}))
        if not isinstance(style, dict): raise HTTPException(400, "Estilo de legenda inválido.")
        font_size = int(style.get("font_size", 66) or 30)
        color = str(style.get("color", "#FFFFFF"))
        font_family = str(style.get("font_family", "Arial"))[:48]
        if not 12 <= font_size <= 96: raise HTTPException(400, "O tamanho da fonte deve ficar entre 12 e 96.")
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", color): raise HTTPException(400, "A cor da legenda deve estar no formato HEX.")
        if not re.fullmatch(r"[A-Za-z0-9 ._-]+", font_family): raise HTTPException(400, "Família de fonte inválida.")
        cue_start = float(item.get("start", original["start"]))
        cue_end = float(item.get("end", original["end"]))
        clip_duration = float(data["clip"]["end"]) - float(data["clip"]["start"])
        if cue_start < 0 or cue_end <= cue_start or cue_end > clip_duration:
            raise HTTPException(400, "Tempo da legenda inválido ou fora do corte.")
        cleaned.append({"start": round(cue_start, 3), "end": round(cue_end, 3), "text": text,
                        "style": {"font_size": font_size, "color": color.upper(), "font_family": font_family}})
    if payload.get("subtitles_only") is True:
        data["subtitles"] = cleaned
        data["captions_pending_render"] = True
        data["approved"] = False
        # Grava de forma atômica para evitar leitura de um JSON parcialmente escrito.
        temp_metadata = metadata_path.with_name(metadata_path.name + ".tmp")
        temp_metadata.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        temp_metadata.replace(metadata_path)
        return {"message": "Texto das legendas salvo e confirmado.", "pending_render": True,
                "saved": True, "subtitles": cleaned}
    # Toda edição é salva como metadado. Nenhuma alteração individual de
    # legenda ou ajuste de corte dispara renderização; a composição ocorre
    # exclusivamente no endpoint de exportação final.
    data["subtitles"] = cleaned
    data["captions_pending_render"] = True
    temp_metadata = metadata_path.with_name(metadata_path.name + ".tmp")
    temp_metadata.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    temp_metadata.replace(metadata_path)
    return {"message": "Edição salva. As alterações serão aplicadas na exportação final.",
            "pending_render": True, "saved": True, "subtitles": cleaned}

@app.post("/outputs/{filename}/split")
def split_output_clip(filename: str, payload: dict):
    output = get_output_file(filename)
    metadata_path = output.with_suffix(".captions.json")
    data = json.loads(metadata_path.read_text(encoding="utf-8"))
    base_clip = data.get("base_clip", data.get("clip", {}))
    source = Path(data.get("source", "")).resolve()
    if not source.is_file() or not any(source == root or root in source.parents for root in (INPUTS.resolve(),)):
        raise HTTPException(400, "Vídeo original deste corte não está disponível.")
    start, end = float(base_clip["start"]), float(base_clip["end"])
    edit_settings = data.get("edit_settings", {})
    visible_start = start + float(edit_settings.get("trim_start", 0) or 0)
    visible_end = end - float(edit_settings.get("trim_end", 0) or 0)
    split_at = float(payload.get("split_at", 0) or 0)
    absolute_split = start + split_at
    if absolute_split < visible_start + 5 or absolute_split > visible_end - 5:
        raise HTTPException(400, "O ponto de divisão precisa deixar pelo menos 5 segundos em cada parte visível.")
    job_id = str(data.get("job_id", ""))
    if not re.fullmatch(r"[a-f0-9]{12}", job_id):
        raise HTTPException(400, "Projeto inválido.")
    existing = [int(match.group(1)) for path in OUTPUT.glob(f"{job_id}_corte_*.captions.json")
                if (match := re.search(r"_corte_(\d+)\.captions\.json$", path.name))]
    next_index = max(existing, default=0) + 1
    original_subtitles = data.get("subtitles", [])
    parts = [(visible_start, absolute_split), (absolute_split, visible_end)]
    new_names = []
    for part_index, (part_start, part_end) in enumerate(parts):
        clip_number = next_index + part_index
        new_name = f"{job_id}_corte_{clip_number:02d}.mp4"
        new_path = OUTPUT / new_name
        part_clip = {**base_clip, "start": part_start, "end": part_end}
        relative_subtitles = []
        absolute_subtitles = []
        for cue in original_subtitles:
            cue_start = start + float(cue.get("start", 0))
            cue_end = start + float(cue.get("end", 0))
            if cue_start >= part_end or cue_end <= part_start:
                continue
            clipped_start, clipped_end = max(cue_start, part_start), min(cue_end, part_end)
            cue_copy = {**cue, "start": round(clipped_start - part_start, 3),
                        "end": round(clipped_end - part_start, 3)}
            relative_subtitles.append(cue_copy)
            absolute_subtitles.append({**cue_copy, "start": clipped_start, "end": clipped_end})
        render_clip(source, part_clip, new_path, data["info"], False, absolute_subtitles,
                    None, bool(data.get("face_tracking", True)), edit_settings={})
        new_metadata = {**data, "clip": part_clip, "base_clip": part_clip,
                        "subtitles": relative_subtitles, "approved": False, "deleted": False,
                        "edit_settings": {"fade_in": 0, "fade_out": 0, "trim_start": 0,
                                          "trim_end": 0, "transition_after": "cut"},
                        "captions_pending_render": True}
        new_path.with_suffix(".captions.json").write_text(
            json.dumps(new_metadata, ensure_ascii=False), encoding="utf-8")
        new_names.append(new_name)
    data["deleted"] = True
    metadata_path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    order_path = OUTPUT / f"{job_id}_order.json"
    current_order = json.loads(order_path.read_text(encoding="utf-8")) if order_path.is_file() else [
        path.name.replace(".captions.json", ".mp4")
        for path in sorted(OUTPUT.glob(f"{job_id}_corte_*.captions.json"))
        if path.name != metadata_path.name
        and path.name.replace(".captions.json", ".mp4") not in new_names
    ]
    if filename in current_order:
        at = current_order.index(filename)
        current_order[at:at + 1] = new_names
    else:
        current_order.extend(new_names)
    order_path.write_text(json.dumps(current_order), encoding="utf-8")
    return {"clips": new_names, "message": "Corte dividido em duas partes. Confirme a nova edição antes de exportar."}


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
