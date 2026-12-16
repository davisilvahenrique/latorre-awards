/* Fluxo de votação do Latorre Awards 2026. Depende de config.js e api.js. */
(() => {
  const C = LATORRE_CONFIG;
  const cats = C.CATEGORIES;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const app = document.querySelector('#app');
  const noticeEl = document.querySelector('#notice');

  const S = {
    page: 'home', voterId: '', index: 0, editing: false,
    votes: Array(cats.length).fill(null),   // índice da indicação escolhida por categoria
    busy: false, error: '', clockOffset: 0, requestId: null
  };

  const trophy = '<svg class="trophy" viewBox="0 0 100 125" aria-hidden="true"><defs><linearGradient id="g"><stop stop-color="#89662f"/><stop offset=".45" stop-color="#f9e4aa"/><stop offset="1" stop-color="#b18a45"/></linearGradient></defs><path fill="url(#g)" d="M50 4a9 11 0 1 1 0 22 9 11 0 0 1 0-22M40 28Q50 24 60 28L67 50 59 64 57 99H43L41 64 33 50Z M42 31Q29 31 29 46L40 65 45 59 37 44Z M58 31Q71 31 71 46L60 65 55 59 63 44Z M36 101H64L69 110H31Z M26 110H74V118H26Z"/></svg>';

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const label = (o) => [o.author, o.text].filter(Boolean).join(' — ');
  const voterName = () => (C.VOTERS.find((v) => v.id === S.voterId) || {}).name || '';
  const btn = (t, a, disabled = false, cls = 'primary') => `<button class="${cls}" data-action="${a}" ${disabled ? 'disabled' : ''}>${t}</button>`;
  const nowMs = () => Date.now() + S.clockOffset;
  const isPastDeadline = () => nowMs() >= C.VOTING_DEADLINE;

  /* ---------- storage resiliente (pode falhar em modo privado) ---------- */
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* ignora */ } },
    del(k) { try { localStorage.removeItem(k); } catch (_) { /* ignora */ } }
  };
  const reqKey = () => 'latorre2026:req:' + S.voterId;
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  /* ---------- confetes dourados ---------- */
  function confetti() {
    if (reduceMotion) return;
    const cv = document.querySelector('#confetti');
    const ctx = cv.getContext('2d');
    const fit = () => { cv.width = innerWidth; cv.height = innerHeight; };
    fit();
    const colors = ['#D4B371', '#ecd398', '#c39a53', '#F1E5CD', '#89662f'];
    const parts = Array.from({ length: 150 }, () => ({
      x: Math.random() * cv.width, y: -20 - Math.random() * cv.height * 0.5,
      w: 5 + Math.random() * 6, h: 8 + Math.random() * 8, vy: 2 + Math.random() * 3.5,
      vx: -1.5 + Math.random() * 3, r: Math.random() * 6, vr: -0.2 + Math.random() * 0.4,
      c: colors[(Math.random() * colors.length) | 0]
    }));
    const t0 = performance.now();
    (function frame(t) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      parts.forEach((p) => {
        p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (t - t0 < 5000) requestAnimationFrame(frame); else ctx.clearRect(0, 0, cv.width, cv.height);
    })(t0);
  }

  /* ---------- telas ---------- */
  function optionHtml(o, i, selected) {
    const ctxText = o.context ? esc(o.context) : '';
    const ctxHtml = o.champion ? ctxText.replace('♛', '<span class="crown" title="Atual campeã">♛</span>') : ctxText;
    return `<button class="option" aria-pressed="${selected}" data-action="pick:${i}">${selected ? '✓' : '○'} ${o.author ? `<small>${esc(o.author)}</small>` : ''}${esc(o.text)}${ctxHtml ? `<span class="context">${ctxHtml}</span>` : ''}</button>`;
  }

  function screen() {
    const err = S.error ? `<div class="alert" role="alert">${esc(S.error)}</div>` : '';
    switch (S.page) {
      case 'home':
        return `<section class="card center screen"><small>A PREMIAÇÃO MAIS ESPERADA DO ANO</small><div>${trophy}</div><h1>LATORRE<br>AWARDS</h1><div class="gold year">2026</div><hr><h2 tabindex="-1">Todo ano tem uma história. Toda família tem seus ícones.</h2><p>Chegou a hora de eleger os grandes protagonistas, os momentos mais icônicos e as personalidades inesquecíveis da família Latorre.</p>${btn('INICIAR VOTAÇÃO →', 'start')}<p><small>${esc(C.DEADLINE_TEXT)}</small></p></section>`;
      case 'name':
        return `<section class="card center screen"><h2 tabindex="-1">Quem está votando?</h2><p>Selecione seu nome para começar.</p><select id="voter" aria-label="Seu nome"><option value="">Selecione seu nome</option>${C.VOTERS.map((v) => `<option value="${v.id}" ${v.id === S.voterId ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>${err}${btn(S.busy ? '<span class="spinner"></span>Verificando…' : 'INICIAR VOTAÇÃO →', 'identify', !S.voterId || S.busy)}<p>Uma votação por familiar.</p></section>`;
      case 'closed':
        return `<section class="card center screen"><div>${trophy}</div><h2 tabindex="-1" class="gold">Votação encerrada</h2><p>O prazo terminou em 16/12 às 23h59min59s (Brasília). Agora é só aguardar a grande revelação dos vencedores!</p></section>`;
      case 'already':
        return `<section class="card center screen"><h2 tabindex="-1" class="gold">Você já votou${voterName() ? ', ' + esc(voterName()) : ''}!</h2><p>Cada familiar vota uma única vez e o voto não pode ser alterado. Aguarde a premiação!</p>${btn('Voltar', 'reset', false, 'secondary')}</section>`;
      case 'vote': {
        const c = cats[S.index];
        const sel = S.votes[S.index];
        return `<div class="center gold">Categoria ${S.index + 1} de ${cats.length}</div><div class="progress" role="progressbar" aria-valuemin="1" aria-valuemax="${cats.length}" aria-valuenow="${S.index + 1}"><i style="width:${((S.index + 1) / cats.length) * 100}%"></i></div><section class="card screen" data-cat="${c.id}"><h2 class="center" tabindex="-1">${esc(c.title)}</h2><p class="center">${esc(c.description)}</p><div class="options">${c.nominees.map((o, i) => optionHtml(o, i, sel === i)).join('')}</div><div class="nav">${btn('← Voltar', 'back', false, 'secondary')}${btn(S.editing ? 'SALVAR ALTERAÇÃO' : S.index === cats.length - 1 ? 'REVISAR VOTOS →' : 'PRÓXIMA CATEGORIA →', 'next', sel === null)}</div></section>`;
      }
      case 'review':
        return `<section class="card screen"><h2 tabindex="-1">Revise seus votos</h2><p>${esc(voterName())}, confira suas escolhas. Depois de confirmar, não será possível alterar.</p>${cats.map((c, i) => `<div class="review">${btn('Editar', 'edit:' + i, S.busy, 'secondary')}<small>${esc(c.title)}</small>${esc(label(c.nominees[S.votes[i]]))}</div>`).join('')}<hr>${err}${btn(S.busy ? '<span class="spinner"></span>Enviando…' : S.error ? 'TENTAR NOVAMENTE' : 'CONFIRMAR VOTOS', 'submit', S.busy)}</section>`;
      case 'thanks':
        return `<section class="card center screen"><h2 class="gold" tabindex="-1">✓ Seu voto vale ouro!</h2><p>Obrigada por fazer parte de mais um capítulo da história dos Latorres.</p><p>Agora é só preparar o look, controlar a ansiedade e aguardar a grande revelação dos vencedores!</p><hr><h2>E o prêmio vai para...</h2><p>Segredo até a premiação. 🤫</p></section>`;
      case 'config':
        return `<section class="card center screen"><h2 tabindex="-1" class="gold">Quase lá…</h2><p>A URL da API ainda não foi configurada em <code>js/config.js</code>. A votação não está disponível.</p></section>`;
      default: return '';
    }
  }

  function render(focus = true) {
    app.innerHTML = (S.page === 'home' ? '' : '<header><div class="gold">LATORRE AWARDS</div><div class="gold year">2026</div></header>') + screen() + '<footer>Uma tradição que só a nossa família entende. 🇮🇹</footer>';
    if (focus) {
      const h = app.querySelector('h2[tabindex]');
      if (h) h.focus({ preventScroll: true });
    }
  }
  function go(p) { S.page = p; S.error = ''; render(); window.scrollTo(0, 0); }
  function setNotice(msg, isErr) { noticeEl.hidden = !msg; noticeEl.textContent = msg || ''; noticeEl.classList.toggle('error', !!isErr); }

  /* ---------- ações ---------- */
  async function syncStatus() {
    const r = await LatorreAPI.getStatus();
    if (r.success && r.data) {
      if (typeof r.data.serverTime === 'number') S.clockOffset = r.data.serverTime - Date.now();
      return r.data;
    }
    return null;
  }

  async function identify() {
    S.busy = true; S.error = ''; render(false);
    const status = await syncStatus();
    if ((status && !status.open) || isPastDeadline()) { S.busy = false; return go('closed'); }
    const r = await LatorreAPI.checkVoter(S.voterId);
    S.busy = false;
    if (!r.success) {
      if (r.code === 'CLOSED') return go('closed');
      S.error = r.code === 'NOT_CONFIGURED' ? r.message : r.code === 'INVALID_VOTER' ? 'Nome não autorizado.' : 'Não foi possível verificar agora. Confira a conexão e tente de novo.';
      return render(false);
    }
    if (r.data && r.data.hasVoted) return go('already');
    S.votes.fill(null); S.index = 0; S.editing = false; S.requestId = null;
    go('vote');
  }

  async function submit() {
    if (S.busy || !S.votes.every((v) => v !== null)) return;
    S.busy = true; S.error = ''; render(false);
    // requestId persistente: se a resposta se perder, o reenvio é idempotente no servidor.
    S.requestId = store.get(reqKey()) || uuid();
    store.set(reqKey(), S.requestId);
    const payload = cats.map((c, i) => ({ categoryId: c.id, nomineeId: c.nominees[S.votes[i]].id }));
    const r = await LatorreAPI.submitVote(S.requestId, S.voterId, payload);
    S.busy = false;
    if (r.success) {
      store.del(reqKey()); store.set('latorre2026:voted:' + S.voterId, '1');
      go('thanks'); confetti(); return;
    }
    if (LatorreAPI.isRetryable(r.code)) {
      S.error = 'Não conseguimos confirmar o registro do seu voto (conexão ou servidor). Ele NÃO foi dado como enviado. Toque em "Tentar novamente": é seguro, seu voto nunca será contado duas vezes.';
      return render(false);
    }
    store.del(reqKey());
    if (r.code === 'CLOSED') return go('closed');
    if (r.code === 'ALREADY_VOTED') return go('already');
    S.error = r.message || 'O voto foi recusado pelo servidor.';
    render(false);
  }

  app.addEventListener('change', (e) => {
    if (e.target.id === 'voter') { S.voterId = e.target.value; S.error = ''; render(false); app.querySelector('#voter').focus(); }
  });

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-action]');
    if (!b || b.disabled || S.busy) return;
    const [a, k] = b.dataset.action.split(':');
    switch (a) {
      case 'start': go('name'); break;
      case 'identify': identify(); break;
      case 'pick': S.votes[S.index] = Number(k); render(false); break;
      case 'back':
        if (S.editing) { S.editing = false; go('review'); }
        else if (S.index === 0) go('name');
        else { S.index--; go('vote'); }
        break;
      case 'next':
        if (S.editing || S.index === cats.length - 1) { S.editing = false; go('review'); }
        else { S.index++; go('vote'); }
        break;
      case 'edit': S.index = Number(k); S.editing = true; go('vote'); break;
      case 'submit': submit(); break;
      case 'reset': S.voterId = ''; S.votes.fill(null); S.index = 0; go('home'); break;
    }
  });

  /* ---------- inicialização ---------- */
  async function init() {
    render(false);
    if (isPastDeadline()) { go('closed'); return; }
    if (!C.API_URL && !(window.google && google.script)) { setNotice('Configuração pendente: API_URL vazio em js/config.js.', true); S.page = 'home'; return; }
    const st = await syncStatus();
    if ((st && !st.open) || isPastDeadline()) go('closed');
  }
  // Expõe só para testes manuais de navegação (sem dados sensíveis).
  window.__latorre = { state: S };
  init();
})();
