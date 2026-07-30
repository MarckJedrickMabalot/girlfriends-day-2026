(() => {
  "use strict";

  /* ---------- mobile viewport height fix ---------- */
  const setVH = () => document.documentElement.style.setProperty('--vh', `${window.innerHeight * 0.01}px`);
  setVH();
  window.addEventListener('resize', setVH);

  /* ---------- elements ---------- */
  const bootScreen     = document.getElementById('boot-screen');
  const enterBtn       = document.getElementById('enter-btn');
  const corridorScreen = document.getElementById('corridor-screen');
  const experience     = document.getElementById('experience');
  const muteBtn        = document.getElementById('mute-btn');
  const durationEl     = document.getElementById('duration-counter');
  const messageCard    = document.getElementById('message-card');
  const scrollCue      = document.querySelector('.scroll-cue');

  const audio = {
    intro:     document.getElementById('audio-intro'),
    jazz:      document.getElementById('audio-jazz'),
    museum:    document.getElementById('audio-museum'),
    footsteps: document.getElementById('audio-footsteps'),
    door:      document.getElementById('audio-doorbust'),
  };

  Object.values(audio).forEach(a => { if (a) a.volume = 0; });
  if (audio.footsteps) audio.footsteps.volume = 0.55;
  if (audio.door)      audio.door.volume = 0.6;

  let muted = false;
  let audioUnlocked = false;

  /* ---------- unlock every audio element inside the very first tap/click ----------
     iOS/mobile browsers only allow a media element to be played later from a
     non-gesture context (setTimeout, IntersectionObserver, etc.) if that exact
     element was already play()'d once *during* a real user gesture. So on the
     first press we prime every track with a muted play+pause, synchronously
     inside the gesture handler, before anything else happens. */
  function unlockAudio(){
    if (audioUnlocked) return;
    audioUnlocked = true;
    Object.values(audio).forEach(a => {
      if (!a) return;
      const wasMuted = a.muted;
      a.muted = true;
      const p = a.play();
      if (p && p.then){
        p.then(() => { a.pause(); a.currentTime = 0; a.muted = wasMuted; })
         .catch(() => { a.muted = wasMuted; });
      } else {
        a.pause(); a.muted = wasMuted;
      }
    });
  }

  /* ---------- audio helpers (fail-silent if files missing) ---------- */
  function safePlay(a){
    if (!a) return;
    const p = a.play();
    if (p && p.catch) p.catch(() => {/* file missing or autoplay blocked — ignore */});
  }
  function fadeTo(a, target, duration = 1200){
    if (!a) return;
    const start = a.volume;
    const startTime = performance.now();
    if (target > 0) safePlay(a);
    function step(now){
      const t = Math.min(1, (now - startTime) / duration);
      a.volume = muted ? 0 : start + (target - start) * t;
      if (t < 1) requestAnimationFrame(step);
      else if (target === 0) a.pause();
    }
    requestAnimationFrame(step);
  }

  muteBtn.addEventListener('click', () => {
    muted = !muted;
    muteBtn.classList.toggle('muted', muted);
    Object.values(audio).forEach(a => { if (a) a.muted = muted; });
  });

  /* ---------- live duration counter ---------- */
  function updateDuration(){
    const start = new Date(2025, 10, 23); // Nov 23, 2025 (month index 10)
    const now = new Date();
    let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    let anchor = new Date(start.getFullYear(), start.getMonth() + months, start.getDate());
    if (anchor > now){ months -= 1; anchor = new Date(start.getFullYear(), start.getMonth() + months, start.getDate()); }
    const days = Math.floor((now - anchor) / 86400000);
    const monthWord = months === 1 ? 'month' : 'months';
    const dayWord = days === 1 ? 'day' : 'days';
    if (durationEl){
      durationEl.textContent = days > 0
        ? `${months} ${monthWord} and ${days} ${dayWord}`
        : `${months} ${monthWord}`;
    }
  }
  updateDuration();

  /* ---------- gallery population (numbered placeholders, user drops real files in later) ---------- */
  function placeholderSVG(n, theme){
    const palettes = {
      museum: ['#e2d5bd', '#7c5a35'],
      tech:   ['#0c1018', '#2be3ff']
    };
    const [bg, fg] = palettes[theme];
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='500'>
      <rect width='100%' height='100%' fill='${bg}'/>
      <text x='50%' y='50%' font-family='sans-serif' font-size='28' fill='${fg}'
        text-anchor='middle' dominant-baseline='middle' opacity='0.7'>PHOTO ${n}</text>
    </svg>`;
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  }

  function buildGallery(containerId, folder, start, count, theme){
    const container = document.getElementById(containerId);
    if (!container) return;
    const pngOverrides = new Set([16, 17, 18, 19]);
    const frag = document.createDocumentFragment();
    for (let i = start; i < start + count; i++){
      const frame = document.createElement('div');
      frame.className = 'frame' + ((i - start) % 5 === 2 ? ' wide' : '');
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.alt = `Us, photo ${i}`;
      const ext = pngOverrides.has(i) ? 'png' : 'jpg';
      img.src = `assets/images/${folder}/${i}.${ext}`;
      img.onerror = () => { img.onerror = null; img.src = placeholderSVG(i, theme); };
      const caption = document.createElement('div');
      caption.className = 'frame-caption';
      caption.textContent = `#${String(i).padStart(2, '0')}`;
      frame.appendChild(img);
      frame.appendChild(caption);
      frag.appendChild(frame);
    }
    container.appendChild(frag);
  }
  buildGallery('museum-gallery', 'museum', 1, 10, 'museum');
  buildGallery('tech-gallery', 'tech', 11, 10, 'tech');

  /* ---------- reveal-on-scroll (reversible both directions) ---------- */
  const revealTargets = document.querySelectorAll('.frame, .message-card');
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      entry.target.classList.toggle('in-view', entry.isIntersecting);
      if (entry.target === messageCard && entry.isIntersecting){
        entry.target.classList.add('show');
        setTimeout(() => scrollCue && scrollCue.classList.add('show'), 300);
      }
    });
  }, { threshold: 0.18 });
  revealTargets.forEach(el => revealObserver.observe(el));
  // museum/tech frames use 'in-view' class name too — align CSS with .frame.in-view
  document.querySelectorAll('.frame').forEach(el => el.classList.remove('show'));

  /* ---------- section-driven audio crossfade (works both scroll directions) ---------- */
  const sections = {
    saferoom: document.getElementById('saferoom'),
    museum:   document.getElementById('museum'),
    tech:     document.getElementById('tech'),
    finale:   document.getElementById('finale'),
  };

  const audioObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      if (entry.target === sections.saferoom){
        fadeTo(audio.intro, 0, 900);
        fadeTo(audio.jazz, 0.35, 1500);
        fadeTo(audio.museum, 0, 800);
      }
      if (entry.target === sections.museum){
        fadeTo(audio.jazz, 0, 1200);
        fadeTo(audio.museum, 0.3, 1800);
      }
      if (entry.target === sections.tech){
        fadeTo(audio.museum, 0, 1200);
      }
      if (entry.target === sections.finale){
        fadeTo(audio.museum, 0, 800);
        fadeTo(audio.jazz, 0, 800);
        fadeTo(audio.intro, 0, 800);
      }
    });
  }, { threshold: 0.4 });
  // NOTE: we don't call audioObserver.observe() yet — see finishCorridor(),
  // which starts observing only once the player has actually entered the
  // room. Observing from page load caused an early, pre-gesture play()
  // attempt on the saferoom section that the browser silently blocked,
  // leaving jazz "stuck" until an unrelated scroll happened to retrigger it.

  /* ---------- boot: press & hold to enter ---------- */
  let holdTimer = null;
  const HOLD_MS = 1100;

  function startHold(){
    enterBtn.classList.add('charging');
    holdTimer = setTimeout(triggerEnter, HOLD_MS);
  }
  function cancelHold(){
    enterBtn.classList.remove('charging');
    clearTimeout(holdTimer);
  }
  ['mousedown', 'touchstart'].forEach(evt => enterBtn.addEventListener(evt, (e) => { e.preventDefault(); unlockAudio(); startHold(); }, { passive: false }));
  ['mouseup', 'mouseleave', 'touchend', 'touchcancel'].forEach(evt => enterBtn.addEventListener(evt, cancelHold));

  function triggerEnter(){
    fadeTo(audio.intro, 0.4, 200);
    // Show the corridor (paused on frame 1) *now*, underneath the still-visible
    // boot screen, so there is no gap where the page behind it is exposed.
    corridorScreen.classList.add('active');
    document.body.classList.add('lock-scroll');
    bootScreen.classList.add('hide');
    setTimeout(() => {
      bootScreen.style.display = 'none';
      runCorridor();
    }, 700);
  }

  /* ---------- corridor one-shot cutscene ---------- */
  function runCorridor(){
    corridorScreen.classList.add('playing');
    safePlay(audio.footsteps);

    const skipEl = document.querySelector('.corridor-skip');
    let finished = false;

    function finishCorridor(){
      if (finished) return;
      finished = true;

      // Cut the walk sound the instant the room is entered.
      if (audio.footsteps){ audio.footsteps.pause(); audio.footsteps.currentTime = 0; }

      safePlay(audio.door);
      // Safety cap in case the door clip runs longer than the moment itself.
      setTimeout(() => { if (audio.door){ audio.door.pause(); audio.door.currentTime = 0; } }, 1500);

      corridorScreen.classList.remove('active', 'playing');
      document.body.classList.remove('lock-scroll');
      experience.setAttribute('aria-hidden', 'false');
      muteBtn.classList.add('show');
      window.scrollTo(0, 0);

      // Only now start watching sections for music crossfades — see note above.
      Object.values(sections).forEach(s => s && audioObserver.observe(s));
    }

    const CORRIDOR_MS = 4700;
    const t = setTimeout(finishCorridor, CORRIDOR_MS);
    corridorScreen.addEventListener('click', () => { clearTimeout(t); finishCorridor(); }, { once: true });
    if (skipEl) skipEl.addEventListener('click', () => { clearTimeout(t); finishCorridor(); }, { once: true });
  }

})();
