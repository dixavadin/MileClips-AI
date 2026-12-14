import React, { useEffect, useState } from 'react';
import { BrainCircuit, LogIn, LogOut, Plus, RefreshCw, ExternalLink, ShieldCheck, AlertTriangle } from 'lucide-react';

const api = () => window.mileclips?.chatgpt;

export default function ChatGPTPanel() {
  const [state, setState] = useState({ session: { status: 'disconnected', sharing: false }, profiles: [], models: [], accountBusy: false });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [model, setModel] = useState('');
  const [sampleText, setSampleText] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    let active = true;
    const client = api();
    if (!client) { setError('A ponte segura do aplicativo não foi carregada. Reinicie o MileClips.'); return undefined; }
    client.getState().then((value) => { if (active) setState(value); })
      .catch((err) => { if (active) setError(err.message || 'Não foi possível consultar a conexão.'); });
    const unsubscribe = client.onState((value) => { if (active) setState(value); });
    return () => { active = false; unsubscribe?.(); };
  }, []);

  useEffect(() => {
    if (state.models?.length && !state.models.some((item) => item.slug === model)) setModel(state.models[0].slug);
  }, [state.models, model]);

  const run = async (action) => {
    setError(''); setNotice('');
    try { await action(); setNotice('Operação concluída.'); }
    catch (err) { setError(err.message || 'Não foi possível concluir a operação.'); }
  };

  const session = state.session || { status: 'disconnected', sharing: false };
  const connected = session.status === 'connected';
  const identity = session.identity || {};
  const maskEmail = (email) => {
    if (typeof email !== 'string' || !email.includes('@')) return email || '';
    const [user, domain] = email.split('@');
    return (user.length <= 2 ? user[0] + '*' : user.slice(0, 2) + '***') + '@' + domain;
  };
  const label = identity.email ? maskEmail(identity.email) : (identity.name || session.profileLabel || 'Conta conectada');

  const analyze = async () => {
    setAnalyzing(true); setError(''); setAnalysis('');
    try {
      const result = await api().analyzeTranscript({ transcript: sampleText, model });
      setAnalysis(result.text);
    } catch (err) { setError(err.message || 'Falha na análise.'); }
    finally { setAnalyzing(false); }
  };

  return (
    <div className="panel chatgptPanel">
      <div className="chatgptHeading">
        <div className="chatgptMark"><BrainCircuit size={20} /></div>
        <div><h2>Inteligência ChatGPT</h2><p>Conexão individual, armazenada neste Windows.</p></div>
        <span className={'connectionPill ' + (connected ? 'connected' : '')}>
          {connected ? 'CONECTADO' : session.status === 'connecting' ? 'CONECTANDO' : 'DESCONECTADO'}
        </span>
      </div>

      {connected ? (
        <>
          <div className="accountRow">
            <div className="accountAvatar">{(label[0] || 'C').toUpperCase()}</div>
            <div className="accountIdentity"><b>{label}</b><small>{session.sharing ? 'Permissão de uso do plano concedida' : 'Identidade conectada; uso do plano não autorizado'}</small></div>
            <ShieldCheck size={18} color={session.sharing ? '#49d6a0' : '#e0b45e'} />
          </div>
          {!session.sharing && (
            <div className="planWarning"><AlertTriangle size={16} /><span>Esta conta não concedeu a permissão de uso do plano. A análise GPT permanece bloqueada. A elegibilidade do plano Go precisa ser confirmada.</span></div>
          )}
          {session.sharing && (
            <div className="gptTest">
              <label htmlFor="chatgpt-model">MODELO DISPONÍVEL</label>
              <select id="chatgpt-model" value={model} onChange={(event) => setModel(event.target.value)}>
                {(state.models || []).map((item) => <option key={item.slug} value={item.slug}>{item.displayName || item.slug}</option>)}
              </select>
              <label htmlFor="gpt-test-text">TESTAR ANÁLISE DE TRANSCRIÇÃO</label>
              <textarea id="gpt-test-text" value={sampleText} onChange={(event) => setSampleText(event.target.value)}
                placeholder="Cole aqui um trecho de transcrição para testar a seleção inteligente..." />
              <button className="connectChatGPT" disabled={analyzing || !sampleText.trim() || !model} onClick={analyze}>
                {analyzing ? 'Analisando...' : 'Analisar com ChatGPT'}
              </button>
              {analysis && <pre className="analysisResult">{analysis}</pre>}
            </div>
          )}
          <div className="accountActions">
            <button onClick={() => run(() => api().addAccount())} disabled={state.accountBusy}><Plus size={15} /> Adicionar conta</button>
            <button onClick={() => run(() => api().openUsage())}><ExternalLink size={14} /> Uso</button>
            <button className="disconnect" onClick={() => run(() => api().disconnect())} disabled={state.accountBusy}><LogOut size={14} /> Desconectar</button>
          </div>
        </>
      ) : (
        <>
          <p className="connectDescription">Conecte sua própria conta no navegador oficial da OpenAI. O MileClips nunca usa a conta de outro usuário.</p>
          <button className="connectChatGPT" disabled={state.accountBusy || session.status === 'connecting'} onClick={() => run(() => api().signIn())}>
            <LogIn size={17} /> {state.accountBusy || session.status === 'connecting' ? 'Aguardando autorização...' : 'Continuar com ChatGPT'}
          </button>
          {state.profiles?.length > 0 && (
            <div className="savedProfiles">
              <label>CONTAS SALVAS NESTE PERFIL DO WINDOWS</label>
              {state.profiles.map((profile) => (
                <button key={profile.id} onClick={() => run(() => api().selectProfile(profile.id))} disabled={state.accountBusy}>
                  <RefreshCw size={13} /> {profile.label} {profile.sharing ? '· uso autorizado' : ''}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {error && <p className="chatError">{error}</p>}
      {notice && <p className="chatNotice">{notice}</p>}
      <div className="chatPrivacy"><ShieldCheck size={14} /> Tokens protegidos pelo armazenamento seguro do Windows. Nunca enviados ao renderer ou ao backend Python.</div>
    </div>
  );
}
