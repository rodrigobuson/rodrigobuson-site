// Efeitos de mouse do site: rastro no retrato, figura de pixels, fundo que acende e brilho nos cartões.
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
    const C = 84, L = 105;
    const luz = new Float32Array(C * L), calor = new Float32Array(C * L), ruido = new Float32Array(C * L);
    for (let i = 0; i < ruido.length; i++) ruido[i] = Math.random();
    const base = document.createElement('canvas');
    let pronto = false, visivel = false, rodando = false, antes = 0, ultimo = null, tocadoEm = -1e9;

    // diâmetro do ponto: no máximo 82% da casa, para sempre sobrar espaço entre eles
    const lado = (v) => .2 + .62 * v;
    const ponto = (c, x, y, k, t) => { c.beginPath(); c.arc((x + .5) * k, (y + .5) * k, k * t / 2, 0, 7); c.fill(); };

    function montar() {
      if (!medir(cv)) return;
      base.width = cv.width; base.height = cv.height;
      const b = base.getContext('2d'), k = cv.width / C;
      for (let y = 0; y < L; y++) for (let x = 0; x < C; x++) {
        const v = luz[y * C + x];
        if (v < 0) continue;
        b.fillStyle = `rgb(${112 + 124 * v | 0},${84 + 144 * v | 0},${200 + 55 * v | 0})`;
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
        ponto(ctx, x, y, k, Math.min(.84, lado(v) + .08 * q));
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
      tocadoEm = performance.now();
      // offsetX já desconta a inclinação do cartão
      if (e.target === cv) marcar(e.offsetX / cv.offsetWidth * C, e.offsetY / cv.offsetHeight * L);
    });
    cartao.addEventListener('pointerleave', () => { ultimo = null; });

    // Sem ninguém mexendo, um rastro passa sozinho de vez em quando (mostra o efeito no celular)
    function passeio() {
      if (!visivel || !pronto || document.hidden || performance.now() - tocadoEm < 5000) return;
      const y0 = L * (.2 + Math.random() * .4), y1 = L * (.2 + Math.random() * .5), t0 = performance.now();
      const ida = Math.random() < .5;
      ultimo = null;
      (function andar(t) {
        const p = Math.min(1, Math.max(0, (t - t0) / 1100));
        if (performance.now() - tocadoEm < 1000) return;
        marcar(C * (ida ? p : 1 - p), y0 + (y1 - y0) * p + Math.sin(p * 6) * L * .06);
        if (p < 1) requestAnimationFrame(andar); else ultimo = null;
      })(t0);
    }

    const img = new Image();
    img.onload = () => {
      const t = document.createElement('canvas'); t.width = C; t.height = L;
      const c = t.getContext('2d', { willReadFrequently: true });
      c.drawImage(img, 0, 0, C, L);
      const px = c.getImageData(0, 0, C, L).data;
      for (let i = 0; i < luz.length; i++)
        luz[i] = px[i * 4 + 3] < 128 ? -1 : (px[i * 4] * .3 + px[i * 4 + 1] * .59 + px[i * 4 + 2] * .11) / 255;
      pronto = true; montar();
      new ResizeObserver(montar).observe(cv);
      if (!calmo) { setTimeout(passeio, 1200); setInterval(passeio, 6500); }
    };
    img.src = cartao.dataset.pontos;
    naTela(cartao, (v) => { visivel = v; if (v) ligar(); });
  }

  /* Figura de pixels acima do retrato: balão de conversa, raio e lua */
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
        const s = k * tam[i];
        ctx.fillStyle = cores[cor[i]];
        ctx.fillRect((x + .5) * k - s / 2, (y + .5) * k - s / 2, s, s);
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

  /* Fundo: os quadradinhos da grade acendem perto do mouse e apagam devagar */
  function fundo(cv) {
    const ctx = cv.getContext('2d'), P = 32, acesos = new Map();
    let rodando = false, antes = 0;
    const ajustar = () => { cv.width = innerWidth; cv.height = innerHeight; };
    ajustar(); addEventListener('resize', ajustar);
    function quadro(agora) {
      const dt = Math.min(.05, (agora - antes) / 1000); antes = agora;
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (const [id, c] of acesos) {
        c.q -= dt * .9;
        if (c.q <= 0) { acesos.delete(id); continue; }
        ctx.fillStyle = c.verde ? `rgba(184,255,60,${c.q * .3})` : `rgba(184,156,255,${c.q * .24})`;
        ctx.fillRect(c.x * P + 2, c.y * P + 2, P - 3, P - 3);
      }
      if (acesos.size) requestAnimationFrame(quadro); else rodando = false;
    }
    addEventListener('pointermove', (e) => {
      const cx = e.clientX / P | 0, cy = e.clientY / P | 0;
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
        const id = x + ',' + y, centro = x === cx && y === cy, c = acesos.get(id);
        if (c) { if (centro) c.q = 1; continue; }
        if (centro || Math.random() < .22) acesos.set(id, { x, y, q: centro ? 1 : .6, verde: Math.random() < .14 });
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
