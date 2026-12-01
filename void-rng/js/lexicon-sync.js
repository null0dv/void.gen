/* VOID.RNG — 共用辭庫同步：電腦上的 void-data/rng-lexicon.json（經 Pocket 8090）
 * 開頁時：把這個瀏覽器入庫過的詞上傳（舊的成長不會丟），再把共用辭庫與作品學到的樣本拉回來。
 * 入庫或編輯辭庫後：自動再同步一次。localStorage 只當快取，清掉也能從電腦還原。 */
(function (global) {
  'use strict';
  const API = location.port === '8090' ? '' : 'http://127.0.0.1:8090';
  const SYNCED_KEY = 'void-char-banks-synced';
  let timer = null, busy = false, again = false;

  const readJSON = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k) || '') ?? fallback; } catch { return fallback; } };
  const keyOf = t => global.VoidLexicon.key(t);

  function localPayload(source) {
    const banks = readJSON('void-char-banks', {});
    const templates = readJSON('void-char-templates', []);
    const synced = readJSON(SYNCED_KEY, null);
    const removed = {};
    if (synced && typeof synced === 'object') {
      for (const [section, items] of Object.entries(synced)) {
        const have = new Set((banks[section] || []).map(keyOf));
        const gone = (items || []).filter(item => !have.has(keyOf(item)));
        if (gone.length) removed[section] = gone;
      }
    }
    return { source, banks, templates: Array.isArray(templates) ? templates : [], removed };
  }

  function apply(store) {
    const banks = readJSON('void-char-banks', {});
    for (const [section, items] of Object.entries(store.banks || {})) {
      const list = Array.isArray(banks[section]) ? banks[section] : [];
      const seen = new Set(list.map(keyOf));
      for (const item of items) if (!seen.has(keyOf(item))) { list.push(item); seen.add(keyOf(item)); }
      banks[section] = list;
    }
    const templates = readJSON('void-char-templates', []);
    const sigs = new Set(templates.map(t => global.VoidLexicon.signature(t)));
    for (const t of store.templates || []) {
      const sig = global.VoidLexicon.signature(t);
      if (!sigs.has(sig)) { templates.push(t); sigs.add(sig); }
    }
    global.VoidLexicon.transaction(localStorage, {
      'void-char-banks': JSON.stringify(banks),
      'void-char-templates': JSON.stringify(templates),
      [SYNCED_KEY]: JSON.stringify(store.banks || {}),
    });
    global.VOID_GALLERY_SAMPLES = Array.isArray(store.samples) ? store.samples : [];
    global.VOID_LEXICON_SERVER = store;
    try { charBanks = loadCharBanks(); charTemplates = loadCharTemplates(); } catch (_) {}
    if (typeof VoidSearch !== 'undefined' && typeof getLearnedSearchTags === 'function') VoidSearch.rebuildLearnedRules(getLearnedSearchTags);
    if (typeof VoidPreference !== 'undefined') VoidPreference.invalidateModel();
    if (typeof renderBankStats === 'function') try { renderBankStats(); } catch (_) {}
  }

  async function request(path, body) {
    const res = await fetch(API + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    if (!res.ok) throw new Error('辭庫同步失敗（' + res.status + '）');
    return res.json();
  }

  async function sync(source) {
    if (busy) { again = true; return; }
    busy = true;
    try {
      const store = await request('/api/rng/lexicon', localPayload(source || 'desktop'));
      apply(store);
      global.dispatchEvent(new CustomEvent('void-lexicon-synced', { detail: store }));
      return store;
    } catch (error) {
      console.warn('[VOID.RNG] 共用辭庫無法連線，先用這個瀏覽器的辭庫：', error.message);
      renderServer(null, error);
    } finally {
      busy = false;
      if (again) { again = false; schedule('desktop'); }
    }
  }

  function schedule(source) {
    clearTimeout(timer);
    timer = setTimeout(() => sync(source), 800);
  }

  async function learnNow() {
    const store = await request('/api/rng/learn', {});
    apply(store);
    return store;
  }

  // 入庫或手動編輯辭庫後自動同步
  for (const name of ['persistCharVocabulary', 'saveCharBanks']) {
    const original = global[name];
    if (typeof original !== 'function') continue;
    global[name] = function () {
      const result = original.apply(this, arguments);
      schedule('desktop');
      return result;
    };
  }

  function boot() {
    if (document.body.classList.contains('app-ready')) return sync('desktop');
    const observer = new MutationObserver(() => {
      if (!document.body.classList.contains('app-ready')) return;
      observer.disconnect();
      sync('desktop');
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  function renderServer(store, error) {
    const el = document.getElementById('lexicon-server');
    if (!el) return;
    if (error) { el.textContent = '共用辭庫：無法連線 Pocket（8090），暫用這個瀏覽器的辭庫。'; return; }
    const g = store.gallery || {};
    const entries = Object.values(store.banks || {}).reduce((n, list) => n + list.length, 0);
    el.textContent = `共用辭庫：新增 ${entries} 筆條目、${(store.templates || []).length} 個範本 · 從 ${g.images || 0} 張作品學習`
      + (g.skipped ? `（${g.skipped} 張疑似未成年描述已略過）` : '')
      + (store.llmPending ? ` · 本機 AI 待整理 ${store.llmPending} 張作品的提示詞` : '');
  }
  global.addEventListener('void-lexicon-synced', e => renderServer(e.detail));
  document.addEventListener('click', async e => {
    if (e.target?.id !== 'lexicon-learn-now') return;
    e.target.disabled = true;
    try { const store = await learnNow(); renderServer(store); if (typeof toast === 'function') toast('已從作品重新學習'); }
    catch (error) { renderServer(null, error); }
    finally { e.target.disabled = false; }
  });

  global.VoidLexiconSync = { sync, learnNow };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
