/* =========================================================
   PLAYER 01 — AZIZA
   Main script. Organized into init modules, called from init().
   ========================================================= */

(function () {
  'use strict';

  /* ---------------------------------------------------------
     Shared state
  --------------------------------------------------------- */
  const STATE = {
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    soundOn: true,
    fragmentsFound: [false, false, false],
    achievementsUnlocked: new Set(),
    isTouch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    gsapReady: typeof window.gsap !== 'undefined'
  };

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* ---------------------------------------------------------
     Storage helpers (safe against unavailable localStorage)
  --------------------------------------------------------- */
  const Store = {
    available: (function () {
      try {
        const k = '__p01_test__';
        localStorage.setItem(k, '1');
        localStorage.removeItem(k);
        return true;
      } catch (e) { return false; }
    })(),
    get(key, fallback) {
      if (!Store.available) return fallback;
      try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      if (!Store.available) return;
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* noop */ }
    }
  };

  /* ---------------------------------------------------------
     Sound effects (graceful if files missing)
  --------------------------------------------------------- */
  const SFX = {
    click: $('#sfx-click'),
    unlock: $('#sfx-unlock'),
    glitch: $('#sfx-glitch'),
    play(el) {
      if (!STATE.soundOn || !el) return;
      try {
        el.currentTime = 0;
        const p = el.play();
        if (p && p.catch) p.catch(() => { /* file missing / blocked — ignore */ });
      } catch (e) { /* ignore */ }
    }
  };

  /* ---------------------------------------------------------
     Toasts (achievement / fragment notifications)
  --------------------------------------------------------- */
  function showToast(eyebrow, text) {
    const stack = $('#toast-stack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span class="toast-eyebrow">${eyebrow}</span>${text}`;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  /* ---------------------------------------------------------
     initBackground() — canvas particle field
  --------------------------------------------------------- */
  function initBackground() {
    const canvas = $('#bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let w, h, particles;
    let running = true;

    const COUNT = STATE.reducedMotion ? 0 : (window.innerWidth < 768 ? 40 : 80);

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }

    function makeParticles() {
      particles = Array.from({ length: COUNT }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.6 + 0.4,
        vx: (Math.random() - 0.5) * 0.15,
        vy: (Math.random() - 0.5) * 0.15,
        a: Math.random() * 0.5 + 0.15
      }));
    }

    function tick() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(139,107,255,1)';
      particles.forEach((p) => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
        ctx.globalAlpha = p.a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      requestAnimationFrame(tick);
    }

    resize();
    makeParticles();
    if (!STATE.reducedMotion) requestAnimationFrame(tick);

    window.addEventListener('resize', () => { resize(); makeParticles(); });
    document.addEventListener('visibilitychange', () => {
      running = document.visibilityState === 'visible';
      if (running && !STATE.reducedMotion) requestAnimationFrame(tick);
    });
  }

  /* ---------------------------------------------------------
     initCursor() — custom cursor with glow + hover states
  --------------------------------------------------------- */
  function initCursor() {
    if (STATE.isTouch) { document.body.classList.add('no-custom-cursor'); return; }
    const dot = $('#cursor-dot');
    const glow = $('#cursor-glow');
    if (!dot || !glow) return;

    let mx = window.innerWidth / 2, my = window.innerHeight / 2;
    let gx = mx, gy = my;

    window.addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%,-50%)`;
    });

    function raf() {
      gx += (mx - gx) * 0.16;
      gy += (my - gy) * 0.16;
      glow.style.transform = `translate(${gx}px, ${gy}px) translate(-50%,-50%)`;
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    const hoverSelector = 'button, a, [role="slider"], input[type="range"], .quiz-option, .nav-node';
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest(hoverSelector)) document.body.classList.add('cursor-hover');
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest(hoverSelector)) document.body.classList.remove('cursor-hover');
    });
  }

  /* ---------------------------------------------------------
     initParallax() — subtle mouse parallax on menu / secret screens
  --------------------------------------------------------- */
  function initParallax() {
    if (STATE.reducedMotion || STATE.isTouch) return;
    document.addEventListener('mousemove', (e) => {
      const active = $('.screen.active');
      if (!active) return;
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      const grid = $('.grid-overlay');
      if (grid) grid.style.transform = `translate(${x * -6}px, ${y * -6}px)`;
    });
  }

  /* ---------------------------------------------------------
     loadingScreen() — boot sequence, then reveal main menu
  --------------------------------------------------------- */
  function loadingScreen(onDone) {
    const logEl = $('#loading-log');
    const fillEl = $('#loading-bar-fill');
    const pctEl = $('#loading-pct');
    const lines = [
      'INITIALIZING PLAYER PROFILE...',
      'LOADING ASSETS...',
      'SYNCING AUDIO...'
    ];

    let i = 0;
    function nextLine() {
      if (i < lines.length) {
        const div = document.createElement('div');
        div.className = 'log-line';
        div.textContent = lines[i];
        logEl.appendChild(div);
        i++;
        setTimeout(nextLine, STATE.reducedMotion ? 40 : 340);
      }
    }
    nextLine();

    let pct = 0;
    const totalTime = STATE.reducedMotion ? 200 : 2200;
    const stepTime = 30;
    const steps = totalTime / stepTime;
    const inc = 100 / steps;

    const timer = setInterval(() => {
      pct = Math.min(100, pct + inc);
      fillEl.style.width = pct + '%';
      pctEl.textContent = Math.round(pct) + '%';
      if (pct >= 100) {
        clearInterval(timer);
        const done = document.createElement('div');
        done.className = 'log-line';
        done.textContent = 'PLAYER 01 DETECTED';
        logEl.appendChild(done);
        setTimeout(onDone, STATE.reducedMotion ? 100 : 550);
      }
    }, stepTime);
  }

  /* ---------------------------------------------------------
     Screen transitions
  --------------------------------------------------------- */
  function switchScreen(fromEl, toEl, onMid) {
    if (!STATE.gsapReady || STATE.reducedMotion) {
      if (fromEl) { fromEl.classList.remove('active'); }
      toEl.classList.add('active');
      toEl.style.display = toEl.classList.contains('screen-dashboard') ? 'flex' : '';
      if (onMid) onMid();
      return;
    }
    const tl = gsap.timeline();
    if (fromEl) {
      tl.to(fromEl, { opacity: 0, filter: 'blur(6px)', duration: 0.4, ease: 'power2.in' })
        .add(() => { fromEl.classList.remove('active'); fromEl.style.opacity = ''; fromEl.style.filter = ''; });
    }
    tl.add(() => {
      toEl.classList.add('active');
      gsap.set(toEl, { opacity: 0, filter: 'blur(6px)' });
      if (onMid) onMid();
    })
      .to(toEl, { opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power2.out' });
  }

  /* ---------------------------------------------------------
     initAudio() — background music + player controls
  --------------------------------------------------------- */
  const AudioModule = (function () {
    const audio = $('#audio');
    let hasSource = false;
    let started = false;

    function fmt(t) {
      if (!isFinite(t)) return '0:00';
      const m = Math.floor(t / 60);
      const s = Math.floor(t % 60).toString().padStart(2, '0');
      return `${m}:${s}`;
    }

    function checkSource() {
      return new Promise((resolve) => {
        if (!audio) return resolve(false);
        const onOk = () => { cleanup(); resolve(true); };
        const onErr = () => { cleanup(); resolve(false); };
        function cleanup() {
          audio.removeEventListener('loadedmetadata', onOk);
          audio.removeEventListener('error', onErr);
        }
        audio.addEventListener('loadedmetadata', onOk, { once: true });
        audio.addEventListener('error', onErr, { once: true });
        audio.load();
        setTimeout(() => resolve(false), 1800); // fallback timeout
      });
    }

    function init() {
      const trackEl = $('#player-track');
      const offlineEl = $('#player-offline');
      const playBtn = $('#btn-playpause');
      const iconPlay = $('#icon-play');
      const iconPause = $('#icon-pause');
      const seek = $('#player-seek');
      const fill = $('#player-track-fill');
      const curTime = $('#player-time-current');
      const totTime = $('#player-time-total');
      const volSlider = $('#volume-slider');

      checkSource().then((ok) => {
        hasSource = ok;
        if (!ok) {
          trackEl.hidden = true;
          offlineEl.hidden = false;
          playBtn.setAttribute('disabled', 'true');
          seek.setAttribute('aria-disabled', 'true');
        } else {
          trackEl.textContent = 'AZIZA_THEME.MP3';
          totTime.textContent = fmt(audio.duration);
        }
      });

      if (audio) {
        audio.volume = 0.7;
        audio.addEventListener('timeupdate', () => {
          if (!hasSource || !audio.duration) return;
          const pct = (audio.currentTime / audio.duration) * 100;
          fill.style.width = pct + '%';
          curTime.textContent = fmt(audio.currentTime);
          seek.setAttribute('aria-valuenow', Math.round(pct));
        });
        audio.addEventListener('ended', () => setPlaying(false));
      }

      function setPlaying(playing) {
        iconPlay.hidden = playing;
        iconPause.hidden = !playing;
        playBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      }

      playBtn.addEventListener('click', () => {
        if (!hasSource) return;
        SFX.play(SFX.click);
        if (audio.paused) { audio.play().catch(() => {}); setPlaying(true); }
        else { audio.pause(); setPlaying(false); }
      });

      $('#btn-prev').addEventListener('click', () => {
        SFX.play(SFX.click);
        if (hasSource) { audio.currentTime = 0; }
      });
      $('#btn-next').addEventListener('click', () => {
        SFX.play(SFX.click);
        if (hasSource) { audio.currentTime = Math.max(0, audio.duration - 1 || 0); }
      });

      seek.addEventListener('click', (e) => {
        if (!hasSource || !audio.duration) return;
        const rect = seek.getBoundingClientRect();
        const ratio = (e.clientX - rect.left) / rect.width;
        audio.currentTime = ratio * audio.duration;
      });
      seek.addEventListener('keydown', (e) => {
        if (!hasSource) return;
        if (e.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
        if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
      });

      volSlider.addEventListener('input', () => {
        if (audio) audio.volume = volSlider.value / 100;
      });

      return { setPlaying };
    }

    function startFromMenu() {
      if (started || !audio) return;
      started = true;
      if (!hasSource) return;
      audio.volume = 0.7;
      audio.play().then(() => {
        $('#icon-play').hidden = true;
        $('#icon-pause').hidden = false;
      }).catch(() => { /* autoplay blocked — user can press play */ });
    }

    return { init, startFromMenu, get hasSource() { return hasSource; }, get el() { return audio; } };
  })();

  /* ---------------------------------------------------------
     initVisualizer() — Web Audio API + canvas bars
  --------------------------------------------------------- */
  function initVisualizer() {
    const canvas = $('#visualizer');
    const audio = $('#audio');
    if (!canvas || !audio) return;
    const ctx2d = canvas.getContext('2d');
    let audioCtx, analyser, source, dataArray, ready = false;

    function size() {
      canvas.width = canvas.clientWidth * devicePixelRatio;
      canvas.height = canvas.clientHeight * devicePixelRatio;
    }
    size();
    window.addEventListener('resize', size);

    function setup() {
      if (ready) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        source = audioCtx.createMediaElementSource(audio);
        source.connect(analyser);
        analyser.connect(audioCtx.destination);
        dataArray = new Uint8Array(analyser.frequencyBinCount);
        ready = true;
        draw();
      } catch (e) { /* Web Audio unavailable — silently skip */ }
    }

    function draw() {
      if (!ready) return;
      requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);
      const w = canvas.width, h = canvas.height;
      ctx2d.clearRect(0, 0, w, h);
      const barCount = dataArray.length;
      const barW = w / barCount;
      for (let i = 0; i < barCount; i++) {
        const v = dataArray[i] / 255;
        const barH = Math.max(2, v * h);
        const grad = ctx2d.createLinearGradient(0, h - barH, 0, h);
        grad.addColorStop(0, '#a98bff');
        grad.addColorStop(1, '#6f4de0');
        ctx2d.fillStyle = grad;
        ctx2d.fillRect(i * barW + 1, h - barH, barW - 2, barH);
      }
    }

    // Resume / init audio context on first play (autoplay policies)
    audio.addEventListener('play', () => {
      if (!ready) setup();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    }, { once: false });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && audioCtx) audioCtx.suspend();
      else if (audioCtx && !audio.paused) audioCtx.resume();
    });
  }

  /* ---------------------------------------------------------
     initStats() — animated counters + bars for character profile
  --------------------------------------------------------- */
  function initStats() {
    const rows = $$('.stat-row');
    let animated = false;

    function run() {
      if (animated) return;
      animated = true;
      rows.forEach((row, idx) => {
        const target = parseInt(row.dataset.stat, 10);
        const numEl = row.querySelector('.stat-num');
        const fillEl = row.querySelector('.stat-bar-fill');
        const delay = idx * 120;
        setTimeout(() => {
          fillEl.style.width = target + '%';
          if (STATE.reducedMotion) {
            numEl.textContent = target;
            row.classList.add('stat-glow');
            return;
          }
          const dur = 900;
          const start = performance.now();
          function step(now) {
            const p = Math.min(1, (now - start) / dur);
            const eased = 1 - Math.pow(1 - p, 3);
            numEl.textContent = Math.round(eased * target);
            if (p < 1) requestAnimationFrame(step);
            else row.classList.add('stat-glow');
          }
          requestAnimationFrame(step);
        }, delay);
      });
      unlockAchievement('lvl25');
    }

    observeOnce('#stat-grid', run);
  }

  /* ---------------------------------------------------------
     initAbility() — activate button interaction
  --------------------------------------------------------- */
  function initAbility() {
    const btn = $('#btn-activate');
    const card = $('#ability-card');
    const fill = $('#ability-bar-fill');
    const statusEl = $('#ability-status');
    let locked = false;

    btn.addEventListener('click', () => {
      if (locked) return;
      locked = true;
      btn.disabled = true;

      SFX.play(SFX.click);
      card.classList.add('glitching');
      fill.classList.add('pulsing');
      SFX.play(SFX.glitch);

      burstParticles(card);

      statusEl.textContent = 'ABILITY ACTIVATED';

      setTimeout(() => {
        statusEl.textContent = 'BEHRUS PATIENCE: CRITICAL';
        card.classList.remove('glitching');
        fill.classList.remove('pulsing');
        btn.disabled = false;
        locked = false;
        unlockAchievement('argument');
        unlockAchievement('survived');
      }, STATE.reducedMotion ? 200 : 1000);
    });
  }

  function burstParticles(container) {
    if (STATE.reducedMotion) return;
    const rect = container.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('div');
      p.style.cssText = `position:fixed; left:${cx}px; top:${cy}px; width:4px; height:4px; border-radius:50%;
        background:${Math.random() > 0.5 ? '#a98bff' : '#4f8cff'}; z-index:300; pointer-events:none;`;
      document.body.appendChild(p);
      const angle = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 90;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      if (STATE.gsapReady) {
        gsap.to(p, {
          x: dx, y: dy, opacity: 0, duration: 0.7 + Math.random() * 0.3, ease: 'power2.out',
          onComplete: () => p.remove()
        });
      } else {
        p.style.transition = 'transform 700ms ease-out, opacity 700ms ease-out';
        requestAnimationFrame(() => {
          p.style.transform = `translate(${dx}px, ${dy}px)`;
          p.style.opacity = '0';
        });
        setTimeout(() => p.remove(), 750);
      }
    }
  }

  /* ---------------------------------------------------------
     initInventory() — item inspection panel
  --------------------------------------------------------- */
  function initInventory() {
    const items = $$('.inv-item');
    const title = $('#inv-panel-title');
    const body = $('#inv-panel-body');

    const DATA = {
      music: { title: 'MUSIC', body: '<p>Always equipped.</p><p>Volume: unreasonable.</p>' },
      energy: { title: 'ENERGY', body: '<p>Regenerates instantly.</p><p>Source: unknown.</p>' },
      attitude: { title: 'ATTITUDE', body: '<p>Passive ability.</p><p>Always active.</p>' },
      chaos: { title: 'CHAOS', body: '<p>Commonly equipped.</p><p>Cannot be unequipped.</p>' },
      locked: { title: 'ITEM LOCKED', body: '<p>Requirement: find the hidden fragments.</p>' }
    };

    items.forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.play(SFX.click);
        items.forEach((i) => i.classList.remove('active'));
        btn.classList.add('active');
        const key = btn.dataset.item;
        const info = DATA[key];
        title.textContent = info.title;
        body.innerHTML = info.body;
      });
    });
  }

  function unlockInventoryFragmentItem() {
    const el = $('.inv-item--locked');
    if (!el) return;
    el.classList.add('unlocked');
    el.querySelector('.inv-label').textContent = '?????';
  }

  /* ---------------------------------------------------------
     initQuiz() — 5 question personality mini-game
  --------------------------------------------------------- */
  function initQuiz() {
    const QUESTIONS = [
      {
        q: 'It\u2019s 1 AM. What are you doing?',
        options: ['Definitely sleeping', 'Overthinking a text from 2019', 'Starting an argument for fun', 'Plotting something chaotic']
      },
      {
        q: 'Someone is wrong on the internet. You:',
        options: ['Let it go', 'Type a response, delete it, type it again', 'Screenshot it for later', 'Engage immediately, no mercy']
      },
      {
        q: 'Your patience level, honestly:',
        options: ['Infinite', 'Exists until it doesn\u2019t', 'Already gone', 'What patience']
      },
      {
        q: 'Behrus said something questionable. Your move:',
        options: ['Ignore him', 'Roast him lovingly', 'Full interrogation', 'Silent judgment, forever']
      },
      {
        q: 'How much drama does today need?',
        options: ['Zero, thank you', 'A little, for flavor', 'A healthy amount', 'All of it. Immediately.']
      }
    ];

    let current = 0;
    const answers = [];
    const stage = $('#quiz-stage');
    const counter = $('#quiz-counter');
    const progressFill = $('#quiz-progress-fill');
    const resultWrap = $('#quiz-result');
    const calcEl = $('#quiz-calc');
    const resultBody = $('#quiz-result-body');
    const resultError = $('#quiz-result-error');
    const continueBtn = $('#btn-quiz-continue');

    function renderQuestion() {
      const data = QUESTIONS[current];
      counter.textContent = `QUESTION ${current + 1} / ${QUESTIONS.length}`;
      progressFill.style.width = ((current) / QUESTIONS.length) * 100 + '%';

      const qDiv = document.createElement('div');
      qDiv.className = 'quiz-question';
      qDiv.textContent = data.q;

      const optsDiv = document.createElement('div');
      optsDiv.className = 'quiz-options';
      data.options.forEach((opt) => {
        const b = document.createElement('button');
        b.className = 'quiz-option';
        b.type = 'button';
        b.textContent = opt;
        b.addEventListener('click', () => selectAnswer(b, opt));
        optsDiv.appendChild(b);
      });

      stage.innerHTML = '';
      stage.appendChild(qDiv);
      stage.appendChild(optsDiv);

      if (STATE.gsapReady && !STATE.reducedMotion) {
        gsap.fromTo(stage, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' });
      }
    }

    function selectAnswer(btn, value) {
      SFX.play(SFX.click);
      $$('.quiz-option', stage).forEach((o) => o.classList.remove('selected'));
      btn.classList.add('selected');
      answers[current] = value;
      setTimeout(() => {
        current++;
        if (current < QUESTIONS.length) {
          renderQuestion();
        } else {
          progressFill.style.width = '100%';
          showCalculating();
        }
      }, 320);
    }

    function showCalculating() {
      stage.innerHTML = '';
      resultWrap.hidden = false;
      calcEl.innerHTML = '';
      const lines = ['CALCULATING...', 'SCANNING PERSONALITY...', 'CALIBRATING...'];
      let i = 0;
      function nextLine() {
        if (i < lines.length) {
          const d = document.createElement('div');
          d.className = 'log-line';
          d.textContent = lines[i];
          calcEl.appendChild(d);
          i++;
          setTimeout(nextLine, STATE.reducedMotion ? 60 : 560);
        } else {
          setTimeout(showResult, STATE.reducedMotion ? 80 : 500);
        }
      }
      nextLine();
    }

    function showResult() {
      resultBody.hidden = false;
      setTimeout(() => { resultError.hidden = false; }, STATE.reducedMotion ? 60 : 500);
      setTimeout(() => { continueBtn.hidden = false; }, STATE.reducedMotion ? 120 : 900);
      unlockAchievement('quiz');
    }

    continueBtn.addEventListener('click', () => {
      SFX.play(SFX.click);
      scrollToSection('section-quiz', true);
    });

    renderQuestion();
  }

  /* ---------------------------------------------------------
     initAchievements() — unlock system + notifications
  --------------------------------------------------------- */
  const ACHV_LABELS = {
    created: 'PLAYER 01 CREATED',
    lvl25: 'REACHED LEVEL 25',
    argument: 'MADE BEHRUS LOSE AN ARGUMENT',
    survived: 'SURVIVED HIS PERSONALITY',
    maxcute: 'UNLOCKED MAXIMUM CUTENESS',
    quiz: 'TOO PERFECT TO PROCESS',
    fragments: 'FRAGMENT COLLECTOR',
    secret: 'ONE OF ONE'
  };

  function initAchievements() {
    // Observe stat rows for max cute achievement
    observeOnce('.stat-row--max', () => {
      setTimeout(() => unlockAchievement('maxcute'), 1400);
    });
  }

  function unlockAchievement(id) {
    if (STATE.achievementsUnlocked.has(id)) return;
    STATE.achievementsUnlocked.add(id);
    Store.set('p01_achievements', Array.from(STATE.achievementsUnlocked));

    const el = document.querySelector(`.achv[data-id="${id}"]`);
    if (el) {
      el.classList.remove('achv--locked');
      el.classList.add('in-view', 'just-unlocked');
      const icon = el.querySelector('.achv-icon');
      if (icon) icon.textContent = '';
      const text = el.querySelector('.achv-text');
      if (text && (text.textContent === '????' || text.textContent === 'SECRET')) {
        text.textContent = ACHV_LABELS[id] || text.textContent;
      }
    }
    showToast('ACHIEVEMENT UNLOCKED', ACHV_LABELS[id] || id.toUpperCase());
  }

  /* ---------------------------------------------------------
     initSecretFragments() — hunt for 3 hidden glyphs
  --------------------------------------------------------- */
  function initSecretFragments() {
    const saved = Store.get('p01_fragments', [false, false, false]);
    STATE.fragmentsFound = saved;

    $$('.frag-hidden').forEach((btn) => {
      const id = parseInt(btn.dataset.fragId, 10);
      if (STATE.fragmentsFound[id]) {
        btn.classList.add('found');
        updateHudFragment(id);
      }
      btn.addEventListener('click', () => collectFragment(id, btn));
    });

    updateFragmentHudAll();
  }

  function collectFragment(id, btn) {
    if (STATE.fragmentsFound[id]) return;
    STATE.fragmentsFound[id] = true;
    Store.set('p01_fragments', STATE.fragmentsFound);
    btn.classList.add('found');
    SFX.play(SFX.unlock);
    updateHudFragment(id);

    const foundCount = STATE.fragmentsFound.filter(Boolean).length;
    showToast(`SECRET FRAGMENT 0${id + 1} FOUND`, `${foundCount} / 3`);

    if (foundCount === 3) {
      unlockInventoryFragmentItem();
      unlockAchievement('fragments');
      setTimeout(triggerSecretLevel, 900);
    }
  }

  function updateHudFragment(id) {
    const icon = document.querySelector(`.frag-icon[data-frag="${id}"]`);
    if (icon) icon.classList.add('collected');
  }

  function updateFragmentHudAll() {
    STATE.fragmentsFound.forEach((found, id) => { if (found) updateHudFragment(id); });
  }

  /* ---------------------------------------------------------
     Third fragment: keyboard-combination based (also an easter egg tie-in)
     Sequence: A Z I Z A
  --------------------------------------------------------- */
  function initFragmentThreeViaKeys() {
    const seq = ['a', 'z', 'i', 'z', 'a'];
    let pos = 0;
    document.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (key === seq[pos]) {
        pos++;
        if (pos === seq.length) {
          pos = 0;
          const btn = document.querySelector('.frag-hidden[data-frag-id="2"]');
          if (btn && !STATE.fragmentsFound[2]) {
            collectFragment(2, ensureThirdFragmentButton());
          }
        }
      } else {
        pos = (key === seq[0]) ? 1 : 0;
      }
    });
  }

  // The third fragment lives in the Audio panel — placed dynamically so it feels discovered, not obvious.
  function ensureThirdFragmentButton() {
    let btn = $('.player-card .frag-hidden');
    if (!btn) {
      btn = document.createElement('button');
      btn.className = 'frag-hidden';
      btn.dataset.fragId = '2';
      btn.style.position = 'absolute';
      btn.style.bottom = '10px';
      btn.style.right = '10px';
      btn.textContent = '✦';
      btn.setAttribute('aria-label', '???');
      const card = $('.player-card');
      card.style.position = 'relative';
      card.appendChild(btn);
      btn.addEventListener('click', () => collectFragment(2, btn));
    }
    return btn;
  }

  /* ---------------------------------------------------------
     Secret level trigger + reveal sequence
  --------------------------------------------------------- */
  function triggerSecretLevel() {
    SFX.play(SFX.glitch);
    document.body.classList.add('glitch-transition');
    const dashboard = $('#screen-dashboard');
    const secret = $('#screen-secret');

    if (STATE.gsapReady && !STATE.reducedMotion) {
      gsap.to(dashboard, {
        opacity: 0, filter: 'hue-rotate(90deg) blur(10px)', duration: 0.5, ease: 'power2.in',
        onComplete: () => {
          dashboard.classList.remove('active');
          dashboard.style.opacity = ''; dashboard.style.filter = '';
          revealSecretScreen();
        }
      });
    } else {
      dashboard.classList.remove('active');
      revealSecretScreen();
    }
  }

  function revealSecretScreen() {
    const secret = $('#screen-secret');
    secret.classList.add('active');
    secret.style.display = 'flex';
    initSecretParticles();

    const seq = [
      '.secret-tag', '.secret-player', '.secret-level',
      '.secret-achv', '.secret-status'
    ];

    if (!STATE.gsapReady || STATE.reducedMotion) {
      seq.forEach((s) => { const el = $(s); if (el) el.style.opacity = 1; });
      setTimeout(revealFinalMessage, 300);
      return;
    }

    const tl = gsap.timeline();
    seq.forEach((sel, idx) => {
      tl.to(sel, { opacity: 1, duration: 0.6, ease: 'power2.out' }, idx * 0.35);
    });
    tl.add(revealFinalMessage, '+=0.4');
  }

  function revealFinalMessage() {
    const l1 = $('#reveal-line-1');
    const l2 = $('#reveal-line-2');
    const name = $('#reveal-name');
    const restart = $('.btn-restart');

    if (!STATE.gsapReady || STATE.reducedMotion) {
      [l1, l2, name, restart].forEach((el) => { el.style.opacity = 1; });
      unlockAchievement('secret');
      return;
    }

    const tl = gsap.timeline();
    tl.to(l1, { opacity: 1, duration: 0.9, ease: 'power2.out' })
      .to(l1, { opacity: 1, duration: 1.1 }) // pause / hold
      .to(l2, { opacity: 1, duration: 0.9, ease: 'power2.out' })
      .to(l2, { opacity: 1, duration: 1.1 })
      .to(name, { opacity: 1, scale: 1, duration: 1.2, ease: 'power2.out' }, '+=0.1')
      .add(() => unlockAchievement('secret'))
      .to(restart, { opacity: 1, duration: 0.6 }, '+=0.6');
  }

  function initSecretParticles() {
    const canvas = $('#secret-canvas');
    if (!canvas || STATE.reducedMotion) return;
    const ctx = canvas.getContext('2d');
    let w, h;
    function resize() { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; }
    resize();
    window.addEventListener('resize', resize);
    const particles = Array.from({ length: 60 }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: Math.random() * 1.4 + 0.3,
      vy: -(Math.random() * 0.25 + 0.05),
      a: Math.random() * 0.5 + 0.2
    }));
    function tick() {
      if (!$('#screen-secret').classList.contains('active')) return;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#a98bff';
      particles.forEach((p) => {
        p.y += p.vy;
        if (p.y < 0) p.y = h;
        ctx.globalAlpha = p.a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------------------------------------------------------
     initEasterEggs()
     1. Keyboard combo (Ctrl/Cmd + Shift + A) — hidden message
     2. A button that behaves unexpectedly (sound toggle, held)
     3. Repeated-click hidden message on the HUD status dot
     4. Konami code
  --------------------------------------------------------- */
  function initEasterEggs() {
    // 1. keyboard combo
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        showEggMessage();
      }
    });

    // 2. HUD status dot — click 5 times fast
    let clicks = 0, clickTimer;
    const dot = $('.hud-status');
    if (dot) {
      dot.style.cursor = 'pointer';
      dot.addEventListener('click', () => {
        clicks++;
        clearTimeout(clickTimer);
        clickTimer = setTimeout(() => { clicks = 0; }, 900);
        if (clicks >= 5) { clicks = 0; showEggMessage(); }
      });
    }

    // 3. Konami code
    const konami = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
    let kpos = 0;
    document.addEventListener('keydown', (e) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === konami[kpos]) {
        kpos++;
        if (kpos === konami.length) { kpos = 0; triggerKonamiEffect(); }
      } else {
        kpos = (key === konami[0]) ? 1 : 0;
      }
    });

    // 4. A button that behaves unexpectedly — the "PREVIOUS" music button, after 3 clicks, spins.
    let prevClicks = 0;
    const prevBtn = $('#btn-prev');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        prevClicks++;
        if (prevClicks === 3 && !STATE.reducedMotion) {
          if (STATE.gsapReady) gsap.to(prevBtn, { rotate: 360, duration: 0.6, ease: 'power2.inOut' });
          prevClicks = 0;
        }
      });
    }
  }

  function showEggMessage() {
    const el = $('#egg-message');
    el.hidden = false;
    setTimeout(() => { el.hidden = true; }, 2400);
  }

  function triggerKonamiEffect() {
    document.body.style.transition = 'filter 300ms ease';
    document.body.style.filter = 'invert(1) hue-rotate(180deg)';
    setTimeout(() => { document.body.style.filter = ''; }, 900);
    showToast('EASTER EGG', 'KONAMI CODE ACCEPTED');
  }

  /* ---------------------------------------------------------
     Section navigation (dashboard side-rail + scroll spy)
  --------------------------------------------------------- */
  function scrollToSection(id, smooth) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: smooth && !STATE.reducedMotion ? 'smooth' : 'auto', block: 'start' });
  }

  function initSectionNav() {
    const nav = $('#section-nav');
    const nodes = $$('.nav-node', nav);
    nodes.forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.play(SFX.click);
        scrollToSection(btn.dataset.target, true);
      });
    });

    const sections = nodes.map((n) => document.getElementById(n.dataset.target)).filter(Boolean);
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          nodes.forEach((n) => n.classList.remove('active'));
          const match = nodes.find((n) => n.dataset.target === entry.target.id);
          if (match) match.classList.add('active');
        }
      });
    }, { threshold: 0.4, rootMargin: '-20% 0px -40% 0px' });
    sections.forEach((s) => io.observe(s));
  }

  /* ---------------------------------------------------------
     Small observer helper — fires callback once when element enters view
  --------------------------------------------------------- */
  function observeOnce(selector, cb) {
    const el = typeof selector === 'string' ? $(selector) : selector;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { cb(); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { cb(); io.disconnect(); }
      });
    }, { threshold: 0.35 });
    io.observe(el);
  }

  /* ---------------------------------------------------------
     Achievements list scroll-reveal
  --------------------------------------------------------- */
  function initAchvListReveal() {
    const items = $$('.achv');
    if (!('IntersectionObserver' in window)) { items.forEach((i) => i.classList.add('in-view')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          setTimeout(() => entry.target.classList.add('in-view'), i * 70);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    items.forEach((i) => io.observe(i));
  }

  /* ---------------------------------------------------------
     Sound toggle control
  --------------------------------------------------------- */
  function initSoundToggle() {
    const btn = $('#sound-toggle');
    btn.addEventListener('click', () => {
      STATE.soundOn = !STATE.soundOn;
      btn.setAttribute('aria-pressed', String(STATE.soundOn));
      btn.querySelector('.sound-state').textContent = STATE.soundOn ? 'ON' : 'OFF';
      if (!STATE.soundOn) {
        const audio = AudioModule.el;
        if (audio && !audio.paused) { /* keep music, just mute SFX — music is separate control */ }
      }
    });
  }

  /* ---------------------------------------------------------
     Restart experience
  --------------------------------------------------------- */
  function initRestart() {
    $('#btn-restart').addEventListener('click', () => {
      Store.set('p01_fragments', [false, false, false]);
      Store.set('p01_achievements', []);
      window.location.reload();
    });
  }

  /* ---------------------------------------------------------
     Menu -> Profile transition (ENTER PROFILE)
  --------------------------------------------------------- */
  function initMenu() {
    const btn = $('#btn-enter');
    btn.addEventListener('click', () => {
      SFX.play(SFX.click);
      AudioModule.startFromMenu();

      const menu = $('#screen-menu');
      const dashboard = $('#screen-dashboard');
      const hud = $('#hud');
      const soundToggle = $('#sound-toggle');
      const nav = $('#section-nav');

      switchScreen(menu, dashboard, () => {
        hud.hidden = false;
        soundToggle.hidden = false;
        nav.hidden = false;
        unlockAchievement('created');
      });
    }, { once: true });
  }

  /* ---------------------------------------------------------
     Glitch text subtle flicker on menu name
  --------------------------------------------------------- */
  function initGlitchName() {
    const el = $('[data-glitch]');
    if (!el || STATE.reducedMotion) return;
    el.classList.add('glitching-text');
    setInterval(() => {
      if (Math.random() > 0.94) {
        el.style.transform = `translate(${(Math.random() - 0.5) * 3}px, 0)`;
        setTimeout(() => { el.style.transform = ''; }, 90);
      }
    }, 500);
  }

  /* ---------------------------------------------------------
     Boot
  --------------------------------------------------------- */
  function init() {
    initBackground();
    initCursor();
    initParallax();
    initGlitchName();
    initSoundToggle();
    initSectionNav();
    initMenu();
    initRestart();

    AudioModule.init();
    initVisualizer();
    initStats();
    initAbility();
    initInventory();
    initQuiz();
    initAchievements();
    initAchvListReveal();
    initSecretFragments();
    initFragmentThreeViaKeys();
    initEasterEggs();

    loadingScreen(() => {
      const loading = $('#screen-loading');
      const menu = $('#screen-menu');
      switchScreen(loading, menu);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
