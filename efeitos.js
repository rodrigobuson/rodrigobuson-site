// Efeitos de mouse do site: mancha no retrato, figura de pontos, fundo que acende e brilho nos cartões.
(() => {
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const temMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const VERDE = '#b8ff3c';

  // Ajusta o canvas ao tamanho na tela (sem contar a inclinação do cartão)
  const medir = (cv) => {
    const d = 2; // sempre em dobro, para os pontos saírem lisos
    cv.width = Math.round(cv.offsetWidth * d);
    cv.height = Math.round(cv.offsetHeight * d);
    return cv.width > 0;
  };

  // Só anima enquanto o elemento está na tela
  const naTela = (el, aoMudar) => new IntersectionObserver((es) => aoMudar(es[es.length - 1].isIntersecting)).observe(el);

  /* Retrato: luz em pontos sobre fundo preto. O mouse abre uma mancha verde
     com um anel de grãos em volta, que se desfaz quando ele sai. */
  function retrato(cartao) {
    const cv = cartao.querySelector('canvas');
    const ctx = cv.getContext('2d');
    const C = 92, L = 115, MIOLO = 10.4, ANEL = 17;
    const luz = new Float32Array(C * L), calor = new Float32Array(C * L), ruido = new Float32Array(C * L);
    for (let i = 0; i < ruido.length; i++) ruido[i] = Math.random();
    const base = document.createElement('canvas');
    let pronto = false, visivel = false, rodando = false, antes = 0, rato = null, passo = 0;

    // do violeta (sombra) ao lavanda quase branco (luz)
    const tom = (v) => [[146, 78, 255], [202, 146, 255], [255, 250, 255]].map((_, n, t) => { const p = v < .5 ? 0 : 1, q = v * 2 - p; return t[p][n] + (t[p + 1][n] - t[p][n]) * q | 0; });
    const sorte = (n) => { const s = Math.sin(n * 12.9898 + passo * 78.233) * 43758.5453; return s - Math.floor(s); };

    function montar() {
      if (!medir(cv)) return;
      base.width = cv.width; base.height = cv.height;
      const b = base.getContext('2d'), k = cv.width / C;
      for (let i = 0; i < luz.length; i++) {
        if (luz[i] < 0) continue;
        const r = k * (.29 + .17 * luz[i]);
        const x = i % C, y = i / C | 0;
        b.fillStyle = `rgb(${tom(luz[i])})`;
        b.beginPath(); b.arc((x + .5) * k, (y + .5) * k, r, 0, 7); b.fill();
      }
      desenhar();
    }

    function desenhar() {
      const k = cv.width / C, g = k / 3;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(base, 0, 0);
      for (let i = 0; i < calor.length; i++) {
        const q = calor[i];
        if (q < .05) continue;
        const x = i % C, y = i / C | 0;
        if (q > .5) { // miolo: ladrilho verde
          ctx.fillStyle = '#4f8200'; ctx.fillRect(x * k, y * k, k + .5, k + .5);
          ctx.fillStyle = VERDE; ctx.fillRect(x * k + k * .09, y * k + k * .09, k * .82, k * .82);
          continue;
        }
        if (ruido[i] > q * 2.6) continue;
        // anel: o ponto se quebra em grãos
        ctx.clearRect(x * k, y * k, k + .5, k + .5);
        ctx.fillStyle = `rgb(${tom(Math.max(.25, luz[i]))})`;
        const cheio = .2 + .45 * Math.max(0, luz[i]);
        for (let n = 0; n < 9; n++) if (sorte(i * 9 + n) < cheio) ctx.fillRect((x * 3 + n % 3) * g, (y * 3 + (n / 3 | 0)) * g, g, g);
      }
    }

    function esquentar() {
      const [cx, cy] = rato;
      for (let y = Math.max(0, cy - ANEL | 0); y <= Math.min(L - 1, cy + ANEL); y++)
        for (let x = Math.max(0, cx - ANEL | 0); x <= Math.min(C - 1, cx + ANEL); x++) {
          const i = y * C + x, d = Math.hypot(x + .5 - cx, y + .5 - cy) + (ruido[i] - .5) * 2.4;
          const q = d < MIOLO ? 1 : .5 * (1 - (d - MIOLO) / (ANEL - MIOLO));
          if (q > calor[i]) calor[i] = q;
        }
    }

    function quadro(agora) {
      const dt = Math.min(.5, (agora - antes) / 1000); antes = agora;
      if (!calmo) passo = Math.floor(agora / 110) % 97;
      let vivo = !!rato;
      for (let i = 0; i < calor.length; i++) if (calor[i] > 0) {
        calor[i] = Math.max(0, calor[i] - dt * (.6 + 1.1 * ruido[i]));
        vivo = true;
      }
      if (rato) esquentar();
      desenhar();
      if (vivo && visivel) requestAnimationFrame(quadro); else rodando = false;
    }
    function ligar() {
      if (rodando || !pronto) return;
      rodando = true; antes = performance.now(); requestAnimationFrame(quadro);
    }

    // só o mouse liga o efeito: toque e rolagem no celular não contam
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      rato = [e.offsetX / cv.offsetWidth * C, e.offsetY / cv.offsetHeight * L]; // offsetX já desconta a inclinação
      ligar();
    });
    cv.addEventListener('pointerleave', () => { rato = null; });

    const img = new Image();
    img.onload = () => {
      const t = document.createElement('canvas'); t.width = C; t.height = L;
      const c = t.getContext('2d', { willReadFrequently: true });
      c.drawImage(img, 0, 0, C, L);
      const px = c.getImageData(0, 0, C, L).data;
      for (let i = 0; i < luz.length; i++) luz[i] = px[i * 4 + 3] < 128 ? -1 : px[i * 4] / 255;
      pronto = true; montar();
      new ResizeObserver(montar).observe(cv);
    };
    img.src = cartao.dataset.pontos;
    naTela(cartao, (v) => { visivel = v; if (!v) rato = null; else ligar(); });
  }

  /* Figura de pontos acima do retrato: balão de conversa, raio e lua */
  function figura(cv) {
    const formas = [
      ['..#########..', '.###########.', '#############', '#############', '###..###..###', '###..###..###', '#############', '#############', '.###########.', '..#########..', '..####.......', '..###........', '..#..........'],
      ['.......####..', '......####...', '.....####....', '....####.....', '...####......', '..#########..', '.#########...', '.....####....', '....####.....', '....###......', '...###.......', '...##........', '...#.........'],
      ['....#####....', '..######.....', '.#####.......', '.####........', '####.........', '####.........', '####.........', '####........#', '#####......##', '.#####...###.', '.###########.', '..#########..', '....#####....'],
    ];
    const cores = ['#b89cff', VERDE, '#f3f1f8'], N = 13;
    const ctx = cv.getContext('2d'), tam = new Float32Array(N * N), cor = new Uint8Array(N * N);
    let atual = 0, troca = 0, visivel = false, rodando = false, rato = null;

    const cheio = (f, i) => formas[f][i / N | 0][i % N] === '#';
    function quadro(agora) {
      const k = cv.width / N;
      let mexe = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < N * N; i++) {
        const x = i % N, y = i / N | 0;
        // a troca corre na diagonal
        const chegou = calmo || agora - troca > (x + y) * 28;
        let alvo = tam[i];
        if (chegou) {
          alvo = cheio(atual, i) ? .86 : 0;
          if (cor[i] !== atual) { if (tam[i] > .06 && !calmo) alvo = 0; else cor[i] = atual; }
        } else mexe = true;
        if (rato && alvo) alvo *= Math.min(1, .3 + Math.hypot(x + .5 - rato[0], y + .5 - rato[1]) / 4);
        tam[i] = calmo ? alvo : tam[i] + (alvo - tam[i]) * .2;
        if (Math.abs(alvo - tam[i]) > .01 || cor[i] !== atual) mexe = true;
        if (tam[i] < .03) continue;
        ctx.fillStyle = cores[cor[i]];
        ctx.beginPath(); ctx.arc((x + .5) * k, (y + .5) * k, k * tam[i] / 2, 0, 7); ctx.fill();
      }
      if (mexe && visivel) requestAnimationFrame(quadro); else rodando = false;
    }
    const ligar = () => { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } };
    const mudar = () => { atual = (atual + 1) % formas.length; troca = performance.now(); ligar(); };

    new ResizeObserver(() => { medir(cv); ligar(); }).observe(cv);
    naTela(cv, (v) => { visivel = v; if (v) ligar(); });
    cv.addEventListener('pointerenter', () => { if (!calmo) mudar(); });
    cv.addEventListener('pointermove', (e) => { rato = [e.offsetX / cv.offsetWidth * N, e.offsetY / cv.offsetHeight * N]; ligar(); });
    cv.addEventListener('pointerleave', () => { rato = null; ligar(); });
    if (!calmo) setInterval(() => { if (visivel && !rato && !document.hidden) mudar(); }, 4200);
  }

  /* Fundo: bolinhas coloridas acendem em volta do mouse e apagam devagar */
  function fundo(cv) {
    const ctx = cv.getContext('2d'), P = 16, R = 3.6, acesos = new Map();
    let rodando = false, antes = 0, d = 1;
    const ajustar = () => { d = Math.max(1, devicePixelRatio); cv.width = innerWidth * d; cv.height = innerHeight * d; };
    ajustar(); addEventListener('resize', ajustar);
    function quadro(agora) {
      const dt = Math.min(.05, (agora - antes) / 1000); antes = agora;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      for (const [id, c] of acesos) {
        c.q -= dt * .8;
        if (c.q <= 0) { acesos.delete(id); continue; }
        ctx.globalAlpha = Math.min(1, c.q * 1.1);
        ctx.fillStyle = c.verde ? VERDE : '#9a6bff';
        ctx.beginPath(); ctx.arc((c.x + .5) * P, (c.y + .5) * P, P * (.12 + .26 * c.q), 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (acesos.size) requestAnimationFrame(quadro); else rodando = false;
    }
    addEventListener('pointermove', (e) => {
      const mx = e.clientX / P - .5, my = e.clientY / P - .5;
      for (let y = Math.ceil(my - R); y <= my + R; y++) for (let x = Math.ceil(mx - R); x <= mx + R; x++) {
        const q = 1 - Math.hypot(x - mx, y - my) / (R + 1);
        if (q <= .2) continue;
        const id = x + ',' + y, c = acesos.get(id);
        if (c) c.q = Math.max(c.q, q);
        else if (Math.random() < .3) acesos.set(id, { x, y, q, verde: Math.random() < .28 });
      }
      if (!rodando) { rodando = true; antes = performance.now(); requestAnimationFrame(quadro); }
    }, { passive: true });
  }

  document.querySelectorAll('[data-pontos]').forEach(retrato);
  document.querySelectorAll('canvas.figura').forEach(figura);
  if (temMouse && !calmo) fundo(document.querySelector('.fundo canvas'));

  /* Cartões: brilho que acompanha o mouse */
  if (temMouse) document.querySelectorAll('.brilho').forEach((el) => el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', e.clientX - r.left + 'px');
    el.style.setProperty('--my', e.clientY - r.top + 'px');
  }));

  /* Sistema por dentro: uma área aberta por vez */
  const botoes = [...document.querySelectorAll('.area')];
  botoes.forEach((b) => b.addEventListener('click', () => {
    const antes = b.getBoundingClientRect().top;
    const sanfona = matchMedia('(max-width: 800px)').matches;
    const fechar = sanfona && b.getAttribute('aria-expanded') === 'true';
    botoes.forEach((o) => {
      const abre = o === b && !fechar;
      o.setAttribute('aria-expanded', abre);
      document.getElementById(o.getAttribute('aria-controls')).classList.toggle('aberto', abre);
    });
    // no celular, segura o botão tocado no mesmo lugar da tela
    if (sanfona) scrollBy({ top: b.getBoundingClientRect().top - antes, behavior: 'instant' });
  }));

  /* Seções que aparecem ao rolar */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.surge').forEach((el) => io.observe(el));

  /* Relógio com a hora de agora */
  const rel = document.getElementById('relogio');
  const tic = () => { rel.textContent = new Date().toLocaleTimeString('pt-BR'); };
  tic(); setInterval(tic, 1000);
})();
