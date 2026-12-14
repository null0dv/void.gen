/* Engine-specific graphs share the panel's queue, output and gallery. */
window.VoidEngines = (() => {
  const $ = id => document.getElementById(id);
  const key = 'void-engine';
  let engine = 'sd', info = null, requestId = 0;
  const settingsIds = ['model-select', 'sampler-select', 'scheduler-select', 'steps-num', 'cfg-num', 'size-w', 'size-h', 'engine-clip', 'engine-vae', 'moss-shift', 'denoise-slider'];
  // Recommended per-engine settings and prompt conversion come from the Pocket server (engine-profiles.json), shared with the phone.
  const POCKET = 'http://127.0.0.1:8090';
  let profiles = null;
  const profileFields = ['size-w', 'size-h', 'steps-num', 'cfg-num', 'sampler-select', 'scheduler-select'];
  const profilesReady = (async () => {
    try {
      const response = await fetch(POCKET + '/api/profiles', {signal: AbortSignal.timeout(2500)});
      if (response.ok) profiles = await response.json();
    } catch { /* Pocket offline: keep the built-in defaults. */ }
    try {
      if (profiles?.engines && localStorage.getItem('void-engine-profile-v') !== String(profiles.version)) {
        // New recommended sizes/steps replace the values remembered from the old defaults (prompts and models are kept).
        for (const name of Object.keys(profiles.engines)) {
          if (name === 'sd') continue;
          const saved = JSON.parse(localStorage.getItem('void-engine-' + name) || 'null');
          if (saved) { for (const field of profileFields) delete saved[field]; localStorage.setItem('void-engine-' + name, JSON.stringify(saved)); }
        }
        localStorage.setItem('void-engine-profile-v', String(profiles.version));
      }
    } catch { /* Storage unavailable. */ }
    return profiles;
  })();
  // The negative prompt only matters when CFG > 1 (Qwen, Klein and Z-Image run at CFG 1), so hide it there.
  document.head.appendChild(Object.assign(document.createElement('style'), {textContent: 'body[data-negative-ineffective="1"] #te-neg, body[data-negative-ineffective="1"] #neg-token-bar-wrap { display: none; }'}));
  const syncNegative = () => document.body.setAttribute('data-negative-ineffective', ['zimage', 'klein', 'qwen'].includes(engine) && !(Number($('cfg-num').value) > 1) ? '1' : '0');
  $('cfg-slider')?.addEventListener('input', () => setTimeout(syncNegative)); // the slider copies its value into cfg-num after this event
  // Tag-style prompt -> natural language (local Ollama through Pocket), for engines whose text encoder is a language model.
  async function adaptTask(task) {
    if (!$('engine-adapt')?.checked || currentMode !== 'txt2img' || !task?.prompt?.trim() || window.VoidPFormat?.isDescribed?.(task.prompt)) return task;
    await profilesReady;
    if (profiles?.engines?.[engine]?.style !== 'natural') return task;
    try {
      setStatus('正在把提示詞轉成自然語句…');
      const response = await fetch(POCKET + '/api/prompt-adapt', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({prompt: task.prompt, engine}), signal: AbortSignal.timeout(100000)});
      const result = await response.json();
      if (result.adapted) { task.promptOriginal = task.prompt; task.prompt = result.prompt; }
    } catch { /* Fall back to the original prompt. */ }
    return task;
  }
  try { const adapt = $('engine-adapt'); if (adapt) { adapt.checked = localStorage.getItem('void-engine-adapt') !== '0'; adapt.addEventListener('change', () => { try { localStorage.setItem('void-engine-adapt', adapt.checked ? '1' : '0'); } catch { /* ignore */ } }); } } catch { /* ignore */ }
  const kleinLora = 'klein9b-anything-to-real.safetensors';
  const isActive = () => engine !== 'sd';
  let zImageGraph;
  const isZImage = () => engine === 'zimage';
  const isMoody = () => engine === 'moody';
  const moodyModel = 'moodyMossMixFreeDownload_v4125STEPSCFG3_fp8.safetensors';
  const moodyClip = 'qwen3.5_9b_w4a8_gptq.safetensors';
  const moodyVae = 'flux2-vae.safetensors';
  const isMoss = () => engine === 'moss';
  const isKlein = () => engine === 'klein';
  const isDesireX = () => engine === 'desirex';
  // Qwen 圖生圖＝照指令改圖（可以用中文寫要改的地方），跟手機 Pocket 同一套做法
  const isQwen = () => engine === 'qwen';
  const isQwenEdit = () => isQwen() && currentMode === 'img2img';
  const qwenRealistic = 'Convert this illustration into a photorealistic live-action photograph. Preserve the subject, outfit, pose, composition and background.';
  const desireModels = ['Krea-2-Turbo-Q4_K_M.gguf', 'BSS_DesireX3_Q4_K_M.gguf'];
  const desireModel = desireModels[0];
  const desireClip = 'qwen3vl_4b_fp8_scaled.safetensors';
  const desireVae = 'qwen_image_vae.safetensors';
  // Anima（動漫專用，Cosmos 架構）：主模型放 diffusion_models、檔名含 anima 都列出來
  const isAnima = () => engine === 'anima';
  const animaClip = 'qwen_3_06b_base.safetensors';
  const animaVae = 'qwen_image_vae.safetensors';
  const animaNegative = 'worst quality, low quality, score_1, score_2, score_3, artist name, blurry, jpeg artifacts, chromatic aberration';
  // Chroma1-HD：T5 文字編碼（type chroma）、ae VAE、KSampler euler／beta；只做文生圖與一般重畫（降噪），沒有 LoRA／遮罩／指令改圖
  const isChroma = () => engine === 'chroma';
  const chromaClip = 't5xxl_fp8_e4m3fn_scaled.safetensors';
  const chromaVae = 'ae.safetensors';
  const chromaNegative = 'low quality, blurry, bad anatomy, extra fingers';
  // Klein 9B：官方 GGUF（8 步）或 safetensors 微調版（例 Flux2-Klein-9B-True-V3，UNETLoader，建議 24 步）
  const kleinSafetensors = (name = $('model-select')?.value) => /\.safetensors$/i.test(name || '');
  const baseName = n => n.split(/[\\/]/).pop();
  // 可疊 3 顆的 LoRA 選單，各自調強度，選擇記在瀏覽器；Anima 和 Klein 圖生圖各一組。
  // fallback＝還沒選過時的預設（Klein 預設帶原本的寫實 LoRA）
  function loraPicker(id, title, storageKey, emptyText, fallback = () => []) {
    const slots = [0, 1, 2];
    const box = document.createElement('div');
    box.id = id + 's'; box.hidden = true; box.style.marginTop = '8px';
    box.innerHTML = `<div class="sec-label">${title}</div>` + slots.map(i =>
      `<div style="display:flex;gap:6px;align-items:center;margin-top:4px"><select class="sel" id="${id}-${i}" aria-label="${title} ${i + 1}" style="flex:1;min-width:0;font-size:10px"></select>`
      + `<input type="number" id="${id}-w-${i}" class="size-input" aria-label="${title} ${i + 1} 強度" min="-2" max="2" step="0.05" value="0.8" style="width:62px"></div>`).join('');
    $('engine-status')?.before(box);
    const read = () => slots.map(i => ({name: $(`${id}-${i}`).value, strength: Number($(`${id}-w-${i}`).value)}));
    const save = () => { try { localStorage.setItem(storageKey, JSON.stringify(read())); } catch { /* ignore */ } };
    const put = loras => slots.forEach(i => {
      const sel = $(`${id}-${i}`), lora = loras[i];
      sel.value = [...sel.options].some(o => o.value && o.value === lora?.name) ? lora.name : '';
      if (Number.isFinite(lora?.strength)) $(`${id}-w-${i}`).value = lora.strength;
    });
    box.addEventListener('change', save);
    return {
      box,
      fill(names) {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { /* ignore */ }
        slots.forEach(i => $(`${id}-${i}`).replaceChildren(new Option(names.length ? '（不使用）' : emptyText, ''), ...names.map(n => new Option(baseName(n).replace(/\.safetensors$/i, ''), n))));
        put(Array.isArray(saved) ? saved : fallback());
      },
      set(loras) { put(loras); save(); },
      list: () => read().filter(l => l.name && Number.isFinite(l.strength) && l.strength !== 0)
    };
  }
  // Anima LoRA：只列檔名含 anima 的 LoRA（SDXL LoRA 不能套 Anima）
  const animaPicker = loraPicker('anima-lora', 'ANIMA LORA', 'void-anima-loras', '（loras 資料夾沒有 Anima LoRA）');
  const animaLoraBox = animaPicker.box;
  const animaLoras = animaPicker.list;
  // Klein 圖生圖 LoRA：只列檔名含 klein 的（別種模型的 LoRA 套上去會壞圖）；第一次用時沿用舊的「寫實 LoRA 強度」
  const kleinPicker = loraPicker('klein-lora', 'KLEIN 圖生圖 LORA', 'void-klein-loras', '（loras 資料夾沒有檔名含 klein 的 LoRA）',
    () => [{name: kleinLora, strength: Number(readSettings('klein')['klein-strength'] ?? 0.8)}]);
  // Qwen LoRA：只列檔名含 qwen 的（別種模型的 LoRA 套上去會壞圖）；文生圖、圖生圖都套
  // 寫實臉部描述：勾了就接在 Klein 圖生圖的提示詞後面（提示詞留空時接在預設的轉寫實句後面）
  const kleinRealistic = 'Convert this illustration into a photorealistic live-action photograph. Preserve the subject, outfit, pose, composition and background.';
  const kleinRealFace = 'Realistic adult human facial proportions: natural-sized eyes, defined nose bridge, real skin texture with pores, natural lips, no anime features.';
  const realFaceRow = document.createElement('label');
  realFaceRow.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:6px;font-size:11px;cursor:pointer';
  realFaceRow.innerHTML = '<input type="checkbox" id="klein-real-face"> 加寫實臉部描述（臉不要像動漫）';
  kleinPicker.box.append(realFaceRow);
  $('klein-real-face').checked = localStorage.getItem('void-klein-real-face') !== '0';
  $('klein-real-face').addEventListener('change', e => { try { localStorage.setItem('void-klein-real-face', e.target.checked ? '1' : '0'); } catch { /* ignore */ } });
  const qwenPicker = loraPicker('qwen-lora', 'QWEN LORA', 'void-qwen-loras', '（loras 資料夾沒有檔名含 qwen 的 LoRA）');
  const isKleinEdit = () => isKlein() && currentMode === 'img2img';
  const supportsImageEdit = () => !isActive() || isKlein() || isZImage() || isMoody() || isDesireX() || isAnima() || isQwen() || isChroma();
  const label = () => isChroma() ? 'Chroma1-HD' : isAnima() ? 'Anima' : isZImage() ? 'Z-Image-Turbo' : isMoody() ? 'Moody Moss Mix' : isDesireX() ? 'Krea 2 Turbo' : isKlein() ? 'Klein 9B' : isMoss() ? 'MOSS' : 'Qwen';
  const requiredNodes = () => isZImage()
    ? [...Object.values(zImageGraph || {}).map(node => node.class_type), ...(currentMode === 'img2img' ? ['LoadImage', 'ImageScale', 'VAEEncode'] : [])]
    : isAnima()
    ? ['UNETLoader', 'CLIPLoader', 'VAELoader', 'CLIPTextEncode', 'EmptyLatentImage', 'KSampler', 'VAEDecode', 'SaveImage', ...(animaLoras().length ? ['LoraLoaderModelOnly'] : []), ...(currentMode === 'img2img' ? ['LoadImage', 'ImageScaleToTotalPixels', 'VAEEncode'] : [])]
    : isChroma()
    ? ['UNETLoader', 'CLIPLoader', 'VAELoader', 'CLIPTextEncode', 'EmptySD3LatentImage', 'KSampler', 'VAEDecode', 'SaveImage', ...(currentMode === 'img2img' ? ['LoadImage', 'ImageScaleToTotalPixels', 'VAEEncode'] : [])]
    : isMoody()
    ? ['UNETLoader', 'CLIPLoader', 'VAELoader', 'CLIPTextEncode', 'EmptyFlux2LatentImage', 'KSampler', 'VAEDecode', 'SaveImage', ...(currentMode === 'img2img' ? ['LoadImage', 'ImageScale', 'VAEEncode'] : [])]
    : isKlein()
    ? [kleinSafetensors() ? 'UNETLoader' : 'UnetLoaderGGUF', 'CLIPLoader', 'VAELoader', 'CLIPTextEncode', ...(isKleinEdit() ? ['LoraLoaderModelOnly', 'LoadImage', 'ImageScaleToTotalPixels', 'VAEEncode', 'ReferenceLatent'] : []), 'EmptyFlux2LatentImage', 'RandomNoise', 'CFGGuider', 'KSamplerSelect', 'Flux2Scheduler', 'SamplerCustomAdvanced', 'VAEDecode', 'SaveImage']
    : isMoss()
    ? ['MOSSOfficialDiffusionLoader', 'MOSSOfficialTextEncoderLoader', 'MOSSOfficialVAELoader', 'MOSSOfficialTextEncode', 'MOSSOfficialSampler', 'MOSSOfficialVAEDecode', 'SaveImage']
    : ['UnetLoaderGGUF', ...(isQwen() && qwenPicker.list().length ? ['LoraLoaderModelOnly'] : []), ...(isDesireX() ? ['CLIPTextEncode', 'ConditioningZeroOut'] : ['TextEncodeQwenImage21']), 'CLIPLoader', 'VAELoader', ...(isQwenEdit() ? ['LoadImage'] : ['EmptyLatentImage']), 'KSampler', 'VAEDecode', 'SaveImage'];
  const readSettings = name => {
    try {
      const saved = JSON.parse(localStorage.getItem('void-engine-' + name) || '{}');
      for (const [oldId, id] of [['qwen-clip','engine-clip'], ['qwen-vae','engine-vae']]) {
        if (saved[oldId] !== undefined) { saved[id] = saved[oldId]; delete saved[oldId]; }
      }
      return saved;
    }
    catch { return {}; }
  };
  function remember() {
    localStorage.setItem('void-engine-' + engine, JSON.stringify({...Object.fromEntries(settingsIds.map(id => [id, $(id).value])), batch:currentBatch}));
  }
  function apply(settings) {
    for (const [id, value] of Object.entries(settings)) if ($(id)) $(id).value = value;
    if (settings['denoise-slider'] !== undefined) $('denoise-val').textContent = Number($('denoise-slider').value).toFixed(2);
    for (const name of ['steps', 'cfg']) { syncParam(name, $(name + '-num').value); $(name + '-slider').value = $(name + '-num').value; }
    currentW = Number($('size-w').value); currentH = Number($('size-h').value);
    setSize(currentW, currentH, null);
    if (settings.batch) setBatch(Number(settings.batch), document.querySelector(`.batch-btn[onclick^="setBatch(${Number(settings.batch)},"]`));
  }
  function fill(id, names, preferred) {
    $(id).replaceChildren(...names.map(name => new Option(name, name)));
    if (names.includes(preferred)) $(id).value = preferred;
    if (!names.length) $(id).add(new Option('缺少模型檔案', ''));
  }
  async function loadModels(force = false) {
    if (isGenerating && !force) return;
    const version = ++requestId;
    info = null;
    $('engine-status').textContent = `正在檢查 ${label()} 元件…`;
    try {
      const response = await _fetchWithTimeout(`${COMFY_API}/object_info`, 15000);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!isActive() || version !== requestId) return;
      if (isZImage() && !zImageGraph) {
        const template = await fetch('z-image-turbo-api.json');
        if (!template.ok) throw new Error(`無法載入 Z-Image-Turbo 工作流（HTTP ${template.status}）`);
        zImageGraph = await template.json();
        if (version !== requestId || !isZImage()) return;
      }
      info = data;
      const saved = readSettings(engine);
      if (isKlein()) {
        fill('model-select', [...(data.UnetLoaderGGUF?.input.required.unet_name[0] || []).filter(n => /flux-2-klein-9b-.*\.gguf$/i.test(n)),
          ...(data.UNETLoader?.input.required.unet_name[0] || []).filter(n => /klein/i.test(baseName(n)) && /\.safetensors$/i.test(n))], saved['model-select']);
        if (saved['steps-num'] === undefined && kleinSafetensors()) apply({'steps-num':24});
        fill('engine-clip', (data.CLIPLoader?.input.required.clip_name[0] || []).filter(n => n === 'qwen_3_8b_fp4mixed.safetensors'), saved['engine-clip']);
        fill('engine-vae', (data.VAELoader?.input.required.vae_name[0] || []).filter(n => n === 'flux2-vae.safetensors'), saved['engine-vae']);
        kleinPicker.fill((data.LoraLoaderModelOnly?.input.required.lora_name[0] || []).filter(n => /klein/i.test(baseName(n))));
      } else if (isMoss()) {
        fill('model-select', (data.MOSSOfficialDiffusionLoader?.input.required.model_name[0] || []).filter(n => /moss-image-(base|sft)/i.test(n)), saved['model-select'] || 'moss-image-sft-bf16.safetensors');
        fill('engine-clip', (data.MOSSOfficialTextEncoderLoader?.input.required.model_name[0] || []).filter(n => /moss-image-qwen35/i.test(n)), saved['engine-clip']);
        fill('engine-vae', (data.MOSSOfficialVAELoader?.input.required.model_name[0] || []).filter(n => /moss-image-vae/i.test(n)), saved['engine-vae']);
      } else if (isZImage()) {
        for (const [id, loader, field, key] of [
          ['model-select', 'UNETLoader', 'unet_name', '1'],
          ['engine-clip', 'CLIPLoader', 'clip_name', '8'],
          ['engine-vae', 'VAELoader', 'vae_name', '9']
        ]) {
          const name = zImageGraph[key].inputs[field];
          fill(id, (data[loader]?.input.required[field][0] || []).filter(value => value === name), name);
        }
      } else if (isMoody()) {
        fill('model-select', (data.UNETLoader?.input.required.unet_name[0] || []).filter(n => n === moodyModel), saved['model-select']);
        fill('engine-clip', (data.CLIPLoader?.input.required.clip_name[0] || []).filter(n => n === moodyClip), saved['engine-clip']);
        fill('engine-vae', (data.VAELoader?.input.required.vae_name[0] || []).filter(n => n === moodyVae), saved['engine-vae']);
      } else if (isAnima()) {
        fill('model-select', (data.UNETLoader?.input.required.unet_name[0] || []).filter(n => /anima(?!gine)/i.test(n.split(/[\\/]/).pop())), saved['model-select']);
        fill('engine-clip', (data.CLIPLoader?.input.required.clip_name[0] || []).filter(n => n.split(/[\\/]/).pop() === animaClip), saved['engine-clip']);
        fill('engine-vae', (data.VAELoader?.input.required.vae_name[0] || []).filter(n => n.split(/[\\/]/).pop() === animaVae), saved['engine-vae']);
        animaPicker.fill((data.LoraLoaderModelOnly?.input.required.lora_name[0] || []).filter(n => /anima(?!gine)/i.test(baseName(n))));
      } else if (isChroma()) {
        fill('model-select', (data.UNETLoader?.input.required.unet_name[0] || []).filter(n => /chroma/i.test(baseName(n))), saved['model-select']);
        fill('engine-clip', (data.CLIPLoader?.input.required.clip_name[0] || []).filter(n => baseName(n) === chromaClip), saved['engine-clip']);
        fill('engine-vae', (data.VAELoader?.input.required.vae_name[0] || []).filter(n => baseName(n) === chromaVae), saved['engine-vae']);
      } else if (isDesireX()) {
        fill('model-select', (data.UnetLoaderGGUF?.input.required.unet_name[0] || []).filter(n => desireModels.includes(n.split(/[\\/]/).pop())), saved['model-select']);
        fill('engine-clip', (data.CLIPLoader?.input.required.clip_name[0] || []).filter(n => n.split(/[\\/]/).pop() === desireClip), saved['engine-clip']);
        fill('engine-vae', (data.VAELoader?.input.required.vae_name[0] || []).filter(n => n.split(/[\\/]/).pop() === desireVae), saved['engine-vae']);
      } else {
        fill('model-select', (data.UnetLoaderGGUF?.input.required.unet_name[0] || []).filter(n => /qwen.*2[._-]1/i.test(n)), saved['model-select'] || 'qwen-image-2.1-UC-Q4_K_M.gguf');
        fill('engine-clip', (data.CLIPLoader?.input.required.clip_name[0] || []).filter(n => /qwen3vl_8b/i.test(n)), saved['engine-clip']);
        fill('engine-vae', (data.VAELoader?.input.required.vae_name[0] || []).filter(n => /qwen.*2[._-]1/i.test(n)), saved['engine-vae']);
        qwenPicker.fill((data.LoraLoaderModelOnly?.input.required.lora_name[0] || []).filter(n => /qwen/i.test(baseName(n))));
      }
      updateStatus();
      if ($('m-model')) $('m-model').textContent = $('model-select').value.replace(/\.(gguf|safetensors)$/i, '').slice(0,16);
      updateModelBadge();
    } catch (error) {
      if (version !== requestId || !isActive()) return;
      info = null;
      $('engine-status').textContent = `無法檢查：${error.message}`;
    }
  }
  function updateStatus() {
    const missing = missingComponents();
    $('engine-status').textContent = missing.length ? `缺少：${missing.join('、')}。安裝後重啟 ComfyUI，再按 CHECK。` : isMoss()
        ? 'MOSS 已就緒 · 預設 512×512、8 步、CFG 3、batch 1。文字編碼使用 CPU，記憶體需求較高。'
        : isKlein() ? (isKleinEdit() ? 'Klein 9B 圖生圖已就緒。上傳來源圖片，下方可疊最多 3 顆 Klein LoRA。' : 'Klein 9B 文生圖已就緒。') + (kleinSafetensors() ? ' True V3（safetensors）建議 20～30 步、CFG 1。' : '')
        : isChroma() ? (currentMode === 'img2img' ? 'Chroma1-HD 圖生圖已就緒 · 只做一般重畫、保持原圖比例，建議改圖強度 0.45～0.65。' : 'Chroma1-HD 已就緒 · 26 步、CFG 4、euler／beta；英文自然語句效果最好，負向留空會用預設。')
        : isZImage() ? 'Z-Image-Turbo 已就緒 · 單張 · 8 步'
        : isMoody() ? (currentMode === 'img2img' ? 'Moody Moss Mix V4.1 圖生圖已就緒 · 改圖強度越高，結果越不同（建議 0.4～0.7）。' : 'Moody Moss Mix V4.1 已就緒 · 1024×1024、25 步、CFG 3。')
        : isAnima() ? (currentMode === 'img2img' ? 'Anima 圖生圖已就緒 · 保持原圖比例，建議改圖強度 0.4～0.6。' : 'Anima 已就緒 · 建議 30 步、CFG 4～5、採樣器 er_sde；提示詞用 Danbooru 標籤，開頭加 masterpiece, best quality, score_7。負向留空會自動用官方建議。')
        : isDesireX() ? (currentMode === 'img2img' ? 'Krea 2 Turbo 圖生圖已就緒 · 提示詞可留空、保持原圖比例；Krea 改得比較重，建議改圖強度 0.3～0.5（0.3 幾乎照原圖、0.6 以上會變另一張）。' : 'Krea 2 Turbo 已就緒 · TXT→IMG。首次載入較久。')
        : isQwenEdit() ? 'Qwen 圖生圖（照指令改圖）已就緒 · 提示詞直接用中文寫要改的地方，例如「把上衣換成白色，其他保持不變」；留空會轉成真人照片。輸出比例跟原圖一致。'
        : 'Qwen 已就緒 · 建議 1024×1024、25 步、CFG 1、batch 1。首次載入較久。';
  }
  function missingComponents() {
    const missing = requiredNodes().filter(n => !info?.[n]);
    if (isZImage()) {
      if (!info || !zImageGraph) missing.push('Z-Image-Turbo workflow');
      if (!info?.CLIPLoader?.input.required.type[0].includes('lumina2')) missing.push('lumina2');
      if (!info?.KSampler?.input.required.sampler_name[0].includes('res_multistep')) missing.push('res_multistep');
      if (!info?.KSampler?.input.required.scheduler[0].includes('simple')) missing.push('simple');
    }
    if (isMoody() && info?.CLIPLoader && !info.CLIPLoader.input.required.type[0].includes('moss_image')) missing.push('CLIPLoader 的 moss_image 模式');
    if (isQwenEdit() && info?.TextEncodeQwenImage21 && !('images' in (info.TextEncodeQwenImage21.input.required || {}))) missing.push('Qwen 參考圖輸入（請更新 ComfyUI）');
    if (isDesireX() && info?.CLIPLoader && !info.CLIPLoader.input.required.type[0].includes('krea2')) missing.push('CLIPLoader 的 krea2 模式');
    if (isChroma() && info?.CLIPLoader && !info.CLIPLoader.input.required.type[0].includes('chroma')) missing.push('CLIPLoader 的 chroma 模式');
    if (isKleinEdit()) for (const lora of kleinPicker.list()) if (!info?.LoraLoaderModelOnly?.input.required.lora_name[0].includes(lora.name)) missing.push('LoRA ' + baseName(lora.name));
    for (const [id, name] of [['model-select', isDesireX() ? desireModel : `${label()} 主模型`], ['engine-clip', isDesireX() ? desireClip : isAnima() ? animaClip : isChroma() ? chromaClip : '文字編碼器'], ['engine-vae', isDesireX() ? desireVae : isAnima() ? animaVae : isChroma() ? chromaVae : `${label()} VAE`]]) if (!$(id).value) missing.push(name);
    return missing;
  }
  async function validate() {
    if (!supportsImageEdit() && currentMode !== 'txt2img') throw new Error(`${label()} 支援 TXT→IMG，請切回文字生圖。`);
    let missing = missingComponents();
    // The node list may be stale (ComfyUI restarted or was released while idle): ask ComfyUI again once before giving up.
    if (missing.length) { await loadModels(true); missing = missingComponents(); }
    if (missing.length) throw new Error(`${label()} 缺少：` + missing.join('、') + '。若 ComfyUI 剛重啟，等它開好再按一次生成。');
    for (const id of ['size-w', 'size-h']) {
      const size = Number($(id).value);
      const multiple = isMoss() || isKlein() || isMoody() || isAnima() || isChroma() ? 16 : 32;
      const min = isMoss() ? 16 : 256, max = isMoss() ? 4096 : 2048;
      if (!Number.isInteger(size) || size < min || size > max || size % multiple) throw new Error(`${label()} 尺寸須為 ${min}～${max}，且是 ${multiple} 的倍數。`);
    }
    if (isMoss() && (!Number.isFinite(Number($('moss-shift').value)) || Number($('moss-shift').value) < 0.01 || Number($('moss-shift').value) > 100)) throw new Error('MOSS shift 須為 0.01～100。');
    if (isKlein()) {
      const steps = Number($('steps-num').value);
      if (isKleinEdit() && kleinPicker.list().some(l => Math.abs(l.strength) > 2)) throw new Error('LoRA 強度須為 -2～2。');
      if (!Number.isInteger(steps) || steps < 1 || steps > 100) throw new Error('步數須為 1～100 的整數。');
    }
    remember();
  }
  async function switchEngine(next, initial = false) {
    await profilesReady;
    if (isGenerating || window.VoidRecognition?.isBusy()) { $('engine-select').value = engine; setStatus('請等待目前工作完成再切換引擎', 'warn'); return; }
    if (!initial) remember();
    engine = ['qwen','klein','desirex','moody','zimage','anima','chroma'].includes(next) ? next : 'sd';
    document.body.setAttribute?.('data-generation-engine', engine);
    localStorage.setItem(key, engine);
    $('engine-select').value = engine;
    $('engine-components').hidden = !isActive();
    $('moss-settings').hidden = !isMoss();
    animaLoraBox.hidden = !isAnima();
    qwenPicker.box.hidden = !isQwen();
    kleinPicker.box.hidden = !isKleinEdit();
    $('denoise-slider').closest('.param-row').hidden = isKlein();
    $('image-batch-settings').hidden = isKlein() || isZImage();
    $('steps-slider').closest('.ss').hidden = isZImage();
    $('zimage-size-presets').hidden = !isZImage();
    $('standard-size-presets').hidden = isZImage();
    $('engine-vae-label').textContent = `${label().toUpperCase()} VAE`;
    $('engine-clip').setAttribute('aria-label', `${label()} 文字編碼器`);
    $('engine-vae').setAttribute('aria-label', `${label()} VAE`);
    $('sampler-select').closest('.ss').hidden = isMoss() || isZImage();
    $('scheduler-select').hidden = isKlein(); // Klein 的排程固定 Flux2Scheduler，只開放換 sampler
    for (const id of ['refiner-select', 'vae-select', 'lora-sel-0', 'hires-enable', 'upscale-enable']) {
      const section = $(id)?.closest('.ss');
      if (section) section.hidden = isActive();
    }
    if (!supportsImageEdit() && currentMode === 'img2img') setMode('txt2img');
    const defaults = isZImage() ? {'steps-num':8, 'cfg-num':1, 'size-w':512, 'size-h':768, 'denoise-slider':0.35, batch:1}
      : isMoss() ? {'steps-num':8, 'cfg-num':3, 'size-w':512, 'size-h':512, 'moss-shift':5, batch:1}
      : isKlein() ? {'steps-num':8, 'cfg-num':1, 'sampler-select':'euler', 'size-w':512, 'size-h':512, batch:1}
      : isMoody() ? {'steps-num':25, 'cfg-num':3, 'sampler-select':'euler', 'scheduler-select':'simple', 'size-w':1024, 'size-h':1024, 'denoise-slider':0.55, batch:1}
      : isAnima() ? {'steps-num':30, 'cfg-num':4.5, 'sampler-select':'er_sde', 'scheduler-select':'simple', 'size-w':1024, 'size-h':1024, 'denoise-slider':0.5, batch:1}
      : isDesireX() ? {'steps-num':8, 'cfg-num':1, 'sampler-select':'euler', 'scheduler-select':'simple', 'size-w':1024, 'size-h':1024, 'denoise-slider':0.4, batch:1}
      : isChroma() ? {'steps-num':26, 'cfg-num':4, 'sampler-select':'euler', 'scheduler-select':'beta', 'size-w':832, 'size-h':1216, 'denoise-slider':0.55, batch:1}
      : isActive() ? {'steps-num':25, 'cfg-num':1, 'sampler-select':'euler', 'scheduler-select':'simple', 'size-w':1024, 'size-h':1024} : {};
    const profile = profiles?.engines?.[engine];
    if (profile && isActive()) Object.assign(defaults, {'steps-num': profile.steps ?? defaults['steps-num'], 'cfg-num': profile.cfg ?? defaults['cfg-num'],
      'size-w': profile.width ?? defaults['size-w'], 'size-h': profile.height ?? defaults['size-h'],
      ...(profile.sampler && {'sampler-select': profile.sampler}), ...(profile.scheduler && {'scheduler-select': profile.scheduler})});
    const settings = Object.assign(defaults, readSettings(engine));
    if (isKlein()) settings.batch = 1;
    // 以前 Klein 的 sampler 選單是藏起來的，存到的值是別的引擎留下的；第一次開放時一律從 euler 開始
    if (isKlein() && !localStorage.getItem("void-klein-sampler-open")) { settings["sampler-select"] = "euler"; localStorage.setItem("void-klein-sampler-open", "1"); }
    apply(settings);
    syncNegative();
    if (isActive()) await loadModels();
    else { requestId++; await loadComfyModels(); const saved = readSettings('sd'); if (saved['model-select']) $('model-select').value = saved['model-select']; updateModelBadge(); }
  }
  function samplingValue(id, key, fallback) {
    const value = $(id).value;
    const supported = info?.KSampler?.input?.required?.[key]?.[0];
    if (value && (!Array.isArray(supported) || supported.includes(value))) return value;
    const resolved = !Array.isArray(supported) || supported.includes(fallback) ? fallback : supported[0];
    $(id).value = resolved;
    return resolved;
  }
  function buildWorkflow(task, model, seed, source, continuous = null) {
    const node = (class_type, inputs) => ({class_type, inputs});
    if (isZImage() && !continuous) {
      const wf = structuredClone(zImageGraph);
      wf['2'].inputs.text = task.prompt || '';
      Object.assign(wf['4'].inputs, {width:Number($('size-w').value), height:Number($('size-h').value)});
      wf['5'].inputs.seed = seed;
      if (currentMode === 'img2img') {
        if (!source) throw new Error('請上傳來源圖片。');
        const {width, height} = wf['4'].inputs;
        const denoise = Number($('denoise-slider').value);
        if (!(denoise >= 0 && denoise <= 1)) throw new Error('改圖強度須為 0～1。');
        wf['11'] = node('LoadImage', {image:source});
        wf['12'] = node('ImageScale', {image:['11',0], upscale_method:'lanczos', width, height, crop:'center'});
        wf['4'] = node('VAEEncode', {pixels:['12',0], vae:['9',0]});
        wf['5'].inputs.denoise = denoise;
      }
      return {wf, saveNodeId:'7'};
    }
    if (continuous || isKlein()) {
      const edit = !!continuous || isKleinEdit();
      if (edit && !source) throw new Error('請上傳來源圖片。');
      const width = continuous?.width ?? Number($('size-w').value), height = continuous?.height ?? Number($('size-h').value);
      let prompt = task.prompt?.trim() || (edit ? kleinRealistic : '');
      if (edit && !continuous && $('klein-real-face').checked) prompt = prompt.replace(/[\s,.;]+$/, '') + '. ' + kleinRealFace;
      // 一般 Klein 圖生圖：選單裡的 LoRA 依序串起來（第一顆沿用節點 15）；連續改圖不套 LoRA
      const loraNodes = {};
      let modelRef = ['1', 0];
      if (edit && !continuous) kleinPicker.list().forEach((lora, i) => {
        const id = i ? '15_' + i : '15';
        loraNodes[id] = node('LoraLoaderModelOnly', {model:modelRef, lora_name:lora.name, strength_model:lora.strength});
        modelRef = [id, 0];
      });
      return {saveNodeId:'7', wf:{
        '1':kleinSafetensors(model) ? node('UNETLoader', {unet_name:model, weight_dtype:'default'}) : node('UnetLoaderGGUF', {unet_name:model}),
        '2':node('CLIPLoader', {clip_name:continuous?.clip ?? $('engine-clip').value, type:'flux2', device:'default'}),
        '3':node('VAELoader', {vae_name:continuous?.vae ?? $('engine-vae').value}),
        '4':node('EmptyFlux2LatentImage', {width, height, batch_size:1}),
        '5':node('SamplerCustomAdvanced', {noise:['16',0], guider:['17',0], sampler:['18',0], sigmas:['19',0], latent_image:['4',0]}),
        '6':node('VAEDecode', {samples:['5',0], vae:['3',0]}),
        '7':node('SaveImage', {images:['6',0], filename_prefix:continuous ? 'VOID-Edit/klein' : edit ? 'void-klein-realism' : 'void-klein'}),
        '11':node('CLIPTextEncode', {clip:['2',0], text:prompt}),
        '12':node('CLIPTextEncode', {clip:['2',0], text:task.negative || ''}),
        ...(edit && {
          '8':node('LoadImage', {image:source}),
          '9':node('ImageScaleToTotalPixels', {image:['8',0], upscale_method:'area', megapixels:Math.min(width*height/1e6, 1), resolution_steps:16}),
          '10':node('VAEEncode', {pixels:['9',0], vae:['3',0]}),
          '13':node('ReferenceLatent', {conditioning:['11',0], latent:['10',0]}),
          '14':node('ReferenceLatent', {conditioning:['12',0], latent:['10',0]}),
        }),
        ...loraNodes,
        ...(continuous?.reference && {
          '20':node('LoadImage', {image:continuous.reference}),
          '21':node('ImageScaleToTotalPixels', {image:['20',0], upscale_method:'area', megapixels:Math.min(width*height/1e6, 1), resolution_steps:16}),
          '22':node('VAEEncode', {pixels:['21',0], vae:['3',0]}),
          '23':node('ReferenceLatent', {conditioning:['13',0], latent:['22',0]}),
          '24':node('ReferenceLatent', {conditioning:['14',0], latent:['22',0]})
        }),
        '16':node('RandomNoise', {noise_seed:seed}),
        '17':node('CFGGuider', {model:modelRef, positive:[continuous?.reference ? '23' : edit ? '13' : '11',0], negative:[continuous?.reference ? '24' : edit ? '14' : '12',0], cfg:continuous ? 1 : Number($('cfg-num').value)}),
        '18':node('KSamplerSelect', {sampler_name:continuous ? 'euler' : samplingValue('sampler-select', 'sampler_name', 'euler')}),
        '19':node('Flux2Scheduler', {steps:continuous ? (kleinSafetensors(model) ? 24 : 8) : Number($('steps-num').value), width, height})
      }};
    }
    if (source && !isMoody() && !isDesireX() && !isAnima() && !isQwen() && !isChroma()) throw new Error(`${label()} 圖片編輯尚未啟用`);
    if (isMoss()) {
      return {saveNodeId:'7', wf:{
        '1':node('MOSSOfficialDiffusionLoader', {model_name:model, device:'auto', precision:'bf16'}),
        '2':node('MOSSOfficialTextEncoderLoader', {model_name:$('engine-clip').value, device:'auto'}),
        '3':node('MOSSOfficialVAELoader', {model_name:$('engine-vae').value, device:'auto'}),
        '4':node('MOSSOfficialTextEncode', {text_encoder:['2',0], positive:task.prompt || '', negative:task.negative || '', max_sequence_length:4096}),
        '5':node('MOSSOfficialSampler', {dit:['1',0], conditioning:['4',0], seed, steps:Number($('steps-num').value), cfg:Number($('cfg-num').value), shift:Number($('moss-shift').value), width:Number($('size-w').value), height:Number($('size-h').value), batch_size:Math.max(1, Number(currentBatch || 1)), uncond_skip_layers:'22', slg_layers:'', slg_scale:0, slg_start:0, slg_stop:1}),
        '6':node('MOSSOfficialVAEDecode', {vae:['3',0], latent:['5',0], tiled:false}),
        '7':node('SaveImage', {images:['6',0], filename_prefix:'void-moss'})
      }};
    }
    const wf = {
      '1': isMoody() || isAnima() || isChroma() ? node('UNETLoader', {unet_name:model, weight_dtype:'default'}) : node('UnetLoaderGGUF', {unet_name:model}),
      '8': node('CLIPLoader', {clip_name:$('engine-clip').value, type:isMoody() ? 'moss_image' : isDesireX() ? 'krea2' : isAnima() ? 'stable_diffusion' : isChroma() ? 'chroma' : 'qwen_image', device:'default'}),
      '9': node('VAELoader', {vae_name:$('engine-vae').value}),
      '2': isDesireX() || isMoody() || isAnima() || isChroma()
        ? node('CLIPTextEncode', {clip:['8',0], text:task.prompt || ''})
        : node('TextEncodeQwenImage21', {clip:['8',0], prompt:task.prompt || '', negative_prompt:task.negative || '', resolution:1024}),
      '4': node(isMoody() ? 'EmptyFlux2LatentImage' : isChroma() ? 'EmptySD3LatentImage' : 'EmptyLatentImage', {width:Number($('size-w').value), height:Number($('size-h').value), batch_size:Math.max(1, Number(task.batch || currentBatch || 1))}),
      '5': node('KSampler', {model:['1',0], positive:['2',0], negative:isDesireX() || isMoody() || isAnima() || isChroma() ? ['3',0] : ['2',1], latent_image:['4',0], seed, steps:Number($('steps-num').value), cfg:Number($('cfg-num').value), sampler_name:samplingValue('sampler-select', 'sampler_name', 'euler'), scheduler:samplingValue('scheduler-select', 'scheduler', 'simple'), denoise:1}),
      '6': node('VAEDecode', {samples:['5',0], vae:['9',0]}),
      '7': node('SaveImage', {images:['6',0], filename_prefix:isMoody() ? 'void-moody' : isDesireX() ? 'void-desirex' : isAnima() ? 'void-anima' : isChroma() ? 'void-chroma' : 'void-qwen'})
    };
    if (isMoody()) wf['3'] = node('CLIPTextEncode', {clip:['8',0], text:task.negative || ''});
    if (isAnima()) wf['3'] = node('CLIPTextEncode', {clip:['8',0], text:task.negative?.trim() || animaNegative});
    if (isChroma()) wf['3'] = node('CLIPTextEncode', {clip:['8',0], text:task.negative?.trim() || chromaNegative});
    if (isAnima()) {
      let previous = ['1', 0];
      animaLoras().forEach((lora, i) => {
        wf['30' + i] = node('LoraLoaderModelOnly', {model:previous, lora_name:lora.name, strength_model:lora.strength});
        previous = ['30' + i, 0];
      });
      wf['5'].inputs.model = previous;
    }
    if (isQwen()) {
      let previous = ['1', 0];
      qwenPicker.list().forEach((lora, i) => {
        wf['50' + i] = node('LoraLoaderModelOnly', {model:previous, lora_name:lora.name, strength_model:lora.strength});
        previous = ['50' + i, 0];
      });
      wf['5'].inputs.model = previous;
    }
    // Image-to-image: encode the uploaded picture with the model's own VAE and let KSampler start from it (denoise < 1).
    if ((isMoody() || isDesireX() || isAnima() || isChroma()) && currentMode === 'img2img') {
      if (!source) throw new Error('請上傳來源圖片。');
      const denoise = Number($('denoise-slider').value);
      if (!(denoise > 0 && denoise <= 1)) throw new Error('改圖強度須為 0～1。');
      const {width, height} = wf['4'].inputs;
      wf['11'] = node('LoadImage', {image:source});
      // Krea 2：保持原圖比例（總像素依畫面尺寸設定），不裁成正方形
      wf['12'] = isDesireX() || isAnima() || isChroma()
        ? node('ImageScaleToTotalPixels', {image:['11',0], upscale_method:'lanczos', megapixels:Math.min(width*height/1e6, 2), resolution_steps:16})
        : node('ImageScale', {image:['11',0], upscale_method:'lanczos', width, height, crop:'center'});
      wf['4'] = node('VAEEncode', {pixels:['12',0], vae:['9',0]});
      wf['5'].inputs.denoise = denoise;
    }
    if (isQwenEdit()) {
      if (!source) throw new Error('請上傳來源圖片。');
      const {width, height} = wf['4'].inputs;
      wf['10'] = node('LoadImage', {image:source});
      // 編碼器會依原圖比例決定輸出尺寸；空白提示詞＝轉成真人照片（跟手機一樣）
      Object.assign(wf['2'].inputs, {prompt:task.prompt?.trim() || qwenRealistic, vae:['9',0], resolution:Math.round(Math.sqrt(width * height) / 32) * 32, 'images.image_1':['10',0]});
      delete wf['4'];
      wf['5'].inputs.latent_image = ['2',2];
    }
    if (isDesireX()) wf['3'] = task.negative?.trim()
      ? node('CLIPTextEncode', {clip:['8',0], text:task.negative})
      : node('ConditioningZeroOut', {conditioning:['2',0]});
    return {wf, saveNodeId:'7'};
  }
  // Anima Turbo 要 CFG 1、8～12 步；選到 Turbo 自動套，換回一般 Anima 時改回 30 步、CFG 4.5、er_sde
  $('model-select')?.addEventListener('change', () => {
    if (isKlein()) {
      const steps = kleinSafetensors() ? 24 : 8;
      if (Number($('steps-num').value) !== steps) { apply({'steps-num':steps}); setStatus(steps === 24 ? 'Klein True：已改成 24 步、CFG 1' : 'Klein GGUF：已改回 8 步', 'ok'); }
      if (info) updateStatus();
      return;
    }
    if (!isAnima()) return;
    const turbo = /turbo/i.test($('model-select').value);
    const wasTurbo = Number($('cfg-num').value) <= 1;
    if (turbo === wasTurbo) return;
    apply(turbo ? {'steps-num':10, 'cfg-num':1, 'sampler-select':'euler'} : {'steps-num':30, 'cfg-num':4.5, 'sampler-select':'er_sde'});
    setStatus(turbo ? 'Anima Turbo：已改成 10 步、CFG 1、euler' : 'Anima：已改回 30 步、CFG 4.5、er_sde', 'ok');
  });
  const restore = restoreFromMeta;
  restoreFromMeta = function(meta) {
    if (isGenerating) return [];
    const target = /flux-?2-klein-9b/i.test(meta?.model || '') ? 'klein' : (meta?.engine === 'moss' ? 'sd' : meta?.engine) || (/moss-image/i.test(meta?.model || '') ? 'sd' : /qwen.*2[._-]1/i.test(meta?.model || '') ? 'qwen' : 'sd');
    if (target !== engine) {
      switchEngine(target).then(() => restoreFromMeta(meta));
      return ['ENGINE'];
    }
    if (meta?.qwenClip || meta?.mossClip || meta?.desireClip || meta?.moodyClip || meta?.animaClip || meta?.chromaClip) $('engine-clip').value = meta.chromaClip || meta.animaClip || meta.moodyClip || meta.desireClip || meta.mossClip || meta.qwenClip;
    if (meta?.qwenVae || meta?.mossVae || meta?.desireVae || meta?.moodyVae || meta?.animaVae || meta?.chromaVae) $('engine-vae').value = meta.chromaVae || meta.animaVae || meta.moodyVae || meta.desireVae || meta.mossVae || meta.qwenVae;
    if (meta?.mossShift !== undefined) $('moss-shift').value = meta.mossShift;
    if ((isAnima() || isQwen()) && Array.isArray(meta?.loras)) (isAnima() ? animaPicker : qwenPicker).set(meta.loras);
    if (isKlein() && (meta?.kleinLoras || meta?.kleinStrength !== undefined)) kleinPicker.set(meta.kleinLoras || [{name:kleinLora, strength:meta.kleinStrength}]);
    if (meta?.batch && !isKlein()) setBatch(meta.batch, null);
    if (meta?.scheduler && !isMoss() && !isKlein() &&
        [...$('scheduler-select').options].some(option => option.value === meta.scheduler)) {
      $('scheduler-select').value = meta.scheduler;
    }
    if (meta?.width && meta?.height) { $('size-w').value = meta.width; $('size-h').value = meta.height; currentW = meta.width; currentH = meta.height; }
    const applied = restore(isActive() ? {...meta, loras:undefined, sampler:isMoss() ? undefined : meta?.sampler} : meta);
    if (isActive()) remember();
    return applied;
  };
  window.addEventListener('beforeunload', remember);
  const busyObserver = new MutationObserver(() => {
    for (const id of ['engine-select', 'model-select', 'engine-clip', 'engine-vae', 'moss-shift']) $(id).disabled = isGenerating;
  });
  busyObserver.observe(document.body, {attributes:true, attributeFilter:['data-void-gen-state']});
  setTimeout(() => switchEngine(localStorage.getItem(key) || 'sd', true), 0);
  function captureMeta(workflow, task) {
    if (isKlein()) {
      const {width,height,steps} = workflow['19'].inputs;
      return {engine, width, height, steps, batch:1, sampler:workflow['18'].inputs.sampler_name, scheduler:'Flux2Scheduler', cfg:workflow['17'].inputs.cfg, prompt:workflow['11'].inputs.text, negative:workflow['12'].inputs.text, kleinStrength:workflow['15']?.inputs.strength_model,
        kleinLoras:Object.values(workflow).filter(n => n.class_type === 'LoraLoaderModelOnly').map(n => ({name:n.inputs.lora_name, strength:n.inputs.strength_model}))};
    }
    if (isZImage()) {
      const {width, height} = (workflow['12'] || workflow['4']).inputs;
      const {steps, cfg, sampler_name, scheduler} = workflow['5'].inputs;
      return {engine, prompt:task.prompt, negative:'', width, height, steps, cfg, sampler:sampler_name, scheduler, batch:1,
        zImageClip:workflow['8'].inputs.clip_name, zImageVae:workflow['9'].inputs.vae_name};
    }
    const sample = workflow['5'].inputs;
    // A Moody image-to-image graph has no EmptyFlux2LatentImage: the size lives on its ImageScale node.
    const size = isMoss() ? sample : (((isDesireX() || isAnima() || isChroma()) && workflow['12']) || !workflow['4']) ? {width:Number($('size-w').value), height:Number($('size-h').value)} : (isMoody() && workflow['12'] ? workflow['12'] : workflow['4']).inputs;
    return {engine, prompt:task.prompt, negative:task.negative, width:size.width, height:size.height,
      steps:sample.steps, cfg:sample.cfg, loras:isAnima() || isQwen() ? Object.values(workflow).filter(n => n.class_type === 'LoraLoaderModelOnly').map(n => ({name:n.inputs.lora_name, strength:n.inputs.strength_model})) : [], batch:sample.batch_size || size.batch_size || 1,
      ...(isMoss()
        ? {mossClip:workflow['2'].inputs.model_name, mossVae:workflow['3'].inputs.model_name, mossShift:sample.shift, sampler:'MOSS Euler', scheduler:'MOSS official'}
        : {[isMoody() ? 'moodyClip' : isDesireX() ? 'desireClip' : isAnima() ? 'animaClip' : isChroma() ? 'chromaClip' : 'qwenClip']:workflow['8'].inputs.clip_name,
          [isMoody() ? 'moodyVae' : isDesireX() ? 'desireVae' : isAnima() ? 'animaVae' : isChroma() ? 'chromaVae' : 'qwenVae']:workflow['9'].inputs.vae_name, sampler:sample.sampler_name, scheduler:sample.scheduler})};
  }
  return {adaptTask, isActive, supportsImageEdit, modeChanged:() => {kleinPicker.box.hidden = !isKleinEdit(); if ((isKlein() || isZImage() || isMoody() || isDesireX() || isAnima() || isQwen() || isChroma()) && info) updateStatus();}, switchEngine, loadModels, validate, buildWorkflow, missingComponents, captureMeta, getEngine:() => engine};
})();
