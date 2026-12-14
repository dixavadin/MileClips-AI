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
  const [youtubeCookiesStatus, setYoutubeCookiesStatus] = useState('Verificando autenticação opcional...');
  const [youtubeCookiesBusy, setYoutubeCookiesBusy] = useState(false);
  const [count, setCount] = useState(5);
  const [min, setMin] = useState(20);
  const [max, setMax] = useState(60);
  const [language, setLanguage] = useState('pt');
  const [captions, setCaptions] = useState(true);
  const [blurBackground, setBlurBackground] = useState(true);
  const [music, setMusic] = useState(true);
  const [job, setJob] = useState(null);
  const [previewClipIndex, setPreviewClipIndex] = useState(0);
  const [previewCandidateId, setPreviewCandidateId] = useState(null);
  const [candidatePreviewError, setCandidatePreviewError] = useState('');
  const [gptAccess, setGptAccess] = useState({ available: false, reason: 'Verificando permissões da conta ChatGPT...' });
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [downloadBusy, setDownloadBusy] = useState('');
  const [downloadMessage, setDownloadMessage] = useState('');
  const [health, setHealth] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shareConsent, setShareConsent] = useState(false);
  const [selectedCandidates, setSelectedCandidates] = useState([]);
  const [selectionInitializedJob, setSelectionInitializedJob] = useState(null);
  const [gptBusy, setGptBusy] = useState(false);
  const [gptEvaluations, setGptEvaluations] = useState([]);
  const [gptMessage, setGptMessage] = useState('');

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
    fetch(API + '/settings/youtube-cookies')
      .then((response) => response.json())
      .then((data) => setYoutubeCookiesStatus(data.configured
        ? 'Cookies do YouTube configurados neste computador.'
        : 'Cookies não configurados (opcional).'))
      .catch(() => setYoutubeCookiesStatus('Não foi possível verificar os cookies locais.'));
  }, []);

  const uploadYoutubeCookies = async (selectedFile) => {
    if (!selectedFile) return;
    setYoutubeCookiesBusy(true);
    setError('');
    setYoutubeCookiesStatus('Validando e salvando arquivo de cookies...');
    try {
      const form = new FormData();
      form.append('file', selectedFile);
      const response = await fetch(API + '/settings/youtube-cookies', { method: 'POST', body: form });
      const responseText = await response.text();
      let result = {};
      try {
        result = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(`O backend retornou uma resposta inválida (HTTP ${response.status}).`);
      }
      if (!response.ok) {
        const detail = typeof result.detail === 'string' ? result.detail : '';
        throw new Error(detail || `Falha HTTP ${response.status} ao salvar os cookies.`);
      }
      setYoutubeCookiesStatus(result.message || 'Cookies do YouTube salvos neste computador.');
    } catch (err) {
      const message = err?.message || 'Não foi possível configurar os cookies do YouTube.';
      setYoutubeCookiesStatus(`Falha ao configurar cookies: ${message}`);
      setError(message);
    } finally {
      setYoutubeCookiesBusy(false);
    }
  };

  const clearYoutubeCookies = async () => {
    setYoutubeCookiesBusy(true);
    try {
      const response = await fetch(API + '/settings/youtube-cookies', { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível remover os cookies.');
      setYoutubeCookiesStatus(result.message);
    } catch (err) {
      setError(err.message || 'Não foi possível remover os cookies.');
    } finally {
      setYoutubeCookiesBusy(false);
    }
  };

  useEffect(() => {
    const clip = job?.status === 'completed' ? job?.clips?.[previewClipIndex] : null;
    if (!clip) {
      setPreviewUrl('');
      setPreviewError('');
      return undefined;
    }
    let active = true;
    let objectUrl = '';
    setPreviewUrl('');
    setPreviewError('Carregando prévia...');
    fetch(API + (clip.url || ('/outputs/' + encodeURIComponent(clip.name))))
      .then(async (response) => {
        if (!response.ok) throw new Error('HTTP ' + response.status + ': ' + await response.text());
        const blob = await response.blob();
        if (!blob.size) throw new Error('O arquivo recebido está vazio.');
        return blob;
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) {
          setPreviewUrl(objectUrl);
          setPreviewError('');
        }
      })
      .catch((err) => {
        if (active) setPreviewError('Não foi possível carregar a prévia: ' + (err.message || 'erro desconhecido'));
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [job?.status, job?.clips, previewClipIndex]);

  useEffect(() => {
    if (!job?.id || ['completed', 'error'].includes(job.status)) return undefined;
    const timer = setInterval(() => {
      fetch(API + '/jobs/' + job.id)
        .then((response) => response.json())
        .then((value) => {
          setJob(value);
          if (value.status === 'review_required' && selectionInitializedJob !== value.id) {
            setSelectedCandidates((value.candidates || []).slice(0, Number(count)).map((item) => item.id));
            setPreviewCandidateId(value.candidates?.[0]?.id ?? null);
            setSelectionInitializedJob(value.id);
          }
        })
        .catch(() => {});
    }, 1200);
    return () => clearInterval(timer);
  }, [job?.id, job?.status, selectionInitializedJob, count]);

  const start = async () => {
    setError('');
    setBusy(true);
    setJob(null);
    setPreviewClipIndex(0);
    setPreviewCandidateId(null);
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
          face_tracking: blurBackground,
          music: music,
          language: language
        })
      });
      if (!response.ok) throw new Error(await response.text());
      setSelectionInitializedJob(null); setSelectedCandidates([]); setGptEvaluations([]); setShareConsent(false); setGptMessage('');
      setJob(await response.json());
    } catch (err) {
      setError(err.message || 'Não foi possível iniciar o processamento.');
    } finally {
      setBusy(false);
    }
  };

  const analyzeCandidatesWithChatGPT = async () => {
    if (!shareConsent || !job?.candidates?.length) return;
    setGptBusy(true); setGptMessage(''); setError('');
    try {
      const result = await window.mileclips.chatgpt.analyzeCandidates({ candidates: job.candidates, consent: shareConsent });
      setGptEvaluations(result.evaluations || []);
      setSelectedCandidates(result.recommended_ids.slice(0, Number(count)));
      setGptMessage('Sugestões recebidas. Confira a seleção antes de renderizar.');
    } catch (err) { setError(err.message || 'Não foi possível analisar os candidatos.'); }
    finally { setGptBusy(false); }
  };

  const toggleCandidate = (id) => {
    setSelectedCandidates((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : current.length < Number(count) ? [...current, id] : current);
  };

  const finalizeSelection = async () => {
    setBusy(true); setError('');
    try {
      const response = await fetch(API + '/jobs/' + job.id + '/finalize', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidate_ids: selectedCandidates })
      });
      if (!response.ok) throw new Error(await response.text());
      setJob((current) => ({ ...current, status: 'rendering', progress: 45, message: 'Renderizando os cortes selecionados' }));
    } catch (err) { setError(err.message || 'Não foi possível iniciar a renderização.'); }
    finally { setBusy(false); }
  };

  const downloadClip = async (clip) => {
    setDownloadBusy(clip.name);
    setDownloadMessage('');
    setError('');
    try {
      if (!window.mileclips?.downloadClip) throw new Error('Atualize e reinicie o aplicativo para habilitar o download seguro.');
      const result = await window.mileclips.downloadClip(clip.name);
      if (result?.canceled) return;
      setDownloadMessage('Corte salvo em: ' + result.path);
    } catch (err) {
      setError(err.message || 'Não foi possível salvar o corte.');
    } finally {
      setDownloadBusy('');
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
            <div><b>Motor local</b><small>{engineReady ? 'API, FFmpeg e FFprobe conectados' : health?.status === 'offline' ? 'Backend offline' : health?.missing?.length ? 'Falta: ' + health.missing.join(' e ') : 'Verificando dependências locais'}</small></div>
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
              <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'rgba(255,255,255,0.035)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <b style={{ fontSize: 12 }}>Autenticação opcional do YouTube</b>
                    <small style={{ display: 'block', opacity: 0.7, marginTop: 4 }}>{youtubeCookiesStatus}</small>
                  </div>
                  <label style={{ cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                    {youtubeCookiesBusy ? 'Aguarde...' : 'Selecionar cookies.txt'}
                    <input type="file" accept=".txt,text/plain" disabled={youtubeCookiesBusy}
                      style={{ display: 'block', maxWidth: 190, fontSize: 11, marginTop: 5 }}
                      onChange={(event) => { uploadYoutubeCookies(event.target.files?.[0]); event.target.value = ''; }} />
                  </label>
                  <button type="button" className="paste" disabled={youtubeCookiesBusy}
                    onClick={clearYoutubeCookies}>Remover</button>
                </div>
                <small style={{ display: 'block', opacity: 0.65, marginTop: 8 }}>
                  Arquivo Netscape cookies.txt. Ele fica salvo somente no perfil local do MileClips, fora da pasta do projeto.
                </small>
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
                <Toggle icon={<ScanFace />} title="Fundo desfocado" desc="Preenche o formato 9:16 sem cortar a imagem original" value={blurBackground} set={setBlurBackground} />
                <Toggle icon={<Music2 />} title="Trilha sonora" desc="Usa uma faixa local em assets/music" value={music} set={setMusic} />
              </div>
            </div>

            <button className="generate" disabled={busy || ['processing', 'rendering'].includes(job?.status) || !engineReady || min > max} onClick={start}>
              {busy || job?.status === 'processing' ? <Loader2 className="spin" /> : <Zap size={19} />}
              {busy || job?.status === 'processing' ? 'Processando vídeo...' : 'GERAR MEUS CORTES'}
              <span>→</span>
            </button>
            {!engineReady && <p className="apiError">{health?.status === "offline" ? "Backend local não respondeu. Feche e abra pelo atalho MileClips AI." : health?.missing?.length ? "Dependência ausente: " + health.missing.join(" e ") + ". Instale-a ou configure o PATH e reinicie o aplicativo." : "Aguardando a confirmação do backend local."}</p>}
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
                {job?.status === "completed" && job?.clips?.length > 0 ? (
                  previewUrl ? <video className="previewVideo" key={job.clips[previewClipIndex]?.name}
                    src={previewUrl} controls playsInline preload="metadata" />
                    : <div className="previewLoading">{previewError || 'Preparando prévia...'}</div>
                ) : (
                  <div className="phoneScreen">
                    <div className="playCircle"><Play fill="currentColor" /></div>
                    <div className="sampleCaption">SEU PRÓXIMO<br /><strong>VÍDEO VIRAL</strong></div>
                    <span className="reelTag">9:16 · FULL HD</span>
                  </div>
                )}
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
                  <h2>{job?.status === 'completed' ? 'Cortes prontos' : job?.status === 'review_required' ? 'Aguardando revisão' : job ? 'Processando seu vídeo' : 'Pronto para começar?'}</h2>
                  <p>{job?.message || 'Seus resultados aparecerão aqui.'}</p>
                </div>
                {job?.status === 'completed' ? <CheckCircle2 color="#42d392" /> : <Zap color="#a78bfa" />}
              </div>
              {job && <>
                <div className="progress"><span style={{ width: (job.progress || 0) + '%' }} /></div>
                <div className="progressMeta">
                  <span>{job.status === 'completed' ? 'Concluído' : job.status === 'error' ? 'Erro' : job.status === 'queued' ? 'Na fila' : job.status === 'review_required' ? 'Aguardando sua seleção' : 'Analisando e editando'}</span>
                  <b>{job.progress || 0}%</b>
                </div>
              </>}
              {job?.status === 'review_required' && (
                <div className="reviewBox">
                  <div className="reviewHeader"><b>Revise os candidatos</b><small>{selectedCandidates.length}/{count} selecionados</small></div>
                  <p className="reviewIntro">Assista a cada trecho antes de selecioná-lo. Os pontos de entrada e saída são ajustados para respeitar pausas e finais de frase sempre que a transcrição permitir.</p>
                  {job.candidates?.length > 0 && (() => {
                    const candidate = job.candidates.find((item) => item.id === previewCandidateId) || job.candidates[0];
                    return <div className="candidatePreview">
                      <div className="candidatePreviewHeading"><b>Prévia do trecho {candidate.id + 1}</b><span>{candidate.start}s – {candidate.end}s</span></div>
                      <video key={job.id + '-' + candidate.id} className="candidatePreviewVideo"
                        src={API + '/jobs/' + encodeURIComponent(job.id) + '/candidates/' + candidate.id + '/preview'}
                        controls playsInline preload="metadata"
                        onLoadStart={() => setCandidatePreviewError('')}
                        onError={() => setCandidatePreviewError('Não foi possível carregar a prévia deste trecho. Verifique o backend e o FFmpeg.')} />
                      {candidatePreviewError
                        ? <small className="error">{candidatePreviewError}</small>
                        : <small>Prévia do trecho selecionado, com áudio original.</small>}
                    </div>;
                  })()}
                  {job.candidates?.map((candidate) => {
                    const evaluation = gptEvaluations.find((item) => item.id === candidate.id);
                    return (
                      <div className="candidateRow" key={candidate.id}>
                        <input aria-label={'Selecionar trecho ' + (candidate.id + 1)} type="checkbox" checked={selectedCandidates.includes(candidate.id)} onChange={() => toggleCandidate(candidate.id)} />
                        <button type="button" className="candidatePlay" onClick={() => setPreviewCandidateId(candidate.id)} title="Pré-visualizar este trecho"><Play size={14} fill="currentColor" /></button>
                        <span className="candidateText">
                          <b>{evaluation?.title || ('Trecho ' + (candidate.id + 1))}</b>
                          <small>{candidate.start}s – {candidate.end}s · {candidate.duration}s · {evaluation?.reason || candidate.text || 'Sem transcrição disponível'}</small>
                        </span>
                        <span className="candidateScore">{evaluation?.score ?? candidate.score}</span>
                      </div>
                    );
                  })}
                  <label className="consentRow">
                    <input type="checkbox" checked={shareConsent} onChange={(event) => setShareConsent(event.target.checked)} />
                    <span>Autorizo enviar os textos dos candidatos e seus timestamps à OpenAI para análise pelo ChatGPT. O vídeo original permanece local.</span>
                  </label>
                  <button className="secondaryAction" disabled={!shareConsent || !job.transcript_available || !gptAccess.available || gptBusy || !window.mileclips?.chatgpt}
                    onClick={analyzeCandidatesWithChatGPT}>{gptBusy ? 'Analisando...' : 'Classificar com ChatGPT'}</button>
                  {!gptAccess.available && <p className="gptUnavailable">{gptAccess.reason}</p>}
                  {!job.transcript_available && <p className="gptUnavailable">A transcrição local não foi obtida. Sem texto reconhecido, não há conteúdo para classificar.</p>}
                  {gptMessage && <p className="chatNotice">{gptMessage}</p>}
                  <button className="generate reviewGenerate" disabled={busy || selectedCandidates.length === 0}
                    onClick={finalizeSelection}>GERAR {selectedCandidates.length} CORTES SELECIONADOS →</button>
                </div>
              )}
              {job?.error && <p className="error">{job.error}</p>}
              {downloadMessage && <p className="chatNotice">{downloadMessage}</p>}
              {job?.clips?.length > 0 && <div className="clipList">
                {job.clips.map((clip, index) => <div className="clip" key={clip.name}>
                  <button className="clipIcon previewClipButton" title="Reproduzir na prévia" onClick={() => setPreviewClipIndex(index)}><Play size={16} fill="currentColor" /></button>
                  <div className="clipInfo"><b>Corte {String(index + 1).padStart(2, '0')}</b>
                    <small>{clip.duration}s · {clip.start}s – {clip.end}s</small></div>
                  <div className="score"><Zap size={13} />{clip.viral_score}</div>
                  <button className="downloadClip" type="button" title="Baixar corte" disabled={downloadBusy === clip.name}
                    onClick={() => downloadClip(clip)}>{downloadBusy === clip.name ? <Loader2 className="spin" size={16} /> : <Download size={16} />}</button>
                </div>)}
              </div>}
            </div>

            <ChatGPTPanel onAvailabilityChange={setGptAccess} />
            <div className="tip">
              <div className="tipIcon"><Sparkles size={18} /></div>
              <div>
                <b>ChatGPT: análise opcional dos candidatos</b>
                <p>O vídeo e a renderização permanecem locais. A análise textual só é enviada à OpenAI quando você autoriza na etapa de revisão.</p>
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
