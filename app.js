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
  let activeSession = null;
  let sendingCpf = false;
  const keypad = document.getElementById('cpf-dialog');
  const cpfInput = document.getElementById('cpf-input');
  const cpfStatus = document.getElementById('cpf-status');
  const cpfOpen = document.getElementById('open-cpf');
  const cpfSend = document.getElementById('send-cpf');
  function updateCpfControls() {
    const connected = Boolean(activeSession && activeSession.status === 'answered');
    cpfOpen.disabled = !connected;
    cpfSend.disabled = !connected || sendingCpf || cpfInput.value.replace(/\D/g, '').length !== 11;
  }
  function closeCpf() {
    if (keypad.open) keypad.close();
    cpfInput.value = '';
    cpfStatus.textContent = '';
    updateCpfControls();
  }
  cpfOpen.addEventListener('click', () => {
    if (!activeSession || activeSession.status !== 'answered') return;
    cpfStatus.textContent = 'Digite os onze números e confira antes de enviar.';
    keypad.showModal();
    cpfInput.focus();
  });
  document.getElementById('close-cpf').addEventListener('click', closeCpf);
  keypad.addEventListener('cancel', event => { event.preventDefault(); closeCpf(); });
  cpfInput.addEventListener('input', () => {
    cpfInput.value = cpfInput.value.replace(/\D/g, '').slice(0, 11);
    updateCpfControls();
  });
  document.getElementById('cpf-keys').addEventListener('click', event => {
    const key = event.target.closest('button[data-key]');
    if (!key) return;
    if (key.dataset.key === 'backspace') cpfInput.value = cpfInput.value.slice(0, -1);
    else if (cpfInput.value.length < 11) cpfInput.value += key.dataset.key;
    cpfInput.dispatchEvent(new Event('input'));
  });
  cpfSend.addEventListener('click', () => {
    const digits = cpfInput.value.replace(/\D/g, '');
    if (!activeSession || activeSession.status !== 'answered' || digits.length !== 11 || sendingCpf) return;
    if (typeof activeSession.sendDtmf !== 'function') {
      cpfStatus.textContent = 'O teclado não está disponível nesta chamada. Você pode informar o CPF por voz.';
      return;
    }
    sendingCpf = true;
    updateCpfControls();
    try {
      activeSession.sendDtmf(digits);
      cpfInput.value = '';
      cpfStatus.textContent = 'Enviando CPF. Aguarde a resposta da MarIA.';
      setTimeout(() => { sendingCpf = false; updateCpfControls(); }, 10000);
    } catch {
      cpfStatus.textContent = 'Não foi possível enviar. Confira a chamada e tente novamente.';
      sendingCpf = false;
      updateCpfControls();
    }
  });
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
  const notes = document.getElementById('notes-text');
  const notesStatus = document.getElementById('notes-status');
  const notesKey = 'mapfre-a5-poc-notas-v1';
  try { notes.value = localStorage.getItem(notesKey) || ''; }
  catch { notesStatus.textContent = 'Não foi possível recuperar as anotações neste navegador. Use o download para guardá-las.'; }
  notes.addEventListener('input', () => {
    try {
      localStorage.setItem(notesKey, notes.value);
      notesStatus.textContent = 'Anotações salvas neste navegador. Elas não são enviadas automaticamente.';
    } catch {
      notesStatus.textContent = 'Não foi possível salvar neste navegador. Baixe suas anotações para guardá-las.';
    }
  });
  document.getElementById('download-notes').addEventListener('click', () => {
    if (!notes.value.trim()) {
      notesStatus.textContent = 'Escreva uma anotação antes de baixar.';
      notes.focus();
      return;
    }
    const url = URL.createObjectURL(new Blob([notes.value], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'anotacoes-poc-mapfre.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notesStatus.textContent = 'Download iniciado. As anotações não são enviadas automaticamente.';
  });
  window.addEventListener('load', async () => {
    const jobs = [
      (async () => {
        if (typeof window.initWebRTCWidget !== 'function') return;
        const widget = await window.initWebRTCWidget(VOICE, { ui: { labels: { callButton: "Iniciar chamada", endButton: "Encerrar chamada", listenLabel: "Ouvindo" } } });
        if (typeof widget.updateSettings === 'function') widget.updateSettings({ webrtcWidgetConfig: { label: 'Atendimento Mapfre', tagline: 'Converse por voz', theme: 'CLEAN_WHITE' } });
        widget.on('newRTCSession', session => {
          activeSession = session;
          session.on('answered', updateCpfControls);
          session.on('newInfo', handleInfo);
          ['ended', 'terminated', 'failed'].forEach(event => session.on(event, () => {
            if (activeSession === session) activeSession = null;
            closeCpf();
            closeXapp(true);
          }));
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


