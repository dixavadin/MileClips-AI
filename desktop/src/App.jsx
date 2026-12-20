import React, { useEffect, useRef, useState } from 'react';
import ChatGPTPanel from './ChatGPTPanel.jsx';
import {
  Scissors, Video, Subtitles, ScanFace, Music2, Zap, FolderOpen, Play,
  CheckCircle2, AlertCircle, Loader2, Download, Clapperboard, Settings2,
  MonitorPlay, Link as LinkIcon, Sparkles, ArrowUp, ArrowDown, Plus, Minus, MousePointer2, Undo2, Redo2, Scissors as SplitIcon, Trash2, Lock, Eye, EyeOff, Volume2, VolumeX, ZoomIn, ZoomOut, Pencil, Maximize2, Minimize2, AudioLines, Image as ImageIcon
} from 'lucide-react';

const API = 'http://127.0.0.1:8765';

export default function App() {
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  const [additionalSources, setAdditionalSources] = useState([]);
  const [manualRangesBySource, setManualRangesBySource] = useState({});
  const [youtubeCookiesStatus, setYoutubeCookiesStatus] = useState('Verificando autenticação opcional...');
  const [youtubeCookiesBusy, setYoutubeCookiesBusy] = useState(false);
  const [youtubeBrowser, setYoutubeBrowser] = useState('edge');
  const [youtubeBrowserBusy, setYoutubeBrowserBusy] = useState(false);
  const [youtubeVerifyBusy, setYoutubeVerifyBusy] = useState(false);
  const [youtubeConnected, setYoutubeConnected] = useState(false);
  const [count, setCount] = useState(5);
  const [generationMode, setGenerationMode] = useState('automatic');
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualCutRanges, setManualCutRanges] = useState(Array.from({length:10},(_,i)=>({start:i===0?'0:05':i===1?'3:03':'',end:i===0?'0:46':i===1?'3:41':''})));
  const [language, setLanguage] = useState('pt');
  const [captions, setCaptions] = useState(true);
  const [blurBackground, setBlurBackground] = useState(true);
  const [music, setMusic] = useState(true);
  const [job, setJob] = useState(null);
  const [previewClipIndex, setPreviewClipIndex] = useState(0);
  const [previewCandidateId, setPreviewCandidateId] = useState(null);
  const [candidatePreviewError, setCandidatePreviewError] = useState('');
  const [gptAccess, setGptAccess] = useState({ available: false, reason: 'Verificando disponibilidade da Inteligência IA...' });
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [downloadBusy, setDownloadBusy] = useState('');
  const [downloadMessage, setDownloadMessage] = useState('');
  const [captionDrafts, setCaptionDrafts] = useState([]);
  const [textOverlayDrafts, setTextOverlayDrafts] = useState([]);
  const [textOverlayModalOpen, setTextOverlayModalOpen] = useState(false);
  const [textOverlayIndex, setTextOverlayIndex] = useState(0);
  const [textOverlayTimelineByClip, setTextOverlayTimelineByClip] = useState({});
  const [imageOverlayDrafts, setImageOverlayDrafts] = useState([]);
  const [imageOverlayTimelineByClip, setImageOverlayTimelineByClip] = useState({});
  const [selectedImageOverlay, setSelectedImageOverlay] = useState(null);
  const [imageOverlayModalOpen, setImageOverlayModalOpen] = useState(false);
  const [imageOverlayIndex, setImageOverlayIndex] = useState(0);
  const imageDragRef = useRef(null);
  const [captionBusy, setCaptionBusy] = useState(false);
  const [captionStatus, setCaptionStatus] = useState('');
  const [captionModalOpen, setCaptionModalOpen] = useState(false);
  const [captionIndex, setCaptionIndex] = useState(0);
  const [captionStyleDraft, setCaptionStyleDraft] = useState({ font_size: 66, color: '#FFFFFF', font_family: 'Arial' });
  const previewVideoRef = useRef(null);
  const previewAudioRef = useRef(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState('');
  const [playheadTime, setPlayheadTime] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [timelineTool, setTimelineTool] = useState('select');
  const [timelineZoom, setTimelineZoom] = useState(100);

  const [timelineTrackLocked, setTimelineTrackLocked] = useState(false);
  const [timelineTrackVisible, setTimelineTrackVisible] = useState(true);
  const [timelineAudioEnabled, setTimelineAudioEnabled] = useState(true);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [clipStates, setClipStates] = useState({});
  const [fadeIn, setFadeIn] = useState(0);
  const [fadeOut, setFadeOut] = useState(0);
  const [colorSettings, setColorSettings] = useState({ brightness: 0, contrast: 1, saturation: 1 });
  const [audioSettings, setAudioSettings] = useState({ original_volume: 1, music_volume: 0.12 });
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [selectionRange, setSelectionRange] = useState(null);
  const timelineDragRef = useRef(null);
  const timelinePendingSeekRef = useRef(null);
  const editHistoryRef = useRef({ past: [], future: [] });
  const [transitionByClip, setTransitionByClip] = useState({});
  const [assetEffects, setAssetEffects] = useState({ intro: 'none', credits: 'none' });
  const [assetTransitions, setAssetTransitions] = useState({ intro: 'cut', credits: 'cut' });
  const [selectedAssetTransition, setSelectedAssetTransition] = useState(null);
  const [clipEffect, setClipEffect] = useState('none');
  const [showEffectsPicker, setShowEffectsPicker] = useState(false);
  const [selectedCaption, setSelectedCaption] = useState(null);
  const [selectedTextOverlay, setSelectedTextOverlay] = useState(null);
  const [copiedEditSettings, setCopiedEditSettings] = useState(null);
  const [aiEditInstruction, setAiEditInstruction] = useState('');
  const [aiEditBusy, setAiEditBusy] = useState(false);
  const [clipActionBusy, setClipActionBusy] = useState(false);
  const [transitionOptions, setTransitionOptions] = useState([]);
  const [selectedTransition, setSelectedTransition] = useState('cut');
  const [introFile, setIntroFile] = useState(null);
  const [creditsFile, setCreditsFile] = useState(null);
  const [introDuration, setIntroDuration] = useState(0);
  const [creditsDuration, setCreditsDuration] = useState(0);
  const [introPreviewUrl, setIntroPreviewUrl] = useState('');
  const [creditsPreviewUrl, setCreditsPreviewUrl] = useState('');
  const [previewAsset, setPreviewAsset] = useState(null);
  useEffect(() => {
    const readDuration = (url, setter) => {
      if (!url) { setter(0); return; }
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.onloadedmetadata = () => { setter(Number.isFinite(probe.duration) ? Math.max(0, probe.duration) : 0); probe.src = ''; };
      probe.onerror = () => setter(5);
      probe.src = url;
    };
    readDuration(introPreviewUrl, setIntroDuration);
    readDuration(creditsPreviewUrl, setCreditsDuration);
  }, [introPreviewUrl, creditsPreviewUrl]);
  useEffect(() => {
    const url = introFile ? URL.createObjectURL(introFile) : '';
    setIntroPreviewUrl(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [introFile]);
  useEffect(() => {
    const url = creditsFile ? URL.createObjectURL(creditsFile) : '';
    setCreditsPreviewUrl(url);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [creditsFile]);
  const [audioFile, setAudioFile] = useState(null);
  const [audioTrackMuted, setAudioTrackMuted] = useState(false);
  const [audioTrackOffset, setAudioTrackOffset] = useState(0);
  const [audioTrackDuration, setAudioTrackDuration] = useState(0);
  const [audioTrackVolume, setAudioTrackVolume] = useState(0.18);
  const [volumePopover, setVolumePopover] = useState(null);
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const captionDragRef = useRef(null);
  const textOverlayDragRef = useRef(null);
  const audioDragRef = useRef(null);
  const autoPlayNextClipRef = useRef(false);
  const totalTimelineDurationRef = useRef(1);
  const timelineSegmentsRef = useRef([]);
  const dirtyTimelineOverlayClipsRef = useRef(new Set());
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const [projectEditsConfirmed, setProjectEditsConfirmed] = useState(false);
  const [confirmingEdits, setConfirmingEdits] = useState(false);
  const [startupStatus, setStartupStatus] = useState({state:'checking', message:'Verificando atualização...'});
  const [activePage, setActivePage] = useState('new');
  const [branding, setBranding] = useState({ name: 'MileClips AI', logoDataUrl: '' });
  const [brandingDraft, setBrandingDraft] = useState({ name: 'MileClips AI', logoDataUrl: '' });
  const [brandingBusy, setBrandingBusy] = useState(false);
  const [brandingMessage, setBrandingMessage] = useState('');
  const [captionTimelineByClip, setCaptionTimelineByClip] = useState({});
  const [showTransitionPicker, setShowTransitionPicker] = useState(false);
  const [finalStatus, setFinalStatus] = useState({ status: 'not_started' });
  const [finalBusy, setFinalBusy] = useState(false);
  const [savedProjects, setSavedProjects] = useState([]);
  const [projectToLoad, setProjectToLoad] = useState('');
  const [additionalVideoBusy, setAdditionalVideoBusy] = useState(false);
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
    if (!volumePopover) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!event.target.closest?.('.volumeControl')) setVolumePopover(null);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [volumePopover]);

  useEffect(() => {
    window.mileclips?.getBranding?.().then((value) => { if (value) { setBranding(value); setBrandingDraft(value); } }).catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = window.mileclips?.onStartupStatus?.(setStartupStatus);
    window.mileclips?.getStartupStatus?.().then(setStartupStatus).catch(()=>{});
    return () => unsubscribe?.();
  }, []);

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
  useEffect(() => {
    fetch(API + '/settings/youtube-browser')
      .then((response) => response.json())
      .then((data) => { if (['edge', 'chrome', 'firefox'].includes(data.browser)) setYoutubeBrowser(data.browser); })
      .catch(() => {});
  }, []);

  const connectYoutubeBrowser = async () => {
    setYoutubeBrowserBusy(true);
    setError('');
    try {
      const saved = await fetch(API + '/settings/youtube-browser', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ browser: youtubeBrowser })
      });
      const result = await saved.json();
      if (!saved.ok) throw new Error(result.detail || 'Não foi possível salvar o navegador.');
      if (!window.mileclips?.openYoutubeLogin) throw new Error('Abra o MileClips pela versão desktop para conectar o navegador.');
      await window.mileclips.openYoutubeLogin(youtubeBrowser);
      setYoutubeConnected(false);
      setYoutubeCookiesStatus(`Navegador aberto. Entre na sua conta do YouTube, feche completamente o navegador e clique em Verificar conexão.`);
    } catch (err) {
      setError(err?.message || 'Não foi possível abrir o YouTube.');
    } finally {
      setYoutubeBrowserBusy(false);
    }
  };

  const verifyYoutubeConnection = async () => {
    setYoutubeVerifyBusy(true);
    setYoutubeConnected(false);
    setYoutubeCookiesStatus('Verificando autenticação no YouTube...');
    setError('');
    try {
      const response = await fetch(API + '/settings/youtube-browser/verify', { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível verificar a conexão.');
      setYoutubeConnected(true);
      setYoutubeCookiesStatus('Conectado ao YouTube.');
    } catch (err) {
      const message = err?.message || 'Não foi possível confirmar a conexão com o YouTube.';
      setYoutubeCookiesStatus(message);
      setError(message);
    } finally {
      setYoutubeVerifyBusy(false);
    }
  };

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
    if (!captionModalOpen) return;
    const style = captionDrafts[captionIndex]?.style || {};
    setCaptionStyleDraft({ font_size: Number(style.font_size || 66), color: style.color || '#FFFFFF', font_family: style.font_family || 'Arial' });
  }, [captionModalOpen, captionIndex]);

  useEffect(() => {
    if (!audioFile) { setAudioPreviewUrl(''); return undefined; }
    const objectUrl = URL.createObjectURL(audioFile);
    setAudioPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [audioFile]);

  useEffect(() => {
    const video = previewVideoRef.current;
    const audio = previewAudioRef.current;
    if (video) { video.volume = Math.max(0, Math.min(1, audioSettings.original_volume)); video.muted = !timelineAudioEnabled; }
    if (audio) { audio.volume = Math.max(0, Math.min(1, audioTrackVolume)); audio.muted = audioTrackMuted; }
  }, [audioSettings, audioTrackVolume, audioPreviewUrl, previewUrl, timelineAudioEnabled, audioTrackMuted]);
  useEffect(() => {
    const audio = previewAudioRef.current;
    const video = previewVideoRef.current;
    if (!audio || !video || !audioPreviewUrl) return;
    const sync = () => { audio.currentTime = Math.max(0, video.currentTime || 0); };
    sync();
    if (!video.paused) audio.play().catch(() => {}); else audio.pause();
  }, [audioPreviewUrl, previewUrl]);

  useEffect(() => {
    const clip = job?.status === 'completed' ? job?.clips?.[previewClipIndex] : null;
    if (!clip) {
      setPreviewUrl('');
      setPreviewError('');
      return undefined;
    }
    let active = true;
    let objectUrl = '';
    // Mantém o último quadro visível enquanto prepara o próximo corte.
    // Não exibe estado textual de "Carregando prévia" nem apaga a imagem atual.
    setPreviewError('');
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
    editHistoryRef.current = { past: [], future: [] };
    setSelectionRange(null);
    setCaptionStatus('Carregando legendas...');
    fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions')
      .then(async (response) => { if (!response.ok) throw new Error(await response.text()); return response.json(); })
      .then((data) => { if (active) { setCaptionDrafts(data.captions === false ? [] : (data.subtitles || [])); if (!dirtyTimelineOverlayClipsRef.current.has(clip.name)) { setTextOverlayDrafts(data.text_overlays || []); setTextOverlayTimelineByClip(current=>({...current,[clip.name]:data.text_overlays||[]})); setImageOverlayDrafts(data.image_overlays || []); setImageOverlayTimelineByClip(current=>({...current,[clip.name]:data.image_overlays||[]})); } setClipStates((current) => ({ ...current, [clip.name]: { approved: !!data.approved, deleted: !!data.deleted, edit_settings: data.edit_settings || {} } })); setFadeIn(Number(data.edit_settings?.fade_in || 0)); setFadeOut(Number(data.edit_settings?.fade_out || 0)); setColorSettings({ brightness: Number(data.edit_settings?.brightness ?? 0), contrast: Number(data.edit_settings?.contrast ?? 1), saturation: Number(data.edit_settings?.saturation ?? 1) }); setClipEffect(data.edit_settings?.effect || "none"); setAudioSettings({ original_volume: Number(data.edit_settings?.original_volume ?? 1), music_volume: Number(data.edit_settings?.music_volume ?? 0.12) }); setClipEffect(data.edit_settings?.effect || 'none'); setTrimStart(Number(data.edit_settings?.trim_start || 0)); setTrimEnd(Number(data.edit_settings?.trim_end || 0)); setTimelineAudioEnabled(data.edit_settings?.mute_original_audio !== true); setTransitionByClip(current => ({ ...current, [clip.name]: data.edit_settings?.transition_after || 'cut' })); setCaptionStatus('Edite os textos e salve para atualizar o vídeo.'); } })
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
        return [clip.name, { approved: !!data.approved, deleted: !!data.deleted, edit_settings: data.edit_settings || {}, subtitles: data.subtitles || [], text_overlays: data.text_overlays || [] }];
      } catch { return null; }
    })).then((entries) => {
      if (!active) return;
      const valid=entries.filter(Boolean);
      setClipStates(current => ({...current,...Object.fromEntries(valid.map(([name,value])=>[name,{approved:value.approved,deleted:value.deleted,edit_settings:value.edit_settings}]))}));
      setCaptionTimelineByClip(Object.fromEntries(valid.map(([name,value])=>[name,value.subtitles])));
      setTextOverlayTimelineByClip(Object.fromEntries(valid.map(([name,value])=>[name,value.text_overlays])));
      setTransitionByClip(Object.fromEntries(valid.map(([name,value])=>[name,value.edit_settings?.transition_after || 'cut'])));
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

  const deleteSavedProject = async (projectId) => {
    const project = savedProjects.find(item => item.id === projectId);
    const label = project?.name || ('Projeto ' + projectId);
    if (!window.confirm('Excluir permanentemente ' + label + '? Todos os cortes, legendas, arquivos temporários e o vídeo final deste projeto serão apagados. Esta ação não pode ser desfeita.')) return;
    try {
      const response = await fetch(API + '/projects/' + projectId, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Não foi possível excluir o projeto.');
      if (job?.id === projectId) { setJob(null); setClipStates({}); setCaptionTimelineByClip({}); setProjectEditsConfirmed(false); setFinalStatus({ status: 'not_started' }); setPreviewUrl(''); setCaptionDrafts([]); setIntroFile(null); setCreditsFile(null); setAudioFile(null); }
      if (projectToLoad === projectId) setProjectToLoad('');
      await refreshSavedProjects();
      setDownloadMessage('Projeto excluído permanentemente.');
    } catch (err) { setError(err.message || 'Falha ao excluir projeto.'); }
  };
  const reopenSavedProjectFor = async (projectId) => {
    if (!projectId) return;
    setProjectToLoad(projectId);
    setProjectsBusy(true); setError(''); setPreviewUrl(''); setPreviewError('Abrindo projeto...'); setCaptionStatus('Carregando projeto...');
    try {
      const response = await fetch(API + '/projects/' + projectId);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Não foi possível abrir o projeto.');
      if (!Array.isArray(data.clips)) throw new Error('O projeto retornou uma lista de cortes inválida.');
      setJob(data); setPreviewClipIndex(0); setPreviewCandidateId(null); setClipStates({}); setProjectEditsConfirmed(false); setConfirmingEdits(false); setIntroFile(null); setCreditsFile(null); setAudioFile(null);
      setFinalStatus(data.final_status || { status: 'not_started' });
      setSelectionInitializedJob(null); setSelectedCandidates([]); setGptEvaluations([]);
      setCaptionStatus('Projeto carregado do armazenamento local.');
      setFadeIn(0); setFadeOut(0); setTrimStart(0); setTrimEnd(0); setColorSettings({ brightness: 0, contrast: 1, saturation: 1 }); setAudioSettings({ original_volume: 1, music_volume: 0.12 });
      setCaptionDrafts([]); setTextOverlayDrafts([]); setCaptionTimelineByClip({}); setTextOverlayTimelineByClip({}); setPreviewError(data.clips.length ? 'Carregando prévia do primeiro vídeo...' : 'Este projeto não possui cortes disponíveis.');
      setActivePage('new');
    } catch (err) { setError(err.message); }
    finally { setProjectsBusy(false); }
  };

  const reopenSavedProject = async () => {
    if (!projectToLoad) return;
    setProjectsBusy(true); setError('');
    try {
      const response = await fetch(API + '/projects/' + projectToLoad);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Não foi possível abrir o projeto.');
      setJob(data); setPreviewClipIndex(0); setPreviewCandidateId(null);
      setClipStates({}); setProjectEditsConfirmed(false); setConfirmingEdits(false); setIntroFile(null); setCreditsFile(null); setAudioFile(null);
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

  const addVideoToProject = async (selectedFile) => {
    if (!job?.id || !selectedFile || additionalVideoBusy) return;
    setAdditionalVideoBusy(true); setError('');
    try {
      const form = new FormData(); form.append('file', selectedFile);
      const response = await fetch(API + '/projects/' + job.id + '/clips', { method: 'POST', body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível adicionar o vídeo.');
      const refreshed = await fetch(API + '/projects/' + job.id);
      const project = await refreshed.json();
      if (!refreshed.ok) throw new Error(project.detail || 'Vídeo adicionado, mas não foi possível atualizar a timeline.');
      setJob(project); setPreviewClipIndex(project.clips.length - 1);
      setProjectEditsConfirmed(false); setFinalStatus(project.final_status || {status:'not_started'});
      setCaptionStatus('Novo vídeo adicionado à timeline. Ajuste-o e confirme a edição antes de exportar.');
      setPreviewError('Carregando prévia do novo vídeo...');
    } catch (err) { setError(err.message || 'Falha ao adicionar vídeo.'); }
    finally { setAdditionalVideoBusy(false); }
  };

  const uploadProjectAsset = async (kind, selectedFile) => {
    if (!job?.id || !selectedFile) return;
    const form = new FormData(); form.append('file', selectedFile);
    const response = await fetch(API + '/projects/' + job.id + '/assets/' + kind, { method: 'POST', body: form });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || 'Falha ao enviar recurso.');
    setDownloadMessage((kind === 'intro' ? 'Intro' : kind === 'credits' ? 'Créditos' : 'Áudio') + ' salvo no projeto.');
  };

  const confirmProjectEdits = async () => {
    if (!job?.clips?.length) return;
    setConfirmingEdits(true);
    try {
      const activeClips = job.clips.filter(clip => !clipStates[clip.name]?.deleted);
      if (!activeClips.length) throw new Error('Não há cortes ativos para exportar.');
      await Promise.all(activeClips.map(async clip => {
        const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions', {
          method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approved: true })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.detail || 'Não foi possível confirmar ' + clip.name);
      }));
      setClipStates(current => ({ ...current, ...Object.fromEntries(activeClips.map(clip => [clip.name, { ...(current[clip.name] || {}), approved: true }])) }));
      setProjectEditsConfirmed(true);
      setCaptionStatus('Edição do projeto confirmada. Você já pode gerar o vídeo final.');
    } catch (err) {
      setProjectEditsConfirmed(false);
      setCaptionStatus(err.message || 'Falha ao confirmar a edição.');
    } finally { setConfirmingEdits(false); }
  };

  const renderFinalProject = async () => {
    if (!job?.id || !projectEditsConfirmed) return;
    setFinalBusy(true); setFinalStatus({ status: 'rendering', message: 'Preparando montagem final...' });
    try {
      for (const [kind, selectedFile] of [['intro', introFile], ['credits', creditsFile], ['audio', audioFile]]) {
        if (selectedFile) await uploadProjectAsset(kind, selectedFile);
      }
      const response = await fetch(API + '/projects/' + job.id + '/render', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transition: 'cut', asset_effects: assetEffects, asset_transitions: assetTransitions, audio: !!audioFile, audio_offset: audioTrackOffset, audio_duration: audioTrackDuration, audio_volume: audioTrackVolume, audio_muted: audioTrackMuted })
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
      setCaptionStatus('Conecte sua conta ChatGPT no painel Inteligência IA e atualize o aplicativo.');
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

  const pushEditHistory = () => {
    const history = editHistoryRef.current;
    history.past.push({ trimStart, trimEnd, fadeIn, fadeOut });
    if (history.past.length > 50) history.past.shift();
    history.future = [];
  };
  const undoTimelineEdit = () => {
    const history = editHistoryRef.current;
    if (!history.past.length) return;
    history.future.push({ trimStart, trimEnd, fadeIn, fadeOut });
    const previous = history.past.pop();
    setTrimStart(previous.trimStart); setTrimEnd(previous.trimEnd);
    setFadeIn(previous.fadeIn); setFadeOut(previous.fadeOut);
    setProjectEditsConfirmed(false);
  };
  const redoTimelineEdit = () => {
    const history = editHistoryRef.current;
    if (!history.future.length) return;
    history.past.push({ trimStart, trimEnd, fadeIn, fadeOut });
    const next = history.future.pop();
    setTrimStart(next.trimStart); setTrimEnd(next.trimEnd);
    setFadeIn(next.fadeIn); setFadeOut(next.fadeOut);
    setProjectEditsConfirmed(false);
  };

  const handleTimelinePointerDown = (event, item) => {
    if (timelineTrackLocked) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    timelineDragRef.current = { clipIndex: item.index, clipName: item.clip.name,
      duration: item.duration, startX: event.clientX, boundsLeft: bounds.left, width: bounds.width };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleTimelinePointerUp = (event, item) => {
    const drag = timelineDragRef.current;
    if (!drag || drag.clipName !== item.clip.name) return;
    timelineDragRef.current = null;
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratioAt = x => Math.max(0, Math.min(1, (x - bounds.left) / Math.max(1, bounds.width)));
    const snap = value => value;
    const first = ratioAt(drag.startX), last = ratioAt(event.clientX);
    setPreviewClipIndex(item.index);
    if (timelineTool === 'select' && Math.abs(event.clientX - drag.startX) > 5) {
      const start = snap(Math.min(first, last) * item.duration);
      const end = snap(Math.max(first, last) * item.duration);
      if (end - start >= 5) {
        pushEditHistory();
        setSelectionRange({ clipName: item.clip.name, start, end });
        setTrimStart(Number(start.toFixed(2)));
        setTrimEnd(Number((item.duration - end).toFixed(2)));
        setPlayheadTime(start);
        if (previewVideoRef.current && job?.clips?.[previewClipIndex]?.name === item.clip.name) {
          previewVideoRef.current.currentTime = start; timelinePendingSeekRef.current = null;
        } else timelinePendingSeekRef.current = { clipName: item.clip.name, time: start };
        setProjectEditsConfirmed(false);
        setCaptionStatus('Trecho selecionado. Salve as alterações para aplicar o recorte.');
        return;
      }
    }
    const seekTo = snap(ratioAt(event.clientX) * item.duration);
    setPlayheadTime(seekTo);
    if (previewVideoRef.current && job?.clips?.[previewClipIndex]?.name === item.clip.name) {
      previewVideoRef.current.currentTime = seekTo; timelinePendingSeekRef.current = null;
    } else timelinePendingSeekRef.current = { clipName: item.clip.name, time: seekTo };
  };

  const addNewCaption = () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip) return;
    const start = Math.max(0, Math.min(durationForCaption(), playheadTime));
    const end = Math.min(durationForCaption(), start + 2.5);
    const next = [...captionDrafts, { start, end: Math.max(start + 0.2, end), text: 'Nova legenda', style: { font_size: 66, color: '#FFFFFF', font_family: 'Arial' } }];
    setCaptionDrafts(next);
    setCaptionTimelineByClip(current => ({ ...current, [clip.name]: next }));
    setCaptionIndex(next.length - 1);
    setCaptionModalOpen(true);
    setProjectEditsConfirmed(false);
  };
  const durationForCaption = () => Math.max(0.1, Number(job?.clips?.[previewClipIndex]?.duration || 0));
  const openSelectedCaptionEditor = () => {
    if (!selectedCaption) { setCaptionStatus('Selecione uma legenda na timeline primeiro.'); return; }
    setPreviewClipIndex(selectedCaption.clipIndex);
    setCaptionIndex(selectedCaption.index);
    setCaptionModalOpen(true);
  };
  const deleteSelectedCaption = () => {
    if (!selectedCaption) return;
    const clip = job?.clips?.[selectedCaption.clipIndex];
    if (!clip) return;
    const current = captionTimelineByClip[clip.name] || captionDrafts;
    const next = current.filter((_, index) => index !== selectedCaption.index);
    setCaptionTimelineByClip(value => ({ ...value, [clip.name]: next }));
    setClipStates(value => ({...value,[clip.name]:{...(value[clip.name]||{}),approved:false}}));
    if (selectedCaption.clipIndex === previewClipIndex) setCaptionDrafts(next);
    setSelectedCaption(null);
    setProjectEditsConfirmed(false);
    setCaptionStatus('Legenda removida. Salve a edição do corte para confirmar.');
  };

  const handleCaptionPointerDown = (event, segment, caption, index) => {
    if (timelineTrackLocked) return;
    event.stopPropagation();
    const edge = event.target.closest('[data-resize-edge]')?.dataset.resizeEdge || 'move';
    captionDragRef.current = { clipName: segment.clip.name, clipIndex: segment.index, index, edge,
      startX: event.clientX, start: Number(caption.start || 0), end: Number(caption.end || 0),
      laneWidth: Math.max(event.currentTarget.parentElement.scrollWidth || 0, event.currentTarget.parentElement.getBoundingClientRect().width || 0),
      duration: segment.duration, moved: false };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const handleCaptionPointerUp = (event, segment, caption, index) => {
    const drag = captionDragRef.current;
    if (!drag || drag.clipName !== segment.clip.name || drag.index !== index) return;
    captionDragRef.current = null;
    const delta = (event.clientX - drag.startX) / Math.max(1, drag.laneWidth) * totalTimelineDurationRef.current;
    if (drag.edge === 'move' && Math.abs(delta) < 0.35) { setSelectedCaption({clipIndex:segment.index,clipName:segment.clip.name,index}); setPreviewClipIndex(segment.index); return; }
    let destination=segment, nextStart=drag.start, nextEnd=drag.end;
    if(drag.edge==='move'){
      const length=Math.max(0.1,drag.end-drag.start);
      const globalStart=Math.max(0,Math.min(totalTimelineDurationRef.current-0.1,segment.offset+drag.start+delta));
      destination=timelineSegmentsRef.current.find(item=>globalStart>=item.offset&&globalStart<item.offset+item.duration)||timelineSegmentsRef.current[timelineSegmentsRef.current.length-1]||segment;
      nextStart=Math.max(0,Math.min(destination.duration-0.1,globalStart-destination.offset)); nextEnd=Math.min(destination.duration,nextStart+length);
      const source=captionTimelineByClip[segment.clip.name]||[], moved=source[index], sourceNext=source.filter((_,i)=>i!==index); dirtyTimelineOverlayClipsRef.current.add(segment.clip.name); dirtyTimelineOverlayClipsRef.current.add(destination.clip.name);
      const target=destination.clip.name===segment.clip.name?sourceNext:(captionTimelineByClip[destination.clip.name]||[]);
      const inserted=target.length, item={...moved,start:Number(nextStart.toFixed(3)),end:Number(nextEnd.toFixed(3))};
      setCaptionTimelineByClip(current=>({...current,[segment.clip.name]:sourceNext,[destination.clip.name]:[...target,item]}));
      if(job?.clips?.[previewClipIndex]?.name===segment.clip.name)setCaptionDrafts(sourceNext);
      if(job?.clips?.[previewClipIndex]?.name===destination.clip.name)setCaptionDrafts([...target,item]);
      setSelectedCaption({clipIndex:destination.index,clipName:destination.clip.name,index:inserted});
    }else{
      if(drag.edge==='left')nextStart=Math.max(0,Math.min(drag.end-0.1,drag.start+delta));else nextEnd=Math.max(drag.start+0.1,Math.min(drag.duration,drag.end+delta));
      const updated=(captionTimelineByClip[segment.clip.name]||[]).map((item,i)=>i===index?{...item,start:Number(nextStart.toFixed(3)),end:Number(nextEnd.toFixed(3))}:item);
      setCaptionTimelineByClip(current=>({...current,[segment.clip.name]:updated}));if(job?.clips?.[previewClipIndex]?.name===segment.clip.name)setCaptionDrafts(updated);
      setSelectedCaption({clipIndex:segment.index,clipName:segment.clip.name,index});
    }
    setPreviewClipIndex(destination.index);setProjectEditsConfirmed(false);setCaptionStatus('Legenda reposicionada na timeline. Salve a edição do corte para confirmar.');
  };  const handleAudioFileSelected = file => {
    setAudioFile(file || null);
    setAudioTrackOffset(0);
    setAudioTrackDuration(0);
    setAudioTrackMuted(false);
    setProjectEditsConfirmed(false);
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    const probeAudio = new Audio();
    probeAudio.preload = 'metadata';
    probeAudio.onloadedmetadata = () => {
      const measuredDuration = Number(probeAudio.duration);
      if (Number.isFinite(measuredDuration) && measuredDuration > 0) {
        setAudioTrackDuration(Math.min(totalTimelineDurationRef.current, measuredDuration));
      }
      URL.revokeObjectURL(objectUrl);
    };
    probeAudio.onerror = () => URL.revokeObjectURL(objectUrl);
    probeAudio.src = objectUrl;
  };

  const handleAudioPointerDown = event => {
    if (!audioFile) return;
    event.stopPropagation();
    const edge = event.target.closest('[data-resize-edge]')?.dataset.resizeEdge || 'move';
    audioDragRef.current = {
      edge, x: event.clientX, offset: audioTrackOffset,
      duration: audioTrackDuration || Math.min(totalTimelineDurationRef.current, audioFile.duration || totalTimelineDurationRef.current * 0.45),
      width: event.currentTarget.parentElement.getBoundingClientRect().width
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const handleAudioPointerUp = event => {
    const drag = audioDragRef.current; if (!drag) return;
    audioDragRef.current = null;
    const delta = (event.clientX - drag.x) / Math.max(1,drag.width) * totalTimelineDurationRef.current;
    const projectDuration = totalTimelineDurationRef.current;
    let nextOffset = drag.offset;
    let nextDuration = drag.duration;
    if (drag.edge === 'left') {
      const fixedEnd = drag.offset + drag.duration;
      nextOffset = Math.max(0, Math.min(fixedEnd - 0.1, drag.offset + delta));
      nextDuration = fixedEnd - nextOffset;
    } else if (drag.edge === 'right') {
      nextDuration = Math.max(0.1, Math.min(projectDuration - drag.offset, drag.duration + delta));
    } else {
      nextOffset = Math.max(0, Math.min(projectDuration - drag.duration, drag.offset + delta));
    }
    setAudioTrackOffset(Number(nextOffset.toFixed(2)));
    setAudioTrackDuration(Number(nextDuration.toFixed(2)));
    setProjectEditsConfirmed(false);
  };
  const splitSelectedClip = async () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name || clipActionBusy) return;
    const splitAt = Number(playheadTime || 0);
    setClipActionBusy(true);
    setCaptionStatus('Dividindo o corte no ponto selecionado...');
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/split', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ split_at: splitAt })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível dividir o corte.');
      const projectResponse = await fetch(API + '/projects/' + job.id);
      const project = await projectResponse.json();
      if (!projectResponse.ok) throw new Error(project.detail || 'Corte dividido, mas não foi possível atualizar a timeline.');
      setJob(project);
      setClipStates(current => ({ ...current, [clip.name]: { ...(current[clip.name] || {}), deleted: true, approved: false },
        ...Object.fromEntries((result.clips || []).map(name => [name, { approved: false, deleted: false, edit_settings: {} }])) }));
      const firstNewIndex = project.clips.findIndex(item => item.name === result.clips?.[0]);
      setPreviewClipIndex(Math.max(0, firstNewIndex));
      setSelectionRange(null);
      setTrimStart(0); setTrimEnd(0); setFadeIn(0); setFadeOut(0); 
      setProjectEditsConfirmed(false); setFinalStatus({ status: 'not_started' });
      setPreviewVersion(value => value + 1);
      setCaptionStatus(result.message || 'Corte dividido com sucesso.');
    } catch (err) { setCaptionStatus(err.message || 'Falha ao dividir o corte.'); }
    finally { setClipActionBusy(false); }
  };

  const seekPreview = (event) => {
    const video = previewVideoRef.current;
    if (!video) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const duration = Number(video.duration || job?.clips?.[previewClipIndex]?.duration || 0);
    if (duration > 0) { video.currentTime = ratio * duration; setPlayheadTime(video.currentTime); }
  };

  const syncPreviewAudio = () => {
    const video = previewVideoRef.current, audio = previewAudioRef.current;
    if (!video || !audio || !audioPreviewUrl) return;
    const clipOffset = (job?.clips || []).slice(0, previewClipIndex).reduce(
      (sum, clip) => sum + (clipStates[clip.name]?.deleted ? 0 : Number(clip.duration || 0)), 0
    );
    const projectTime = clipOffset + Number(video.currentTime || 0);
    const trackStart = Math.max(0, Number(audioTrackOffset || 0));
    const trackDuration = Math.max(0, Number(audioTrackDuration || 0));
    const trackEnd = trackStart + trackDuration;
    const insideAudioClip = trackDuration > 0 && projectTime >= trackStart && projectTime < trackEnd;
    if (!insideAudioClip || audioTrackMuted) {
      if (!audio.paused) audio.pause();
      return;
    }
    const sourceTime = projectTime - trackStart;
    const sourceDuration = Number(audio.duration || 0);
    if (sourceDuration > 0 && sourceTime >= sourceDuration) {
      audio.pause();
      return;
    }

    // Reproduz os fades em tempo real durante a revisão na timeline.
    // O cálculo usa o tempo local do corte atual, sem alterar a imagem.
    const currentClip = (job?.clips || [])[previewClipIndex];
    const clipLocalTime = Math.max(0, projectTime - clipOffset);
    const clipSettings = clipStates[currentClip?.name]?.edit_settings || {};
    const selectedFadeIn = Math.max(0, Number(clipSettings.fade_in ?? (currentClip?.name === job?.clips?.[previewClipIndex]?.name ? fadeIn : 0)) || 0);
    const selectedFadeOut = Math.max(0, Number(clipSettings.fade_out ?? (currentClip?.name === job?.clips?.[previewClipIndex]?.name ? fadeOut : 0)) || 0);
    const clipDuration = Math.max(0, Number(currentClip?.duration || video.duration || 0));
    let fadeGain = 1;
    if (selectedFadeIn > 0 && clipLocalTime < selectedFadeIn) fadeGain = Math.min(fadeGain, clipLocalTime / selectedFadeIn);
    if (selectedFadeOut > 0 && clipDuration - clipLocalTime < selectedFadeOut) fadeGain = Math.min(fadeGain, Math.max(0, (clipDuration - clipLocalTime) / selectedFadeOut));
    audio.volume = Math.max(0, Math.min(1, audioTrackVolume * fadeGain));

    if (Math.abs(audio.currentTime - sourceTime) > 0.2) audio.currentTime = sourceTime;
    if (!video.paused && audio.paused) audio.play().catch(() => {});
  };

  const togglePreviewPlayback = async () => {
    const video = previewVideoRef.current, audio = previewAudioRef.current;
    if (!video) return;
    if (video.paused) {
      try { if (audio && audioPreviewUrl && !audioTrackMuted) { syncPreviewAudio(); await audio.play(); } await video.play(); setVideoPlaying(true); }
      catch (err) { setCaptionStatus('Não foi possível reproduzir o áudio: ' + (err.message || 'falha de reprodução')); }
    } else { video.pause(); audio?.pause(); setVideoPlaying(false); }
  };

  const updateCaptionStyle = (patch, applyAll = false) => {
    setCaptionDrafts(current => current.map((item, index) => (!applyAll && index !== captionIndex) ? item : ({ ...item, style: { ...(item.style || {}), ...patch } })));
    setCaptionStyleDraft(current => ({ ...current, ...patch }));
  };

  const clearClipAdjustments = async () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name || captionBusy) return;
    const defaults = { fade_in: 0, fade_out: 0, trim_start: 0, trim_end: 0,
      transition_after: transitionByClip[clip.name] || 'cut', mute_original_audio: false,
      brightness: 0, contrast: 1, saturation: 1, original_volume: 1, music_volume: 0.12, effect: 'none' };
    pushEditHistory();
    setTrimStart(0); setTrimEnd(0); setFadeIn(0); setFadeOut(0);
    setColorSettings({ brightness: 0, contrast: 1, saturation: 1 });
    setAudioSettings({ original_volume: 1, music_volume: 0.12 });
    setTimelineAudioEnabled(true); setClipEffect('none'); setSelectionRange(null);
    setProjectEditsConfirmed(false); setCaptionBusy(true); setCaptionStatus('Limpando ajustes do corte...');
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subtitles: captionDrafts, text_overlays: textOverlayDrafts, image_overlays: imageOverlayDrafts, edit_settings: defaults })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível limpar os ajustes.');
      setClipStates(current => ({ ...current, [clip.name]: { ...(current[clip.name] || {}), approved: false, edit_settings: defaults } }));
      setCaptionStatus('Ajustes restaurados aos valores originais. Confirme novamente o projeto para exportar.');
      setPreviewUrl(''); setPreviewVersion(v => v + 1);
    } catch (err) { setCaptionStatus(err.message || 'Falha ao limpar os ajustes.'); }
    finally { setCaptionBusy(false); }
  };

  const applySelectedClipEffect = async () => {
    if (previewAsset === 'intro' || previewAsset === 'credits') {
      const kind = previewAsset;
      setAssetEffects(current => ({ ...current, [kind]: clipEffect }));
      setProjectEditsConfirmed(false);
      setCaptionStatus('Efeito aplicado somente à ' + (kind === 'intro' ? 'INTRO' : 'CRÉDITOS') + '.');
      setShowEffectsPicker(false);
      return;
    }
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name || captionBusy) return;
    const previousEffect = clipStates[clip.name]?.edit_settings?.effect || 'none';
    const nextSettings = {
      ...(clipStates[clip.name]?.edit_settings || {}),
      effect: clipEffect
    };
    setCaptionBusy(true);
    setCaptionStatus('Aplicando efeito ao corte selecionado...');
    setProjectEditsConfirmed(false);
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ edit_settings: nextSettings })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível aplicar o efeito.');
      setClipStates(current => ({
        ...current,
        [clip.name]: {
          ...(current[clip.name] || {}),
          approved: false,
          edit_settings: nextSettings
        }
      }));
      setCaptionStatus('Efeito aplicado ao corte na timeline. A prévia permanece aberta.');
    } catch (err) {
      setClipEffect(previousEffect);
      setCaptionStatus(err.message || 'Falha ao aplicar o efeito.');
    } finally {
      setCaptionBusy(false);
    }
  };

  const saveClipEdits = async () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name) {
      setCaptionStatus('Não foi possível salvar: selecione um corte válido na timeline.');
      return;
    }
    if (captionBusy || clipActionBusy) return;
    setProjectEditsConfirmed(false);
    setCaptionBusy(true);
    setCaptionStatus('Salvando texto e ajustes do corte...');
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtitles: captionDrafts,
          text_overlays: textOverlayDrafts,
          image_overlays: imageOverlayDrafts,
          edit_settings: {
            fade_in: Number(fadeIn), fade_out: Number(fadeOut), fade_target: 'music',
            trim_start: Number(trimStart), trim_end: Number(trimEnd),
            transition_after: transitionByClip[clip.name] || 'cut',
            mute_original_audio: !timelineAudioEnabled,
            ...colorSettings, ...audioSettings, effect: clipEffect
          }
        })
      });
      const responseText = await response.text();
      let result = {};
      try { result = responseText ? JSON.parse(responseText) : {}; }
      catch { throw new Error('O servidor respondeu em um formato inesperado ao salvar as edições.'); }
      if (!response.ok) throw new Error(result.detail || result.message || 'Não foi possível aplicar as edições.');
      setClipStates(current => ({
        ...current,
        [clip.name]: {
          ...(current[clip.name] || {}),
          approved: false,
          edit_settings: {
            fade_in: Number(fadeIn), fade_out: Number(fadeOut), fade_target: 'music',
            trim_start: Number(trimStart), trim_end: Number(trimEnd),
            transition_after: transitionByClip[clip.name] || 'cut',
            mute_original_audio: !timelineAudioEnabled,
            ...colorSettings, ...audioSettings, effect: clipEffect
          }
        }
      }));
      setCaptionTimelineByClip(current => ({ ...current, [clip.name]: captionDrafts }));
      setTextOverlayTimelineByClip(current => ({ ...current, [clip.name]: textOverlayDrafts }));
      setImageOverlayTimelineByClip(current => ({ ...current, [clip.name]: imageOverlayDrafts }));
      setProjectEditsConfirmed(false);
      setCaptionStatus('Alterações salvas. A prévia foi mantida; revise os cortes antes de gerar o vídeo final.');
    } catch (err) {
      setCaptionStatus(err.message || 'Falha ao editar o corte.');
    } finally {
      setCaptionBusy(false);
    }
  };

  const saveTextOverlays = async () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name || captionBusy) return;
    setCaptionBusy(true);
    try {
      const endpoint = API + '/outputs/' + encodeURIComponent(clip.name) + '/captions';
      const response = await fetch(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text_overlays: textOverlayDrafts }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível salvar o texto livre.');
      const verify = await fetch(endpoint, { cache: 'no-store' });
      const saved = await verify.json();
      if (!verify.ok || !Array.isArray(saved.text_overlays)) throw new Error('O backend não confirmou o salvamento do texto.');
      setTextOverlayDrafts(saved.text_overlays);
      setTextOverlayTimelineByClip(current=>({...current,[clip.name]:saved.text_overlays}));
      setClipStates(current=>({...current,[clip.name]:{...(current[clip.name]||{}),approved:false}}));
      setProjectEditsConfirmed(false);
      setTextOverlayModalOpen(false);
      setCaptionStatus(result.message || 'Texto livre salvo.');
    } catch (err) { setCaptionStatus(err.message || 'Falha ao salvar o texto livre.'); }
    finally { setCaptionBusy(false); }
  };


  const addTimelineImage = async (selectedFile) => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name || !selectedFile) return;
    const form = new FormData(); form.append('file', selectedFile);
    setCaptionBusy(true); setCaptionStatus('Enviando imagem para a faixa de sobreposição...');
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/images', { method: 'POST', body: form });
      const responseText = await response.text();
      let result = {};
      try { result = responseText ? JSON.parse(responseText) : {}; } catch { result = { detail: responseText.slice(0, 300) }; }
      if (!response.ok) throw new Error('Falha no envio (HTTP ' + response.status + '): ' + (result.detail || 'O backend não aceitou a imagem.'));
      if (!result.file) throw new Error('O backend recebeu a solicitação, mas não retornou o arquivo da imagem.');
      const start = Math.max(0, Math.min(Math.max(0, Number(clip.duration || 0) - 0.5), Number(playheadTime || 0)));
      const next = { file: result.file, name: result.name || selectedFile.name, previewSrc: URL.createObjectURL(selectedFile), start, end: Math.min(Number(clip.duration || 0), start + 3), style: { width: 22, x: 72, y: 72, opacity: 1, effect: 'none' } };
      const updated = [...(imageOverlayTimelineByClip[clip.name] || imageOverlayDrafts), next];
      setImageOverlayDrafts(updated); setImageOverlayTimelineByClip(current => ({ ...current, [clip.name]: updated }));
      setImageOverlayIndex(updated.length - 1);
      setSelectedImageOverlay({ clipIndex: previewClipIndex, clipName: clip.name, index: updated.length - 1 });
      setImageOverlayModalOpen(true); setProjectEditsConfirmed(false);
      setCaptionStatus('Imagem adicionada. Ajuste tamanho, posição e duração; depois salve as edições.');
    } catch (err) { setCaptionStatus(err.message || 'Falha ao adicionar imagem.'); window.alert(err.message || 'Falha ao adicionar imagem à timeline.'); }
    finally { setCaptionBusy(false); }
  };
  const handleImagePointerDown = (event, segment, overlay, index) => {
    if (timelineTrackLocked) return;
    event.stopPropagation();
    const edge = event.target.closest('[data-resize-edge]')?.dataset.resizeEdge || 'move';
    imageDragRef.current = { clipName: segment.clip.name, clipIndex: segment.index, index, edge, startX: event.clientX,
      start: Number(overlay.start || 0), end: Number(overlay.end || 0),
      laneWidth: Math.max(event.currentTarget.parentElement.scrollWidth || 0, event.currentTarget.parentElement.getBoundingClientRect().width || 0), duration: segment.duration };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const handleImagePointerUp = (event, segment, overlay, index) => {
    const drag=imageDragRef.current;if(!drag||drag.clipName!==segment.clip.name||drag.index!==index)return;imageDragRef.current=null;
    const delta=(event.clientX-drag.startX)/Math.max(1,drag.laneWidth)*totalTimelineDurationRef.current;
    if(drag.edge==='move'&&Math.abs(delta)<0.25){setSelectedImageOverlay({clipIndex:segment.index,clipName:segment.clip.name,index});setPreviewClipIndex(segment.index);return;}
    let destination=segment,nextStart=drag.start,nextEnd=drag.end;
    if(drag.edge==='move'){
      const length=Math.max(0.1,drag.end-drag.start),globalStart=Math.max(0,Math.min(totalTimelineDurationRef.current-0.1,segment.offset+drag.start+delta));
      destination=timelineSegmentsRef.current.find(item=>globalStart>=item.offset&&globalStart<item.offset+item.duration)||timelineSegmentsRef.current[timelineSegmentsRef.current.length-1]||segment;
      nextStart=Math.max(0,Math.min(destination.duration-0.1,globalStart-destination.offset));nextEnd=Math.min(destination.duration,nextStart+length);
      const source=imageOverlayTimelineByClip[segment.clip.name]||[],moved=source[index],sourceNext=source.filter((_,i)=>i!==index); dirtyTimelineOverlayClipsRef.current.add(segment.clip.name); dirtyTimelineOverlayClipsRef.current.add(destination.clip.name); const target=destination.clip.name===segment.clip.name?sourceNext:(imageOverlayTimelineByClip[destination.clip.name]||[]),inserted=target.length,item={...moved,start:Number(nextStart.toFixed(3)),end:Number(nextEnd.toFixed(3))};
      setImageOverlayTimelineByClip(current=>({...current,[segment.clip.name]:sourceNext,[destination.clip.name]:[...target,item]}));
      if(job?.clips?.[previewClipIndex]?.name===segment.clip.name)setImageOverlayDrafts(sourceNext);if(job?.clips?.[previewClipIndex]?.name===destination.clip.name)setImageOverlayDrafts([...target,item]);
      setSelectedImageOverlay({clipIndex:destination.index,clipName:destination.clip.name,index:inserted});
    }else{
      if(drag.edge==='left')nextStart=Math.max(0,Math.min(drag.end-0.1,drag.start+delta));else nextEnd=Math.max(drag.start+0.1,Math.min(drag.duration,drag.end+delta));
      const updated=(imageOverlayTimelineByClip[segment.clip.name]||[]).map((item,i)=>i===index?{...item,start:Number(nextStart.toFixed(3)),end:Number(nextEnd.toFixed(3))}:item);
      setImageOverlayTimelineByClip(current=>({...current,[segment.clip.name]:updated}));if(job?.clips?.[previewClipIndex]?.name===segment.clip.name)setImageOverlayDrafts(updated);
      setSelectedImageOverlay({clipIndex:segment.index,clipName:segment.clip.name,index});
    }
    setPreviewClipIndex(destination.index);setProjectEditsConfirmed(false);setCaptionStatus(drag.edge==='move'?'Imagem movida para a posição escolhida na timeline.':'Duração da imagem ajustada. Salve as edições para confirmar.');
  };  const deleteTextOverlay = async (clip, index) => {
    if (!clip?.name) return;
    const updated = (textOverlayTimelineByClip[clip.name] || []).filter((_, itemIndex) => itemIndex !== index);
    dirtyTimelineOverlayClipsRef.current.add(clip.name);
    setTextOverlayTimelineByClip(current => ({ ...current, [clip.name]: updated }));
    if (clip.name === job?.clips?.[previewClipIndex]?.name) setTextOverlayDrafts(updated);
    setSelectedTextOverlay(null);
    setProjectEditsConfirmed(false);
    try {
      const response = await fetch(API + '/outputs/' + encodeURIComponent(clip.name) + '/captions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text_overlays: updated })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível excluir o texto.');
      setCaptionStatus('Texto excluído e alteração salva.');
    } catch (err) {
      setCaptionStatus('O texto foi removido da timeline, mas não foi possível salvar a exclusão: ' + (err.message || 'erro desconhecido'));
    }
  };

  const addFreeText = () => {
    const duration = Number(job?.clips?.[previewClipIndex]?.duration || 0);
    const start = Math.max(0, Math.min(Math.max(0, duration - 0.5), Number(playheadTime || 0)));
    const end = Math.min(duration, start + 3);
    const next = { start, end: Math.max(start + 0.1, end), text: 'Seu texto aqui',
      style: { font_size: 66, color: '#FFFFFF', font_family: 'Arial', position: 'center' } };
    const updated = [...textOverlayDrafts, next];
    setTextOverlayDrafts(updated);
    setTextOverlayTimelineByClip(current=>({...current,[job.clips[previewClipIndex].name]:updated}));
    setTextOverlayIndex(updated.length - 1);
    setTextOverlayModalOpen(true);
    setProjectEditsConfirmed(false);
  };

  const handleTextOverlayPointerDown = (event, segment, overlay, index) => {
    if (timelineTrackLocked) return;
    event.stopPropagation();
    const edge = event.target.closest('[data-resize-edge]')?.dataset.resizeEdge || 'move';
    textOverlayDragRef.current = { clipName: segment.clip.name, clipIndex: segment.index, index, edge,
      startX: event.clientX, start: Number(overlay.start || 0), end: Number(overlay.end || 0),
      laneWidth: Math.max(event.currentTarget.parentElement.scrollWidth || 0, event.currentTarget.parentElement.getBoundingClientRect().width || 0),
      duration: segment.duration };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const handleTextOverlayPointerUp = (event, segment, overlay, index) => {
    const drag=textOverlayDragRef.current;if(!drag||drag.clipName!==segment.clip.name||drag.index!==index)return;textOverlayDragRef.current=null;
    const delta=(event.clientX-drag.startX)/Math.max(1,drag.laneWidth)*totalTimelineDurationRef.current;
    if(drag.edge==='move'&&Math.abs(delta)<0.35){setSelectedTextOverlay({clipIndex:segment.index,clipName:segment.clip.name,index});setPreviewClipIndex(segment.index);return;}
    let destination=segment,nextStart=drag.start,nextEnd=drag.end;
    if(drag.edge==='move'){
      const length=Math.max(0.1,drag.end-drag.start),globalStart=Math.max(0,Math.min(totalTimelineDurationRef.current-0.1,segment.offset+drag.start+delta));
      destination=timelineSegmentsRef.current.find(item=>globalStart>=item.offset&&globalStart<item.offset+item.duration)||timelineSegmentsRef.current[timelineSegmentsRef.current.length-1]||segment;
      nextStart=Math.max(0,Math.min(destination.duration-0.1,globalStart-destination.offset));nextEnd=Math.min(destination.duration,nextStart+length);
      const source=textOverlayTimelineByClip[segment.clip.name]||[],moved=source[index],sourceNext=source.filter((_,i)=>i!==index); dirtyTimelineOverlayClipsRef.current.add(segment.clip.name); dirtyTimelineOverlayClipsRef.current.add(destination.clip.name); const target=destination.clip.name===segment.clip.name?sourceNext:(textOverlayTimelineByClip[destination.clip.name]||[]),inserted=target.length,item={...moved,start:Number(nextStart.toFixed(3)),end:Number(nextEnd.toFixed(3))};
      setTextOverlayTimelineByClip(current=>({...current,[segment.clip.name]:sourceNext,[destination.clip.name]:[...target,item]}));
      if(job?.clips?.[previewClipIndex]?.name===segment.clip.name)setTextOverlayDrafts(sourceNext);if(job?.clips?.[previewClipIndex]?.name===destination.clip.name)setTextOverlayDrafts([...target,item]);
      setSelectedTextOverlay({clipIndex:destination.index,clipName:destination.clip.name,index:inserted});
    }else{
      if(drag.edge==='left')nextStart=Math.max(0,Math.min(drag.end-0.1,drag.start+delta));else nextEnd=Math.max(drag.start+0.1,Math.min(drag.duration,drag.end+delta));
      const updated=(textOverlayTimelineByClip[segment.clip.name]||[]).map((item,i)=>i===index?{...item,start:Number(nextStart.toFixed(3)),end:Number(nextEnd.toFixed(3))}:item);
      setTextOverlayTimelineByClip(current=>({...current,[segment.clip.name]:updated}));if(job?.clips?.[previewClipIndex]?.name===segment.clip.name)setTextOverlayDrafts(updated);
      setSelectedTextOverlay({clipIndex:segment.index,clipName:segment.clip.name,index});
    }
    setPreviewClipIndex(destination.index);setProjectEditsConfirmed(false);setCaptionStatus('Texto movido para a posição escolhida na timeline. Salve as edições para confirmar.');
  };  const saveCaptionCorrections = async () => {
    const clip = job?.clips?.[previewClipIndex];
    if (!clip?.name || captionBusy) return;
    setCaptionBusy(true);
    setCaptionStatus('Salvando texto das legendas...');
    try {
      const endpoint = API + '/outputs/' + encodeURIComponent(clip.name) + '/captions';
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subtitles: captionDrafts, subtitles_only: true })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || 'Não foi possível salvar as legendas.');

      // Confirma a persistência lendo novamente o arquivo salvo pelo backend.
      const verifyResponse = await fetch(endpoint, { cache: 'no-store' });
      const saved = await verifyResponse.json();
      if (!verifyResponse.ok) throw new Error(saved.detail || 'O texto foi enviado, mas não foi possível confirmar o salvamento.');
      if (!Array.isArray(saved.subtitles) || saved.subtitles.length !== captionDrafts.length) {
        throw new Error('O backend não confirmou todas as legendas salvas.');
      }

      setCaptionDrafts(saved.subtitles);
      setCaptionTimelineByClip((current) => ({ ...current, [clip.name]: saved.subtitles }));
      setClipStates((current) => ({ ...current, [clip.name]: { ...(current[clip.name] || {}), approved: false } }));
      setProjectEditsConfirmed(false);
      setCaptionStatus('Texto salvo e confirmado. Ele será aplicado somente na renderização do vídeo final.');
    } catch (err) {
      setCaptionStatus(err.message || 'Falha ao corrigir as legendas.');
    } finally {
      setCaptionBusy(false);
    }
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

  const startNewProject = () => {
    setActivePage('new');
    setJob(null);
    setUrl('');
    setAdditionalSources([]); setManualRangesBySource({});
    setFile(null);
    setBusy(false);
    setError('');
    setPreviewClipIndex(0);
    setPreviewCandidateId(null);
    setPreviewUrl('');
    setPreviewError('');
    setPlayheadTime(0);
    setCaptionDrafts([]);
    setTextOverlayDrafts([]);
    setTextOverlayTimelineByClip({});
    setTextOverlayModalOpen(false);
    setCaptionStatus('');
    setCaptionModalOpen(false);
    setCaptionIndex(0);
    setClipStates({});
    setCaptionTimelineByClip({});
    setProjectEditsConfirmed(false);
    setConfirmingEdits(false);
    setFinalStatus({ status: 'not_started' });
    setFinalBusy(false);
    setIntroFile(null);
    setCreditsFile(null);
    setAudioFile(null);
    setSelectedTransition('cut');
    setShowTransitionPicker(false);
    setTimelineExpanded(false);
    setTimelineZoom(100);
    setTimelineTool('select');
    setProjectToLoad('');
    setSelectionInitializedJob(null);
    setSelectedCandidates([]);
    setGptEvaluations([]);
    setGptMessage('');
    setShareConsent(false);
    autoSelectionJob.current = null;
  };

  const start = async (modeOverride = generationMode) => {
    if (modeOverride !== 'manual' && (!gptAccess.available || !window.mileclips?.chatgpt?.analyzeTranscript)) {
      setError('Para gerar cortes automaticamente, conecte sua conta ChatGPT e confirme que há um modelo autorizado disponível.');
      return;
    }
    const sources = [...additionalSources, ...(url.trim() ? [{ url: url.trim(), count: Number(count) }] : [])].map(item => ({url:item.url.trim(),count:Number(item.count)}));
    const requestedTotal = sources.reduce((sum, item) => sum + item.count, 0);
    if (additionalSources.length > 0 || sources.length > 1) {
      if (file) { setError('Para combinar vários vídeos, informe URLs do YouTube. O envio de arquivo local continua disponível para projetos com um único vídeo.'); return; }
      if (sources.length > 5 || sources.some(item => !item.url || item.count < 1 || item.count > 5) || requestedTotal > 25) {
        setError('Use até 5 URLs, com 1 a 5 cortes por URL e no máximo 25 cortes no projeto.'); return;
      }
      setError(''); setBusy(true); setJob(null); setProjectEditsConfirmed(false); setClipStates({});
      setFinalStatus({ status: 'not_started' }); setPreviewClipIndex(0); setPreviewCandidateId(null);
      try {
        const combinedClips = [];
        const batchJobIds = [];
        for (let sourceIndex = 0; sourceIndex < sources.length; sourceIndex++) {
          const sourceItem = sources[sourceIndex];
          setError('');
          const created = await fetch(API + '/jobs', { method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({source:sourceItem.url,file_name:null,clips:sourceItem.count,captions,face_tracking:blurBackground,music:false,language}) });
          if (!created.ok) throw new Error(await created.text());
          const child = await created.json();
          batchJobIds.push(child.id);
          let state = child;
          while (!['review_required','error'].includes(state.status)) {
            await new Promise(resolve => setTimeout(resolve, 1200));
            const poll = await fetch(API + '/jobs/' + child.id);
            if (!poll.ok) throw new Error(await poll.text());
            state = await poll.json();
            setJob({id:null,status:'processing',progress:Math.round((sourceIndex/sources.length)*100),message:'Analisando URL '+(sourceIndex+1)+' de '+sources.length+': '+(state.message||'') ,clips:[]});
          }
          if (state.status === 'error') throw new Error('URL '+(sourceIndex+1)+': '+(state.error||state.message||'Falha na análise.'));
          const transcriptResponse = await fetch(API + '/jobs/' + child.id + '/transcript');
          if (!transcriptResponse.ok) throw new Error(await transcriptResponse.text());
          const transcriptData = await transcriptResponse.json();
          let clips = [];
          if (modeOverride === 'manual') {
            const ranges = manualRangesBySource[sourceIndex] || (sourceIndex===0 ? manualCutRanges : []);
            const toSeconds = value => { const parts=String(value||'').trim().split(':').map(Number); return parts.length===2 && parts.every(part=>Number.isFinite(part)&&part>=0) ? parts[0]*60+parts[1] : NaN; };
            clips = ranges.slice(0,sourceItem.count).map(range=>({start:toSeconds(range.start),end:toSeconds(range.end)}));
            if (clips.length!==sourceItem.count || clips.some(item=>!Number.isFinite(item.start)||!Number.isFinite(item.end)||item.end-item.start<5)) throw new Error('Preencha todos os intervalos da URL '+(sourceIndex+1)+' (mínimo de 5 segundos).');
            for(let i=0;i<clips.length;i++) for(let j=i+1;j<clips.length;j++) if(clips[i].start<clips[j].end&&clips[j].start<clips[i].end) throw new Error('Os intervalos da URL '+(sourceIndex+1)+' não podem se sobrepor.');
          } else {
            if (!window.mileclips?.chatgpt?.analyzeTranscript) throw new Error('A análise automática do ChatGPT não está disponível.');
            const analysis = await window.mileclips.chatgpt.analyzeTranscript({transcript:transcriptData.transcript||[],requestedCount:sourceItem.count,consent:true});
            clips = analysis.clips || [];
            if (clips.length !== sourceItem.count) throw new Error('URL '+(sourceIndex+1)+': foram encontrados '+clips.length+' assuntos completos, mas você solicitou '+sourceItem.count+'.');
          }
          const finalized = await fetch(API + '/jobs/' + child.id + '/finalize', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clips})});
          if (!finalized.ok) throw new Error(await finalized.text());
          let finished = null;
          while (!finished || !['completed','error'].includes(finished.status)) {
            await new Promise(resolve => setTimeout(resolve, 1200));
            const poll = await fetch(API + '/jobs/' + child.id);
            if (!poll.ok) throw new Error(await poll.text());
            finished = await poll.json();
            setJob({id:'batch-'+child.id,status:'processing',progress:Math.round(((sourceIndex + (finished.progress||45)/100)/sources.length)*100),message:'Gerando URL '+(sourceIndex+1)+' de '+sources.length+': '+(finished.message||''),clips:[]});
          }
          if (finished.status === 'error') throw new Error('URL '+(sourceIndex+1)+': '+(finished.error||finished.message||'Falha ao renderizar.'));
          combinedClips.push(...(finished.clips||[]).map((clip,index)=>({...clip,source_index:sourceIndex,source_label:'URL '+(sourceIndex+1),source_url:sourceItem.url,source_title:state.source_name||''})));
        }
        const mergeResponse = await fetch(API + '/jobs/merge', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({job_ids:batchJobIds})});
        if (!mergeResponse.ok) throw new Error(await mergeResponse.text());
        const mergedJob = await mergeResponse.json();
        setJob(mergedJob);
        setSelectionInitializedJob(null); setSelectedCandidates([]); setGptEvaluations([]); setShareConsent(false); setGptMessage('');
      } catch (err) { setError(err.message||'Falha ao processar as URLs.'); setJob(null); }
      finally { setBusy(false); }
      return;
    }
    setError('');
    setBusy(true);
    setJob(null);
    setProjectEditsConfirmed(false);
    setClipStates({});
    setFinalStatus({ status: 'not_started' });
    setIntroFile(null); setCreditsFile(null); setAudioFile(null);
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
      } else if (!sources.length) {
        throw new Error('Adicione uma URL ou selecione um vídeo.');
      }

      const response = await fetch(API + '/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: fileName ? null : sources[0].url,
          file_name: fileName,
          clips: Number(sources[0]?.count || count),
          captions: captions,
          face_tracking: blurBackground,
          music: false,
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
    if (generationMode !== 'manual' && (!gptAccess.available || !window.mileclips?.chatgpt?.analyzeTranscript)) {
      setError('A análise automática precisa de uma conta ChatGPT conectada e de um modelo autorizado. Conecte a conta e tente novamente.');
      setGptMessage('');
      return;
    }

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
        if (generationMode === 'manual') {
          const toSeconds = value => { const parts=String(value||'').trim().split(':').map(Number); return parts.length===2 && parts.every(part=>Number.isFinite(part)&&part>=0) ? parts[0]*60+parts[1] : NaN; };
          const clips=manualCutRanges.slice(0,Number(count)).map(range=>({start:toSeconds(range.start),end:toSeconds(range.end)}));
          if(clips.length!==Number(count)||clips.some(item=>!Number.isFinite(item.start)||!Number.isFinite(item.end)||item.end-item.start<5)) throw new Error('Preencha início e fim válidos para todos os cortes (mínimo de 5 segundos).');
          for(let i=0;i<clips.length;i++) for(let j=i+1;j<clips.length;j++) if(clips[i].start<clips[j].end&&clips[j].start<clips[i].end) throw new Error('Os intervalos dos cortes não podem se sobrepor.');
          const manualResponse=await fetch(API+'/jobs/'+job.id+'/finalize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clips})});
          if(!manualResponse.ok) throw new Error(await manualResponse.text());
          setJob(current=>({...current,status:'rendering',progress:45,message:'Intervalos manuais definidos. Renderizando cortes...'}));
          return;
        }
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

  const saveBranding = async () => {
    setBrandingBusy(true); setBrandingMessage('');
    try {
      const saved = await window.mileclips.saveBranding(brandingDraft);
      setBranding(saved); setBrandingDraft(saved);
      setBrandingMessage('Identidade visual salva e aplicada. Reinicie o aplicativo para atualizar a tela de inicialização.');
    } catch (err) { setBrandingMessage(err.message || 'Não foi possível salvar as configurações.'); }
    finally { setBrandingBusy(false); }
  };

  const chooseBrandLogo = (selectedFile) => {
    if (!selectedFile) return;
    if (!['image/png','image/jpeg'].includes(selectedFile.type)) { setBrandingMessage('Use uma imagem PNG ou JPG.'); return; }
    if (selectedFile.size > 3 * 1024 * 1024) { setBrandingMessage('A logo deve ter no máximo 3 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => setBrandingDraft(current => ({ ...current, logoDataUrl: String(reader.result || '') }));
    reader.onerror = () => setBrandingMessage('Não foi possível ler a imagem selecionada.');
    reader.readAsDataURL(selectedFile);
  };

  const totalRequestedClips = additionalSources.reduce((sum,item)=>sum+Number(item.count||0),0) + (url.trim()?Number(count):0);
  const engineReady = health?.status === 'ok' && health?.ffmpeg && health?.ffprobe;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandIcon">{branding.logoDataUrl ? <img src={branding.logoDataUrl} alt="Logo"/> : <Scissors size={23}/>}</div>
          <div><b>{branding.name}</b><small>STUDIO DE CRIAÇÃO</small></div>
        </div>
        <button type="button" className={"nav "+(activePage==='new'?'active':'')} onClick={startNewProject}><Clapperboard size={18}/> Novo projeto</button>
        <button type="button" className={"nav "+(activePage==='library'?'active':'')} onClick={()=>{setActivePage('library');refreshSavedProjects();}}><Video size={18}/> Meus projetos</button>
        <button type="button" className={"nav "+(activePage==='settings'?'active':'')} onClick={()=>setActivePage('settings')}><Settings2 size={18}/> Configurações</button>
        <div className="sideBottom">
          <div className="local">
            <span className="dot" />
            <div><b>Motor local</b><small>{engineReady ? 'API, FFmpeg e FFprobe conectados' : health?.status === 'offline' ? 'Backend offline' : health?.missing?.length ? 'Falta: ' + health.missing.join(' e ') : 'Verificando dependências locais'}</small></div>
          </div>
          <small className="version">{branding.name.toUpperCase()} · v0.1.0</small>
        </div>
      </aside>

      <main>
        <header>
          <div>
            <span className="eyebrow">{branding.name.toUpperCase()}</span>
            <h1>Transforme vídeos em cortes.</h1>
            <p>Encontre os melhores momentos e automatize a edição.</p>
          </div>
          <div className="headerStatuses"><div className="localBadge"><span className="dot" /> PROCESSAMENTO LOCAL</div><div className={"updateStatus update-"+startupStatus.state}><Loader2 size={13} className={startupStatus.state==="checking"?"spin":""}/>{startupStatus.message}</div></div>
        </header>

        {activePage === 'settings' ? <section className="settingsPage">
          <div className="pageHeading"><span className="eyebrow">PERSONALIZAÇÃO</span><h1>Configurações</h1><p>Defina a identidade visual que será usada em todo o MileClips.</p></div>
          <div className="panel settingsPanel">
            <div className="panelTitle"><span className="step"><Settings2 size={17}/></span><div><h2>Identidade do aplicativo</h2><p>Na primeira execução, o padrão é MileClips AI com a logomarca original.</p></div></div>
            <label className="fieldLabel">NOME DO APLICATIVO</label>
            <input className="brandingInput" value={brandingDraft.name} maxLength={48} onChange={event=>setBrandingDraft(current=>({...current,name:event.target.value}))} placeholder="MileClips AI"/>
            <label className="fieldLabel">LOGOMARCA (PNG OU JPG · ATÉ 3 MB)</label>
            <div className="brandingLogoRow">
              <div className="brandingLogoPreview">{brandingDraft.logoDataUrl ? <img src={brandingDraft.logoDataUrl} alt="Prévia da logo"/> : <div className="brandIcon"><Scissors size={25}/></div>}</div>
              <label className="uploadBrandLogo">Escolher imagem<input type="file" accept="image/png,image/jpeg" onChange={event=>chooseBrandLogo(event.target.files?.[0])}/></label>
              <button type="button" className="editSecondary" onClick={()=>setBrandingDraft(current=>({...current,logoDataUrl:''}))}>Usar logo padrão</button>
            </div>
            <div className="brandingPreview"><span className="fieldLabel">PRÉVIA</span><div className="brandingPreviewCard">{brandingDraft.logoDataUrl ? <img src={brandingDraft.logoDataUrl} alt="Logo"/> : <div className="brandIcon"><Scissors size={22}/></div>}<strong>{brandingDraft.name.trim()||'MileClips AI'}</strong></div></div>
            {brandingMessage && <p className="chatNotice">{brandingMessage}</p>}
            <button type="button" className="primaryButton saveBrandingButton" disabled={brandingBusy||!brandingDraft.name.trim()} onClick={saveBranding}>{brandingBusy?<Loader2 className="spin" size={15}/>:<CheckCircle2 size={15}/>} Salvar identidade</button>
          </div>
        </section> : activePage === 'library' ? <section className="libraryPage">
          <div className="pageHeading"><span className="eyebrow">BIBLIOTECA LOCAL</span><h1>Meus projetos</h1><p>Projetos e vídeos salvos neste computador.</p></div>
          <div className="libraryToolbar"><button type="button" className="paste" onClick={refreshSavedProjects}><FolderOpen size={15}/> Atualizar lista</button></div>
          {savedProjects.length ? <div className="savedProjectGrid">{savedProjects.map(item=><article className="savedProjectCard" key={item.id}><div className="savedProjectIcon"><Video size={22}/></div><div className="savedProjectInfo"><strong>{item.name||'Projeto sem nome'}</strong><small>{item.clips} cortes · {item.final_ready?'Vídeo final disponível':'Em edição'}</small></div><div className="savedProjectActions"><button type="button" className="primaryButton" onClick={async()=>{await reopenSavedProjectFor(item.id);}}>Abrir projeto</button><button type="button" className="deleteProjectButton" onClick={()=>deleteSavedProject(item.id)} title="Excluir projeto"><Trash2 size={15}/> Excluir</button></div></article>)}</div> : <div className="panel libraryEmpty"><FolderOpen size={28}/><h2>Nenhum corte salvo ainda</h2><p>Quando você gerar cortes, seus projetos aparecerão aqui.</p><button type="button" className="primaryButton" onClick={()=>setActivePage('new')}>Criar novo projeto</button></div>}
        </section> : <div className="content">
          <section className="left">
            <div className="panel source">
              <div className="panelTitle">
                <span className="step">01</span>
                <div><h2>Adicionar vídeo</h2><p>Use uma URL autorizada ou um arquivo do computador.</p></div>
              </div>
              <label className="fieldLabel">URL DO YOUTUBE</label>
              {additionalSources.map((source,index)=><div className="committedSourceRow" key={index}>
                <div className="committedSourceInfo"><b>URL {index+1}</b><span title={source.url}>{source.url}</span><small>{source.count} cortes</small></div>
                <button type="button" className="paste" title="Remover URL" onClick={()=>setAdditionalSources(items=>items.filter((_,i)=>i!==index))}><Minus size={14}/></button>
              </div>)}
              <div className="urlInput">
                <LinkIcon size={18} />
                <input value={url} onChange={event=>{setUrl(event.target.value);if(event.target.value)setFile(null);}} placeholder={additionalSources.length ? "Cole a próxima URL do YouTube..." : "https://www.youtube.com/watch?v=..."}/>
                <select aria-label="Quantidade de cortes desta URL" value={count} onChange={event=>setCount(Number(event.target.value))}>{[1,2,3,4,5].map(value=><option key={value} value={value}>{value} cortes</option>)}</select>
                <button type="button" className="paste" onClick={async()=>{try{setUrl(await navigator.clipboard.readText());setFile(null);}catch{}}}>Colar</button>
              </div>
              {additionalSources.length<5 && <button type="button" className="paste addSourceButton" style={{marginTop:10}} disabled={!url.trim() || totalRequestedClips>25} onClick={()=>{
                const next=[...additionalSources,{url:url.trim(),count:Number(count)}];
                if(next.length>5 || next.reduce((sum,item)=>sum+Number(item.count),0)>25){setError('O projeto permite até 5 URLs e 25 cortes no total.');return;}
                setAdditionalSources(next);setUrl('');setCount(1);setFile(null);setError('');
              }}><Plus size={15}/> Adicionar URL ({additionalSources.length}/5)</button>}
              <small className="manualCutsTotal">URLs adicionadas: {additionalSources.length}/5 · Total solicitado: {totalRequestedClips}/25 cortes</small>
              <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: 'rgba(255,255,255,0.035)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <b style={{ fontSize: 12 }}>Conectar conta do YouTube</b>
                    <small style={{ display: 'block', color: youtubeConnected ? '#35c77a' : undefined, opacity: 0.9, marginTop: 4 }}>
                      {youtubeConnected ? '✓ Conectado ao YouTube' : youtubeCookiesStatus}
                    </small>
                  </div>
                  <select value={youtubeBrowser} disabled={youtubeBrowserBusy || youtubeVerifyBusy}
                    onChange={(event) => setYoutubeBrowser(event.target.value)}
                    style={{ minWidth: 145, padding: '8px 10px', borderRadius: 8 }}>
                    <option value="edge">Microsoft Edge</option>
                    <option value="chrome">Google Chrome</option>
                    <option value="firefox">Mozilla Firefox</option>
                  </select>
                  <button type="button" className="paste" disabled={youtubeBrowserBusy || youtubeVerifyBusy}
                    onClick={connectYoutubeBrowser}>
                    {youtubeBrowserBusy ? 'Abrindo...' : 'Abrir YouTube'}
                  </button>
                  <button type="button" className="paste" disabled={youtubeBrowserBusy || youtubeVerifyBusy}
                    onClick={verifyYoutubeConnection}>
                    {youtubeVerifyBusy ? 'Verificando...' : 'Verificar conexão'}
                  </button>
                </div>
                <small style={{ display: 'block', opacity: 0.65, marginTop: 8 }}>
                  Entre na sua conta Google, feche completamente o navegador (inclusive processos em segundo plano) e clique em Verificar conexão. O MileClips só mostrará Conectado ao YouTube após validar a sessão. A senha não é armazenada pelo aplicativo.
                </small>
                <details style={{ marginTop: 10 }}>
                  <summary style={{ cursor: 'pointer', fontSize: 11, opacity: 0.75 }}>Opção avançada: importar cookies.txt</summary>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
                    <label style={{ cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                      {youtubeCookiesBusy ? 'Aguarde...' : 'Selecionar cookies.txt'}
                      <input type="file" accept=".txt,text/plain" disabled={youtubeCookiesBusy}
                        style={{ display: 'block', maxWidth: 190, fontSize: 11, marginTop: 5 }}
                        onChange={(event) => { uploadYoutubeCookies(event.target.files?.[0]); event.target.value = ''; }} />
                    </label>
                    <button type="button" className="paste" disabled={youtubeCookiesBusy}
                      onClick={clearYoutubeCookies}>Remover cookies importados</button>
                  </div>
                  <small style={{ display: 'block', opacity: 0.65, marginTop: 6 }}>Se houver cookies.txt importado, ele terá prioridade sobre a sessão do navegador.</small>
                </details>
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
                <div><h2>Configurar cortes</h2><p>Defina quantos assuntos completos a IA deve encontrar. A duração será decidida pela Inteligência IA.</p></div>
              </div>
              <div className="twoFields">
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
              </div>
            </div>

            <div className="generateGroup">
              <div className="generate generateDisplay" aria-label={busy || job?.status === 'processing' ? 'Processando vídeo' : 'Gerar Cortes'}>
                {busy || job?.status === 'processing' ? <Loader2 className="spin" /> : <Zap size={19} />}
                {busy || job?.status === 'processing' ? 'Processando vídeo...' : 'Gerar Cortes'}
                <span>→</span>
              </div>
              <div className="generationModeChoices">
                <button type="button" className={generationMode==='manual'?'selected':''} disabled={busy} onClick={()=>{setGenerationMode('manual');setManualModalOpen(true);}}>Manual</button>
                <button type="button" className={generationMode==='automatic'?'selected':''} disabled={busy} onClick={()=>{setGenerationMode('automatic');setManualModalOpen(false);start('automatic');}}>Automático</button>
              </div>
            </div>
            {!engineReady && <p className="apiError">{health?.status === "offline" ? "Backend local não respondeu. Feche e abra pelo atalho MileClips AI." : health?.missing?.length ? "Dependência ausente: " + health.missing.join(" e ") + ". Instale-a ou configure o PATH e reinicie o aplicativo." : "Aguardando a confirmação do backend local."}</p>}
            {error && <p className="error">{error}</p>}
          </section>

          <section className="right">
            <div className={"preview panel "+(timelineExpanded?"previewWorkspaceExpanded":"")}>
              <div className="previewHead">
                <div><span className="fieldLabel">PRÉVIA DO PROJETO</span><h2>Seu conteúdo, em formato vertical.</h2></div>
                <MonitorPlay size={22} />
              </div>
              <div className="phone">
                {job?.status === "completed" && job?.clips?.length > 0 ? (
                  previewUrl ? <>
                    <video ref={previewVideoRef} className="previewVideo" style={{ filter: `brightness(${1 + Number(colorSettings.brightness || 0)}) contrast(${Number(colorSettings.contrast || 1)}) saturate(${Number(colorSettings.saturation || 1)})${({ grayscale: " grayscale(1)", sepia: " sepia(1)", vivid: " saturate(1.5) contrast(1.12)", warm: " sepia(0.28) saturate(1.15)", cool: " hue-rotate(12deg) saturate(1.1)", cinematic: " contrast(1.22) saturate(0.82) brightness(0.975)", invert: " invert(1)", blur: " blur(2px)", sharpen: " contrast(1.15)" }[clipEffect] || "")}`, transform: clipEffect === "zoom" ? "scale(1.08)" : clipEffect === "slide" ? "translateX(3%)" : clipEffect === "mirror" ? "scaleX(-1)" : "none" }} src={previewAsset === 'intro' ? introPreviewUrl : previewAsset === 'credits' ? creditsPreviewUrl : previewUrl} controls playsInline preload="metadata" muted={!timelineAudioEnabled}
                      onTimeUpdate={(event) => { setPlayheadTime(event.currentTarget.currentTime); syncPreviewAudio(); }}
                      onSeeking={syncPreviewAudio}
                      onPlay={() => { setVideoPlaying(true); syncPreviewAudio(); }}
                      onPause={(event) => { if (!event.currentTarget.ended) { setVideoPlaying(false); previewAudioRef.current?.pause(); } }}
                      onEnded={() => { if(previewAsset==='intro'){const nextIndex=job?.clips?.findIndex((clip)=>!clipStates[clip.name]?.deleted)??-1;if(nextIndex>=0){autoPlayNextClipRef.current=true;setPreviewAsset(null);setPreviewClipIndex(nextIndex);setPlayheadTime(0);}else if(creditsFile){autoPlayNextClipRef.current=true;setPreviewAsset('credits');setPlayheadTime(0);}else setVideoPlaying(false);return;} if(previewAsset==='credits'){setVideoPlaying(false);previewAudioRef.current?.pause();setPlayheadTime(creditsDuration);return;} const nextIndex = job?.clips?.findIndex((clip,index) => index > previewClipIndex && !clipStates[clip.name]?.deleted) ?? -1; if (nextIndex >= 0) { autoPlayNextClipRef.current = true; setPreviewClipIndex(nextIndex); setPlayheadTime(0); } else if(creditsFile){autoPlayNextClipRef.current=true;setPreviewAsset('credits');setPlayheadTime(0);} else { setVideoPlaying(false); previewAudioRef.current?.pause(); } }}
                      onLoadedMetadata={(event) => { const pending=timelinePendingSeekRef.current; const clipName=job?.clips?.[previewClipIndex]?.name; if(pending && pending.clipName===clipName){event.currentTarget.currentTime=Math.min(pending.time,Math.max(0,event.currentTarget.duration||pending.time));timelinePendingSeekRef.current=null;} setPlayheadTime(event.currentTarget.currentTime); syncPreviewAudio(); }} onCanPlay={(event)=>{if(autoPlayNextClipRef.current){autoPlayNextClipRef.current=false;event.currentTarget.play().then(()=>{if(previewAudioRef.current&&audioPreviewUrl&&!audioTrackMuted)previewAudioRef.current.play().catch(()=>{});}).catch(()=>{autoPlayNextClipRef.current=true;});}}} />
                    {audioPreviewUrl && <audio ref={previewAudioRef} src={audioPreviewUrl} preload="auto" muted={audioTrackMuted} />}
                    {captions && timelineTrackVisible && captionDrafts.filter(item => playheadTime >= Number(item.start || 0) && playheadTime < Number(item.end || 0)).map((item,index) =>
                      <div className="previewCaptionOverlay" key={job.clips[previewClipIndex]?.name+'-preview-caption-'+index} style={{ fontSize: `${Math.max(12, Math.min(96, Number(item.style?.font_size || 66))) * 0.17}px`, color: item.style?.color || '#FFFFFF', fontFamily: item.style?.font_family || 'Arial, sans-serif' }}>{item.text}</div>
                    )}
                    {timelineTrackVisible && imageOverlayDrafts.filter(item => playheadTime >= Number(item.start || 0) && playheadTime < Number(item.end || 0)).map((item,index) =>
                      <img className="previewImageOverlay" key={job.clips[previewClipIndex]?.name+'-image-'+index}
                        src={item.previewSrc || (API + '/outputs/' + encodeURIComponent(job.clips[previewClipIndex].name) + '/images/' + item.file)}
                        onError={() => setCaptionStatus('Não foi possível carregar a imagem da sobreposição. Reenvie o arquivo e tente novamente.')}
                        alt={item.name || 'Imagem sobreposta'} style={{ left: Math.min(Number(item.style?.x ?? 72), 100-Number(item.style?.width ?? 22))+'%', top: Math.min(Number(item.style?.y ?? 72), 100-Number(item.style?.width ?? 22))+'%', width: (Number(item.style?.width ?? 22))+'%', opacity: Number(item.style?.opacity ?? 1), filter: item.style?.effect === 'grayscale' ? 'grayscale(1)' : 'none', animation: item.style?.effect === 'zoom' ? 'imageOverlayZoom 1.8s ease-in-out infinite alternate' : 'none' }} />
                    )}
                    {timelineTrackVisible && textOverlayDrafts.filter(item => playheadTime >= Number(item.start || 0) && playheadTime < Number(item.end || 0)).map((item,index) =>
                      <div className={'previewFreeTextOverlay previewFreeText-'+(item.style?.position||'center')} key={job.clips[previewClipIndex]?.name+'-free-text-'+index} style={{ fontSize: `${Math.max(12,Math.min(96,Number(item.style?.font_size||66)))*0.17}px`, color:item.style?.color||'#FFFFFF', fontFamily:item.style?.font_family||'Arial, sans-serif' }}>{item.text}</div>
                    )}
                  </> : <div className="previewLoading">{previewError || 'Preparando prévia...'}</div>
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
                const cutsDuration = timelineClips.reduce((sum,item)=>sum+item.duration,0);
                const introOffset = introFile ? Math.max(0.1, Number(introDuration) || 5) : 0;
                const creditsOffset = creditsFile ? Math.max(0.1, Number(creditsDuration) || 5) : 0;
                const totalDuration = Math.max(0.1, introOffset + cutsDuration + creditsOffset);
                totalTimelineDurationRef.current = totalDuration;
                let offset = introOffset;
                const segments = timelineClips.map(item=>{const segment={...item,offset};offset+=item.duration;return segment;});
                timelineSegmentsRef.current = segments;
                const activeSegment = segments.find(item=>item.index===previewClipIndex);
                const duration = previewAsset === 'intro' ? Math.max(0.1,introDuration) : previewAsset === 'credits' ? Math.max(0.1,creditsDuration) : Math.max(0.1,Number(job.clips[previewClipIndex]?.duration||0));
                const safeTime = Math.min(duration,Math.max(0,playheadTime));
                const globalTime = previewAsset === 'intro' ? Math.min(playheadTime,introDuration) : previewAsset === 'credits' ? introOffset + cutsDuration + playheadTime : (activeSegment?.offset||introOffset)+safeTime;
                const playPercent = (globalTime/totalDuration)*100;
                return <section className={'capcutTimeline '+(timelineExpanded?'timelineExpanded':'')}>
                  <div className="timelineToolbar">
                    <div className="timelineToolGroup">
                      <button type="button" title="Adicionar legenda" onClick={addNewCaption}><Plus size={17}/></button>
                      <button type="button" title="Adicionar texto livre à timeline" onClick={addFreeText}><span style={{fontSize:11,fontWeight:800}}>T+</span></button>
                      <span className="toolDivider"/>
                      <button type="button" className={timelineTool==='select'?'toolActive':''} title="Ferramenta de seleção" onClick={()=>setTimelineTool('select')}><MousePointer2 size={16}/></button>
                      <button type="button" className={timelineTool==='split'?'toolActive':''} title="Ferramenta de divisão: clique na posição desejada" onClick={()=>setTimelineTool('split')}><SplitIcon size={16}/></button>
                      <button type="button" title="Dividir clipe no cursor" disabled={clipActionBusy || playheadTime < Number(trimStart||0)+5 || playheadTime > duration-Number(trimEnd||0)-5} onClick={splitSelectedClip}><Scissors size={16}/></button>
                      <span className="toolDivider"/>
                      <button type="button" title="Desfazer última alteração" disabled={!editHistoryRef.current.past.length} onClick={undoTimelineEdit}><Undo2 size={16}/></button>
                      <button type="button" title="Refazer alteração" disabled={!editHistoryRef.current.future.length} onClick={redoTimelineEdit}><Redo2 size={16}/></button>
                      <button type="button" title="Excluir corte selecionado" onClick={()=>{if(window.confirm('Excluir este corte do projeto? O arquivo original será preservado até a limpeza confirmada.'))saveClipState({deleted:true});}}><Trash2 size={16}/></button>
                    </div>
                    <div className="timelineAssetTools"><input id="timeline-video-import" className="hiddenAudioInput" type="file" accept="video/*" disabled={additionalVideoBusy} onChange={event=>{const selected=event.target.files?.[0];if(selected)addVideoToProject(selected);event.target.value="";}}/>
                      <label title={introFile ? `INTRO adicionada: ${introFile.name}` : "Adicionar intro"}><Clapperboard size={15}/><input type="file" accept="video/*" onChange={e=>{const file=e.target.files?.[0];if(file){setIntroDuration(5);setIntroFile(file);setPreviewAsset(null);setPlayheadTime(0);setProjectEditsConfirmed(false);}e.target.value="";}}/></label>
                      <label title={creditsFile ? `CRÉDITOS adicionados: ${creditsFile.name}` : "Adicionar créditos"}><Video size={15}/><input type="file" accept="video/*" onChange={e=>{const file=e.target.files?.[0];if(file){setCreditsDuration(5);setCreditsFile(file);setPreviewAsset(null);setPlayheadTime(0);setProjectEditsConfirmed(false);}e.target.value="";}}/></label>
                      <label title="Adicionar música ou áudio"><AudioLines size={15}/><input type="file" accept="audio/*" onChange={e=>handleAudioFileSelected(e.target.files?.[0]||null)}/></label>
                      <button type="button" title="Transições" aria-expanded={showTransitionPicker} onClick={event=>{event.stopPropagation();setShowEffectsPicker(false);setShowTransitionPicker(v=>!v);}}><SplitIcon size={15}/></button>
                    </div>
                    <div className="timelineZoom"><button type="button" title="Diminuir zoom" onClick={()=>setTimelineZoom(v=>Math.max(60,v-10))}><ZoomOut size={14}/></button><input aria-label="Zoom da timeline" type="range" min="60" max="180" step="10" value={timelineZoom} onChange={e=>setTimelineZoom(Number(e.target.value))}/><button type="button" title="Aumentar zoom" onClick={()=>setTimelineZoom(v=>Math.min(180,v+10))}><ZoomIn size={14}/></button></div>
                  </div>
                  <div className="timelineTopbar">
                    <div><b><Scissors size={15}/> Linha do tempo</b><small>{segments.length} cortes · {totalDuration.toFixed(1)}s de projeto</small></div>
                    <div className="timelineTransport"><button type="button" title="Expandir/recolher timeline" onClick={()=>setTimelineExpanded(v=>!v)}>{timelineExpanded?<Minimize2 size={15}/>:<Maximize2 size={15}/>}</button><span>{safeTime.toFixed(1)}s / {duration.toFixed(1)}s</span><button type="button" onClick={togglePreviewPlayback} disabled={!previewUrl}>{videoPlaying ? 'Ⅱ' : '▶'}</button></div>
                  </div>
                  <div className="timelineViewport" style={{'--timeline-zoom':timelineZoom/100}}>
                    <div className="timelineRuler" role="slider" aria-label="Posição na linha do tempo" tabIndex={0} onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();const global=Math.max(0,Math.min(totalDuration,((event.clientX-rect.left)/rect.width)*totalDuration));if(introFile&&global<introOffset){setPreviewAsset('intro');setPlayheadTime(Math.max(0,global));setVideoPlaying(false);return;}if(creditsFile&&global>=introOffset+cutsDuration){setPreviewAsset('credits');setPlayheadTime(Math.max(0,global-introOffset-cutsDuration));setVideoPlaying(false);return;}const target=segments.find(segment=>global>=segment.offset&&global<=segment.offset+segment.duration)||segments[segments.length-1];if(target){const local=Math.max(0,Math.min(target.duration,global-target.offset));setPreviewAsset(null);setPreviewClipIndex(target.index);setPlayheadTime(local);if(previewVideoRef.current&&job.clips[previewClipIndex]?.name===target.clip.name){previewVideoRef.current.currentTime=local;timelinePendingSeekRef.current=null;}else timelinePendingSeekRef.current={clipName:target.clip.name,time:local};}}}><span>00:00</span><span>{(totalDuration*.25).toFixed(1)}s</span><span>{(totalDuration*.5).toFixed(1)}s</span><span>{(totalDuration*.75).toFixed(1)}s</span><span>{totalDuration.toFixed(1)}s</span></div>

                    <div className="timelineTrackRow">
                      <div className="trackLabel"><b>VÍDEO</b><div className="trackIcons videoTrackIcons"><button type="button" title="Adicionar vídeo" onClick={()=>document.getElementById('timeline-video-import')?.click()}><Plus size={12}/></button><button type="button" title="Remover vídeo selecionado" onClick={()=>{if(window.confirm('Remover o vídeo selecionado da timeline?'))saveClipState({deleted:true});}} disabled={!job?.clips?.[previewClipIndex]}><Minus size={12}/></button><button type="button" title="Efeitos do corte" aria-expanded={showEffectsPicker} onClick={event=>{event.stopPropagation();setShowTransitionPicker(false);setShowEffectsPicker(v=>!v);}}><Sparkles size={12}/></button><div className="volumeControl"><button type="button" className="volumeIconButton" title="Volume do vídeo original" aria-label="Volume do vídeo original" aria-expanded={volumePopover==='original'} onClick={()=>setVolumePopover(v=>v==='original'?null:'original')}>{timelineAudioEnabled&&audioSettings.original_volume>0?<Volume2 size={13}/>:<VolumeX size={13}/>}</button>{volumePopover==='original'&&<div className="volumePopover"><label>VOLUME DO VÍDEO <b>{Math.round(audioSettings.original_volume*50)}%</b></label><input type="range" min="0" max="2" step="0.05" value={audioSettings.original_volume} onChange={e=>{setAudioSettings(v=>({...v,original_volume:Number(e.target.value)}));setProjectEditsConfirmed(false);}}/><button type="button" className="volumeMuteText" onClick={()=>{setTimelineAudioEnabled(v=>!v);setProjectEditsConfirmed(false);}}>{timelineAudioEnabled?'Mutar':'Ativar som'}</button></div>}</div></div></div>
                      <div className={'trackLane videoLane '+(!timelineTrackVisible?'trackHidden':'')} style={{minWidth:(100*timelineZoom/100)+'%'}}>
                        {introFile && <button type="button" className={'videoClipBlock timelineAssetClip timelineIntroClip '+(previewAsset==='intro'?'active':'')} style={{left:'0%',width:(introOffset/totalDuration*100)+'%'}} onClick={()=>{setPreviewAsset('intro');setPlayheadTime(0);setVideoPlaying(false);setClipEffect(assetEffects.intro||'none');setShowEffectsPicker(true);setSelectedAssetTransition(null);setShowTransitionPicker(false);}} title={'INTRO · '+introFile.name}><span className="filmstripFrames"><i/><i/><i/><i/><i/><i/></span><span className="videoClipName">INTRO</span></button>}{introFile && segments.length>0 && <button type="button" className="transitionInlineIcon assetTransitionInlineIcon" style={{left:(introOffset/totalDuration*100)+'%'}} title="Configurar transição INTRO → CORTE 01" onClick={()=>{setSelectedAssetTransition('intro');setShowTransitionPicker(true);setShowEffectsPicker(false);}}>◆</button>}{segments.map((item,index)=><React.Fragment key={item.clip.name}><button type="button" key={item.clip.name} disabled={timelineTrackLocked} className={'videoClipBlock '+(!previewAsset&&item.index===previewClipIndex?'active':'')} style={{left:(item.offset/totalDuration*100)+'%',width:(item.duration/totalDuration*100)+'%'}} onPointerDown={event=>handleTimelinePointerDown(event,item)} onPointerUp={event=>handleTimelinePointerUp(event,item)} title="Clique para posicionar o cursor; arraste para selecionar o trecho"><span className="filmstripFrames"><i/><i/><i/><i/><i/><i/></span>{selectionRange?.clipName===item.clip.name && <span className="timelineRangeSelection" style={{left:(selectionRange.start/item.duration*100)+'%',width:((selectionRange.end-selectionRange.start)/item.duration*100)+'%'}}/>}<span className="videoClipName">Corte {String(item.index+1).padStart(2,'0')}</span></button>{(index < segments.length-1 || (creditsFile && index===segments.length-1)) && <button type="button" className="transitionInlineIcon" style={{left:(((item.offset+item.duration)/totalDuration)*100)+'%'}} title={creditsFile && index===segments.length-1?'Configurar transição CORTE FINAL → CRÉDITOS':'Configurar transição neste ponto'} onClick={()=>{if(creditsFile && index===segments.length-1){setSelectedAssetTransition('credits');setShowTransitionPicker(true);setShowEffectsPicker(false);}else{setSelectedAssetTransition(null);setPreviewClipIndex(item.index);setShowTransitionPicker(true);}}}>◆</button>}</React.Fragment>)}{creditsFile && <button type="button" className={'videoClipBlock timelineAssetClip timelineCreditsClip '+(previewAsset==='credits'?'active':'')} style={{left:((introOffset+cutsDuration)/totalDuration*100)+'%',width:(creditsOffset/totalDuration*100)+'%'}} onClick={()=>{setPreviewAsset('credits');setPlayheadTime(0);setVideoPlaying(false);setClipEffect(assetEffects.credits||'none');setShowEffectsPicker(true);setSelectedAssetTransition(null);setShowTransitionPicker(false);}} title={'CRÉDITOS · '+creditsFile.name}><span className="filmstripFrames"><i/><i/><i/><i/><i/><i/></span><span className="videoClipName">CRÉDITOS</span></button>}
                        <div className="timelinePlayhead" style={{left:playPercent+'%'}}><i/></div>
                      </div>
                    </div>

                    {showEffectsPicker && <div className="transitionPicker effectsPicker" onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}><span>{previewAsset==='intro'?'Efeitos da INTRO':previewAsset==='credits'?'Efeitos dos CRÉDITOS':'Efeitos do corte selecionado'}</span><select value={clipEffect} onChange={e=>{setClipEffect(e.target.value);setProjectEditsConfirmed(false);}}><option value="none">Sem efeito</option><option value="grayscale">Preto e branco</option><option value="sepia">Vintage / sépia</option><option value="vivid">Cores vibrantes</option><option value="warm">Tom quente</option><option value="cool">Tom frio</option><option value="cinematic">Cinematográfico</option><option value="invert">Negativo</option><option value="mirror">Espelhar horizontalmente</option><option value="blur">Desfoque</option><option value="sharpen">Nitidez</option><option value="zoom">Zoom dinâmico</option><option value="slide">Slide lateral</option></select><button type="button" className="editSecondary" onClick={applySelectedClipEffect} disabled={captionBusy}>{captionBusy ? "Aplicando..." : "Aplicar efeito"}</button></div>}
                    {showTransitionPicker && selectedAssetTransition && <div className="transitionPicker transitionOptionsPicker" onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}><span>{selectedAssetTransition==='intro'?'Transição INTRO → CORTE 01':'Transição CORTE FINAL → CRÉDITOS'}</span><select value={assetTransitions[selectedAssetTransition]||'cut'} onChange={e=>{const value=e.target.value;setAssetTransitions(current=>({...current,[selectedAssetTransition]:value}));setProjectEditsConfirmed(false);setCaptionStatus('Transição do elemento atualizada para a exportação final.');}}>{transitionOptions.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}{!transitionOptions.length&&<option value="cut">Corte seco</option>}</select><button type="button" className="editSecondary" onClick={()=>{setShowTransitionPicker(false);setSelectedAssetTransition(null);}}>Fechar</button></div>}{showTransitionPicker && !selectedAssetTransition && <div className="transitionPicker transitionOptionsPicker" onPointerDown={event=>event.stopPropagation()} onClick={event=>event.stopPropagation()}><span>Após {job.clips[previewClipIndex]?.name || 'corte selecionado'}</span><select value={transitionByClip[job.clips[previewClipIndex]?.name] || 'cut'} onChange={async e=>{const clip=job.clips[previewClipIndex];const value=e.target.value;if(!clip?.name)return;setTransitionByClip(current=>({...current,[clip.name]:value}));setProjectEditsConfirmed(false);setCaptionStatus('Aplicando transição na timeline...');try{const response=await fetch(API+'/outputs/'+encodeURIComponent(clip.name)+'/captions',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({edit_settings:{...(clipStates[clip.name]?.edit_settings||{}),transition_after:value}})});const result=await response.json();if(!response.ok)throw new Error(result.detail||'Não foi possível aplicar a transição.');setClipStates(current=>({...current,[clip.name]:{...(current[clip.name]||{}),approved:false,edit_settings:{...(current[clip.name]?.edit_settings||{}),transition_after:value}}}));setCaptionStatus('Transição aplicada na timeline.');}catch(err){setTransitionByClip(current=>({...current,[clip.name]:current[clip.name]||'cut'}));setCaptionStatus(err.message||'Falha ao aplicar a transição.');}}}>{transitionOptions.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}{!transitionOptions.length&&<option value="cut">Corte seco</option>}</select><div className="transitionExample" aria-live="polite"><b>Exemplo na prévia</b><div className={`transitionExampleStage transitionExample-${transitionByClip[job.clips[previewClipIndex]?.name]||'cut'}`} key={transitionByClip[job.clips[previewClipIndex]?.name]||'cut'}><span className="transitionExampleScene sceneBefore">CORTE ATUAL</span><span className="transitionExampleScene sceneAfter">PRÓXIMO CORTE</span></div><small>{transitionOptions.find(item=>item.id===(transitionByClip[job.clips[previewClipIndex]?.name]||'cut'))?.label||'Corte seco'} · demonstração visual</small></div></div>}
                    <div className="timelineTrackRow">
                      <div className="trackLabel"><b>LEGENDAS</b><div className="trackIcons"><button type="button" title="Adicionar legenda" onClick={addNewCaption}><Plus size={12}/></button><button type="button" title="Apagar legenda selecionada" disabled={!selectedCaption} onClick={deleteSelectedCaption}><Minus size={12}/></button><button type="button" title="Editar legenda selecionada" disabled={!selectedCaption} onClick={openSelectedCaptionEditor}><Pencil size={12}/></button></div></div>
                      <div className="trackLane captionLane" style={{minWidth:(100*timelineZoom/100)+'%'}}>
                        {timelineTrackVisible && segments.map(segment=>(captionTimelineByClip[segment.clip.name]||[]).map((caption,index)=>{const left=((segment.offset+Number(caption.start||0))/totalDuration)*100;const width=Math.max(0.6,((Number(caption.end||0)-Number(caption.start||0))/totalDuration)*100);return <button type="button" key={segment.clip.name+'-'+index} className={'captionTimelineBlock '+(selectedCaption?.clipName===segment.clip.name&&selectedCaption?.index===index?'selected':'')} style={{left:left+'%',width:width+'%'}} title="Arraste o bloco para mover; use as bordas para redimensionar" onPointerDown={event=>handleCaptionPointerDown(event,segment,caption,index)} onPointerUp={event=>handleCaptionPointerUp(event,segment,caption,index)}><span className="captionResizeHandle captionResizeLeft" data-resize-edge="left" title="Arraste para ajustar o início"/><span className="captionBlockLabel">{caption.text}</span><span className="captionResizeHandle captionResizeRight" data-resize-edge="right" title="Arraste para ajustar o fim"/></button>}))}
                        <div className="timelinePlayhead captionPlayhead" style={{left:playPercent+'%'}}><i/></div>
                      </div>
                    </div>
                    <div className="timelineTrackRow">
                      <div className="trackLabel"><b>TEXTO</b><div className="trackIcons"><button type="button" title="Adicionar texto livre" onClick={addFreeText}><Plus size={12}/></button><button type="button" title="Apagar texto selecionado" disabled={!selectedTextOverlay} onClick={()=>{const clip=job?.clips?.[selectedTextOverlay.clipIndex];if(clip)deleteTextOverlay(clip,selectedTextOverlay.index);}}><Minus size={12}/></button><button type="button" title="Editar texto selecionado" disabled={!selectedTextOverlay} onClick={()=>{const clip=job?.clips?.[selectedTextOverlay.clipIndex];if(!clip)return;setPreviewClipIndex(selectedTextOverlay.clipIndex);setTextOverlayDrafts(textOverlayTimelineByClip[clip.name]||[]);setTextOverlayIndex(selectedTextOverlay.index);setTextOverlayModalOpen(true);}}><Pencil size={12}/></button></div></div>
                      <div className="trackLane freeTextLane" style={{minWidth:(100*timelineZoom/100)+'%'}}>
                        {timelineTrackVisible && segments.map(segment=>(textOverlayTimelineByClip[segment.clip.name]||[]).map((overlay,index)=>{
                          const left=((segment.offset+Number(overlay.start||0))/totalDuration)*100;
                          const width=Math.max(0.8,((Number(overlay.end||0)-Number(overlay.start||0))/totalDuration)*100);
                          return <button type="button" key={segment.clip.name+'-text-'+index} className="freeTextTimelineBlock" style={{left:left+'%',width:width+'%'}} title="Arraste o bloco para mover; use as bordas para redimensionar; clique para editar" onPointerDown={event=>handleTextOverlayPointerDown(event,segment,overlay,index)} onPointerUp={event=>handleTextOverlayPointerUp(event,segment,overlay,index)}><span className="freeTextResizeHandle freeTextResizeLeft" data-resize-edge="left" title="Arraste para ajustar o início"/><span className="freeTextBlockLabel">{overlay.text}</span><span className="freeTextResizeHandle freeTextResizeRight" data-resize-edge="right" title="Arraste para ajustar o fim"/></button>;
                        }))}
                        <div className="timelinePlayhead captionPlayhead" style={{left:playPercent+'%'}}><i/></div>
                      </div>
                    </div>
                    <div className="timelineTrackRow imageTimelineRow">
                      <div className="trackLabel"><b>IMAGEM</b><div className="trackIcons">
                        <input id="timeline-image-import" className="hiddenAudioInput" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={event=>{const file=event.target.files?.[0];if(file)addTimelineImage(file);event.target.value='';}}/>
                        <button type="button" title="Adicionar imagem" onClick={()=>document.getElementById('timeline-image-import')?.click()}><Plus size={12}/></button>
                        <button type="button" title="Remover imagem selecionada" disabled={!selectedImageOverlay} onClick={()=>{const clip=job?.clips?.[selectedImageOverlay.clipIndex];if(!clip)return;const next=(imageOverlayTimelineByClip[clip.name]||[]).filter((_,i)=>i!==selectedImageOverlay.index);setImageOverlayTimelineByClip(v=>({...v,[clip.name]:next}));if(clip.name===job?.clips?.[previewClipIndex]?.name)setImageOverlayDrafts(next);setSelectedImageOverlay(null);setProjectEditsConfirmed(false);}}><Minus size={12}/></button>
                        <button type="button" title="Editar imagem selecionada" disabled={!selectedImageOverlay} onClick={()=>{const clip=job?.clips?.[selectedImageOverlay.clipIndex];if(!clip)return;setPreviewClipIndex(selectedImageOverlay.clipIndex);setImageOverlayDrafts(imageOverlayTimelineByClip[clip.name]||[]);setImageOverlayIndex(selectedImageOverlay.index);setImageOverlayModalOpen(true);}}><Pencil size={12}/></button>
                      </div></div>
                      <div className="trackLane imageLane" style={{minWidth:(100*timelineZoom/100)+'%'}}>
                        {timelineTrackVisible && segments.map(segment=>(imageOverlayTimelineByClip[segment.clip.name]||[]).map((overlay,index)=>{
                          const left=((segment.offset+Number(overlay.start||0))/totalDuration)*100;
                          const width=Math.max(0.8,((Number(overlay.end||0)-Number(overlay.start||0))/totalDuration)*100);
                          return <button type="button" key={segment.clip.name+'-image-'+index} className={'imageTimelineBlock '+(selectedImageOverlay?.clipName===segment.clip.name&&selectedImageOverlay?.index===index?'selected':'')} style={{left:left+'%',width:width+'%'}} title={overlay.name||'Arraste para mover; arraste as bordas para ajustar a duração'} onPointerDown={event=>handleImagePointerDown(event,segment,overlay,index)} onPointerUp={event=>handleImagePointerUp(event,segment,overlay,index)}><span className="imageResizeHandle imageResizeLeft" data-resize-edge="left" title="Arraste para ajustar o início"/><ImageIcon size={11}/><span className="imageTimelineName">{overlay.name||'Imagem'}</span><span className="imageResizeHandle imageResizeRight" data-resize-edge="right" title="Arraste para ajustar o fim"/></button>;
                        }))}
                        <div className="timelinePlayhead captionPlayhead" style={{left:playPercent+'%'}}><i/></div>
                      </div>
                    </div>
                    <div className="timelineTrackRow audioTimelineRow">
                      <div className="trackLabel"><b>ÁUDIO</b><div className="trackIcons">
                        <button type="button" title="Adicionar áudio" aria-label="Adicionar áudio" onClick={()=>document.getElementById('timeline-audio-import')?.click()}><Plus size={12}/></button>
                        <button type="button" title="Remover áudio" disabled={!audioFile} onClick={()=>{setAudioFile(null);setAudioTrackOffset(0);setAudioTrackDuration(0);setAudioTrackMuted(false);setAudioSettingsOpen(false);}}><Minus size={13}/></button>
                        <button type="button" title="Editar áudio" aria-label="Editar áudio" onClick={()=>setAudioSettingsOpen(v=>!v)}><Pencil size={12}/></button>
                        <div className="volumeControl"><button type="button" className="volumeIconButton" title="Volume da música" aria-label="Volume da música" aria-expanded={volumePopover==='music'} onClick={()=>setVolumePopover(v=>v==='music'?null:'music')}>{!audioTrackMuted&&audioTrackVolume>0?<Volume2 size={13}/>:<VolumeX size={13}/>}</button>{volumePopover==='music'&&<div className="volumePopover"><label>VOLUME DA MÚSICA <b>{Math.round(audioTrackVolume*100)}%</b></label><input type="range" min="0" max="1" step="0.01" value={audioTrackVolume} onChange={e=>setAudioTrackVolume(Number(e.target.value))}/><button type="button" className="volumeMuteText" onClick={()=>setAudioTrackMuted(v=>!v)}>{audioTrackMuted?'Ativar som':'Mutar'}</button></div>}</div>
                      </div></div>
                      <div className="trackLane audioLane" style={{minWidth:(100*timelineZoom/100)+'%'}}>
                        <input id="timeline-audio-import" className="hiddenAudioInput" type="file" accept="audio/*" onChange={e=>handleAudioFileSelected(e.target.files?.[0]||null)}/>
                        {audioFile ? <div className={'audioAssetLane hasAsset '+(audioTrackMuted?'audioMuted':'')} style={{left:(audioTrackOffset/totalDuration*100)+'%',width:(Math.max(0.1,Math.min(totalDuration-audioTrackOffset,audioTrackDuration||Math.min(totalDuration,audioFile.duration||totalDuration*0.45)))/totalDuration*100)+'%'}} onPointerDown={handleAudioPointerDown} onPointerUp={handleAudioPointerUp} title="Arraste o bloco para mover; use as bordas para redimensionar"><span className="audioResizeHandle audioResizeLeft" data-resize-edge="left" title="Arraste para ajustar o início"/><AudioLines size={14}/><span>{audioFile.name}</span><small>↔ arraste</small><span className="audioResizeHandle audioResizeRight" data-resize-edge="right" title="Arraste para ajustar o fim"/></div> : <span className="audioEmptyLane"/>}
                        <div className="audioLanePlayhead" style={{left:playPercent+'%'}}/>
                      </div>
                    </div>
                    {audioFile && (<div className="timelineScrubRow fadeScrubRow">
                      <label><span>FADE IN</span><input type="range" min="0" max="5" step="0.1" value={fadeIn} onChange={e=>{pushEditHistory();setFadeIn(Number(e.target.value));setProjectEditsConfirmed(false);}}/><b>{Number(fadeIn).toFixed(1)}s</b></label>
                      <label><span>FADE OUT</span><input type="range" min="0" max="5" step="0.1" value={fadeOut} onChange={e=>{pushEditHistory();setFadeOut(Number(e.target.value));setProjectEditsConfirmed(false);}}/><b>{Number(fadeOut).toFixed(1)}s</b></label>
                    </div>)}
                    {audioFile && audioSettingsOpen && <div className="timelineScrubRow audioMixScrubRow"><label>INÍCIO DA MÚSICA <input type="range" min="0" max={Math.max(0,totalDuration)} step="0.1" value={Math.min(audioTrackOffset,totalDuration)} onChange={e=>setAudioTrackOffset(Number(e.target.value))}/><b>{audioTrackOffset.toFixed(1)}s</b></label></div>}
                    <div className="timelineScrubRow colorScrubRow">
                      <label><span>BRILHO</span><input type="range" min="-0.5" max="0.5" step="0.01" value={colorSettings.brightness} onChange={e=>{setColorSettings(v=>({...v,brightness:Number(e.target.value)}));setProjectEditsConfirmed(false);}}/><b>{Number(colorSettings.brightness).toFixed(2)}</b></label>
                      <label><span>CONTRASTE</span><input type="range" min="0.5" max="1.8" step="0.05" value={colorSettings.contrast} onChange={e=>{setColorSettings(v=>({...v,contrast:Number(e.target.value)}));setProjectEditsConfirmed(false);}}/><b>{Number(colorSettings.contrast).toFixed(2)}</b></label>
                      <label><span>SATURAÇÃO</span><input type="range" min="0" max="2" step="0.05" value={colorSettings.saturation} onChange={e=>{setColorSettings(v=>({...v,saturation:Number(e.target.value)}));setProjectEditsConfirmed(false);}}/><b>{Number(colorSettings.saturation).toFixed(2)}</b></label>
                    </div>

                    <div className="timelineEditActions">
                      {selectionRange && <span>Seleção: {selectionRange.start.toFixed(1)}s – {selectionRange.end.toFixed(1)}s</span>}
                      <button type="button" className="editSecondary" onClick={clearClipAdjustments}>Limpar ajustes</button>
                      <button type="button" className="editPrimary" onClick={saveClipEdits} disabled={captionBusy || clipActionBusy}>{captionBusy?<Loader2 size={14} className="spin"/>:<CheckCircle2 size={14}/>} {captionBusy ? 'Salvando...' : 'Salvar'}</button>
                      {captionStatus && <span className="timelineSaveStatus" role="status" aria-live="polite">{captionStatus}</span>}
                    </div>
                  </div>
                  <div className="timelineHint">Clique no clipe para posicionar o cursor. Na ferramenta Seleção, arraste sobre o clipe para marcar o trecho que deseja manter. Na ferramenta Divisão, posicione o cursor e use o botão de tesoura para criar dois clipes. Salve o corte para gravar os ajustes e confirmar o projeto.</div>
                </section>;
              })()}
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
                  <div className="reviewHeader"><b>Seleção automática pela Inteligência IA</b></div>
                  <p className="reviewIntro">A Inteligência IA vai avaliar as transcrições, identificar os melhores ganchos e momentos, evitar trechos repetidos e iniciar a renderização sem precisar escolher manualmente.</p>
                  {gptBusy && <p className="chatNotice"><Loader2 className="spin" size={15} /> {gptMessage || 'Avaliando os melhores cortes...'}</p>}
                  {!gptAccess.available && <p className="gptUnavailable">{gptAccess.reason} Conecte sua conta ChatGPT no painel Inteligência IA; a seleção automática começará assim que estiver disponível.</p>}
                </div>
              )}
              {job?.error && <p className="error">{job.error}</p>}
              {downloadMessage && <p className="chatNotice">{downloadMessage}</p>}

              {(job?.clips?.length > 0 || finalStatus.status === 'completed') && <section className="finalAssembly finalExportOnly">
                {finalStatus.status === 'error' && <p className="error">{finalStatus.error}</p>}
                {finalStatus.status === 'rendering' && <p className="chatNotice"><Loader2 className="spin" size={15}/> {finalStatus.message || 'Exportando vídeo final...'}</p>}
                {finalStatus.status === 'completed' && <div className="finalExportDone"><p>✓ Vídeo final exportado com sucesso.</p><button type="button" className="primaryButton" onClick={downloadFinalProject}><Download size={16}/> Baixar vídeo final</button>{job?.clips?.length>0 && <button type="button" className="primaryButton" onClick={cleanupProject}>Limpar intermediários...</button>}{finalStatus.cleanupMessage && <p className="chatNotice">{finalStatus.cleanupMessage}</p>}</div>}
                {job?.clips?.length > 0 && <>
                  {finalStatus.status === 'completed' && <p className="chatNotice">Você pode continuar editando este projeto e gerar uma nova versão. O vídeo atual será substituído somente quando a nova exportação terminar com sucesso.</p>}
                  <button type="button" className="editSecondary" disabled={confirmingEdits || finalBusy || finalStatus.status === 'rendering' || !job.clips.some(clip=>!clipStates[clip.name]?.deleted)} onClick={confirmProjectEdits}>
                    {confirmingEdits ? <Loader2 className="spin" size={15}/> : <CheckCircle2 size={15}/>} {confirmingEdits ? 'Confirmando edição...' : projectEditsConfirmed ? 'Edição confirmada' : 'Confirmar edição do projeto'}
                  </button>
                  <button type="button" className="primaryButton" disabled={!projectEditsConfirmed || finalBusy || finalStatus.status === 'rendering' || !job.clips.some(clip=>!clipStates[clip.name]?.deleted) || job.clips.some(clip=>!clipStates[clip.name]?.deleted && !clipStates[clip.name]?.approved)} onClick={renderFinalProject}>
                  {finalBusy || finalStatus.status === 'rendering' ? <Loader2 className="spin" size={16}/> : <Video size={16}/>} {finalStatus.status === 'completed' ? 'REGERAR VÍDEO FINAL' : 'GERAR VÍDEO FINAL'}
                  </button>
                </>}
              </section>}

            </div>

            <div className="rightExtras">
              <ChatGPTPanel onAvailabilityChange={setGptAccess} />
              <div className="tip">
                <div className="tipIcon"><Sparkles size={18} /></div>
                <div>
                  <b>Inteligência IA escolhe os melhores cortes</b>
                  <p>Após a transcrição local, os textos dos trechos e seus timestamps são enviados automaticamente à OpenAI para seleção. O vídeo original e a renderização permanecem neste computador.</p>
                </div>
              </div>
            </div>
          </section>
        </div>} 

      {manualModalOpen && <div className="captionModalBackdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setManualModalOpen(false);}}>
        <section className="captionModal manualCutsModal" role="dialog" aria-modal="true" aria-labelledby="manualCutsTitle">
          <div className="captionModalHead"><div><span className="fieldLabel">GERAÇÃO MANUAL</span><h2 id="manualCutsTitle">Definir tempos dos cortes</h2><p>Informe início e fim no formato minutos:segundos.</p></div><button type="button" className="modalClose" onClick={()=>setManualModalOpen(false)} aria-label="Fechar">×</button></div>
          <div className="manualCutsList">{[...additionalSources,...(url.trim()?[{url,count:Number(count)}]:[])].map((source,sourceIndex)=><div className="manualSourceGroup" key={sourceIndex}>
            <h3>URL {sourceIndex+1} <small>{source.url||'Link não informado'}</small></h3>
            {Array.from({length:source.count},(_,index)=>{const range=(manualRangesBySource[sourceIndex]|| (sourceIndex===0?manualCutRanges:[]))[index]||{start:'',end:''};return <div className="manualCutRow" key={index}><b>Corte {index+1}</b><label>De <input value={range.start||''} placeholder="0:05" onChange={event=>setManualRangesBySource(current=>{const base=[...(current[sourceIndex]||(sourceIndex===0?manualCutRanges:[]))];base[index]={...(base[index]||{}),start:event.target.value};return {...current,[sourceIndex]:base};})}/></label><span>à</span><label>Até <input value={range.end||''} placeholder="0:46" onChange={event=>setManualRangesBySource(current=>{const base=[...(current[sourceIndex]||(sourceIndex===0?manualCutRanges:[]))];base[index]={...(base[index]||{}),end:event.target.value};return {...current,[sourceIndex]:base};})}/></label></div>;})}
          </div>)}</div>
          <p className="manualCutsTotal">Total do projeto: {totalRequestedClips}/25 cortes</p>
          <div className="captionModalActions"><button type="button" className="editSecondary" onClick={()=>setManualModalOpen(false)}>Cancelar</button><button type="button" className="editPrimary" disabled={busy||(!file&&!url.trim()&&!additionalSources.length)} onClick={()=>{setGenerationMode('manual');setManualModalOpen(false);start('manual');}}>Gerar cortes manuais</button></div>
        </section>
      </div>}
      {textOverlayModalOpen && <div className="captionModalBackdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setTextOverlayModalOpen(false);}}>
        <section className="captionModal" role="dialog" aria-modal="true" aria-labelledby="freeTextModalTitle">
          <div className="captionModalHead"><div><span className="fieldLabel">TEXTO LIVRE</span><h2 id="freeTextModalTitle">Adicionar texto à timeline</h2><p>Texto independente das legendas. Será incorporado somente na exportação final.</p></div><button type="button" className="modalClose" onClick={()=>setTextOverlayModalOpen(false)} aria-label="Fechar">×</button></div>
          {textOverlayDrafts[textOverlayIndex] && <>
            <textarea className="captionModalInput" rows={3} value={textOverlayDrafts[textOverlayIndex].text} onChange={event=>setTextOverlayDrafts(current=>current.map((item,index)=>index===textOverlayIndex?{...item,text:event.target.value}:item))} placeholder="Digite seu texto..." />
            <div className="captionTimingControls">
              <label>INÍCIO (s)<input type="number" inputMode="decimal" step="0.05" value={textOverlayDrafts[textOverlayIndex].start ?? 0} onChange={event=>setTextOverlayDrafts(current=>current.map((item,index)=>index===textOverlayIndex?{...item,start:event.target.value}:item))} onBlur={event=>{const value=Number(event.target.value);setTextOverlayDrafts(current=>current.map((item,index)=>index===textOverlayIndex?{...item,start:Number.isFinite(value)?Math.max(0,Math.min(Number(item.end||0)-0.1,value)):0}:item));}}/></label>
              <label>FIM (s)<input type="number" inputMode="decimal" step="0.05" value={textOverlayDrafts[textOverlayIndex].end ?? 0} onChange={event=>setTextOverlayDrafts(current=>current.map((item,index)=>index===textOverlayIndex?{...item,end:event.target.value}:item))} onBlur={event=>{const value=Number(event.target.value);const duration=Number(job?.clips?.[previewClipIndex]?.duration||0);setTextOverlayDrafts(current=>current.map((item,index)=>index===textOverlayIndex?{...item,end:Number.isFinite(value)?Math.max(Number(item.start||0)+0.1,Math.min(duration,value)):Math.min(duration,Number(item.start||0)+3)}:item));}}/></label>
            </div>
            <div className="captionStyleControls">
              <label>Tamanho <input type="number" min="12" max="96" value={textOverlayDrafts[textOverlayIndex].style?.font_size||66} onChange={event=>setTextOverlayDrafts(current=>current.map((item,index)=>index===textOverlayIndex?{...item,style:{...item.style,font_size:Math.max(12,Math.min(96,Number(event.target.value)||12))}}:item))}/></label>
              <label>Cor <input type="color" value={textOverlayDrafts[textOverlayIndex].style?.color||'#FFFFFF'} onChange={event=>setTextOverlayDrafts(current=>current.map((item,index)=>index===textOverlayIndex?{...item,style:{...item.style,color:event.target.value}}:item))}/></label>
              <label>Posição <select value={textOverlayDrafts[textOverlayIndex].style?.position||'center'} onChange={event=>setTextOverlayDrafts(current=>current.map((item,index)=>index===textOverlayIndex?{...item,style:{...item.style,position:event.target.value}}:item))}><option value="top">Superior</option><option value="center">Centro</option><option value="bottom">Inferior</option></select></label>
            </div>
            <div className="captionModalActions">
              <button type="button" className="editSecondary" onClick={()=>{const clip=job?.clips?.[previewClipIndex];if(clip)deleteTextOverlay(clip,textOverlayIndex);setTextOverlayModalOpen(false);}}>Excluir</button>
              <button type="button" className="editPrimary" disabled={captionBusy||!textOverlayDrafts[textOverlayIndex].text.trim()} onClick={saveTextOverlays}>{captionBusy?<Loader2 className="spin" size={15}/>:<CheckCircle2 size={15}/>} Salvar texto</button>
              <button type="button" className="editSecondary" onClick={()=>setTextOverlayModalOpen(false)}>Fechar</button>
            </div>
          </>}
        </section>
      </div>}
      {imageOverlayModalOpen && imageOverlayDrafts[imageOverlayIndex] && <div className="captionModalBackdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setImageOverlayModalOpen(false);}}>
        <section className="captionModal imageOverlayModal" role="dialog" aria-modal="true" aria-labelledby="imageOverlayTitle">
          <div className="captionModalHead"><div><span className="fieldLabel">SOBREPOSIÇÃO DE IMAGEM</span><h2 id="imageOverlayTitle">Editar imagem</h2><p>{imageOverlayDrafts[imageOverlayIndex].name || 'Imagem'} · arraste o bloco na timeline para posicionar e use as bordas para ajustar a duração.</p></div><button type="button" className="modalClose" onClick={()=>setImageOverlayModalOpen(false)}>×</button></div>
          <div className="imageOverlayFields">
            <label>Tamanho na tela (%)<input type="number" min="2" max="100" value={imageOverlayDrafts[imageOverlayIndex].style?.width??22} onChange={e=>setImageOverlayDrafts(v=>v.map((it,i)=>i===imageOverlayIndex?{...it,style:{...it.style,width:Math.max(2,Math.min(100,Number(e.target.value)||2))}}:it))}/></label>
            <label>Posição horizontal (%)<input type="range" min="0" max="100" value={imageOverlayDrafts[imageOverlayIndex].style?.x??72} onChange={e=>setImageOverlayDrafts(v=>v.map((it,i)=>i===imageOverlayIndex?{...it,style:{...it.style,x:Number(e.target.value)}}:it))}/></label>
            <label>Posição vertical (%)<input type="range" min="0" max="100" value={imageOverlayDrafts[imageOverlayIndex].style?.y??72} onChange={e=>setImageOverlayDrafts(v=>v.map((it,i)=>i===imageOverlayIndex?{...it,style:{...it.style,y:Number(e.target.value)}}:it))}/></label>
            <label>Opacidade (%)<input type="range" min="0" max="100" value={Math.round((imageOverlayDrafts[imageOverlayIndex].style?.opacity??1)*100)} onChange={e=>setImageOverlayDrafts(v=>v.map((it,i)=>i===imageOverlayIndex?{...it,style:{...it.style,opacity:Number(e.target.value)/100}}:it))}/></label>
            <label className="imageEffectSelect">Efeito<select value={imageOverlayDrafts[imageOverlayIndex].style?.effect||'none'} onChange={e=>setImageOverlayDrafts(v=>v.map((it,i)=>i===imageOverlayIndex?{...it,style:{...it.style,effect:e.target.value}}:it))}><option value="none">Nenhum</option><option value="fade">Aparecer / desaparecer</option><option value="zoom">Zoom suave</option><option value="grayscale">Preto e branco</option></select></label>
          </div>
          <div className="captionModalActions">
            <button type="button" className="editSecondary" onClick={()=>{const clip=job?.clips?.[previewClipIndex];if(!clip)return;const next=imageOverlayDrafts.filter((_,i)=>i!==imageOverlayIndex);setImageOverlayDrafts(next);setImageOverlayTimelineByClip(v=>({...v,[clip.name]:next}));setSelectedImageOverlay(null);setImageOverlayModalOpen(false);setProjectEditsConfirmed(false);}}>− Remover imagem</button>
            <button type="button" className="editPrimary" onClick={()=>{const clip=job?.clips?.[previewClipIndex];if(!clip)return;setImageOverlayTimelineByClip(v=>({...v,[clip.name]:imageOverlayDrafts}));setProjectEditsConfirmed(false);setImageOverlayModalOpen(false);setCaptionStatus('Ajustes da imagem atualizados. Clique em Salvar edições para gravar.');}}>Aplicar ajustes</button>
            <button type="button" className="editSecondary" onClick={()=>setImageOverlayModalOpen(false)}>Fechar</button>
          </div>
        </section>
      </div>}
      {captionModalOpen && <div className="captionModalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCaptionModalOpen(false); }}>
        <section className="captionModal" role="dialog" aria-modal="true" aria-labelledby="captionModalTitle">
          <div className="captionModalHead"><div><span className="fieldLabel">REVISÃO DE TEXTO</span><h2 id="captionModalTitle">Editar legendas</h2><p>Revise cada trecho mantendo a sincronização original. Salvar não renderiza o vídeo.</p></div><button type="button" className="modalClose" onClick={() => setCaptionModalOpen(false)} aria-label="Fechar">×</button></div>
          {captionDrafts.length > 0 ? <>
            <div className="captionPosition"><span>LEGENDA {captionIndex + 1} DE {captionDrafts.length}</span><b>{Number(captionDrafts[captionIndex]?.start || 0).toFixed(1)}s – {Number(captionDrafts[captionIndex]?.end || 0).toFixed(1)}s</b></div>
            <div className="captionTimingControls">
              <label>INÍCIO (s)<input type="number" min="0" max={Number(job?.clips?.[previewClipIndex]?.duration || 0)} step="0.05" value={Number(captionDrafts[captionIndex]?.start || 0)} onChange={e=>setCaptionDrafts(current=>current.map((item,index)=>index===captionIndex?{...item,start:Math.max(0,Math.min(Number(item.end||0)-0.05,Number(e.target.value)||0))}:item))}/></label>
              <label>FIM (s)<input type="number" min={Number(captionDrafts[captionIndex]?.start || 0)+0.05} max={Number(job?.clips?.[previewClipIndex]?.duration || 0)} step="0.05" value={Number(captionDrafts[captionIndex]?.end || 0)} onChange={e=>setCaptionDrafts(current=>current.map((item,index)=>index===captionIndex?{...item,end:Math.max(Number(item.start||0)+0.05,Math.min(Number(job?.clips?.[previewClipIndex]?.duration||0),Number(e.target.value)||0))}:item))}/></label>
            </div>
            <div className="captionStyleControls">
              <label>Tamanho <div className="captionSizeControl"><button type="button" onClick={() => updateCaptionStyle({ font_size: Math.max(12, Number(captionStyleDraft.font_size || 30) - 2) })}>−</button><input type="number" min="12" max="96" value={captionStyleDraft.font_size} onChange={e => updateCaptionStyle({ font_size: Math.max(12, Math.min(96, Number(e.target.value) || 12)) })}/><button type="button" onClick={() => updateCaptionStyle({ font_size: Math.min(96, Number(captionStyleDraft.font_size || 30) + 2) })}>+</button></div></label>
              <label>Cor <input type="color" value={captionStyleDraft.color || '#FFFFFF'} onChange={e => updateCaptionStyle({ color: e.target.value })}/></label>
              <label>Fonte <select value={captionStyleDraft.font_family || 'Arial'} onChange={e => updateCaptionStyle({ font_family: e.target.value })}><option>Arial</option><option>Verdana</option><option>Tahoma</option><option>Georgia</option><option>Impact</option><option>Trebuchet MS</option><option>Times New Roman</option></select></label>
              <button type="button" className="editSecondary applyAllCaptionStyle" onClick={() => updateCaptionStyle({ ...captionStyleDraft }, true)}>Aplicar a todas</button>
            </div>
            <textarea className="captionModalInput" autoFocus rows={4} value={captionDrafts[captionIndex]?.text || ''} onChange={(event) => setCaptionDrafts((current) => current.map((item, index) => index === captionIndex ? { ...item, text: event.target.value } : item))} placeholder="Digite o texto da legenda..." />
            {captionStatus && <p className="chatNotice">{captionStatus}</p>}
            <div className="captionModalActions"><button type="button" className="editSecondary" disabled={captionIndex === 0} onClick={() => setCaptionIndex((index) => Math.max(0,index-1))}>← Anterior</button><button type="button" className="editPrimary" disabled={captionBusy} onClick={saveCaptionCorrections}>{captionBusy ? <Loader2 className="spin" size={15}/> : <CheckCircle2 size={15}/>} Salvar texto</button><button type="button" className="editSecondary" disabled={captionIndex >= captionDrafts.length-1} onClick={() => setCaptionIndex((index) => Math.min(captionDrafts.length-1,index+1))}>Próxima →</button></div>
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
