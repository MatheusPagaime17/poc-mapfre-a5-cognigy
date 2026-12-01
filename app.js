(() => {
  'use strict';
  const VOICE = 'https://cognigy-endpoint-na1.nicecxone.com/918c9358db7c2ef701954da2cea5a3fada3ce38c49aa20178351678dd0ec701c';
  const CHAT = 'https://cognigy-endpoint-na1.nicecxone.com/73b39b2f0f825a78c59e68c6b59374dfc89a9fe108e0dd1c932f8b340b36c3c4';
  const dialog = document.getElementById('xapp-dialog');
  const frame = document.getElementById('xapp-frame');
  const reopen = document.getElementById('reopen');
  const status = document.getElementById('status');
  let lastUrl = '';
  let voiceReady = false;
  let chatReady = false;
  function renderStatus() {
    status.textContent = voiceReady && chatReady ? 'Canais carregados. Selecione um dos ícones de atendimento na tela.' :
      voiceReady ? 'Voz disponível. Não foi possível carregar o chat; atualize a página para tentar novamente.' :
      chatReady ? 'Chat disponível. Não foi possível carregar a voz; atualize a página para tentar novamente.' :
      'Não foi possível carregar os canais. Verifique sua conexão e atualize a página.';
  }
  function closeXapp(clear = false) {
    if (dialog.open) dialog.close();
    if (clear) { lastUrl = ''; frame.src = 'about:blank'; }
    reopen.hidden = !lastUrl;
  }
  function openXapp(raw) {
    let url;
    try { url = new URL(raw); } catch { return; }
    // Only Cognigy/NiCE-hosted HTTPS pages may be loaded from the call signal.
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:' || url.username || url.password || !['cognigy.ai', 'cognigy.com', 'nicecxone.com'].some(d => host === d || host.endsWith('.' + d))) return;
    lastUrl = url.href;
    if (frame.src !== lastUrl) frame.src = lastUrl;
    document.getElementById('xapp-link').href = lastUrl;
    reopen.hidden = true;
    if (!dialog.open) dialog.showModal();
    document.getElementById('close-xapp').focus();
  }
  function handleInfo(event) {
    if (event.originator !== 'remote') return;
    let body = event.info?.body ?? event.info?.request?.body ?? event.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { return; } }
    for (let i = 0; i < 4 && body && typeof body === 'object'; i++, body = body.data) {
      if (body.action === 'open_xapp' && typeof body.url === 'string') { openXapp(body.url); return; }
    }
  }
  document.getElementById('close-xapp').addEventListener('click', () => closeXapp());
  document.getElementById('reopen-close').addEventListener('click', () => closeXapp());
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeXapp(); });
  reopen.addEventListener('click', () => openXapp(lastUrl));
  window.addEventListener('load', async () => {
    const jobs = [
      (async () => {
        if (typeof window.initWebRTCWidget !== 'function') return;
        const widget = await window.initWebRTCWidget(VOICE, { ui: { labels: { callButton: "Iniciar chamada", endButton: "Encerrar chamada", listenLabel: "Ouvindo" } } });
        if (typeof widget.updateSettings === 'function') widget.updateSettings({ webrtcWidgetConfig: { label: 'Atendimento Mapfre', tagline: 'Converse por voz', theme: 'CLEAN_WHITE' } });
        widget.on('newRTCSession', session => {
          session.on('newInfo', handleInfo);
          ['ended', 'terminated', 'failed'].forEach(event => session.on(event, () => closeXapp(true)));
        });
        voiceReady = true;
      })(),
      (async () => {
        if (typeof window.initWebchat !== 'function') return;
        await window.initWebchat(CHAT, { settings: { layout: { title: "Atendimento Mapfre" }, homeScreen: { welcomeText: "Olá! Bem-vindo ao atendimento da Mapfre." } } });
        chatReady = true;
      })()
    ];
    await Promise.allSettled(jobs);
    renderStatus();
  });
})();

