(() => {
  const production = location.hostname === 'huedle.xyz';
  if (production) {
    window.plausible = window.plausible || function (...args) {
      (window.plausible.q = window.plausible.q || []).push(args);
    };
  }
  const track = (name, options) => {
    if (production) window.plausible(name, options);
  };
  const rankBadge = document.getElementById('header-rank');
  function showRank(rank) {
    const ranked = Number.isSafeInteger(rank) && rank > 0;
    rankBadge.hidden = !ranked;
    rankBadge.textContent = ranked ? '#'+rank : '';
    rankBadge.parentElement.parentElement.setAttribute('aria-label',ranked?'Leaderboard, your rank '+rank:'Leaderboard');
  }
  window.addEventListener('huedle-rank', event=>showRank(event.detail));
  const game = document.getElementById('puzzle-frame');
  if (game) {
    const shell = document.getElementById('play');
    const expand = document.getElementById('expand-game');
    const title = expand.querySelector('[data-label]');
    expand.onclick = () => {
      const expanded = shell.classList.toggle('expanded');
      expand.setAttribute('aria-pressed', String(expanded));
      title.textContent = expanded ? 'Close expanded view' : 'Expand game';
    };

    const links = [...shell.querySelectorAll('[data-session]')];
    const scores = document.getElementById('site-scores');
    let gameReady = false;
    function markSession(session) {
      for (const link of links) {
        if (link.dataset.session === session) link.setAttribute('aria-current','true');
        else link.removeAttribute('aria-current');
      }
    }
    window.addEventListener('message', event => {
      if (event.origin!==location.origin||event.source!==game.contentWindow) return;
      if (event.data?.type==='chroma-rank') {
        showRank(event.data.rank);
        return;
      }
      if (event.data?.type!=='chroma-session') return;
      gameReady = true;
      markSession(event.data.session);
      const daily = event.data.daily;
      scores.hidden = !daily;
      if (daily) scores.textContent = 'Today '+daily.today+'/110 · Browser total '+daily.total+' points';
    });
    function playSession(value) {
      const session = value==='practice'?'practice':'daily';
      markSession(session);
      if (gameReady) {
        game.contentWindow.postMessage({type:'chroma-select-session',session},location.origin);
        return;
      }
      const url = new URL('/game/', location.origin);
      url.search = new URLSearchParams({embed:'1',mode:'strip',session});
      if (game.src !== url.href) game.src = url.href;
    }
    playSession(new URLSearchParams(location.search).get('session'));
    game.contentWindow?.postMessage({type:'chroma-request-session'},location.origin);
    for (const link of links) link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      playSession(link.dataset.session);
      history.replaceState(null, '', link.href);
    });
  }

  const dialog = document.getElementById('install-dialog');
  const native = document.getElementById('native-install');
  const install = document.querySelector('[data-install]');
  let installPrompt;
  addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    native.hidden = false;
    track('PWA Install Available', {interactive:false});
  });
  addEventListener('appinstalled', () => {
    native.hidden = true;
    installPrompt = null;
    document.getElementById('install-status').textContent = 'Huedle is installed.';
    track('PWA Installed');
  });
  install.onclick = () => {
    if (dialog.open) return;
    track('PWA Install Click');
    if (!installPrompt) track('PWA Install Help', {interactive:false});
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
      document.getElementById('install-status').textContent = 'Huedle is already open as an app.';
    }
    dialog.showModal();
  };
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  native.onclick = async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    native.hidden = true;
    try {
      await prompt.prompt();
      const {outcome}=await prompt.userChoice;
      track('PWA Install Result', {props:{outcome}});
    } catch {
      document.getElementById('install-status').textContent = 'Use your browser’s menu to add this site to your home screen.';
    }
  };
  const siteLink = document.getElementById('site-link');
  document.getElementById('copy-site').onclick = async () => {
    try {
      await navigator.clipboard.writeText(siteLink.value);
      document.getElementById('install-status').textContent = 'Site link copied.';
      track('PWA Link Copied');
    } catch {
      siteLink.hidden = false;
      siteLink.focus();
      siteLink.select();
      document.getElementById('install-status').textContent = 'Copy the selected link with your browser’s copy command.';
    }
  };
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('/sw.js').catch(() => track('PWA Service Worker Error',{interactive:false}));
  }
  if (production) {
    const analytics = document.createElement('script');
    analytics.src = 'https://data.1back.link/js/app.js';
    analytics.dataset.api = 'https://data.1back.link/api/send';
    analytics.dataset.domain = 'huedle.xyz';
    analytics.async = true;
    document.head.append(analytics);
    if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
      track('PWA Page View', {interactive:false});
      try {
        if (!sessionStorage.getItem('chroma-pwa-session')) {
          sessionStorage.setItem('chroma-pwa-session','1');
          track('PWA Session', {interactive:false});
        }
      } catch {}
    }
  }
})();
