import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';

class RendererErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('[MileClips renderer crash]', error, info?.componentStack || '');
  }

  render() {
    if (this.state.error) {
      const message = this.state.error?.stack || this.state.error?.message || String(this.state.error);
      return (
        <main style={{ minHeight: '100vh', boxSizing: 'border-box', padding: 28, background: '#101114', color: '#f5f5f5', fontFamily: 'Segoe UI, sans-serif' }}>
          <h1 style={{ color: '#ff7777', marginTop: 0 }}>O MileClips encontrou um erro na interface</h1>
          <p>A janela foi preservada para diagnóstico. Copie ou fotografe a mensagem abaixo e envie para corrigirmos a causa.</p>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 16, borderRadius: 8, background: '#1c1e24', color: '#ffd2d2', fontSize: 13 }}>{message}</pre>
          <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: '10px 18px', border: 0, borderRadius: 6, cursor: 'pointer' }}>Recarregar MileClips</button>
        </main>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <RendererErrorBoundary>
    <App />
  </RendererErrorBoundary>
);
