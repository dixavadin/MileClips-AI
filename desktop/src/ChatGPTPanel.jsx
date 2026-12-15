import React, { useEffect, useState } from 'react';
import { BrainCircuit, LogIn, LogOut, Plus, RefreshCw, ExternalLink, ShieldCheck, AlertTriangle } from 'lucide-react';

const api = () => window.mileclips?.chatgpt;

export default function ChatGPTPanel({ onAvailabilityChange }) {
  const [state, setState] = useState({ session: { status: 'disconnected', sharing: false }, profiles: [], models: [], accountBusy: false });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (typeof onAvailabilityChange !== 'function') return;
    const session = state.session || {};
    let access;
    if (session.status !== 'connected') {
      access = { available: false, reason: 'Conecte sua conta ChatGPT para habilitar a classificação.' };
    } else if (!session.sharing) {
      access = { available: false, reason: 'Sua conta está conectada, mas não concedeu a permissão de uso do plano. A classificação pelo ChatGPT fica indisponível; a seleção local continua funcionando.' };
    } else if (!state.models?.length) {
      access = { available: false, reason: 'A conta autorizou o uso, mas nenhum modelo está disponível neste momento.' };
    } else {
      access = { available: true, reason: '' };
    }
    onAvailabilityChange(access);
  }, [onAvailabilityChange, state.session?.status, state.session?.sharing, state.models?.length]);

  useEffect(() => {
    let active = true;
    const client = api();
    if (!client) { setError('A ponte segura do aplicativo não foi carregada. Reinicie o MileClips.'); return undefined; }
    client.getState().then((value) => { if (active) setState(value); })
      .catch((err) => { if (active) setError(err.message || 'Não foi possível consultar a conexão.'); });
    const unsubscribe = client.onState((value) => { if (active) setState(value); });
    return () => { active = false; unsubscribe?.(); };
  }, []);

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

  return (
    <div className="panel chatgptPanel">
      <div className="chatgptHeading">
        <div className="chatgptMark"><BrainCircuit size={20} /></div>
        <div><h2>Inteligência IA</h2><p>Conexão individual, armazenada neste Windows.</p></div>
        <span className={'connectionPill ' + (connected ? 'connected' : '')}>
          {connected ? 'CONECTADO' : session.status === 'connecting' ? 'CONECTANDO' : 'DESCONECTADO'}
        </span>
      </div>

      {connected ? (
        <>
          <div className="accountRow">
            <div className="accountAvatar">{(label[0] || 'C').toUpperCase()}</div>
            <div className="accountIdentity"><b>{label}</b><small>Conectado via ChatGPT · {session.sharing ? 'Permissão de uso do plano concedida' : 'Identidade conectada; uso do plano não autorizado'}</small></div>
            <ShieldCheck size={18} color={session.sharing ? '#49d6a0' : '#e0b45e'} />
          </div>
          {!session.sharing && (
            <div className="planWarning"><AlertTriangle size={16} /><span>Esta conta não concedeu a permissão de uso do plano exigida para a análise GPT. A classificação permanece bloqueada até que a própria conta receba essa autorização.</span></div>
          )}
          <div className="chatProviderInfo"><BrainCircuit size={14} /> Provedor conectado: <strong>ChatGPT (OpenAI)</strong></div>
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
