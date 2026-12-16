/*
 * Cliente da API pública (Google Apps Script).
 *
 * - GET para leitura (getStatus, checkVoter) e POST text/plain para escrita (submitVote):
 *   "requisições simples", sem preflight CORS e sem headers customizados.
 * - O Apps Script responde com um redirecionamento 302 para script.googleusercontent.com;
 *   o fetch o segue (redirect: 'follow') e a resposta é legível porque ContentService
 *   devolve Access-Control-Allow-Origin: *.
 * - Nunca usamos o modo de resposta opaca nem injeção de script: uma resposta opaca não permitiria confirmar o voto.
 * - Se a página estiver servida pelo HTML Service (fallback), usa google.script.run.
 * - Nunca simula sucesso: qualquer falha vira { success:false, code } e a UI decide o que mostrar.
 */
const LatorreAPI = (() => {
  const RETRYABLE = new Set(['NETWORK', 'TIMEOUT', 'BAD_RESPONSE', 'BUSY', 'SERVER_ERROR']);

  function fail(code, message) {
    return { success: false, code, message, data: null };
  }

  function normalize(obj) {
    if (!obj || typeof obj !== 'object' || typeof obj.success !== 'boolean') {
      return fail('BAD_RESPONSE', 'Resposta inesperada do servidor.');
    }
    return { success: obj.success, code: obj.code || (obj.success ? 'OK' : 'ERROR'), message: obj.message || '', data: obj.data || null };
  }

  async function viaFetch(method, payload, timeoutMs) {
    const base = LATORRE_CONFIG.API_URL;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      let res;
      if (method === 'GET') {
        const q = new URLSearchParams(Object.assign({}, payload, { _: Date.now() })).toString();
        res = await fetch(base + (base.includes('?') ? '&' : '?') + q, { method: 'GET', redirect: 'follow', cache: 'no-store', signal: ctrl.signal });
      } else {
        res = await fetch(base, {
          method: 'POST',
          redirect: 'follow',
          cache: 'no-store',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(payload),
          signal: ctrl.signal
        });
      }
      const text = await res.text();
      let json;
      try { json = JSON.parse(text); } catch (_) { return fail('BAD_RESPONSE', 'O servidor não devolveu JSON (verifique a implantação).'); }
      return normalize(json);
    } catch (err) {
      if (err && err.name === 'AbortError') return fail('TIMEOUT', 'O servidor demorou demais para responder.');
      return fail('NETWORK', 'Falha de conexão.');
    } finally {
      clearTimeout(timer);
    }
  }

  function viaScriptRun(action, payload, timeoutMs) {
    const fnName = { getStatus: 'apiGetStatus', checkVoter: 'apiCheckVoter', submitVote: 'apiSubmitVote' }[action];
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(fail('TIMEOUT', 'O servidor demorou demais para responder.')), timeoutMs);
      window.google.script.run
        .withSuccessHandler((r) => { clearTimeout(timer); resolve(normalize(r)); })
        .withFailureHandler(() => { clearTimeout(timer); resolve(fail('NETWORK', 'Falha de conexão.')); })[fnName](payload);
    });
  }

  function hasScriptRun() {
    return typeof window !== 'undefined' && window.google && window.google.script && window.google.script.run;
  }

  async function call(action, payload) {
    const timeoutMs = LATORRE_CONFIG.REQUEST_TIMEOUT_MS;
    if (hasScriptRun()) return viaScriptRun(action, payload, timeoutMs);
    if (!LATORRE_CONFIG.API_URL) return fail('NOT_CONFIGURED', 'A URL da API ainda não foi configurada (js/config.js).');
    return action === 'submitVote'
      ? viaFetch('POST', Object.assign({ action }, payload), timeoutMs)
      : viaFetch('GET', Object.assign({ action }, payload), timeoutMs);
  }

  return {
    isRetryable: (code) => RETRYABLE.has(code),
    getStatus: () => call('getStatus', {}),
    checkVoter: (voterId) => call('checkVoter', { voterId }),
    submitVote: (requestId, voterId, votes) => call('submitVote', { requestId, voterId, votes })
  };
})();
