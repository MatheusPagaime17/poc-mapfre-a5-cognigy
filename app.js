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
  const keypad = document.getElementById('cpf-panel');
  const cpfStatus = document.getElementById('cpf-status');
  const cpfOpen = document.getElementById('open-cpf');
  const cpfKeys = document.getElementById('cpf-keys');
  let cpfDigits = 0;
  let cpfTimer = null;
  let toneAudio = null;
  const dtmfFrequencies = {
    '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
    '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
    '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
    '0': [941, 1336]
  };
  function playKeyTone(digit) {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass || !dtmfFrequencies[digit]) return;
      toneAudio ||= new AudioContextClass();
      if (toneAudio.state === 'suspended') toneAudio.resume().catch(() => {});
      const now = toneAudio.currentTime;
      const gain = toneAudio.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.045, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      gain.connect(toneAudio.destination);
      dtmfFrequencies[digit].forEach(frequency => {
        const oscillator = toneAudio.createOscillator();
        oscillator.frequency.value = frequency;
        oscillator.connect(gain);
        oscillator.start(now);
        oscillator.stop(now + 0.12);
      });
    } catch { /* A ausência de áudio local não impede o sinal DTMF. */ }
  }
  function connected() { return Boolean(activeSession && activeSession.status === 'answered'); }
  function updateCpfControls() {
    cpfOpen.disabled = !connected();
    for (const key of cpfKeys.querySelectorAll('button')) key.disabled = !connected() || cpfDigits >= 11;
  }
  function closeCpf() { keypad.hidden = true; cpfOpen.setAttribute('aria-expanded','false'); }
  function resetCpf() {
    clearTimeout(cpfTimer); cpfDigits = 0;
    cpfStatus.textContent = 'Nenhum número digitado.';
    updateCpfControls();
  }
  cpfOpen.addEventListener('click', () => {
    if (!connected()) return;
    keypad.hidden = !keypad.hidden;
    cpfOpen.setAttribute('aria-expanded', String(!keypad.hidden));
  });
  document.getElementById('close-cpf').addEventListener('click', closeCpf);
  cpfKeys.addEventListener('click', event => {
    const key = event.target.closest('button[data-key]');
    if (!key || !connected() || cpfDigits >= 11) return;
    if (typeof activeSession.sendDtmf !== 'function') {
      cpfStatus.textContent = 'Teclado indisponível. Informe o CPF por voz.';
      return;
    }
    try {
      const sipSession = activeSession.jssipRtcSession;
      if (sipSession && typeof sipSession.sendDTMF === 'function') {
        sipSession.sendDTMF(key.dataset.key, { duration: 100, interToneGap: 100, transportType: 'INFO' });
      } else {
        activeSession.sendDtmf(key.dataset.key);
      }
      playKeyTone(key.dataset.key);
      cpfDigits++;
      clearTimeout(cpfTimer);
      cpfStatus.textContent = cpfDigits === 11 ? '11 números digitados. Aguarde a MarIA.' : cpfDigits + ' de 11 números digitados.';
      if (cpfDigits === 11) cpfTimer = setTimeout(resetCpf, 12000);
      else cpfTimer = setTimeout(() => { cpfDigits = 0; cpfStatus.textContent = 'Tempo esgotado. Aguarde e digite o CPF novamente.'; updateCpfControls(); }, 8500);
      updateCpfControls();
    } catch {
      cpfStatus.textContent = 'Não foi possível enviar este número. Informe o CPF por voz.';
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
            resetCpf();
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


