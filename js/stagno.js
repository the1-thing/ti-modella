/* La goccia nello stagno: un filmato fatto in Blender segue lo scroll, ogni cerchio che si allarga porta un momento del Metodo Ti Modella. Camera e cerchi identici all'originale: le matrici FILM non vanno cambiate. */
(function () {
  const sec = document.querySelector('.pond');
  if (!sec) return;
  if (!document.documentElement.classList.contains('motion')) return; // senza movimento: pagina normale (CSS)
  const stage = sec.querySelector('.pond-stage');
  const video = sec.querySelector('.pond-video');
  const cv = sec.querySelector('.pond-canvas');
  const ctx = cv.getContext('2d');
  const items = [...sec.querySelectorAll('.ring')];
  const close = sec.querySelector('.pond-close');
  const labels = items.map(li => li.dataset.label);
  const K = items.length;           // centro + 4 onde: ascolto, misure, trattamento, percorso, armonia
  const SLOTS = K + 1;              // più la frase finale

  // Il filmato: 60 fotogrammi per ogni tappa dello scroll, 30 al secondo. Le matrici portano un punto
  // dell'acqua (in centimetri, centro nel punto d'impatto) nel quadro: escono da goccia/scena.py.
  const FPS = 30, PER_SLOT = 60, XMAX = 5.2, IMPACT = 0.3;
  const RING = [0, 1.6, 2.4, 3.2, 4.0];
  const FILM = {
    desktop: { w: 1600, h: 900, m: [0.05555555820465088, 0, 0, 0, 0, 0.03443601131439209, 0.0925754451751709, -0.04761919751763344, 0, 0.00932952344417572, -0.0035999995470046998, 0.39682537317276] },
    mobile: { w: 720, h: 1280, m: [0.09876543045043945, 0, 0, 0, 0, 0.043833956718444825, 0.034141526222229004, 0.03762500733137131, 0, 0.006257795095443726, -0.007800000309944153, 0.47031158208847046] }
  };

  let W = 0, H = 0, CH = 0, dpr = 1, raf = 0, running = false, smooth = 0, vs = 0, prev = 0;
  let narrow = false, F = FILM.desktop, cx = 0, cy = 0, sc = 1, vx = 0, vy = 0;
  let ready = false, painted = false, loading = false, loadedKind = '', blobUrl = '', dur = (XMAX * PER_SLOT + 1) / FPS, shown = 0;
  const font = (px, w) => `${w || 500} ${px}px Lato, system-ui, sans-serif`;
  if (document.fonts) ['400 15px Lato', '700 15px Lato'].forEach((f) => document.fonts.load(f).catch(() => {})); // la tela non carica i caratteri da sola
  const kind = () => (narrow ? 'mobile' : 'desktop');

  // punto dell'acqua -> frazione del quadro del filmato
  function uv(X, Y) {
    const m = F.m, w = m[9] * Y + m[11];
    return [(m[0] * X / w) * 0.5 + 0.5, 0.5 - ((m[5] * Y + m[7]) / w) * 0.5];
  }
  // punto dell'acqua -> pixel della scena
  const pt = (X, Y) => { const p = uv(X, Y); return [vx + p[0] * F.w * sc, vy + p[1] * F.h * sc]; };

  function layout() {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    // la tela è alta quanto lo schermo più grande (CSS: 100lvh) e non cambia quando la barra del telefono si muove
    CH = Math.max(cv.clientHeight, H);
    const bw = Math.round(W * dpr), bh = Math.round(CH * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    narrow = W < 860;
    F = FILM[kind()];
    cx = narrow ? W * 0.5 : W * 0.62;
    cy = narrow ? H * 0.46 : H * 0.56;
    const Rmax = narrow ? Math.min(W * 0.42, H * 0.3) : Math.min(W * 0.3, H * 0.95);
    // il filmato viene ingrandito finché l'onda più larga non misura Rmax, col punto d'impatto in (cx, cy)
    const o = uv(0, 0), e = uv(RING[K - 1], 0);
    sc = Rmax / ((e[0] - o[0]) * F.w);
    vx = cx - o[0] * F.w * sc; vy = cy - o[1] * F.h * sc;
    video.style.width = (F.w * sc).toFixed(1) + 'px';
    video.style.height = (F.h * sc).toFixed(1) + 'px';
    video.style.transform = `translate(${vx.toFixed(1)}px,${vy.toFixed(1)}px)`;
    if (loadedKind && loadedKind !== kind()) load();
  }
  layout();
  // Sul telefono la scena cambia altezza mentre si scorre (la barra dell'indirizzo si nasconde e torna):
  // cerchi e filmato vanno ricalcolati quando cambia la misura della scena. Il controllo si fa solo mentre
  // lo stagno è a schermo (dentro draw), così non pesa sul resto della pagina.
  const relayout = () => { if (Math.abs(stage.offsetWidth - W) > 0.5 || Math.abs(stage.offsetHeight - H) > 0.5) layout(); };

  async function load() {
    const k = kind();
    if (loading || loadedKind === k) return;
    loading = true;
    // il link porta un codice di versione (data-desktop / data-mobile, calcolato da costruisci.mjs): un filmato nuovo non resta in cache
    const src = video.dataset[k] || `media/goccia-${k}.mp4`;
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(res.status);
      const blob = await res.blob();
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      blobUrl = URL.createObjectURL(blob);
      video.src = blobUrl;
    } catch (e) {
      video.src = src; // ripiego: lettura diretta del file
    }
    loadedKind = k; ready = false; painted = false; shown = 0;
    video.classList.remove('painted');
    loading = false;
    if (loadedKind !== kind()) load();
  }
  // il video va "sbloccato" con una partenza muta, poi resta in pausa e lo muove lo scroll
  let primed = false;
  const prime = () => {
    if (primed || !video.currentSrc) return;
    const p = video.play();
    if (p && p.then) p.then(() => { primed = true; video.pause(); }).catch(() => {});
  };
  addEventListener('touchstart', prime, { passive: true });
  addEventListener('pointerdown', prime);
  video.addEventListener('loadedmetadata', () => { if (isFinite(video.duration)) dur = video.duration; primed = false; prime(); });
  video.addEventListener('loadeddata', () => { ready = true; });
  video.addEventListener('seeked', () => {
    if (!video.requestVideoFrameCallback) shown = video.currentTime;
    if (!painted) { painted = true; video.classList.add('painted'); }
  });
  video.addEventListener('error', () => { ready = false; painted = false; video.classList.remove('painted'); });
  // il fotogramma davvero a schermo: le etichette seguono quello, non lo scroll
  if (video.requestVideoFrameCallback) {
    const onFrame = (n, meta) => { shown = meta.mediaTime; video.requestVideoFrameCallback(onFrame); };
    video.requestVideoFrameCallback(onFrame);
  }

  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const clamp = x => Math.min(1, Math.max(0, x));

  function progress() {
    const r = sec.getBoundingClientRect();
    return Math.min(1, Math.max(0, -r.top / (r.height - stage.offsetHeight)));
  }

  // il bordo dell'onda di raggio R, visto dalla stessa camera del filmato
  function ringPath(R) {
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2, p = pt(Math.cos(a) * R, Math.sin(a) * R);
      i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
    ctx.closePath();
  }

  function draw(now) {
    const t = now / 1000;
    const dt = Math.min((now - (prev || now)) / 1000, 0.05); prev = now;
    relayout();
    const p = progress();
    const k = Math.pow(2 * Math.PI / 0.35, 2), c = 2 * Math.sqrt(k);
    for (let i = 0, h = dt / 4; i < 4; i++) { vs += ((p - smooth) * k - vs * c) * h; smooth += vs * h; }
    if (!dt) smooth = p;
    const x = smooth * SLOTS;

    // lo scroll muove il tempo del filmato
    const want = Math.min(dur - 0.02, (Math.min(x, XMAX) * PER_SLOT + 0.5) / FPS);
    // finché il primo fotogramma non è a schermo si chiede comunque una posizione, anche all'inizio esatto della sezione
    if (ready && !video.seeking && (!painted || Math.abs(video.currentTime - want) > 0.5 / FPS)) video.currentTime = want;
    // xr: il momento che si vede davvero (se il filmato non c'è, quello dello scroll)
    const xr = painted ? Math.min(XMAX, Math.floor(shown * FPS + 0.001) / PER_SLOT) : x;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, CH);
    if (!painted) {
      // senza filmato resta l'acqua disegnata
      const Rg = (pt(RING[K - 1], 0)[0] - cx) * 1.3, lit = Math.min(1, x / 1.2);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Rg);
      g.addColorStop(0, `rgba(224,177,56,${0.16 * lit})`);
      g.addColorStop(0.35, 'rgba(62,46,22,.38)');
      g.addColorStop(1, 'rgba(20,17,13,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    // le onde del racconto: una linea d'oro sulla cresta, più forte su quella di cui si parla
    const active = Math.min(K - 1, Math.floor(x));
    const ending = x >= K;
    const shimmer = 0.5 + 0.5 * Math.sin(t * 2.2);
    for (let k = K - 1; k >= 1; k--) {
      const grow = ease((xr - k) / 0.7);
      if (grow <= 0) continue;
      const R = RING[k] * grow;
      const on = k === active && !ending;
      const a = painted ? (on ? 0.9 : ending ? 0.36 : 0.16) : (on ? 0.95 : ending ? 0.6 : 0.32);
      ctx.save();
      ctx.strokeStyle = `rgba(224,177,56,${a})`;
      ctx.lineWidth = on ? 1.8 : 1;
      if (on) { ctx.shadowColor = 'rgba(224,177,56,.8)'; ctx.shadowBlur = 12 + 8 * shimmer; }
      ringPath(R);
      ctx.stroke();
      ctx.restore();
      // etichetta sul bordo dell'onda
      const la = clamp((grow - 0.6) / 0.2);
      if (la > 0) {
        // computer: etichette attorno allo stagno; telefono: due sopra e due sotto, centrate e dentro lo schermo
        const ang = narrow ? [0, -2.15, -0.95, 2.2, 0.95][k] : [0, -2.5, -1.5, -0.6, 0.2][k];
        const q = pt(Math.cos(ang) * R, -Math.sin(ang) * R), lx = q[0], ly = q[1];
        ctx.globalAlpha = la;
        ctx.fillStyle = on ? '#E0B138' : 'rgba(241,239,234,.6)';
        ctx.beginPath(); ctx.arc(lx, ly, on ? 4 : 3, 0, Math.PI * 2); ctx.fill();
        ctx.font = font(narrow ? 13 : 15, on ? 700 : 500);
        ctx.fillStyle = on ? '#F1EFEA' : 'rgba(241,239,234,.66)';
        ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,17,13,.88)'; ctx.lineJoin = 'round';
        const tw = ctx.measureText(labels[k]).width;
        if (narrow) {
          ctx.textAlign = 'left';
          const tx = Math.min(Math.max(lx - tw / 2, 12), W - 12 - tw);
          const ty = Math.sin(ang) < 0 ? ly - 10 : ly + 20;
          ctx.strokeText(labels[k], tx, ty); ctx.fillText(labels[k], tx, ty);
        } else {
          const left = Math.cos(ang) < -0.2;
          ctx.textAlign = left ? 'right' : 'left';
          let tx = lx + (left ? -10 : 10);
          if (!left) tx = Math.min(tx, W - 24 - tw); else tx = Math.max(tx, 24 + tw);
          ctx.strokeText(labels[k], tx, ly - 8); ctx.fillText(labels[k], tx, ly - 8);
        }
        ctx.globalAlpha = 1;
      }
    }
    // centro: il punto d'impatto
    const ca = clamp((xr - IMPACT) / 0.12);
    if (ca > 0) {
      if (!painted) {
        const pulse = 0.7 + 0.3 * shimmer;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 46);
        g.addColorStop(0, `rgba(255,231,163,${0.9 * pulse * ca})`);
        g.addColorStop(0.3, `rgba(224,177,56,${0.45 * pulse * ca})`);
        g.addColorStop(1, 'rgba(224,177,56,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(cx, cy, 46, narrow ? 46 : 26, 0, 0, Math.PI * 2); ctx.fill();
      }
      const cyl = cy + (narrow ? 32 : 48 * Math.max(1, sc));
      ctx.globalAlpha = ca;
      ctx.font = font(narrow ? 14 : 16, 700);
      ctx.textAlign = 'center';
      ctx.fillStyle = active === 0 || ending ? '#F1EFEA' : 'rgba(241,239,234,.72)';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,17,13,.88)'; ctx.lineJoin = 'round';
      ctx.strokeText(labels[0], cx, cyl); ctx.fillText(labels[0], cx, cyl);
      ctx.globalAlpha = 1;
    }

    // testi HTML
    items.forEach((li, i) => {
      const l = x - i;
      let o = 0;
      if (i === 0 && l < 0) o = 0;
      else if (l >= 0 && l < 1) o = l < 0.15 ? l / 0.15 : l > 0.85 ? (1 - l) / 0.15 : 1;
      li.style.setProperty('--o', o.toFixed(3));
      li.style.setProperty('--y', ((1 - o) * (l < 0.5 ? 16 : -16)).toFixed(1) + 'px');
      li.setAttribute('aria-hidden', o < 0.5 ? 'true' : 'false');
    });
    close.style.setProperty('--o', Math.min(1, Math.max(0, (x - K) / 0.3)).toFixed(3));

    if (running) raf = requestAnimationFrame(draw);
  }

  // il filmato si scarica quando la sezione si avvicina, il disegno gira solo quando è a schermo
  new IntersectionObserver(es => { if (es[0].isIntersecting) { relayout(); load(); } }, { rootMargin: '150% 0px' }).observe(sec);
  new IntersectionObserver(es => {
    if (es[0].isIntersecting) { if (!running) { running = true; prev = 0; raf = requestAnimationFrame(draw); } }
    else { running = false; cancelAnimationFrame(raf); }
  }).observe(sec);
})();
