/* Comportamenti piccoli: barra in alto, voce del menu della sezione in vista, rivelazioni, messaggio di prenotazione. */
(function () {
  // iOS mostra :active solo se la pagina ascolta il tocco: risposta immediata alla pressione
  document.addEventListener('touchstart', () => {}, { passive: true });

  // barra in alto: si accende dopo l'apertura, diventa scura sopra lo stagno
  const top = document.querySelector('.top');
  const pond = document.querySelector('.pond');
  const onScroll = () => {
    top.classList.toggle('solid', scrollY > 24);
    if (pond) {
      const r = pond.getBoundingClientRect(), h = top.offsetHeight;
      top.classList.toggle('dark', r.top < h && r.bottom > h);
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // rivelazioni brevi, a cascata non uniforme
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('.reveal, .promise').forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains('reveal'));
    const i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--d', ([0, 0.06, 0.11, 0.15, 0.18][i] ?? i * 0.04) + 's');
    io.observe(el);
  });

  // menu: la voce della sezione in vista
  const links = [...document.querySelectorAll('.top-nav a')];
  const ids = links.map((a) => a.getAttribute('href').slice(1));
  const spy = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    links.forEach((a) => (a.getAttribute('href') === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  }), { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main > section').forEach((s) => {
    if (ids.includes(s.id)) spy.observe(s);
    else new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.removeAttribute('aria-current')); }), { rootMargin: '-45% 0px -50% 0px' }).observe(s);
  });

  // prenotazione: la scelta del momento entra nel messaggio di WhatsApp
  document.querySelectorAll('.book').forEach((book) => {
    const go = book.querySelector('.book-go');
    const base = book.dataset.base, num = book.dataset.numero;
    const update = () => {
      const scelta = book.querySelector('input[name="quando"]:checked');
      const msg = scelta ? `${base} ${scelta.value}` : base;
      go.href = `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
    };
    book.addEventListener('change', update);
    update();
  });
})();
