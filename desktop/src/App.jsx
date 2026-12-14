import React, { useEffect, useState } from 'react';
import ChatGPTPanel from './ChatGPTPanel.jsx';
import {
  Scissors, Video, Subtitles, ScanFace, Music2, Zap, FolderOpen, Play,
  CheckCircle2, AlertCircle, Loader2, Download, Clapperboard, Settings2,
  MonitorPlay, Link as LinkIcon, Sparkles
} from 'lucide-react';

const API = 'http://127.0.0.1:8765';

export default function App() {
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  const [count, setCount] = useState(5);
  const [min, setMin] = useState(20);
  const [max, setMax] = useState(60);
  const [language, setLanguage] = useState('pt');
  const [captions, setCaptions] = useState(true);
  const [face, setFace] = useState(true);
  const [music, setMusic] = useState(true);
  const [job, setJob] = useState(null);
  const [health, setHealth] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(API + '/health')
      .then((response) => {
        if (!response.ok) throw new Error('Backend indisponível');
        return response.json();
      })
      .then((data) => { if (active) setHealth(data); })
      .catch(() => { if (active) setHealth({ status: 'offline' }); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!job?.id || ['completed', 'error'].includes(job.status)) return undefined;
    const timer = setInterval(() => {
      fetch(API + '/jobs/' + job.id)
        .then((response) => response.json())
        .then(setJob)
        .catch(() => {});
    }, 1200);
    return () => clearInterval(timer);
  }, [job?.id, job?.status]);

  const start = async () => {
    setError('');
    setBusy(true);
    setJob(null);
    try {
      let fileName = null;
      if (file) {
        const form = new FormData();
        form.append('file', file);
        const upload = await fetch(API + '/upload', { method: 'POST', body: form });
        if (!upload.ok) throw new Error(await upload.text());
        fileName = (await upload.json()).file_name;
      } else if (!url.trim()) {
        throw new Error('Cole uma URL ou selecione um vídeo.');
      }

      const response = await fetch(API + '/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: fileName ? null : url.trim(),
          file_name: fileName,
          clips: Number(count),
          min_seconds: Number(min),
          max_seconds: Number(max),
          captions: captions,
          face_tracking: face,
          music: music,
          language: language
        })
      });
      if (!response.ok) throw new Error(await response.text());
      setJob(await response.json());
    } catch (err) {
      setError(err.message || 'Não foi possível iniciar o processamento.');
    } finally {
      setBusy(false);
    }
  };

  const copyPath = async (path) => {
    try {
      await navigator.clipboard.writeText(path);
    } catch {
      setError('Não foi possível copiar o caminho do arquivo.');
    }
  };

  const engineReady = health?.status === 'ok' && health?.ffmpeg && health?.ffprobe;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandIcon"><Scissors size={23} /></div>
          <div><b>MileClips</b><small>AI STUDIO</small></div>
        </div>
        <div className="nav active"><Clapperboard size={18} /> Novo projeto</div>
        <div className="nav"><Video size={18} /> Meus cortes</div>
        <div className="nav"><Settings2 size={18} /> Configurações</div>
        <div className="sideBottom">
          <div className="local">
            <span className="dot" />
            <div><b>Motor local</b><small>{engineReady ? 'API e FFmpeg conectados' : 'Verifique o backend e FFmpeg'}</small></div>
          </div>
          <small className="version">MILECLIPS AI · v0.1.0</small>
        </div>
      </aside>

      <main>
        <header>
          <div>
            <span className="eyebrow">ESTÚDIO DE CRIAÇÃO</span>
            <h1>Transforme vídeos em cortes.</h1>
            <p>Encontre os melhores momentos e automatize a edição.</p>
          </div>
          <div className="localBadge"><span className="dot" /> PROCESSAMENTO LOCAL</div>
        </header>

        <div className="content">
          <section className="left">
            <div className="panel source">
              <div className="panelTitle">
                <span className="step">01</span>
                <div><h2>Adicionar vídeo</h2><p>Use uma URL autorizada ou um arquivo do computador.</p></div>
              </div>
              <label className="fieldLabel">URL DO YOUTUBE</label>
              <div className="urlInput">
                <LinkIcon size={18} />
                <input
                  value={url}
                  onChange={(event) => { setUrl(event.target.value); if (event.target.value) setFile(null); }}
                  placeholder="https://www.youtube.com/watch?v=..."
                />
                <button className="paste" onClick={async () => {
                  try { setUrl(await navigator.clipboard.readText()); setFile(null); } catch {}
                }}>Colar</button>
              </div>
              <div className="or"><span />OU<span /></div>
              <label className="fileDrop">
                <input type="file" accept="video/*" onChange={(event) => {
                  setFile(event.target.files?.[0] || null);
                  setUrl('');
                }} />
                <FolderOpen size={22} />
                <b>{file ? file.name : 'Selecionar vídeo do computador'}</b>
                <small>{file ? (file.size / 1024 / 1024).toFixed(1) + ' MB' : 'MP4, MOV, MKV ou WEBM'}</small>
              </label>
              <div className="notice"><AlertCircle size={15} /> Use vídeos próprios ou que você tenha autorização para baixar e editar.</div>
            </div>

            <div className="panel">
              <div className="panelTitle">
                <span className="step">02</span>
                <div><h2>Configurar cortes</h2><p>Defina a quantidade e a duração dos vídeos.</p></div>
              </div>
              <div className="twoFields">
                <label><span className="fieldLabel">QUANTIDADE DE CORTES</span>
                  <select value={count} onChange={(event) => setCount(Number(event.target.value))}>
                    {[3, 5, 8, 10, 15, 20].map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label><span className="fieldLabel">IDIOMA</span>
                  <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                    <option value="pt">Português</option><option value="en">Inglês</option>
                    <option value="es">Espanhol</option><option value="auto">Automático</option>
                  </select>
                </label>
                <label><span className="fieldLabel">DURAÇÃO MÍNIMA</span>
                  <select value={min} onChange={(event) => setMin(Number(event.target.value))}>
                    {[10, 15, 20, 30, 45].map((value) => <option key={value} value={value}>{value} segundos</option>)}
                  </select>
                </label>
                <label><span className="fieldLabel">DURAÇÃO MÁXIMA</span>
                  <select value={max} onChange={(event) => setMax(Number(event.target.value))}>
                    {[30, 45, 60, 90, 120, 180].map((value) => <option key={value} value={value}>{value} segundos</option>)}
                  </select>
                </label>
              </div>
            </div>

            <div className="panel">
              <div className="panelTitle">
                <span className="step">03</span>
                <div><h2>Estilo de edição</h2><p>Escolha os recursos automáticos.</p></div>
              </div>
              <div className="toggles">
                <Toggle icon={<Subtitles />} title="Legendas inteligentes" desc="Transcrição e legendas sincronizadas" value={captions} set={setCaptions} />
                <Toggle icon={<ScanFace />} title="Enquadramento facial" desc="Detecta o rosto e ajusta o vídeo vertical" value={face} set={setFace} />
                <Toggle icon={<Music2 />} title="Trilha sonora" desc="Usa uma faixa local em assets/music" value={music} set={setMusic} />
              </div>
            </div>

            <button className="generate" disabled={busy || job?.status === 'processing' || !engineReady || min > max} onClick={start}>
              {busy || job?.status === 'processing' ? <Loader2 className="spin" /> : <Zap size={19} />}
              {busy || job?.status === 'processing' ? 'Processando vídeo...' : 'GERAR MEUS CORTES'}
              <span>→</span>
            </button>
            {!engineReady && <p className="apiError">Inicie o backend local e confirme que FFmpeg/FFprobe estão no PATH.</p>}
            {error && <p className="error">{error}</p>}
            {min > max && <p className="error">A duração mínima não pode ser maior que a máxima.</p>}
          </section>

          <section className="right">
            <div className="preview panel">
              <div className="previewHead">
                <div><span className="fieldLabel">PRÉVIA DO PROJETO</span><h2>Seu conteúdo, em formato vertical.</h2></div>
                <MonitorPlay size={22} />
              </div>
              <div className="phone">
                <div className="phoneScreen">
                  <div className="playCircle"><Play fill="currentColor" /></div>
                  <div className="sampleCaption">SEU PRÓXIMO<br /><strong>VÍDEO VIRAL</strong></div>
                  <span className="reelTag">9:16 · FULL HD</span>
                </div>
              </div>
              <div className="previewStats">
                <div><b>1080 × 1920</b><small>Resolução</small></div>
                <div><b>MP4</b><small>Formato</small></div>
                <div><b>H.264</b><small>Codec</small></div>
              </div>
            </div>

            <div className="panel progressPanel">
              <div className="panelTitle">
                <div>
                  <h2>{job?.status === 'completed' ? 'Cortes prontos' : job ? 'Processando seu vídeo' : 'Pronto para começar?'}</h2>
                  <p>{job?.message || 'Seus resultados aparecerão aqui.'}</p>
                </div>
                {job?.status === 'completed' ? <CheckCircle2 color="#42d392" /> : <Zap color="#a78bfa" />}
              </div>
              {job && <>
                <div className="progress"><span style={{ width: (job.progress || 0) + '%' }} /></div>
                <div className="progressMeta">
                  <span>{job.status === 'completed' ? 'Concluído' : job.status === 'error' ? 'Erro' : job.status === 'queued' ? 'Na fila' : 'Analisando e editando'}</span>
                  <b>{job.progress || 0}%</b>
                </div>
              </>}
              {job?.error && <p className="error">{job.error}</p>}
              {job?.clips?.length > 0 && <div className="clipList">
                {job.clips.map((clip, index) => <div className="clip" key={clip.name}>
                  <div className="clipIcon"><Video size={18} /></div>
                  <div className="clipInfo"><b>Corte {String(index + 1).padStart(2, '0')}</b>
                    <small>{clip.duration}s · {clip.start}s – {clip.end}s</small></div>
                  <div className="score"><Zap size={13} />{clip.viral_score}</div>
                  <button title="Copiar caminho do arquivo" onClick={() => copyPath(clip.path)}><Download size={16} /></button>
                </div>)}
              </div>}
            </div>

            <ChatGPTPanel />
            <div className="tip">
              <div className="tipIcon"><Sparkles size={18} /></div>
              <div>
                <b>ChatGPT: integração em desenvolvimento</b>
                <p>O pipeline local continua independente. A conexão oficial será opcional e só enviará transcrições para análise após seu consentimento.</p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function Toggle({ icon, title, desc, value, set }) {
  return (
    <div className="toggle">
      <div className="toggleIcon">{icon}</div>
      <div className="toggleText"><b>{title}</b><small>{desc}</small></div>
      <button className={'switch ' + (value ? 'on' : '')} onClick={() => set(!value)} aria-label={title}><i /></button>
    </div>
  );
}
