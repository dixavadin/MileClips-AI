import React, { useEffect, useRef, useState } from 'react';
import ChatGPTPanel from './ChatGPTPanel.jsx';
import {
  Scissors, Video, Subtitles, ScanFace, Music2, Zap, FolderOpen, Play,
  CheckCircle2, AlertCircle, Loader2, Download, Clapperboard, Settings2,
  MonitorPlay, Link as LinkIcon, Sparkles, ArrowUp, ArrowDown, Plus, MousePointer2, Undo2, Redo2, Scissors as SplitIcon, Trash2, Lock, Eye, EyeOff, Volume2, VolumeX, Magnet, ZoomIn, ZoomOut, Pencil
} from 'lucide-react';

const API = 'http://127.0.0.1:8765';

export default function App() {
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  const [youtubeCookiesStatus, setYoutubeCookiesStatus] = useState('Verificando autenticação opcional...');
  const [youtubeCookiesBusy, setYoutubeCookiesBusy] = useState(false);
  const [count, setCount] = useState(5);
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
  const [captionDrafts, setCaptionDrafts] = useState([]);
  const [captionBusy, setCaptionBusy] = useState(false);
  const [captionStatus, setCaptionStatus] = useState('');
  const [captionModalOpen, setCaptionModalOpen] = useState(false);
  const [captionIndex, setCaptionIndex] = useState(0);
  const previewVideoRef = useRef(null);
  const [playheadTime, setPlayheadTime] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [timelineTool, setTimelineTool] = useState('select');
  const [timelineZoom, setTimelineZoom] = useState(100);
  const [timelineSnap, setTimelineSnap] = useState(true);
  const [timelineTrackLocked, setTimelineTrackLocked] = useState(false);
  const [timelineTrackVisible, setTimelineTrackVisible] = useState(true);
  const [timelineAudioEnabled, setTimelineAudioEnabled] = useState(true);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [clipStates, setClipStates] = useState({});
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(0);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [copiedEditSettings, setCopiedEditSettings] = useState(null);
  const [aiEditInstruction, setAiEditInstruction] = useState('');
  const [aiEditBusy, setAiEditBusy] = useState(false);
  const [clipActionBusy, setClipActionBusy] = useState(false);
  const [transitionOptions, setTransitionOptions] = useState([]);
  const [selectedTransition, setSelectedTransition] = useState('cut');
  const [introFile, setIntroFile] = useState(null);
  const [creditsFile, setCreditsFile] = useState(null);
  const [finalStatus, setFinalStatus] = useState({ status: 'not_started' });
  const [finalBusy, setFinalBusy] = useState(false);
  const [savedProjects, setSavedProjects] = useState([]);
  const [projectToLoad, setProjectToLoad] = useState('');
  const [projectsBusy, setProjectsBusy] = useState(false);
  const [health, setHealth] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shareConsent, setShareConsent] = useState(false);
  const [selectedCandidates, setSelectedCandidates] = useState([]);
  const [selectionInitializedJob, setSelectionInitializedJob] = useState(null);
  const [gptBusy, setGptBusy] = useState(false);
  const [gptEvaluations, setGptEvaluations] = useState([]);
  const [gptMessage, setGptMessage] = useState('');
  const autoSelectionJob = useRef(null);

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
  }, [job?.status, job?.clips, previewClipIndex, previewVersion]);

  useEffect(() => {
    const clip = job?.status === 'completed' ? job?.clips?.[previewClipIndex] : null;
    if (!clip?.name) { setCaptionDrafts([]); setCaptionStatus(''); return undefined; }
    let active = true;
    setCaptionStatus('Carregando legendas...');
    fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions')
      .then(async (response) => { if (!response.ok) throw new Error(await response.text()); return response.json(); })
      .then((data) => { if (active) { setCaptionDrafts(data.subtitles || []); setClipStates((current) => ({ ...current, [clip.name]: { approved: !!data.approved, deleted: !!data.deleted, edit_settings: data.edit_settings || {} } })); setFadeIn(Number(data.edit_settings?.fade_in || 0)); setFadeOut(Number(data.edit_settings?.fade_out || 0)); setTrimStart(Number(data.edit_settings?.trim_start || 0)); setTrimEnd(Number(data.edit_settings?.trim_end || 0)); setCaptionStatus('Edite os textos e salve para atualizar o vídeo.'); } })
      .catch((err) => { if (active) { setCaptionDrafts([]); setCaptionStatus('Não foi possível carregar as legendas: ' + err.message); } });
    return () => { active = false; };
  }, [job?.status, job?.clips, previewClipIndex]);

  useEffect(() => {
    if (job?.status !== 'completed' || !job?.clips?.length) return;
    let active = true;
    Promise.all(job.clips.map(async (clip) => {
      try {
        const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions');
        if (!response.ok) return null;
        const data = await response.json();
        return [clip.name, { approved: !!data.approved, deleted: !!data.deleted, edit_settings: data.edit_settings || {} }];
      } catch { return null; }
    })).then((entries) => {
      if (active) setClipStates((current) => ({ ...current, ...Object.fromEntries(entries.filter(Boolean)) }));
    });
    return () => { active = false; };
  }, [job?.status, job?.clips]);

  const refreshSavedProjects = async () => {
    try {
      const response = await fetch(API + '/projects');
      const data = await response.json();
      if (response.ok) {
        setSavedProjects(data.projects || []);
        if (!projectToLoad && data.projects?.length) setProjectToLoad(data.projects[0].id);
      }
    } catch {}
  };

  useEffect(() => { refreshSavedProjects(); }, []);

  const moveClip = async (clipIndex, direction) => {
    if (!job?.id) return;
    const next = [...job.clips];
    const target = clipIndex + direction;
    if (target < 0 || target >= next.length) return;
    [next[clipIndex], next[target]] = [next[target], next[clipIndex]];
    setJob((current) => ({ ...current, clips: next }));
    try {
      const response = await fetch(API + '/projects/' + job.id + '/order', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clips: next.map((item) => item.name) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Não foi possível salvar a ordem.');
      setDownloadMessage('Ordem da linha do tempo atualizada.');
    } catch (err) {
      setError(err.message);
      setJob((current) => ({ ...current, clips: job.clips }));
    }
  };

  const reopenSavedProject = async () => {
    if (!projectToLoad) return;
    setProjectsBusy(true); setError('');
    try {
      const response = await fetch(API + '/projects/' + projectToLoad);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Não foi possível abrir o projeto.');
      setJob(data); setPreviewClipIndex(0); setPreviewCandidateId(null);
      setClipStates({});
      setFinalStatus(data.final_status || { status: 'not_started' });
      setSelectionInitializedJob(null); setSelectedCandidates([]); setGptEvaluations([]);
      setCaptionStatus('Projeto carregado do armazenamento local.');
    } catch (err) { setError(err.message); }
    finally { setProjectsBusy(false); }
  };

  useEffect(() => {
    if (!job?.id || job?.status !== 'completed') return;
    fetch(API + '/projects/' + job.id + '/transitions').then((r) => r.json())
      .then((data) => setTransitionOptions(data.transitions || [])).catch(() => setTransitionOptions([]));
    fetch(API + '/projects/' + job.id + '/status').then((r) => r.json())
      .then(setFinalStatus).catch(() => setFinalStatus({ status: 'not_started' }));
  }, [job?.id, job?.status]);

  useEffect(() => {
    if (!job?.id || finalStatus.status !== 'rendering') return undefined;
    const timer = setInterval(() => {
      fetch(API + '/projects/' + job.id + '/status').then((r) => r.json()).then(setFinalStatus).catch(() => {});
    }, 1500);
    return () => clearInterval(timer);
  }, [job?.id, finalStatus.status]);

  const uploadProjectAsset = async (kind, selectedFile) => {
    if (!job?.id || !selectedFile) return;
    const form = new FormData(); form.append('file', selectedFile);
    const response = await fetch(API + '/projects/' + job.id + '/assets/' + kind, { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || 'Falha ao enviar recurso.');
    setDownloadMessage((kind === 'intro' ? 'Intro' : 'Créditos') + ' salvo no projeto.');
  };

  const renderFinalProject = async () => {
    if (!job?.id) return;
    setFinalBusy(true); setFinalStatus({ status: 'rendering', message: 'Preparando montagem final...' });
    try {
      for (const [kind, selectedFile] of [['intro', introFile], ['credits', creditsFile]]) {
        if (selectedFile) await uploadProjectAsset(kind, selectedFile);
      }
      const response = await fetch(API + '/projects/' + job.id + '/render', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transition: selectedTransition })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Não foi possível iniciar a exportação.');
      setFinalStatus({ status: 'rendering', message: data.message });
    } catch (err) {
      setFinalStatus({ status: 'error', error: err.message });
    } finally { setFinalBusy(false); }
  };

  const downloadFinalProject = async () => {
    if (!job?.id) return;
    try {
      const response = await fetch(API + '/projects/' + job.id + '/download');
      if (!response.ok) throw new Error('Não foi possível baixar o vídeo final.');
      const blob = await response.blob(), url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url;
      anchor.download = job.id + '_video_final.mp4'; anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) { setError(err.message); }
  };

  const cleanupProject = async () => {
    if (!job?.id || !window.confirm('A exportação final foi concluída. Deseja apagar os originais e arquivos intermediários deste projeto? O vídeo final será preservado.')) return;
    try {
      const response = await fetch(API + '/projects/' + job.id + '/cleanup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Limpeza não autorizada.');
      setFinalStatus((current) => ({ ...current, cleanupMessage: data.message }));
    } catch (err) { setError(err.message); }
  };

  const saveClipState = async (patch) => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name) return;
    setClipActionBusy(true);
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível salvar o corte.');
      setClipStates((current) => ({ ...current, [clip.name]: { ...(current[clip.name] || {}), ...patch } }));
      setCaptionStatus(result.message || 'Alterações salvas.');
    } catch (err) { setCaptionStatus(err.message || 'Falha ao salvar.'); }
    finally { setClipActionBusy(false); }
  };

  const requestAiClipEdit = async () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name || !aiEditInstruction.trim()) return;
    if (!gptAccess.available || !window.mileclips?.chatgpt?.editClip) {
      setCaptionStatus('Conecte uma conta ChatGPT com permissão de uso e atualize o aplicativo.');
      return;
    }
    setAiEditBusy(true); setCaptionStatus('O ChatGPT está interpretando seu pedido...');
    try {
      const result = await window.mileclips.chatgpt.editClip({
        instruction: aiEditInstruction, duration: Number(clip.duration),
        subtitles: captionDrafts, consent: true
      });
      const settings = result.edit_settings || {};
      setFadeIn(settings.fade_in || 0); setFadeOut(settings.fade_out || 0);
      setTrimStart(settings.trim_start || 0); setTrimEnd(settings.trim_end || 0);
      if (result.subtitle_changes?.length) {
        setCaptionDrafts((current) => current.map((item, index) => {
          const change = result.subtitle_changes.find((entry) => entry.index === index);
          return change ? { ...item, text: change.text } : item;
        }));
      }
      setCaptionStatus('Plano sugerido: ' + (result.explanation || 'Revise os ajustes e clique em Salvar legendas e edição.'));
    } catch (err) { setCaptionStatus(err.message || 'Não foi possível interpretar o pedido.'); }
    finally { setAiEditBusy(false); }
  };

  const seekPreview = (event) => {
    const video = previewVideoRef.current;
    if (!video) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const duration = Number(video.duration || job?.clips?.[previewClipIndex]?.duration || 0);
    if (duration > 0) { video.currentTime = ratio * duration; setPlayheadTime(video.currentTime); }
  };

  const togglePreviewPlayback = async () => {
    const video = previewVideoRef.current;
    if (!video) return;
    if (video.paused) { try { await video.play(); setVideoPlaying(true); } catch {} }
    else { video.pause(); setVideoPlaying(false); }
  };

  const saveClipEdits = async () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name) return;
    setCaptionBusy(true); setCaptionStatus('Salvando edição e renderizando o corte...');
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subtitles: captionDrafts, edit_settings: { fade_in: Number(fadeIn), fade_out: Number(fadeOut), trim_start: Number(trimStart), trim_end: Number(trimEnd) } })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível aplicar as edições.');
      setCaptionStatus(result.message || 'Corte atualizado.');
      setPreviewUrl('');
      setPreviewVersion((version) => version + 1);
    } catch (err) { setCaptionStatus(err.message || 'Falha ao editar o corte.'); }
    finally { setCaptionBusy(false); }
  };

  const saveCaptionCorrections = async () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name) return;
    setCaptionBusy(true); setCaptionStatus('Aplicando correções e renderizando novamente...');
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subtitles: captionDrafts })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível salvar as legendas.');
      setCaptionStatus(result.message || 'Legendas atualizadas.');
      setPreviewUrl('');
      setPreviewVersion((version) => version + 1);
    } catch (err) { setCaptionStatus(err.message || 'Falha ao corrigir as legendas.'); }
    finally { setCaptionBusy(false); }
  };
  useEffect(() => {
    if (!job?.id || ['completed', 'error'].includes(job.status)) return undefined;
    const timer = setInterval(() => {
      fetch(API + '/jobs/' + job.id)
        .then((response) => response.json())
        .then((value) => {
          setJob(value);
        })
        .catch(() => {});
    }, 1200);
    return () => clearInterval(timer);
  }, [job?.id, job?.status]);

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

  useEffect(() => {
    if (job?.status !== 'review_required' || !job?.id) return;
    if (autoSelectionJob.current === job.id) return;
    if (!gptAccess.available || !window.mileclips?.chatgpt) return;

    autoSelectionJob.current = job.id;
    let active = true;
    (async () => {
      setGptBusy(true);
      setGptMessage('ChatGPT está avaliando os melhores momentos automaticamente...');
      setError('');
      try {
        const transcriptResponse = await fetch(API + '/jobs/' + job.id + '/transcript');
        if (!transcriptResponse.ok) throw new Error(await transcriptResponse.text());
        const transcriptData = await transcriptResponse.json();
        const result = await window.mileclips.chatgpt.analyzeTranscript({
          transcript: transcriptData.transcript || [],
          requestedCount: Number(count),
          consent: true
        });
        if (!active) return;
        const clips = result.clips || [];
        if (clips.length !== Number(count)) {
          throw new Error('O ChatGPT encontrou ' + clips.length + ' assuntos completos, mas você solicitou ' + count + '. Não vamos fragmentar assuntos apenas para preencher a quantidade.');
        }
        setGptMessage('Assuntos identificados. Iniciando a renderização dos cortes com duração definida pela IA...');
        const response = await fetch(API + '/jobs/' + job.id + '/finalize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clips })
        });
        if (!response.ok) throw new Error(await response.text());
        if (active) setJob((current) => ({ ...current, status: 'rendering', progress: 45, message: 'ChatGPT delimitou os assuntos completos. Renderizando cortes...' }));
      } catch (err) {
        autoSelectionJob.current = null;
        if (active) setError(err.message || 'Não foi possível selecionar os melhores cortes com o ChatGPT.');
      } finally {
        if (active) setGptBusy(false);
      }
    })();
    return () => { active = false; };
  }, [job?.id, job?.status, gptAccess.available, count]);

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
            <div className="panel" style={{ marginBottom: 16 }}>
              <div className="panelTitle">
                <span className="step"><FolderOpen size={17} /></span>
                <div><h2>Projetos salvos</h2><p>Reabra projetos e continue a edição neste computador.</p></div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <select value={projectToLoad} onChange={(e) => setProjectToLoad(e.target.value)} style={{ flex: 1, minWidth: 180 }}>
                  <option value="">Selecione um projeto...</option>
                  {savedProjects.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.clips} cortes{item.final_ready ? ' · final exportado' : ''}</option>)}
                </select>
                <button type="button" className="primaryButton" disabled={!projectToLoad || projectsBusy} onClick={reopenSavedProject}>
                  {projectsBusy ? <Loader2 className="spin" size={15} /> : <FolderOpen size={15} />} Abrir projeto
                </button>
                <button type="button" className="paste" onClick={refreshSavedProjects}>Atualizar</button>
              </div>
            </div>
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
                <div><h2>Configurar cortes</h2><p>Defina quantos assuntos completos a IA deve encontrar. A duração será decidida pelo ChatGPT.</p></div>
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

            <button className="generate" disabled={busy || ['processing', 'rendering'].includes(job?.status) || !engineReady} onClick={start}>
              {busy || job?.status === 'processing' ? <Loader2 className="spin" /> : <Zap size={19} />}
              {busy || job?.status === 'processing' ? 'Processando vídeo...' : 'GERAR MEUS CORTES'}
              <span>→</span>
            </button>
            {!engineReady && <p className="apiError">{health?.status === "offline" ? "Backend local não respondeu. Feche e abra pelo atalho MileClips AI." : health?.missing?.length ? "Dependência ausente: " + health.missing.join(" e ") + ". Instale-a ou configure o PATH e reinicie o aplicativo." : "Aguardando a confirmação do backend local."}</p>}
            {error && <p className="error">{error}</p>}
          </section>

          <section className="right">
            <div className="preview panel">
              <div className="previewHead">
                <div><span className="fieldLabel">PRÉVIA DO PROJETO</span><h2>Seu conteúdo, em formato vertical.</h2></div>
                <MonitorPlay size={22} />
              </div>
              <div className="phone">
                {job?.status === "completed" && job?.clips?.length > 0 ? (
                  previewUrl ? <video ref={previewVideoRef} className="previewVideo" key={job.clips[previewClipIndex]?.name}
                    src={previewUrl} controls playsInline preload="metadata" onTimeUpdate={(event) => setPlayheadTime(event.currentTarget.currentTime)} onPlay={() => setVideoPlaying(true)} onPause={() => setVideoPlaying(false)} onLoadedMetadata={(event) => setPlayheadTime(event.currentTarget.currentTime)} />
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


              {job?.clips?.length > 0 && (() => {
                const timelineClips = job.clips.map((clip,index)=>({clip,index,duration:Math.max(0.1,Number(clip.duration||0))})).filter(item=>!clipStates[item.clip.name]?.deleted);
                const totalDuration = timelineClips.reduce((sum,item)=>sum+item.duration,0) || 0.1;
                let offset = 0;
                const segments = timelineClips.map(item=>{const segment={...item,offset};offset+=item.duration;return segment;});
                const activeSegment = segments.find(item=>item.index===previewClipIndex);
                const duration = Math.max(0.1,Number(job.clips[previewClipIndex]?.duration||0));
                const safeTime = Math.min(duration,Math.max(0,playheadTime));
                const globalTime = (activeSegment?.offset||0)+safeTime;
                const playPercent = (globalTime/totalDuration)*100;
                return <section className="capcutTimeline">
                  <div className="timelineToolbar">
                    <div className="timelineToolGroup">
                      <button type="button" title="Adicionar legenda" onClick={()=>{setCaptionIndex(0);setCaptionModalOpen(true);}}><Plus size={17}/></button>
                      <span className="toolDivider"/>
                      <button type="button" className={timelineTool==='select'?'toolActive':''} title="Ferramenta de seleção" onClick={()=>setTimelineTool('select')}><MousePointer2 size={16}/></button>
                      <button type="button" className={timelineTool==='split'?'toolActive':''} title="Ferramenta de corte (seleciona o trecho)" onClick={()=>setTimelineTool('split')}><SplitIcon size={16}/></button>
                      <span className="toolDivider"/>
                      <button type="button" title="Desfazer ajustes do corte" onClick={()=>{setTrimStart(0);setTrimEnd(0);setFadeIn(0);setFadeOut(0);}}><Undo2 size={16}/></button>
                      <button type="button" title="Refazer usando ajustes copiados" disabled={!copiedEditSettings} onClick={()=>{setTrimStart(copiedEditSettings.trim_start);setTrimEnd(copiedEditSettings.trim_end);setFadeIn(copiedEditSettings.fade_in);setFadeOut(copiedEditSettings.fade_out);}}><Redo2 size={16}/></button>
                      <button type="button" title="Excluir corte selecionado" onClick={()=>{if(window.confirm('Excluir este corte do projeto? O arquivo original será preservado até a limpeza confirmada.'))saveClipState({deleted:true});}}><Trash2 size={16}/></button>
                    </div>
                    <div className="timelineZoom"><button type="button" title="Diminuir zoom" onClick={()=>setTimelineZoom(v=>Math.max(60,v-10))}><ZoomOut size={14}/></button><input aria-label="Zoom da timeline" type="range" min="60" max="180" step="10" value={timelineZoom} onChange={e=>setTimelineZoom(Number(e.target.value))}/><button type="button" title="Aumentar zoom" onClick={()=>setTimelineZoom(v=>Math.min(180,v+10))}><ZoomIn size={14}/></button><button type="button" className={timelineSnap?'toolActive':''} title="Encaixe magnético" onClick={()=>setTimelineSnap(v=>!v)}><Magnet size={15}/></button></div>
                  </div>
                  <div className="timelineTopbar">
                    <div><b><Scissors size={15}/> Linha do tempo</b><small>{segments.length} cortes · {totalDuration.toFixed(1)}s de projeto</small></div>
                    <div className="timelineTransport"><span>{safeTime.toFixed(1)}s / {duration.toFixed(1)}s</span><button type="button" onClick={togglePreviewPlayback} disabled={!previewUrl}>{videoPlaying ? 'Ⅱ' : '▶'}</button></div>
                  </div>
                  <div className="timelineViewport" style={{'--timeline-zoom':timelineZoom/100}}>
                    <div className="timelineRuler"><span>00:00</span><span>{(totalDuration*.25).toFixed(1)}s</span><span>{(totalDuration*.5).toFixed(1)}s</span><span>{(totalDuration*.75).toFixed(1)}s</span><span>{totalDuration.toFixed(1)}s</span></div>
                    <div className="timelineTrackRow">
                      <div className="trackLabel"><div className="trackIcons"><button type="button" title={timelineTrackLocked?'Desbloquear faixa':'Bloquear faixa'} onClick={()=>setTimelineTrackLocked(v=>!v)}>{timelineTrackLocked?<Lock size={12}/>:<Lock size={12}/>}</button><button type="button" title={timelineTrackVisible?'Ocultar faixa':'Mostrar faixa'} onClick={()=>setTimelineTrackVisible(v=>!v)}>{timelineTrackVisible?<Eye size={12}/>:<EyeOff size={12}/>}</button><button type="button" title={timelineAudioEnabled?'Silenciar faixa':'Ativar áudio'} onClick={()=>setTimelineAudioEnabled(v=>!v)}>{timelineAudioEnabled?<Volume2 size={12}/>:<VolumeX size={12}/>}</button></div><b>VÍDEO</b></div>
                      <div className={'trackLane videoLane '+(!timelineTrackVisible?'trackHidden':'')} style={{minWidth:(100*timelineZoom/100)+'%'}}>
                        {segments.map(item=><button type="button" key={item.clip.name} disabled={timelineTrackLocked} className={'videoClipBlock '+(item.index===previewClipIndex?'active':'')} style={{left:(item.offset/totalDuration*100)+'%',width:(item.duration/totalDuration*100)+'%'}} onClick={()=>{setPreviewClipIndex(item.index);setPlayheadTime(0);}} title={'Selecionar corte '+(item.index+1)}><span className="filmstripFrames"><i/><i/><i/><i/><i/><i/></span><span className="videoClipName">Corte {String(item.index+1).padStart(2,'0')}</span></button>)}
                        <div className="timelinePlayhead" style={{left:playPercent+'%'}}><i/></div>
                      </div>
                    </div>
                    <div className="timelineTrackRow">
                      <div className="trackLabel"><div className="trackIcons"><button type="button" title="Faixa de legendas" onClick={()=>{setCaptionIndex(0);setCaptionModalOpen(true);}}><Pencil size={12}/></button><button type="button" title="Encaixe magnético" className={timelineSnap?'trackIconOn':''} onClick={()=>setTimelineSnap(v=>!v)}><Magnet size={12}/></button></div><b>LEGENDAS</b></div>
                      <div className="trackLane captionLane" style={{minWidth:(100*timelineZoom/100)+'%'}}>
                        {timelineTrackVisible && activeSegment && captionDrafts.map((caption,index)=>{const left=((activeSegment.offset+Number(caption.start||0))/totalDuration)*100;const width=Math.max(0.6,((Number(caption.end||0)-Number(caption.start||0))/totalDuration)*100);return <button type="button" key={index} className={'captionTimelineBlock '+(captionIndex===index?'selected':'')} style={{left:left+'%',width:width+'%'}} title={caption.text} onClick={()=>{setCaptionIndex(index);setCaptionModalOpen(true);}}>{caption.text}</button>;})}
                        <div className="timelinePlayhead captionPlayhead" style={{left:playPercent+'%'}}><i/></div>
                      </div>
                    </div>
                    <div className="timelineScrubRow">
                      <label>IN <input type="range" min="0" max={Math.max(0,duration-0.1)} step="0.1" value={Math.min(Number(trimStart||0),Math.max(0,duration-0.1))} onChange={(e)=>setTrimStart(e.target.value)}/><b>{Number(trimStart||0).toFixed(1)}s</b></label>
                      <label>OUT <input type="range" min="0" max={Math.max(0,duration-0.1)} step="0.1" value={Math.min(Number(trimEnd||0),Math.max(0,duration-0.1))} onChange={(e)=>setTrimEnd(e.target.value)}/><b>{Number(trimEnd||0).toFixed(1)}s</b></label>
                    </div>
                  </div>
                  <div className="timelineHint">Use a barra de ferramentas para selecionar, cortar visualmente, ajustar zoom e controlar as faixas. Os blocos verdes são as legendas.</div>
                </section>;
              })()}
              {job?.clips?.length > 0 && <div className="previewEdit">
                <div className="previewEditHeader"><div><span className="fieldLabel">EDIÇÃO DO CORTE {previewClipIndex + 1}</span><p>Faça ajustes sem sair da prévia do vídeo.</p></div><span className={clipStates[job?.clips?.[previewClipIndex]?.name]?.approved ? 'approvalPill approved' : 'approvalPill'}>{clipStates[job?.clips?.[previewClipIndex]?.name]?.approved ? '✓ Aprovado' : 'Em edição'}</span></div>
                <div className="editControlGrid">
                  <label>Remover início <span>(seg.)</span><input type="number" min="0" step="0.1" value={trimStart} onChange={(e) => setTrimStart(e.target.value)} /></label>
                  <label>Remover final <span>(seg.)</span><input type="number" min="0" step="0.1" value={trimEnd} onChange={(e) => setTrimEnd(e.target.value)} /></label>
                  <label>Fade-in <span>(seg.)</span><input type="number" min="0" max="10" step="0.1" value={fadeIn} onChange={(e) => setFadeIn(e.target.value)} /></label>
                  <label>Fade-out <span>(seg.)</span><input type="number" min="0" max="10" step="0.1" value={fadeOut} onChange={(e) => setFadeOut(e.target.value)} /></label>
                </div>
                <div className="editActionRow">
                  <button type="button" className="editPrimary" disabled={captionBusy} onClick={saveClipEdits}>{captionBusy ? <Loader2 className="spin" size={15}/> : <CheckCircle2 size={15}/>} Aplicar edição</button>
                  <button type="button" className="editSecondary" onClick={() => setCopiedEditSettings({ fade_in:Number(fadeIn), fade_out:Number(fadeOut), trim_start:Number(trimStart), trim_end:Number(trimEnd) })}>Copiar ajustes</button>
                  <button type="button" className="editSecondary" disabled={!copiedEditSettings} onClick={() => { setFadeIn(copiedEditSettings.fade_in); setFadeOut(copiedEditSettings.fade_out); setTrimStart(copiedEditSettings.trim_start); setTrimEnd(copiedEditSettings.trim_end); }}>Colar</button>
                </div>
                <div className="editActionRow">
                  <button type="button" className="editSecondary" disabled={clipActionBusy || clipStates[job?.clips?.[previewClipIndex]?.name]?.approved} onClick={() => saveClipState({ approved: true })}><CheckCircle2 size={15}/> Confirmar corte</button>
                  <button type="button" className="editSecondary" disabled={clipActionBusy} onClick={() => saveClipState({ approved: false })}>Reabrir</button>
                  <button type="button" className="editDanger" disabled={clipActionBusy} onClick={() => { if (window.confirm('Ocultar este corte do projeto? O arquivo será preservado até a montagem final.')) saveClipState({ deleted: true }); }}>Excluir corte</button>
                </div>
                <div className="captionLaunchRow"><div><b>Legendas</b><small>{captionDrafts.length} trechos sincronizados</small></div><button type="button" className="editSecondary" disabled={!captionDrafts.length} onClick={() => { setCaptionIndex(0); setCaptionModalOpen(true); }}><Subtitles size={15}/> Editar legendas</button></div>
                <div className="aiEditInline"><div><b><Sparkles size={15}/> Edição inteligente</b><small>Descreva o ajuste e deixe o ChatGPT preparar a edição. O processamento continua local.</small></div><textarea value={aiEditInstruction} onChange={(e) => setAiEditInstruction(e.target.value)} rows={2} maxLength={1200} placeholder="Ex.: remova 2 segundos do início e aplique fade-in de 1 segundo..." /><button type="button" className="editSecondary" disabled={aiEditBusy || !aiEditInstruction.trim() || !gptAccess.available} onClick={requestAiClipEdit}>{aiEditBusy ? <Loader2 className="spin" size={15}/> : <Sparkles size={15}/>} Interpretar com IA</button></div>
                {captionStatus && <p className="chatNotice">{captionStatus}</p>}
              </div>}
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
                  <div className="reviewHeader"><b>Seleção automática pelo ChatGPT</b></div>
                  <p className="reviewIntro">O ChatGPT vai avaliar as transcrições, identificar os melhores ganchos e momentos, evitar trechos repetidos e iniciar a renderização sem precisar escolher manualmente.</p>
                  {gptBusy && <p className="chatNotice"><Loader2 className="spin" size={15} /> {gptMessage || 'Avaliando os melhores cortes...'}</p>}
                  {!gptAccess.available && <p className="gptUnavailable">{gptAccess.reason} Conecte sua conta ChatGPT no painel abaixo; a seleção automática começará assim que estiver disponível.</p>}
                </div>
              )}
              {job?.error && <p className="error">{job.error}</p>}
              {downloadMessage && <p className="chatNotice">{downloadMessage}</p>}
              {job?.clips?.length > 0 && <div className="clipList">
                {job.clips.filter((clip) => !clipStates[clip.name]?.deleted).map((clip) => {
                  const index = job.clips.indexOf(clip);
                  const approved = !!clipStates[clip.name]?.approved;
                  return <div className="clip" key={clip.name} style={approved ? { border: '1px solid #36c98f', background: 'rgba(54,201,143,.12)' } : undefined}>
                    <button className="clipIcon previewClipButton" title="Reproduzir na prévia" onClick={() => setPreviewClipIndex(index)}><Play size={16} fill="currentColor" /></button>
                    <div className="clipInfo"><b>Corte {String(index + 1).padStart(2, '0')} {approved ? '✓ APROVADO' : ''}</b>
                      <small>{clip.duration}s · {clip.start}s – {clip.end}s</small></div>
                    <div className="score"><Zap size={13} />{clip.viral_score}</div>
                    <button className="downloadClip" type="button" title="Mover corte para cima" disabled={index === 0} onClick={() => moveClip(index, -1)}><ArrowUp size={15} /></button>
                    <button className="downloadClip" type="button" title="Mover corte para baixo" disabled={index === job.clips.length - 1} onClick={() => moveClip(index, 1)}><ArrowDown size={15} /></button>
                    <button className="downloadClip" type="button" title="Baixar corte" disabled={downloadBusy === clip.name}
                      onClick={() => downloadClip(clip)}>{downloadBusy === clip.name ? <Loader2 className="spin" size={16} /> : <Download size={16} />}</button>
                  </div>;
                })}
              </div>}
              {(job?.clips?.length > 0 || finalStatus.status === 'completed') && <section className="finalAssembly" style={{ marginTop: 20, padding: 16, border: '1px solid rgba(255,255,255,.14)', borderRadius: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Clapperboard size={18} /><b>Montagem do vídeo final</b></div>
                <p style={{ color: '#9ca3af', fontSize: 13 }}>Todos os cortes ativos precisam estar confirmados. A intro entra antes dos cortes e os créditos depois.</p>
                <div style={{ display: 'grid', gap: 12 }}>
                  <label>Intro (opcional)<input type="file" accept="video/mp4,video/quicktime,video/x-matroska,video/webm" onChange={(e) => setIntroFile(e.target.files?.[0] || null)} /></label>
                  <label>Créditos / encerramento (opcional)<input type="file" accept="video/mp4,video/quicktime,video/x-matroska,video/webm" onChange={(e) => setCreditsFile(e.target.files?.[0] || null)} /></label>
                  <label>Transição entre cortes<select value={selectedTransition} onChange={(e) => setSelectedTransition(e.target.value)}>
                    {transitionOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select></label>
                </div>
                {finalStatus.status === 'error' && <p className="error">{finalStatus.error}</p>}
                {finalStatus.status === 'rendering' && <p className="chatNotice"><Loader2 className="spin" size={15} /> {finalStatus.message || 'Exportando vídeo final...'}</p>}
                {finalStatus.status === 'completed' && <div style={{ marginTop: 12 }}>
                  <p style={{ color: '#42d392' }}>✓ Vídeo final exportado com sucesso.</p>
                  <button type="button" className="primaryButton" onClick={downloadFinalProject}><Download size={16} /> Baixar vídeo final</button>
                  {job?.clips?.length > 0 && <button type="button" className="primaryButton" onClick={cleanupProject} style={{ marginLeft: 8 }}>Limpar intermediários...</button>}
                  {finalStatus.cleanupMessage && <p className="chatNotice">{finalStatus.cleanupMessage}</p>}
                </div>}
                {finalStatus.status !== 'completed' && job?.clips?.length > 0 && <button type="button" className="primaryButton" disabled={finalBusy || finalStatus.status === 'rendering' || !job.clips.some((clip) => !clipStates[clip.name]?.deleted) || job.clips.some((clip) => !clipStates[clip.name]?.deleted && !clipStates[clip.name]?.approved)} onClick={renderFinalProject} style={{ marginTop: 14 }}>
                  {finalBusy || finalStatus.status === 'rendering' ? <Loader2 className="spin" size={16} /> : <Video size={16} />} GERAR VÍDEO FINAL
                </button>}
              </section>}

            </div>

            <div className="rightExtras">
              <ChatGPTPanel onAvailabilityChange={setGptAccess} />
              <div className="tip">
                <div className="tipIcon"><Sparkles size={18} /></div>
                <div>
                  <b>ChatGPT escolhe os melhores cortes</b>
                  <p>Após a transcrição local, os textos dos trechos e seus timestamps são enviados automaticamente à OpenAI para seleção. O vídeo original e a renderização permanecem neste computador.</p>
                </div>
              </div>
            </div>
          </section>
        </div>

      {captionModalOpen && <div className="captionModalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCaptionModalOpen(false); }}>
        <section className="captionModal" role="dialog" aria-modal="true" aria-labelledby="captionModalTitle">
          <div className="captionModalHead"><div><span className="fieldLabel">REVISÃO DE TEXTO</span><h2 id="captionModalTitle">Editar legendas</h2><p>Revise cada trecho mantendo a sincronização original.</p></div><button type="button" className="modalClose" onClick={() => setCaptionModalOpen(false)} aria-label="Fechar">×</button></div>
          {captionDrafts.length > 0 ? <>
            <div className="captionPosition"><span>LEGENDA {captionIndex + 1} DE {captionDrafts.length}</span><b>{Number(captionDrafts[captionIndex]?.start || 0).toFixed(1)}s – {Number(captionDrafts[captionIndex]?.end || 0).toFixed(1)}s</b></div>
            <textarea className="captionModalInput" autoFocus rows={4} value={captionDrafts[captionIndex]?.text || ''} onChange={(event) => setCaptionDrafts((current) => current.map((item, index) => index === captionIndex ? { ...item, text: event.target.value } : item))} placeholder="Digite o texto da legenda..." />
            {captionStatus && <p className="chatNotice">{captionStatus}</p>}
            <div className="captionModalActions"><button type="button" className="editSecondary" disabled={captionIndex === 0} onClick={() => setCaptionIndex((index) => Math.max(0,index-1))}>← Anterior</button><button type="button" className="editPrimary" disabled={captionBusy} onClick={saveCaptionCorrections}>{captionBusy ? <Loader2 className="spin" size={15}/> : <CheckCircle2 size={15}/>} Salvar</button><button type="button" className="editSecondary" disabled={captionIndex >= captionDrafts.length-1} onClick={() => setCaptionIndex((index) => Math.min(captionDrafts.length-1,index+1))}>Próxima →</button></div>
          </> : <p className="emptyCaptions">Este corte não possui legendas.</p>}
        </section>
      </div>}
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
