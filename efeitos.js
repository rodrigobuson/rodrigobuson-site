// Efeitos de mouse do site: rastro no retrato, figura de pontos, fundo que acende e brilho nos cartões.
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

  /* Retrato: cada ponto guarda um "calor" que o mouse aumenta e o tempo apaga */
  function retrato(cartao) {
    const cv = cartao.querySelector('canvas');
    const ctx = cv.getContext('2d');
    const C = 100, L = 125;
    const luz = new Float32Array(C * L), calor = new Float32Array(C * L), ruido = new Float32Array(C * L);
    for (let i = 0; i < ruido.length; i++) ruido[i] = Math.random();
    const base = document.createElement('canvas');
    let pronto = false, visivel = false, rodando = false, antes = 0, ultimo = null;

    // diâmetro do ponto: no máximo 82% da casa, para sempre sobrar espaço entre eles
    const lado = (v) => .56 + .26 * v;
    // do violeta forte (sombra) ao lavanda claro (luz)
    const tom = (v) => [[158, 88, 255], [208, 150, 255], [255, 248, 255]].map((_, n, t) => { const p = v < .5 ? 0 : 1, q = v * 2 - p; return t[p][n] + (t[p + 1][n] - t[p][n]) * q | 0; });
    const ponto = (c, x, y, k, t) => { c.beginPath(); c.arc((x + .5) * k, (y + .5) * k, k * t / 2, 0, 7); c.fill(); };

    function montar() {
      if (!medir(cv)) return;
      base.width = cv.width; base.height = cv.height;
      const b = base.getContext('2d'), k = cv.width / C;
      for (let y = 0; y < L; y++) for (let x = 0; x < C; x++) {
        const v = luz[y * C + x];
        if (v < 0) continue;
        b.fillStyle = `rgb(${tom(v)})`;
        ponto(b, x, y, k, lado(v));
      }
      desenhar();
    }

    function desenhar() {
      const k = cv.width / C;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(base, 0, 0);
      for (let i = 0; i < calor.length; i++) {
        const q = calor[i];
        if (q < .04 || luz[i] < 0) continue;
        const x = i % C, y = i / C | 0, v = luz[i], a = Math.min(1, q * 1.6);
        ctx.globalAlpha = a;
        ctx.fillStyle = '#0d0d10';
        ctx.fillRect(x * k, y * k, k + .6, k + .6);
        ctx.fillStyle = q > .3 ? VERDE : '#b89cff';
        ponto(ctx, x, y, k, Math.min(.88, lado(v) + .14 * q));
      }
      ctx.globalAlpha = 1;
    }

    function marcar(x, y) {
      const de = ultimo || [x, y], raio = C * .1;
      const n = Math.max(1, Math.ceil(Math.hypot(x - de[0], y - de[1]) / (raio * .4)));
      for (let p = 1; p <= n; p++) {
        const cx = de[0] + (x - de[0]) * p / n, cy = de[1] + (y - de[1]) * p / n;
        for (let j = Math.max(0, cy - raio | 0); j <= Math.min(L - 1, cy + raio); j++)
          for (let i = Math.max(0, cx - raio | 0); i <= Math.min(C - 1, cx + raio); i++) {
            const id = j * C + i, f = 1 - Math.hypot(i - cx, j - cy) / raio;
            if (f > ruido[id] * .45) calor[id] = Math.max(calor[id], .75 + .25 * ruido[id]);
          }
      }
      ultimo = [x, y];
      ligar();
    }

    function quadro(agora) {
      const dt = Math.min(.05, (agora - antes) / 1000); antes = agora;
      let vivo = false;
      for (let i = 0; i < calor.length; i++) if (calor[i] > 0) {
        calor[i] = Math.max(0, calor[i] - dt * (.35 + .5 * ruido[i]));
        vivo = true;
      }
      desenhar();
      if (vivo && visivel) requestAnimationFrame(quadro); else rodando = false;
    }
    function ligar() {
      if (rodando || !pronto) return;
      rodando = true; antes = performance.now(); requestAnimationFrame(quadro);
    }

    cartao.addEventListener('pointermove', (e) => {
      if (!pronto) return;
      // offsetX já desconta a inclinação do cartão
      if (e.target === cv) marcar(e.offsetX / cv.offsetWidth * C, e.offsetY / cv.offsetHeight * L);
    });
    cartao.addEventListener('pointerleave', () => { ultimo = null; });

    const img = new Image();
    img.onload = () => {
      const t = document.createElement('canvas'); t.width = C; t.height = L;
      const c = t.getContext('2d', { willReadFrequently: true });
      c.drawImage(img, 0, 0, C, L);
      const px = c.getImageData(0, 0, C, L).data;
      for (let i = 0; i < luz.length; i++)
        luz[i] = px[i * 4 + 3] < 128 ? -1 : ((px[i * 4] * .3 + px[i * 4 + 1] * .59 + px[i * 4 + 2] * .11) / 255) ** .8;
      pronto = true; montar();
      new ResizeObserver(montar).observe(cv);
    };
    img.src = cartao.dataset.pontos;
    naTela(cartao, (v) => { visivel = v; if (v) ligar(); });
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
