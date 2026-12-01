/* SDXL 中文局部修改（電腦版）：比對原圖提示詞，只改相關標籤，用同種子、同模型、同設定、同 LoRA 重畫。
   跟手機 Pocket 同一套：分析走 8090 /api/prompt-edit（本機 Ollama），生成走 8090 /api/jobs，結果進共用作品庫並接成同一組改圖紀錄。 */
window.VoidPromptEdit = (() => {
  const base = 'http://127.0.0.1:8090';
  let meta = null, plan = null, busy = false;
  const dialog = document.createElement('dialog');
  dialog.id = 'pe-dialog';
  dialog.innerHTML = `
    <form method="dialog" class="pe-head"><strong>中文改這張（SDXL 同種子重畫）</strong><button class="tb-btn" aria-label="關閉">✕</button></form>
    <div class="pe-body">
      <img id="pe-thumb" alt="原圖">
      <div class="pe-side">
        <p id="pe-hint" class="pe-hint"></p>
        <label for="pe-instruction">用中文說要改什麼</label>
        <textarea id="pe-instruction" rows="2" maxlength="500" placeholder="例如：換成白色上衣／頭髮改成粉紅色／背景換成海邊"></textarea>
        <button type="button" class="tb-btn" id="pe-analyze">分析要改的字</button>
        <div id="pe-review" hidden>
          <p id="pe-summary" class="pe-hint"></p>
          <p id="pe-diff" class="pe-hint"></p>
          <label for="pe-prompt">改好的提示詞（可再微調）</label>
          <textarea id="pe-prompt" rows="9"></textarea>
          <button type="button" class="tb-btn pe-go" id="pe-generate">確認生成（同種子重畫）</button>
        </div>
      </div>
    </div>`;
  document.body.append(dialog);
  document.head.append(Object.assign(document.createElement('style'), {textContent: `
    #pe-dialog{width:min(920px,94vw);max-height:90vh;background:var(--bg2,#14141a);color:var(--text,#eee);border:1px solid var(--line2,#333);border-radius:12px;padding:0}
    #pe-dialog::backdrop{background:rgba(0,0,0,.6)}
    #pe-dialog .pe-head{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line,#2a2a30)}
    #pe-dialog .pe-body{display:grid;grid-template-columns:minmax(0,300px) 1fr;gap:14px;padding:14px;overflow:auto;max-height:calc(90vh - 52px)}
    #pe-dialog img{width:100%;border-radius:8px;object-fit:contain;max-height:70vh;background:#000}
    #pe-dialog .pe-side{display:flex;flex-direction:column;gap:8px;min-width:0}
    #pe-dialog textarea{width:100%;background:rgba(0,0,0,.35);color:inherit;border:1px solid var(--line2,#333);border-radius:8px;padding:8px;font:12px/1.5 var(--mono,monospace);resize:vertical}
    #pe-dialog .pe-hint{font-size:12px;color:var(--muted,#aaa);margin:0;line-height:1.6}
    #pe-dialog .pe-go{color:var(--text,#eee);border-color:var(--muted,#888)}
    @media (max-width:700px){#pe-dialog .pe-body{grid-template-columns:1fr}}`}));
  const $ = id => document.getElementById(id);
  const status = (text, type = '') => { try { setStatus(text, type); } catch { /* ignore */ } };
  async function request(path, body) {
    const response = await fetch(base + path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `連線失敗（${response.status}）`);
    return data;
  }
  function problem(m) {
    if (!m?.sharedId) return '這張不在共用作品庫（8090），無法改。';
    if (m.engine && m.engine !== 'sd') return '這張不是 SDXL 生成的圖（中文局部修改目前只支援 SD／SDXL）。';
    if (!String(m.prompt || '').trim()) return '這張圖沒有記錄提示詞。';
    if (!Number.isFinite(Number(m.seed))) return '這張圖沒有記錄種子。';
    if (m.mode === 'img2img') return '這張本身是圖生圖做的，同種子無法重現；請選文生圖或中文修改出來的圖。';
    if (!m.model) return '這張圖沒有記錄模型。';
    return '';
  }
  function sync() {
    const issue = problem(meta);
    $('pe-hint').textContent = issue || `會比對原圖的提示詞，只改你說的部分；用同一個種子（${meta.seed}）、同模型（${String(meta.model).replace(/\.safetensors$/i, '')}）、同設定、同 LoRA 重畫。`;
    $('pe-instruction').disabled = $('pe-analyze').disabled = !!issue || busy;
    $('pe-generate').disabled = busy;
    $('pe-review').hidden = !plan;
  }
  function open(m, thumb) {
    meta = m || {};
    plan = null;
    $('pe-thumb').src = thumb || meta.sharedUrl || '';
    $('pe-instruction').value = '';
    sync();
    dialog.showModal();
    $('pe-instruction').focus();
  }
  $('pe-instruction').addEventListener('input', () => { if (plan) { plan = null; sync(); } });
  $('pe-analyze').onclick = async () => {
    const instruction = $('pe-instruction').value.trim();
    if (!instruction) { $('pe-hint').textContent = '請先用中文說要改什麼。'; return; }
    busy = true; sync(); $('pe-analyze').textContent = '本機 AI 比對中…';
    try {
      const result = await request('/api/prompt-edit', {prompt: meta.prompt, request: instruction});
      plan = {...result, instruction};
      $('pe-prompt').value = result.prompt;
      $('pe-summary').textContent = result.summary ? '本機 AI：' + result.summary : '';
      $('pe-diff').textContent = `拿掉：${result.removed.length ? result.removed.join('、') : '（無）'}　加上：${result.added.join('、')}`;
    } catch (error) { $('pe-hint').textContent = error.message; }
    finally { busy = false; $('pe-analyze').textContent = '分析要改的字'; sync(); }
  };
  $('pe-generate').onclick = async () => {
    if (!plan) return;
    const prompt = $('pe-prompt').value.trim();
    if (!prompt) { $('pe-hint').textContent = '改好的提示詞是空的。'; return; }
    busy = true; sync(); $('pe-generate').textContent = '正在送出…';
    try {
      const catalog = await request('/api/catalog');
      if (!(catalog.models?.sd || []).includes(meta.model)) throw new Error('原圖的模型已不在電腦上：' + meta.model);
      const installed = new Set((catalog.loras || []).filter(name => !(catalog.animaLoras || []).includes(name)));
      const loras = (meta.loras || []).filter(item => installed.has(item.name));
      const dropped = (meta.loras || []).filter(item => !installed.has(item.name)).map(item => item.name);
      await request('/api/jobs', {kind: 'generate', engine: 'sd', mode: 'txt2img', model: meta.model, prompt, negative: meta.negative || '',
        width: meta.width, height: meta.height, steps: meta.steps, cfg: meta.cfg, seed: meta.seed, sampler: meta.sampler, scheduler: meta.scheduler,
        loras, count: 1, promptOriginal: meta.prompt,
        promptEdit: {instruction: plan.instruction, removed: plan.removed, added: plan.added, summary: plan.summary || ''},
        editGroup: meta.editGroup || meta.sharedId, parent: meta.sharedId, editId: crypto.randomUUID()});
      dialog.close();
      status('已送出：同種子重畫中' + (dropped.length ? `（略過找不到的 LoRA：${dropped.join('、')}）` : '') + '，完成後會出現在作品庫，可再「中文改這張」接著改', 'ok');
    } catch (error) { $('pe-hint').textContent = error.message; }
    finally { busy = false; $('pe-generate').textContent = '確認生成（同種子重畫）'; sync(); }
  };
  return {open, problem};
})();
function ctxPromptEdit() {
  const data = typeof _ctxData !== 'undefined' ? _ctxData : null;
  if (typeof hideCtxMenu === 'function') hideCtxMenu();
  if (data) VoidPromptEdit.open(data.meta || {}, data.dataUrl);
}
