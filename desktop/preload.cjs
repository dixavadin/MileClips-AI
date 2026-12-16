const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mileclips', {
  downloadClip: (filename) => ipcRenderer.invoke('mileclips:clips:download', filename),
  getStartupStatus: () => ipcRenderer.invoke('mileclips:app:get-startup-status'),
  getBranding: () => ipcRenderer.invoke('mileclips:app:get-branding'),
  saveBranding: (branding) => ipcRenderer.invoke('mileclips:app:save-branding', branding),
  openYoutubeLogin: (browser) => ipcRenderer.invoke('mileclips:youtube:open-login', browser),
  onStartupStatus: (callback) => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('mileclips:startup-status', listener);
    return () => ipcRenderer.removeListener('mileclips:startup-status', listener);
  },
  chatgpt: {
    getState: () => ipcRenderer.invoke('mileclips:chatgpt:get-state'),
    signIn: () => ipcRenderer.invoke('mileclips:chatgpt:sign-in'),
    addAccount: () => ipcRenderer.invoke('mileclips:chatgpt:add-account'),
    selectProfile: (profileId) => ipcRenderer.invoke('mileclips:chatgpt:select-profile', profileId),
    disconnect: () => ipcRenderer.invoke('mileclips:chatgpt:disconnect'),
    cancelSignIn: () => ipcRenderer.invoke('mileclips:chatgpt:cancel-sign-in'),
    openUsage: () => ipcRenderer.invoke('mileclips:chatgpt:usage-url'),
    analyzeTranscript: (payload) => ipcRenderer.invoke('mileclips:chatgpt:analyze-transcript', payload),
    editClip: (payload) => ipcRenderer.invoke('mileclips:chatgpt:edit-clip', payload),
    onState: (callback) => {
      if (typeof callback !== 'function') return () => {};
      const listener = (_event, state) => callback(state);
      ipcRenderer.on('mileclips:chatgpt-state', listener);
      return () => ipcRenderer.removeListener('mileclips:chatgpt-state', listener);
    }
  }
});
