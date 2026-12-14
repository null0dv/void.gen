(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const danceLink=$('anima-dance-link');
  if(danceLink&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)) danceLink.href='http://127.0.0.1:8098/#dance';
  const terminal=new Set(['done','error','cancelled']);
  const titles={zimage:'Z-Image-Turbo',wan:'Wan 2.2',tela:'Tela H3',qwen:'Qwen',sd:'SD / SDXL',moss:'MOSS',moody:'Moody Moss Mix',klein:'Klein 9B',chroma:'Chroma1-HD',wd14:'WD14',wdv3:'WD Tagger v3（ViT）',camie:'Camie Tagger v2',florence:'Florence-2'};
  const states={queued:'等待執行',submitting:'正在提交',running:'執行中',done:'已完成',error:'失敗',cancelled:'已取消'};
  const jobPhases={saving:'正在存檔',preparing:'載入模型／準備素材',generating:'生成中'};
  const defaults={zimage:{width:512,height:768,steps:8,cfg:1},qwen:{width:1024,height:1024,steps:25,cfg:1,sampler:'euler',scheduler:'simple'},sd:{width:1024,height:1024,steps:20,cfg:7,sampler:'euler_ancestral',scheduler:'karras'},moody:{width:1024,height:1024,steps:25,cfg:3,sampler:'euler',scheduler:'simple'},moss:{width:512,height:512,steps:8,cfg:3,shift:5},klein:{width:512,height:512,steps:8,cfg:1},anima:{width:1024,height:1024,steps:30,cfg:4.5,sampler:'er_sde',scheduler:'simple'},desirex:{width:1024,height:1024,steps:8,cfg:1,sampler:'euler',scheduler:'simple'},chroma:{width:832,height:1216,steps:26,cfg:4,sampler:'euler',scheduler:'beta'}};
  let editStudio=null;
  let engine='qwen',catalog=null,online=false,status={},jobs=[],selectedImage=null,images=[],offset=0,favorites=false,refreshing=false,toastTimer,uploading=false;
  let promptEditMode='redraw', editSourceMeta=null, promptEditPlan=null;
  let generationMode='txt2img', editUpload='', editUploading=false, generationSubmitting=false;
  let motionSource=null, motionBusy=false, imageOpenVersion=0;
  const load=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}};
  let preferences=load('void-pocket-generate',{}),uploadId=localStorage.getItem('void-pocket-upload')||'',lastRec=localStorage.getItem('void-pocket-caption')||'';
  const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4500);}
  async function api(path,options={}) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
    try {const response=await fetch(path,{...options,signal:controller.signal});const text=await response.text();let data;try{data=text?JSON.parse(text):{};}catch{throw new Error(response.status===403?'請以你的 Tailscale 帳號連線':'服務回應異常，請重試');}if(!response.ok)throw new Error(data.error||`連線失敗（${response.status}）`);return data;}
    finally{clearTimeout(timer);}
  }
  const send=(path,data,method='POST')=>api(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  function tab(name){if(name!=='image-dialog')++imageOpenVersion;if(!['generate','quickedit','motion','recognize','gallery','jobs','rng','image-dialog','video-dialog','settings-dialog'].includes(name))name='generate';if(document.body.dataset.tab==='video-dialog'&&name!=='video-dialog')$('motion-player').pause();if(name!=='gallery'){galleryRole='';resetTrashSelection();$('gallery-pick-context').hidden=true;}document.body.dataset.tab=name;document.querySelectorAll('.page').forEach(page=>page.classList.toggle('active',page.id===name));document.querySelectorAll('nav button').forEach(button=>{button.classList.toggle('active',button.dataset.tab===name);button.setAttribute('aria-current',button.dataset.tab===name?'page':'false');});if(!name.endsWith('-dialog'))localStorage.setItem('void-pocket-tab',name);if(name==='rng')void loadRng();if(name==='roleplay'&&!rpBusy)void refreshRoleplay();window.scrollTo({top:0});if(name==='gallery')loadGallery().catch(error=>toast(error.message));}
  function options(id,values,preferred,empty=false){const select=$(id);select.replaceChildren(...(empty?[new Option('不使用','')]:[]),...values.map(value=>new Option(value,value)));if([...select.options].some(option=>option.value===preferred))select.value=preferred;}
  const fields=['model','prompt','negative','steps','cfg','width','height','seed','sampler','scheduler','shift','lora','lora-strength','count'];
  /* 多個 LoRA：第一個沿用 gen-lora，其餘最多 5 個放在 #extra-loras；送出時合成 loras 清單（後端最多 6 個依序疊加）。 */
  const maxLoras=6;const loraLimit=()=>maxLoras;const loraChoices=()=>engine==='anima'?(catalog?.animaLoras||[]):(catalog?.loras||[]).filter(name=>!(catalog?.animaLoras||[]).includes(name));const loraNumber=value=>{const n=parseFloat(value);return Number.isFinite(n)?n:.8;};
  function loraRow(name='',strength=.8){const row=document.createElement('div');row.className='lora-row';const select=document.createElement('select');select.setAttribute('aria-label','LoRA');select.add(new Option('不使用',''));const installed=loraChoices();for(const lora of installed)select.add(new Option(lora,lora));if(name&&!installed.includes(name))select.add(new Option(name+'（未安裝）',name));select.value=name;const input=document.createElement('input');input.type='number';input.min='-2';input.max='2';input.step='0.1';input.value=String(strength);input.setAttribute('aria-label','LoRA 強度');const remove=document.createElement('button');remove.type='button';remove.textContent='✕';remove.setAttribute('aria-label','移除這個 LoRA');remove.onclick=()=>{row.remove();updateLoraAdd();};row.append(select,input,remove);return row;}
  function updateLoraAdd(){$('lora-add').hidden=$('extra-loras').children.length>=loraLimit()-1;}
  // 記住的 LoRA 如果已刪除、或不能用在目前引擎（例如 Anima LoRA 套 SDXL），載入時直接拿掉並提示，不讓它擋住生成
  function setExtraLoras(list){const installed=catalog?new Set(loraChoices()):null;const dropped=installed?(list||[]).filter(item=>item?.name&&!installed.has(item.name)).map(item=>item.name):[];const keep=(list||[]).filter(item=>!installed||!item?.name||installed.has(item.name));$('extra-loras').replaceChildren(...keep.slice(0,loraLimit()-1).map(item=>loraRow(item.name,item.strength??.8)));updateLoraAdd();if(dropped.length)toast('已移除不存在或不適用的 LoRA：'+dropped.join('、'));}
  function collectLoras(){const installed=new Set(loraChoices());const list=[];if($('gen-lora').value&&installed.has($('gen-lora').value))list.push({name:$('gen-lora').value,strength:loraNumber($('gen-lora-strength').value)});for(const row of $('extra-loras').children){const name=row.querySelector('select').value;if(name&&installed.has(name))list.push({name,strength:loraNumber(row.querySelector('input').value)});}return list;}
  const bindLoraAdd=()=>{$('lora-add').onclick=()=>{if($('extra-loras').children.length<loraLimit()-1)$('extra-loras').append(loraRow());updateLoraAdd();};};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindLoraAdd);else bindLoraAdd();
  const supportsEdit=candidate=>continuous()?['klein','sd'].includes(candidate):['sd','klein','zimage','qwen','moody','anima','desirex','chroma'].includes(candidate);
  const currentModels=()=>generationMode==='img2img'&&engine==='sd'?(continuous()?editStudio?.cap?.models||[]:catalog?.sdEditModels||[]):catalog?.models[engine]||[];
  function formData(mode=generationMode){const data={engine,mode};if(mode==='img2img'){data.upload=editUpload;if(engine==='klein')data.kleinStrength=$('gen-klein-strength').value;else data.denoise=$('gen-denoise').value;if(continuous()){editGroup=editGroup||crypto.randomUUID();Object.assign(data,{continuous:engine==='klein'&&continuous(),referenceUpload:referenceUpload!==editUpload?referenceUpload:'',anchorUpload:referenceUpload||editUpload,editGroup,parent:editParent});}}for(const field of fields)data[field==='lora-strength'?'loraStrength':field]=$('gen-'+field).value;data.loras=collectLoras();return data;}
  function saveForm(){if(!catalog)return;preferences[engine]=formData();localStorage.setItem('void-pocket-generate',JSON.stringify(preferences));localStorage.setItem('void-pocket-gen-engine',engine);}
  function sizeLabel(){const width=Number($('gen-width').value),height=Number($('gen-height').value);$('size-label').textContent=`${width} × ${height}`;document.querySelectorAll('[data-ratio]').forEach(button=>button.classList.toggle('selected',button.dataset.ratio===(width===height?'square':width<height?'portrait':'landscape')));}
  function animaTurboSync(){if(engine!=='anima')return;const turbo=/turbo/i.test($('gen-model').value),wasTurbo=Number($('gen-cfg').value)<=1;if(turbo===wasTurbo)return;const v=turbo?{steps:10,cfg:1,sampler:'euler'}:{steps:30,cfg:4.5,sampler:'er_sde'};$('gen-steps').value=v.steps;$('gen-cfg').value=v.cfg;if([...$('gen-sampler').options].some(o=>o.value===v.sampler))$('gen-sampler').value=v.sampler;syncNegative();toast(turbo?'Anima Turbo：已改成 10 步、CFG 1、euler':'Anima：已改回 30 步、CFG 4.5、er_sde');}
  // Klein：safetensors 微調版（True V3）建議 24 步，官方 GGUF 8 步；切換模型時自動改步數
  function kleinStepsSync(){if(engine!=='klein')return;const steps=/\.safetensors$/i.test($('gen-model').value)?24:8;if(Number($('gen-steps').value)===steps)return;$('gen-steps').value=steps;saveForm();toast(steps===24?'Klein True：已改成 24 步、CFG 1':'Klein GGUF：已改回 8 步');}
  document.addEventListener('change',event=>{if(event.target?.id==='gen-model'){animaTurboSync();kleinStepsSync();}});
  function chooseEngine(next,remember=true){if(!defaults[next]||(generationMode==='img2img'&&!supportsEdit(next)))return;if(remember)saveForm();engine=next;const values={...defaults[engine],seed:-1,count:1,...preferences[engine]};document.querySelectorAll('[data-engine]').forEach(button=>button.classList.toggle('selected',button.dataset.engine===engine));if(catalog){options('gen-model',currentModels(),values.model||(engine==='qwen'?'qwen-image-2.1-UC-Q4_K_M.gguf':engine==='moss'?'moss-image-sft-bf16.safetensors':''));options('gen-sampler',catalog.samplers,values.sampler);options('gen-scheduler',catalog.schedulers,values.scheduler);options('gen-lora',loraChoices(),values.lora,true);setExtraLoras((values.loras||[]).filter((item,index)=>!(index===0&&item.name===values.lora)));}for(const field of fields){if(['model','sampler','scheduler','lora'].includes(field))continue;const value=values[field==='lora-strength'?'loraStrength':field];if(value!==undefined)$('gen-'+field).value=value;}$('gen-width').step=$('gen-height').step=['moss','klein','moody','anima','desirex','chroma'].includes(engine)?'16':'32';$('gen-negative-options').hidden=engine==='zimage';$('gen-sampling-values').hidden=engine==='zimage';$('gen-count').closest('.inline').hidden=engine==='zimage';$('native-sampler').hidden=['moss','klein','zimage'].includes(engine);$('moss-options').hidden=engine!=='moss';$('lora-options').hidden=!['sd','anima'].includes(engine);for(const id of ['native-sampler','moss-options','lora-options'])$(id).querySelectorAll('input,select').forEach(input=>input.disabled=$(id).hidden);$('gen-hint').textContent=engine==='zimage'?(catalog?.models?.zimage?.length?'單張文生圖 · 8 步':'電腦端尚未偵測到完整的 Z-Image-Turbo 權重或節點。'):engine==='anima'?'Anima · 用 Danbooru 標籤，開頭加 masterpiece, best quality, score_7。選 Turbo 模型會自動改 10 步、CFG 1；LoRA 只列 Anima 專用的。':engine==='desirex'?'Krea 2 Turbo · 8 步、CFG 1，第一次載入較久。':engine==='chroma'?'Chroma1-HD · 英文自然語句效果最好，26 步、CFG 4、beta；負向提示詞有效，留空會用預設。':engine==='klein'?'Klein 9B · GGUF 8 步；選 True V3（safetensors）會自動改 24 步。':engine==='moody'?'Moody Moss Mix V4.1 · 1024 × 1024、25 步、CFG 3。':engine==='moss'?'MOSS 預設使用已跑通的 512 × 512、8 步。文字編碼較吃記憶體。':'任務交給電腦執行，圖片保存在電腦；多張會依序處理。';if(['sd','zimage','moody','anima','desirex','chroma'].includes(engine))$('gen-denoise').value=values.denoise??({zimage:.35,anima:.5,desirex:.4}[engine]??.55);sizeLabel();localStorage.setItem('void-pocket-gen-engine',engine);syncContinuous();syncNegative();}
  function applyProfiles(){const profiles=catalog?.profiles;if(!profiles?.engines)return;const keep=['width','height','steps','cfg','sampler','scheduler','shift'];let stale=false;try{stale=localStorage.getItem('void-pocket-profile-v')!==String(profiles.version);}catch{}for(const [name,profile] of Object.entries(profiles.engines)){if(!defaults[name])continue;for(const key of keep)if(profile[key]!==undefined)defaults[name][key]=profile[key];if(stale&&preferences[name])for(const key of keep)delete preferences[name][key];}if(stale){try{localStorage.setItem('void-pocket-profile-v',String(profiles.version));localStorage.setItem('void-pocket-generate',JSON.stringify(preferences));}catch{}}document.querySelectorAll('[data-engine]').forEach(button=>{const off=profiles.engines[button.dataset.engine]?.enabled===false;button.hidden=off;button.style.display=off?'none':'';});if(profiles.engines[engine]?.enabled===false)engine=Object.keys(profiles.engines).find(name=>profiles.engines[name].enabled!==false&&defaults[name]&&(catalog.models[name]||[]).length)||'qwen';const adapt=$('gen-adapt');if(adapt){try{adapt.checked=localStorage.getItem('void-pocket-adapt')!=='0';}catch{}adapt.addEventListener('change',()=>{try{localStorage.setItem('void-pocket-adapt',adapt.checked?'1':'0');}catch{}});}}
  const isDFormat=text=>VoidPFormat.isDescribed(text);
  async function maybeAdapt(form){if(isDFormat(form.prompt)||!$('gen-adapt')?.checked||form.mode!=='txt2img'||catalog?.profiles?.engines?.[form.engine]?.style!=='natural'||!String(form.prompt||'').trim())return form;toast('正在把提示詞轉成自然語句…');try{const result=await send('/api/prompt-adapt',{prompt:form.prompt,engine:form.engine});if(result.adapted){form.promptOriginal=form.prompt;form.prompt=result.prompt;}else if(result.reason==='busy')toast('顯卡忙碌，這次直接用原提示詞');else if(result.reason==='ollama-unavailable')toast('提示詞轉換器沒回應，改用原提示詞');}catch(error){toast('提示詞轉換失敗，改用原提示詞');}return form;}
  function syncNegative(){const off=['zimage','klein','qwen'].includes(engine)&&!(Number($('gen-cfg').value)>1);$('gen-negative-options').hidden=off;}
  function ratio(name){const sizes=catalog?.profiles?.engines?.[engine]?.sizes||(['moss','klein','zimage'].includes(engine)?{square:[512,512],portrait:[512,768],landscape:[768,512]}:{square:[1024,1024],portrait:[832,1216],landscape:[1216,832]});[$('gen-width').value,$('gen-height').value]=sizes[name];sizeLabel();saveForm();}
  function setGenerationMode(mode){
    const edit=mode==='img2img';
    if(generationMode!==mode)saveForm();
    generationMode=mode;
    $('mode-text').setAttribute('aria-pressed',String(!edit));
    $('mode-image').setAttribute('aria-pressed',String(edit));
    $('gen-source-settings').hidden=!edit;
    if(edit&&!supportsEdit(engine))chooseEngine(continuous()?'klein':catalog?.sdEdit?'sd':'klein',false);
    else chooseEngine(engine,false);
    syncContinuous();
  }
  function uploadEditSource(){
    const input=$('gen-source');
    void selectEditImage('main',input.files[0]);
    input.value='';
  }
  /* 轉影片引擎：TELA（預設，有聲音）或 Wan 2.2（本機 ComfyUI，無聲）；Wan 沒就緒就停用 */
  function motionEngine(){return $('motion-engine')?.value==='wan'?'wan':'tela';}
  function motionEngineReady(engine=motionEngine()){return engine==='wan'?!!catalog?.motionWan:!!catalog?.motion;}
  function syncMotionEngine(){const select=$('motion-engine');if(!select)return;const wanOption=select.querySelector('option[value=wan]');const wanReady=!!catalog?.motionWan;wanOption.disabled=!wanReady;wanOption.textContent=wanReady?'Wan 2.2（無聲，本機 ComfyUI）':'Wan 2.2（Wan 模型未就緒）';if(!wanReady&&select.value==='wan')select.value='tela';$('motion-engine-note').hidden=wanReady||!catalog;const wan=select.value==='wan';$('motion-edge').hidden=wan;$('motion-edge-label').hidden=wan;}
  function updateButtons(){syncMotionEngine();$('motion-submit').disabled=!online||!motionEngineReady()||!motionSource||motionBusy;const active=jobs.find(job=>job.id===lastRec&&!terminal.has(job.state));const edit=generationMode==='img2img';$('generate-submit').disabled=!online||!currentModels().length||generationSubmitting||(edit&&(!(engine==='sd'?(continuous()?editStudio?.cap?.ready:catalog?.sdEdit):continuous()?catalog?.kleinContinuous:engine==='zimage'?catalog?.zimageEdit:catalog?.kleinEdit)||!editUpload||editUploading));$('generate-submit').textContent=editUploading?'正在上傳…':generationSubmitting?(promptEditActive()&&!promptEditPlan?'本機 AI 比對中…':'正在送出…'):promptEditActive()?(promptEditPlan?'確認生成（同種子重畫）↗':'分析要改的字 ↗'):edit?'開始圖生圖 ↗':'開始生成 ↗';$('recognize-submit').disabled=!online||uploading||!uploadId||!!active||!catalog?.recognition?.[$('rec-engine').value];$('recognize-submit').textContent=uploading?'正在上傳…':active?'電腦辨識中 · 可至任務取消':'辨識提示詞 ↗';}
  function syncRecognitionOptions(){for(const option of $('rec-engine').options)option.disabled=!catalog?.recognition?.[option.value];updateButtons();}
  function recSettings(){const selected=$('rec-engine').value;$('rec-qwen').hidden=selected!=='qwen';$('rec-wd14').hidden=!['wd14','wdv3'].includes(selected);$('rec-camie').hidden=selected!=='camie';$('rec-florence').hidden=selected!=='florence';localStorage.setItem('void-pocket-recognition',JSON.stringify({engine:selected,style:$('rec-style').value,detail:$('rec-detail').value,instruction:$('rec-instruction').value}));updateButtons();}
  async function submitGeneration(event,stay=false){event?.preventDefault?.();if($('generate-submit').disabled)return;if(promptEditActive()){await submitPromptEdit();return;}saveForm();generationSubmitting=true;updateButtons();try{let form=formData();form=await editStudio.prepare(form);if(maskPainted&&!$('gen-mask-panel').hidden&&(form.continuous||['sd','anima'].includes(form.engine)))form.maskUpload=await uploadMask();await maybeAdapt(form);const data=await send('/api/jobs',{kind:'generate',...form});toast(`已提交 ${data.ids.length} 個任務，電腦會繼續執行`);if(form.imageEdit){editStudio.submitted(data.ids);editStudio.persist();}else if(!stay)tab('jobs');await refresh();return true;}catch(error){toast(error.message);}finally{generationSubmitting=false;updateButtons();}}
  async function uploadPhoto(file){if(!file||uploading)return;uploading=true;uploadId='';localStorage.removeItem('void-pocket-upload');$('rec-preview').src=URL.createObjectURL(file);$('rec-preview').hidden=false;updateButtons();const body=new FormData();body.append('image',file,file.name||'clipboard.png');try{const result=await api('/api/upload',{method:'POST',body});uploadId=result.id;localStorage.setItem('void-pocket-upload',uploadId);const old=$('rec-preview').src;$('rec-preview').src=result.url;if(old.startsWith('blob:'))URL.revokeObjectURL(old);toast('圖片已存到電腦，可開始辨識');}catch(error){toast(error.message);}finally{uploading=false;updateButtons();}}
  async function submitRecognition(){
    if($('recognize-submit').disabled)return;
    const selected=$('rec-engine').value;
    const threshold=$(selected==='camie'?'rec-camie-threshold':'rec-threshold');
    if(selected==='camie'&&!threshold.reportValidity())return;
    try{
      const result=await send('/api/jobs',{kind:'caption',engine:selected,upload:uploadId,style:$('rec-style').value,instruction:$('rec-instruction').value,detail:$('rec-detail').value,threshold:threshold.value,character_threshold:$('rec-character').value});
      lastRec=result.ids[0];localStorage.setItem('void-pocket-caption',lastRec);$('rec-result').hidden=true;
      toast('已提交辨識，切換 App 後也可回來查看');await refresh();
    }catch(error){toast(error.message);}
  }
  function renderJobs(){const active=jobs.filter(job=>!terminal.has(job.state));$('jobs-count').textContent=`${active.length} 個執行中`;$('job-badge').hidden=!active.length;$('jobs-empty').hidden=!!jobs.length;const signature=JSON.stringify(jobs.map(job=>[job.id,job.state,job.updated,job.progress]));if($('jobs-list').dataset.signature!==signature){$('jobs-list').dataset.signature=signature;$('jobs-list').innerHTML=jobs.map(job=>{const pct=job.progress?.max?Math.min(100,job.progress.value/job.progress.max*100):0;return `<article class="job-card"><div class="job-head"><strong>${job.kind==='caption'?'圖片辨識':job.kind==='motion'?(job.request.storyPart?`劇情第 ${job.request.storyPart} 段`:'影片生成'):'圖片生成'} · ${esc(titles[job.engine])}</strong><span class="job-state ${job.state==='error'?'error':''}">${esc((job.state==='running'&&(job.progress?.stage||jobPhases[job.progress?.phase]))||states[job.state]||job.state)}</span></div><p class="excerpt">${esc(job.kind==='caption'?'照片與指令已交給電腦':job.request.prompt)}</p>${!terminal.has(job.state)?`<div class="progress"><span style="width:${pct}%"></span></div>`:''}${job.error?`<p class="error-message">${esc(job.error)}</p>`:''}<small>${new Date(job.created*1000).toLocaleString('zh-TW')}${job.result?.seconds?` · ${job.result.seconds} 秒`:''}${job.progress?.max&&!terminal.has(job.state)?` · ${job.progress.value}/${job.progress.max}`:''}</small><div class="job-actions">${!terminal.has(job.state)?`<button data-job-cancel="${job.id}">取消工作</button>`:`${job.state==='done'?`<button data-job-open="${job.id}">${job.kind==='caption'?'查看文字':job.kind==='motion'?'播放影片':'查看圖片'}</button>${job.kind==='motion'&&job.result?.frame?`<button data-job-story="${job.result.frame}">延續下一段 ▶</button>`:''}${job.kind==='motion'&&job.state==='done'&&job.request.storyPart>=2?`<button data-job-join="${job.id}">串成長片</button>`:''}`:''}<button data-job-retry="${job.id}">再次執行</button>`}</div></article>`;}).join('');}
    const rec=jobs.find(job=>job.id===lastRec);if(rec?.state==='done'&&$('rec-result').dataset.job!==rec.id){$('rec-text').value=rec.result.text||'';$('rec-result-engine').textContent=`${titles[rec.engine]}${rec.result.seconds?' · '+rec.result.seconds+' 秒':''}`;resetCaptionFormat();$('rec-result').hidden=false;$('rec-result').dataset.job=rec.id;}updateButtons();}
  async function refresh(){if(refreshing)return;refreshing=true;try{const [nextStatus,result]=await Promise.all([api('/api/status'),api('/api/jobs')]);status=nextStatus;online=!!status.online;jobs=result.jobs;if(!lastRec){lastRec=jobs.find(job=>job.kind==='caption')?.id||'';if(lastRec)localStorage.setItem('void-pocket-caption',lastRec);}if(!catalog&&online){catalog=await api('/api/catalog');applyProfiles();chooseEngine(engine,false);syncRecognitionOptions();}$('connection').className='connection '+(online?'online':'offline');$('connection').querySelector('span').textContent=online?(jobs.some(job=>!terminal.has(job.state))?'電腦執行中':'電腦已連線'):'ComfyUI 離線';$('device-name').textContent=status.device||'電腦上的 ComfyUI 尚未啟動';$('remote-info').textContent=status.remoteUrl||'私人網址尚未設定，請在電腦完成 Tailscale 登入及連線設定。';$('keep-awake').checked=!!status.keepAwake;renderJobs();void editStudio?.updateJobs(jobs);}catch(error){online=false;$('connection').className='connection offline';$('connection').querySelector('span').textContent='電腦未連線';updateButtons();}finally{refreshing=false;}}
  // 作品篩選（找早期作品）：月份／資料夾／引擎／星等／提示詞／最舊排序，跟電腦版作品庫相同
  const galleryFilterFields=[['order','gf-order'],['month','gf-month'],['folder','gf-folder'],['engine','gf-engine'],['rating','gf-rating'],['prompt','gf-prompt']];
  function fillGalleryFacets(facets){for(const [id,list] of [['gf-month',facets.months],['gf-folder',facets.folders],['gf-engine',facets.engines]]){const select=$(id);if(!select||!Array.isArray(list))continue;const previous=select.value,first=select.options[0];select.replaceChildren(first,...list.filter(item=>item.value).map(item=>new Option(`${item.value}（${item.count}）`,item.value)));select.value=list.some(item=>item.value===previous)?previous:'';}syncGalleryFilterBadge();}
  function syncGalleryFilterBadge(){const active=galleryFilterFields.filter(([,id])=>$(id)?.value).length;const summary=$('gallery-filters')?.querySelector('summary');if(summary)summary.textContent=active?`篩選・找早期作品（${active} 項）`:'篩選・找早期作品';}
  function bindGalleryFilters(){const box=$('gallery-filters');if(!box)return;box.addEventListener('change',event=>{if(event.target.tagName!=='SELECT')return;syncGalleryFilterBadge();loadGallery().catch(error=>toast(error.message));});$('gf-reset').onclick=()=>{for(const [,id] of galleryFilterFields)$(id).value='';syncGalleryFilterBadge();loadGallery().catch(error=>toast(error.message));};}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bindGalleryFilters);else bindGalleryFilters();
  async function loadGallery(more=false){try{if(!more){offset=0;images=[];}$('gallery-more').disabled=true;const query=new URLSearchParams({offset:String(offset),search:$('gallery-search').value,favorite:favorites?'1':'0',album:$('gallery-album').value});for(const [key,id] of galleryFilterFields){const value=$(id)?.value;if(value)query.set(key,value);}if(!more)query.set('facets','1');const result=await api('/api/gallery?'+query);if(result.facets)fillGalleryFacets(result.facets);images.push(...result.images);offset=images.length;$('gallery-grid').innerHTML=images.map(image=>`<button class="gallery-tile" data-image="${image.id}" aria-label="查看 ${esc(image.name)}"><img loading="lazy" src="${image.thumb}" alt="${esc(image.meta.prompt?.slice(0,100)||image.name)}">${galleryRole?'':`<span class="story-go" data-story="${image.id}" role="button" aria-label="用這張圖延續劇情">▶ 延續</span>`}<p>${image.shared?'主人 · ':''}${image.favorite?'♥ ':''}${esc(titles[image.meta.engine]||image.meta.model||image.name)}</p></button>`).join('');$('gallery-count').textContent=`${result.total} 張圖片 · 原圖儲存在電腦`;$('gallery-empty').hidden=result.total>0;$('gallery-more').hidden=offset>=result.total;if(result.albums){const previous=$('gallery-album').value;options('gallery-album',result.albums,previous,true);$('gallery-album').options[0].text='全部相簿';$('gallery-album').hidden=!result.albums.length;}renderTrashSelection();}finally{$('gallery-more').disabled=false;}}
  async function openImage(id){const version=++imageOpenVersion;let image=images.find(item=>item.id===id);if(!image){image=await api('/api/gallery/'+encodeURIComponent(id));if(!image){tab('gallery');toast('請在圖庫查看最新圖片');return;}}if(version!==imageOpenVersion)return;if(galleryRole){const role=galleryRole;if(role==='motion'){setMotionSource({gallery:image.id},image.url);tab('motion');}else if(role==='recognize'){await recognizeGalleryImage(image);}else if(role==='quickedit'){window.VoidQuickEdit?.useGallery(image);tab('quickedit');}else await selectEditImage(role,null,image);return;}selectedImage=image;{const pe=$('image-prompt-edit');if(pe){const m=image.meta||{};pe.hidden=!(m.engine==='sd'&&String(m.prompt||'').trim()&&Number.isFinite(Number(m.seed))&&m.mode!=='img2img');}}showStars(image.meta.rating||0);$('image-tags').value=(image.meta.tags||[]).join(', ');$('image-albums').value=(image.meta.albums||[]).join(', ');$('image-full').removeAttribute('src');$('image-full').src=image.url;$('image-title').textContent=image.name;$('image-prompt').textContent=image.meta.prompt||'這張圖片沒有提示詞記錄';$('image-meta').textContent=[titles[image.meta.engine]||image.meta.model,`${image.meta.width} × ${image.meta.height}`,image.meta.steps?`${image.meta.steps} steps`:'',image.meta.seed!==undefined?`seed ${image.meta.seed}`:''].filter(Boolean).join(' · ');$('image-favorite').textContent=image.favorite?'♥ 已收藏':'♡ 收藏';/* 訪客混用圖庫裡主人的圖：只能看、下載、複製 Prompt、套用參數 */for(const control of ['image-favorite','image-save-meta','image-trash','image-tags','image-albums']){if($(control))$(control).disabled=!!image.shared;}for(const star of starButtons)star.disabled=!!image.shared;if(image.shared)$('image-title').textContent='主人的圖 · '+image.name;$('image-download').href=image.url+(image.url.includes('?')?'&':'?')+'download=1';$('image-download').download=image.name;tab('image-dialog');void showVersions(image).catch(error=>toast(error.message));}
  async function favoriteImage(){if(!selectedImage)return;const favorite=!selectedImage.favorite;await send('/api/gallery/'+selectedImage.id,{favorite},'PATCH');selectedImage.favorite=favorite?1:0;$('image-favorite').textContent=favorite?'♥ 已收藏':'♡ 收藏';if(document.body.dataset.tab==='gallery')await loadGallery();}
  function reuseImage(){const meta=selectedImage.meta;if(!catalog?.models[meta.engine]?.length){toast('無法辨識這張圖片使用的引擎');return;}const missing=[meta.model&&!catalog.models[meta.engine].includes(meta.model)?'模型 '+meta.model:'',...(meta.loras||[]).filter(lora=>!catalog.loras.includes(lora.name)).map(lora=>'LoRA '+lora.name),meta.sampler&&!catalog.samplers.includes(meta.sampler)?'採樣器 '+meta.sampler:'',meta.scheduler&&meta.scheduler!=='Flux2Scheduler'&&!catalog.schedulers.includes(meta.scheduler)?'排程器 '+meta.scheduler:''];const multiple=['sd','qwen'].includes(meta.engine)?32:16;if([meta.width,meta.height].some(n=>n&&(n<256||n>2048||n%multiple)))missing.push('解析度');if(missing.some(Boolean)){toast('配方有無法使用的設定：'+missing.filter(Boolean).join('、'));return;}saveForm();/* 改圖作品＝套板：切到圖生圖、帶入指令與參數，主圖留給使用者換成自己的圖 */const editRecipe=meta.mode==='img2img';if(editRecipe){$('gen-continuous').checked=meta.engine==='klein'&&(meta.continuous===true||!meta.kleinStrength);setGenerationMode('img2img');}else setGenerationMode('txt2img');if(editRecipe&&!supportsEdit(meta.engine)){toast('這個引擎不支援圖生圖');return;}preferences[meta.engine]={...meta,shift:meta.mossShift||5,count:1,lora:meta.loras?.[0]?.name||'',loraStrength:meta.loras?.[0]?.strength??.8};chooseEngine(meta.engine,false);if(editRecipe&&meta.engine==='klein'&&meta.kleinStrength)$('gen-klein-strength').value=meta.kleinStrength;tab('generate');saveForm();updateButtons();toast(editRecipe?(editUpload?'已套用改圖設定，按「開始圖生圖」套到目前主圖':'已套用改圖設定，請選一張主圖再開始'):'已套用提示詞與生成參數');}
  async function copy(text){try{await navigator.clipboard.writeText(text);}catch{const area=document.createElement('textarea');area.value=text;document.body.append(area);area.select();const ok=document.execCommand('copy');area.remove();if(!ok)throw new Error('請選取文字手動複製');}toast('已複製');}
  async function jobAction(event){const story=event.target.closest('[data-job-story]');if(story){void continueStory(story.dataset.jobStory);return;}const join=event.target.closest('[data-job-join]');if(join){videoReturn='jobs';void joinStory(jobs.find(item=>item.id===join.dataset.jobJoin));return;}const cancel=event.target.closest('[data-job-cancel]'),retry=event.target.closest('[data-job-retry]'),open=event.target.closest('[data-job-open]');try{if(cancel){await send('/api/jobs/'+cancel.dataset.jobCancel+'/cancel',{});await refresh();}if(retry){const job=jobs.find(item=>item.id===retry.dataset.jobRetry);const result=await send('/api/jobs',{kind:'retry',jobId:job.id});if(job.kind==='caption'){lastRec=result.ids[0];localStorage.setItem('void-pocket-caption',lastRec);}toast('已重新加入任務');await refresh();}if(open){const job=jobs.find(item=>item.id===open.dataset.jobOpen);if(job.kind==='caption'){lastRec=job.id;localStorage.setItem('void-pocket-caption',lastRec);$('rec-result').dataset.job='';renderJobs();tab('recognize');$('rec-result').scrollIntoView({behavior:'smooth'});}else if(job.kind==='motion'){
      openVideo(job,'jobs');
    }else await openImage(job.result.gallery?.[0]);}}catch(error){toast(error.message);}}
  function setMotionSource(source, url){
    motionSource=source;
    $('motion-preview').src=url;
    $('motion-preview').hidden=false;
    updateButtons();
  }
  let playingJob=null, videoReturn='jobs';
  function openVideo(job, from){
    playingJob=job;videoReturn=from;
    if($('story-join'))$('story-join').hidden=!(job.request.storyPart>=2);
    $('motion-actual').textContent='讀取影片尺寸…';
    $('motion-description').textContent=(job.request.storyPart?`劇情第 ${job.request.storyPart} 段 · `:'')+(job.request.hint||job.request.prompt||'');
    $('motion-original').hidden=!job.request.gallery;
    $('motion-player').src=job.result.url;
    $('motion-download').href=job.result.url+'?download=1';
    tab('video-dialog');
  }
  $('motion-player').onloadedmetadata=event=>{
    const video=event.currentTarget;
    $('motion-actual').textContent=video.videoWidth+' × '+video.videoHeight+' · '+video.duration.toFixed(2)+' 秒';
  };
  $('motion-reuse').onclick=()=>{
    const data=playingJob?.request;
    if(!data)return;
    const source=data.gallery?{gallery:data.gallery}:{upload:data.upload};
    setMotionSource(source,data.gallery?'/media/'+data.gallery:'/upload/'+data.upload);
    $('motion-prompt').value=data.prompt;$('motion-size').value=data.size;
    $('motion-seconds').value=String(data.seconds);$('motion-edge').value=data.quality==='std'?'std':'fast';
    if(data.engine==='wan'&&catalog?.motionWan)$('motion-engine').value='wan';else $('motion-engine').value='tela';updateButtons();
    tab('motion');
  };
  $('motion-original').onclick=()=>{if(playingJob?.request.gallery)void openImage(playingJob.request.gallery).catch(error=>toast(error.message));};
  $('motion-capture').onclick=()=>{
    const video=$('motion-player');
    if(video.readyState<2){toast('請等影片載入後再擷取');return;}
    video.pause();
    const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
    canvas.getContext('2d').drawImage(video,0,0);
    canvas.toBlob(blob=>{
      if(!blob){toast('無法擷取畫面');return;}
      setGenerationMode('img2img');tab('generate');
      void selectEditImage('main',new File([blob],'video-frame.png',{type:'image/png'}));
    },'image/png');
  };
  $('gallery-videos').addEventListener('toggle',async()=>{
    if(!$('gallery-videos').open)return;
    const list=$('gallery-video-list');
    try{
      const {jobs:records}=await api('/api/jobs?kind=motion&state=done');
      list.replaceChildren(...records.map(job=>{
        const card=document.createElement('button');card.type='button';card.className='wide';
        card.textContent='▶ '+(job.request.prompt||'影片').slice(0,90)+' · '+new Date(job.created*1000).toLocaleDateString();
        card.onclick=()=>openVideo(job,'gallery');return card;
      }));
      if(!records.length)list.textContent='尚無影片作品';
    }catch(error){list.textContent=error.message;}
  });
  const useMotion=document.createElement('button');
  useMotion.textContent='用於 MOTION ↗';
  useMotion.onclick=()=>{
    if(motionBusy||!selectedImage)return;
    setMotionSource({gallery:selectedImage.id},selectedImage.url);

    tab('motion');
  };
  $('image-reuse').after(useMotion);

  /* 一鍵延續劇情：用這張圖（或影片的最後一格）直接生成下一段影片，不用打提示詞 */
  let storyBusy=false;
  async function continueStory(id,hint=''){
    if(storyBusy||!id)return false;
    const engine=motionEngine();
    if(!motionEngineReady(engine)){toast(engine==='wan'?'Wan 模型未就緒':'VOID TELA 沒有開啟（桌面捷徑「VOID TELA」）');return false;}
    storyBusy=true;
    try{
      await send('/api/jobs',{kind:'motion',story:true,gallery:id,hint,seconds:5,engine});
      toast('已送出下一段劇情，完成後可在任務或影片裡再按「延續下一段」');
      tab('jobs');await refresh();return true;
    }catch(error){toast(error.message);return false;}
    finally{storyBusy=false;}
  }
  function storyControls(inputId,label,run){
    const hint=document.createElement('input');
    hint.id=inputId;hint.className='story-hint';hint.maxLength=1000;hint.placeholder='下一段發生什麼（可留空，自動延續）';
    const button=document.createElement('button');
    button.type='button';button.className='primary story-button';button.innerHTML=label+' <span>▶</span>';
    button.onclick=async()=>{if(await run(hint.value.trim()))hint.value='';};
    return [hint,button];
  }
  $('image-meta').after(...storyControls('story-hint','延續劇情',hint=>continueStory(selectedImage?.id,hint)));
  $('motion-description').after(...storyControls('story-hint-video','延續下一段',hint=>{
    if(!playingJob?.result?.frame){toast('這支影片是舊版生成，沒有保存最後一格；請用「擷取目前畫面改圖」');return false;}
    return continueStory(playingJob.result.frame,hint);
  }));

  /* 串成長片：把這段和它之前接上的每一段串成一支影片（電腦用 CPU 合併，不佔顯卡） */
  async function joinStory(job){
    toast('正在把整段劇情串成長片…');
    try{
      const result=await send('/api/jobs/'+job.id+'/join',{});
      playingJob=job;
      $('motion-actual').textContent='讀取影片尺寸…';
      $('motion-description').textContent=`整段劇情 · 共 ${result.parts} 段`;
      $('motion-original').hidden=true;$('story-join').hidden=true;
      $('motion-player').src=result.url;$('motion-download').href=result.url+'?download=1';
      tab('video-dialog');
    }catch(error){toast(error.message);}
  }
  const joinButton=document.createElement('button');
  joinButton.type='button';joinButton.id='story-join';joinButton.textContent='串成長片';joinButton.hidden=true;
  joinButton.onclick=()=>{if(playingJob)void joinStory(playingJob);};
  $('motion-capture').before(joinButton);
  $('gallery-grid').addEventListener('click',event=>{
    const go=event.target.closest('[data-story]');
    if(!go||selectingTrash||galleryRole)return;
    event.stopPropagation();event.preventDefault();
    void continueStory(go.dataset.story);
  },true);
  async function uploadMotion(file){
    if(!file||motionBusy)return;
    motionBusy=true;
    updateButtons();
    const body=new FormData();
    body.append('image',file,file.name||'clipboard.png');
    try{
      const result=await api('/api/upload',{method:'POST',body});
      setMotionSource({upload:result.id},result.url);
    }catch(error){toast(error.message);}
    finally{motionBusy=false;$('motion-file').value='';updateButtons();}
  }
  $('motion-file').onchange=event=>void uploadMotion(event.target.files[0]);
  $('motion-engine').onchange=()=>updateButtons();
  document.querySelectorAll('[data-motion-preset]').forEach(button=>button.onclick=()=>{$('motion-prompt').value=button.dataset.motionPreset;$('motion-prompt').focus();});
  $('motion-form').onsubmit=async event=>{
    event.preventDefault();
    if($('motion-submit').disabled)return;
    motionBusy=true;
    updateButtons();
    try{
      const engine=motionEngine();
      await send('/api/jobs',{kind:'motion',...motionSource,prompt:$('motion-prompt').value,engine,
        size:$('motion-size').value,seconds:Number($('motion-seconds').value),...(engine==='tela'?{quality:$('motion-edge').value==='std'?'std':'fast'}:{})});
      toast('已送交電腦生成影片');
      tab('jobs');
      await refresh();
    }catch(error){toast(error.message);}
    finally{motionBusy=false;updateButtons();}
  };

  document.querySelectorAll('nav button').forEach(button=>button.addEventListener('click',()=>tab(button.dataset.tab)));
  document.querySelectorAll('[data-engine]').forEach(button=>button.addEventListener('click',()=>chooseEngine(button.dataset.engine)));
  document.querySelectorAll('[data-ratio]').forEach(button=>button.addEventListener('click',()=>ratio(button.dataset.ratio)));
  $('mode-text').addEventListener('click',()=>setGenerationMode('txt2img'));
  $('mode-image').addEventListener('click',()=>{$('gen-continuous').checked=false;setGenerationMode('img2img');chooseEngine('klein');$('gen-klein-strength').value='0.8';});
  $('gen-source').addEventListener('change',uploadEditSource);
  $('gen-klein-strength').disabled=true;
  $('generate-form').addEventListener('invalid',event=>{event.preventDefault();const field=event.target;const details=field.closest('details');if(details)details.open=true;const label=document.querySelector('label[for="'+field.id+'"]');toast((label?.textContent||'生成設定')+'：'+field.validationMessage);field.focus();},true);
  $('generate-form').addEventListener('submit',submitGeneration);$('generate-form').addEventListener('change',()=>{sizeLabel();saveForm();});
  document.querySelectorAll('[data-clear-prompt]').forEach(button=>{
    const field=$(button.dataset.clearPrompt);
    button.addEventListener('click',()=>{
      if(!field.value)return;
      field.value='';
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.dispatchEvent(new Event('change',{bubbles:true}));
    });
  });
  $('rec-file').addEventListener('change',event=>{void uploadPhoto(event.target.files[0]);event.target.value='';});$('recognize-submit').addEventListener('click',submitRecognition);
  for(const id of ['rec-engine','rec-style','rec-detail','rec-instruction'])$(id).addEventListener('change',recSettings);
  $('copy-caption').addEventListener('click',()=>copy($('rec-text').value).catch(error=>toast(error.message)));
  function resetCaptionFormat(){
    $('caption-p-status').textContent='';
    $('caption-p-notes').hidden=true;
    $('caption-p-review').value='';
    $('caption-p-original').value='';
  }
  $('rec-text').addEventListener('input',resetCaptionFormat);
  $('caption-p-format').addEventListener('click',()=>{
    const field=$('rec-text'), source=field.value;
    if(!source.trim()){toast('請先辨識圖片或填入文字');return;}
    try{
      const result=VoidPFormat.local(source,{formatter:VoidPromptFormatter,lexicon:VoidLexicon});
      const notes=[...result.unresolved.map(text=>`尚未轉換：${text}`),...result.uncertain.map(text=>`待確認分類，暫放 Subject & Character：${text}`),...result.warnings,result.negative?`負向提示詞（獨立保留）：\n${result.negative}`:''].filter(Boolean);
      resetCaptionFormat();
      if(result.count){
        field.value=result.text;
      }
      $('caption-p-original').value=source;
      $('caption-p-review').value=notes.join('\n');
      $('caption-p-notes').hidden=false;
      $('caption-p-status').textContent=`${result.count?'已轉成 P 格式 · 8 個區塊':'沒有可轉換的標籤，原文保持不變'} · ${result.count} 個標籤${notes.length?' · 請查看轉換備註':''}`;
      toast(result.count?'已轉成 Prompt 格式':'沒有可轉換的標籤，原文已保留');
    }catch(error){toast(`轉換未完成：${error.message}；原文已保留`);}
  });
  $('use-caption').addEventListener('click',()=>{$('gen-prompt').value=$('rec-text').value;saveForm();tab('generate');toast('已填入生成提示詞');});
  $('jobs-list').addEventListener('click',jobAction);$('gallery-grid').addEventListener('click',event=>{const tile=event.target.closest('[data-image]');if(!tile||trashBusy)return;
    if(selectingTrash&&!galleryRole){
      const id=tile.dataset.image;
      if(selectedForTrash.has(id))selectedForTrash.delete(id);
      else {
        const image=images.find(row=>row.id===id);
        if(image)selectedForTrash.set(id,image);
      }
      $('gallery-trash-confirm').hidden=true;
      renderTrashSelection();
      return;
    }
    openImage(tile.dataset.image).catch(error=>toast(error.message));});
  $('gallery-refresh').addEventListener('click',()=>loadGallery().catch(error=>toast(error.message)));$('gallery-more').addEventListener('click',()=>loadGallery(true).catch(error=>toast(error.message)));
  let searchTimer;$('gallery-search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>loadGallery().catch(error=>toast(error.message)),350);});
  $('gallery-album').addEventListener('change',()=>loadGallery().catch(error=>toast(error.message)));
  $('favorites').addEventListener('click',()=>{favorites=!favorites;$('favorites').setAttribute('aria-pressed',String(favorites));loadGallery().catch(error=>toast(error.message));});
  $('connection').addEventListener('click',()=>{tab('settings-dialog');refresh();});document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>tab({'image-dialog':'gallery','video-dialog':videoReturn,'settings-dialog':localStorage.getItem('void-pocket-tab')||'generate'}[button.dataset.close])));
  $('keep-awake').addEventListener('change',async()=>{try{await send('/api/settings',{keepAwake:$('keep-awake').checked},'PATCH');toast('已更新電腦連線設定');}catch(error){toast(error.message);}});
  $('copy-url').addEventListener('click',()=>{if(!status.remoteUrl){toast('請先在電腦完成 Tailscale 設定');return;}copy(status.remoteUrl).catch(error=>toast(error.message));});
  $('image-favorite').addEventListener('click',()=>favoriteImage().catch(error=>toast(error.message)));$('image-reuse').addEventListener('click',reuseImage);
  $('image-copy-prompt').addEventListener('click',async()=>{const text=selectedImage?.meta?.prompt||'';if(!text){toast('這張圖片沒有提示詞記錄');return;}try{await navigator.clipboard.writeText(text);toast('已複製 Prompt');}catch{toast('無法自動複製，請長按提示詞選取');}});
  $('image-share').addEventListener('click',async()=>{try{const response=await fetch(selectedImage.url);const file=new File([await response.blob()],selectedImage.name,{type:response.headers.get('Content-Type')||'image/png'});if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else toast('此瀏覽器請先下載圖片，再從相簿分享');}catch(error){if(error.name!=='AbortError')toast('分享失敗，請改用下載');}});
  const selectedForTrash = new Map();
  let selectingTrash = false, trashBusy = false;
  function renderTrashSelection(){
    $('gallery-select').hidden=!!galleryRole;
    $('gallery-recycle').hidden=$('gallery-videos').hidden=!!galleryRole;
    $('gallery-select').disabled=trashBusy;
    $('gallery-select').setAttribute('aria-pressed',String(selectingTrash));
    $('gallery-select').textContent=selectingTrash?'取消選取':'選取圖片';
    $('gallery-selection').hidden=!selectingTrash||!!galleryRole;
    $('gallery-selection-count').textContent='已選 '+selectedForTrash.size+' 張';
    $('gallery-review-trash').disabled=trashBusy||!selectedForTrash.size;
    $('gallery-cancel-trash').disabled=trashBusy;
    $('gallery-trash-selected').disabled=trashBusy||!selectedForTrash.size;
    $('gallery-trash-selected').textContent=trashBusy?'處理中…':'確認移除';
    for(const tile of $('gallery-grid').querySelectorAll('[data-image]')){
      if(selectingTrash&&!galleryRole)tile.setAttribute('aria-pressed',String(selectedForTrash.has(tile.dataset.image)));
      else tile.removeAttribute('aria-pressed');
    }
  }
  function resetTrashSelection(){
    if(trashBusy)return;
    selectingTrash=false;
    selectedForTrash.clear();
    $('gallery-trash-confirm').hidden=true;
    renderTrashSelection();
  }
  $('gallery-select').onclick=()=>{
    if(selectingTrash){resetTrashSelection();return;}
    selectingTrash=true;
    renderTrashSelection();
  };
  $('gallery-review-trash').onclick=()=>{$('gallery-trash-confirm').hidden=false;};
  $('gallery-cancel-trash').onclick=()=>{$('gallery-trash-confirm').hidden=true;};
  $('gallery-trash-selected').onclick=async()=>{
    if(trashBusy||!selectedForTrash.size)return;
    trashBusy=true;
    renderTrashSelection();
    let removed=0;
    const failures=[];
    try{
      for(const [id,image] of selectedForTrash){
        try{
          await send('/api/trash',{filename:image.meta.filename,subfolder:image.meta.subfolder});
          selectedForTrash.delete(id);
          removed++;
        }catch(error){failures.push(error.message);}
      }
    }finally{
      trashBusy=false;
      $('gallery-trash-confirm').hidden=true;
      if(!selectedForTrash.size)resetTrashSelection();
      else renderTrashSelection();
    }
    if(document.body.dataset.tab==='gallery'){
      try{await loadGallery();}catch(error){toast('已移除 '+removed+' 張，圖庫更新失敗：'+error.message);return;}
    }
    toast(failures.length?'已移除 '+removed+' 張，'+failures.length+' 張失敗：'+failures[0]:'已從共用圖庫移除 '+removed+' 張');
  };

  const continuous = () => $('gen-continuous').checked;
  let sharedProjects=[];
  function renderProjectList(){
    const query=$('project-search').value.trim().toLowerCase();
    $('project-list').replaceChildren(...sharedProjects.filter(row=>(row.name||'未命名圖板').toLowerCase().includes(query)).map(row=>{
      const button=document.createElement('button');button.type='button';button.className='wide';button.textContent=row.name||'未命名圖板';
      button.onclick=async()=>{
        $('project-status').textContent='讀取專案…';
        try{
          const project=await api('/api/projects/'+encodeURIComponent(row.id));
          $('project-preview').replaceChildren(...project.rounds.map((round,index)=>{
            const card=document.createElement('button');card.type='button';card.className='gallery-tile';
            const image=document.createElement('img');image.loading='lazy';image.alt='';
            image.src=round.meta?.sharedId?'/thumb/'+round.meta.sharedId:round.thumbUrl||round.url||'';
            const text=document.createElement('p');text.textContent='第 '+(index+1)+' 版 · 點選繼續改圖';
            card.append(image,text);
            card.onclick=()=>{
              $('gen-continuous').checked=true;setGenerationMode('img2img');
              $('gen-prompt').value=project.prompt||'';
              const url=round.meta?.sharedId?'/media/'+round.meta.sharedId:round.url;
              if(!url){toast('此版本找不到原圖');return;}
              void selectEditImage('main',null,{url,name:round.title||'project.png',meta:{...round.meta,editGroup:project.id}});
            };
            return card;
          }));
          $('project-status').textContent=(project.name||'未命名圖板')+' · '+project.rounds.length+' 個版本';
        }catch(error){$('project-status').textContent=error.message;}
      };
      return button;
    }));
  }
  $('project-search').oninput=renderProjectList;
  $('gallery-projects').addEventListener('toggle',async()=>{
    if(!$('gallery-projects').open)return;
    try{sharedProjects=(await api('/api/projects')).projects;renderProjectList();$('project-status').textContent=sharedProjects.length?'':'尚無共用圖板';}
    catch(error){$('project-status').textContent=error.message;}
  });
  let recycleRevision=0;
  async function loadRecycle(){
    const revision=++recycleRevision;
    const results=$('recycle-results');
    $('recycle-status').textContent='讀取回收區…';
    $('recycle-restore').disabled=true;
    results.replaceChildren();
    try{
      const {items}=await api('/api/trash?q='+encodeURIComponent($('recycle-query').value));
      if(revision!==recycleRevision)return;
      for(const item of items){
        const label=document.createElement('label'), check=document.createElement('input');
        check.type='checkbox';check.value=item.id;
        const thumbnail=document.createElement('img');
        thumbnail.alt='';thumbnail.loading='lazy';thumbnail.width=56;thumbnail.height=56;
        thumbnail.style.cssText='object-fit:contain;flex:none;border-radius:5px';
        thumbnail.onerror=()=>{thumbnail.style.visibility='hidden';};
        thumbnail.src='/api/trash/thumbnail/'+encodeURIComponent(item.id);
        const name=document.createElement('span');
        const date=document.createElement('small');
        name.textContent=name.title=item.name;
        date.textContent=new Date(item.trashedAt*1000).toLocaleDateString();
        label.append(check,thumbnail,name,date);
        results.append(label);
      }
      $('recycle-status').textContent=items.length?'共 '+items.length+' 件作品':'沒有符合的作品';
    }catch(error){if(revision===recycleRevision)$('recycle-status').textContent=error.message;}
  }
  $('gallery-recycle').addEventListener('toggle',()=>{if($('gallery-recycle').open)void loadRecycle();});
  $('recycle-search').onsubmit=event=>{event.preventDefault();void loadRecycle();};
  $('recycle-results').onchange=()=>{$('recycle-restore').disabled=!$('recycle-results').querySelector(':checked');};
  $('recycle-empty').onclick=()=>{$('recycle-empty-confirm').hidden=false;};
  $('recycle-empty-cancel').onclick=()=>{$('recycle-empty-confirm').hidden=true;};
  $('recycle-empty-accept').onclick=async()=>{
    const controls=['recycle-empty','recycle-empty-accept','recycle-empty-cancel','recycle-restore','recycle-query'];
    controls.forEach(id=>$(id).disabled=true);
    $('recycle-status').textContent='正在移到 Windows 資源回收筒…';
    try{
      const result=await send('/api/trash/empty',{destination:'windows-recycle-bin'});
      $('recycle-empty-confirm').hidden=true;await loadRecycle();
      $('recycle-status').textContent='已移到 Windows 資源回收筒 '+result.moved+' 筆資料';
    }catch(error){await loadRecycle().catch(()=>{});$('recycle-status').textContent=error.message;}
    finally{controls.filter(id=>id!=='recycle-restore').forEach(id=>$(id).disabled=false);}
  };
  $('recycle-restore').onclick=async()=>{
    const ids=[...$('recycle-results').querySelectorAll(':checked')].map(input=>input.value);
    if(!ids.length)return;
    if(ids.length>100){$('recycle-status').textContent='每次最多還原 100 件作品';return;}
    $('recycle-restore').disabled=true;
    try{
      const result=await send('/api/trash/restore',{ids});
      await loadRecycle();
      await loadGallery();
      $('recycle-status').textContent='已還原 '+result.restored.length+' 件'+(result.failed.length?'；'+result.failed.length+' 件失敗：'+result.failed[0].error:'');
    }catch(error){$('recycle-status').textContent=error.message;$('recycle-restore').disabled=false;}
  };
  let referenceUpload='', editGroup='', editParent='', galleryRole='';
  const maskCanvas=$('gen-mask-canvas'), maskLayer=document.createElement('canvas');
  let maskPainted=false, brushPointer=null, brushPoint;
  function resetMask(){
    maskPainted=false;brushPointer=null;
    maskCanvas.getContext('2d').clearRect(0,0,maskCanvas.width,maskCanvas.height);
    const context=maskLayer.getContext('2d');context.fillStyle='#000';context.fillRect(0,0,maskLayer.width,maskLayer.height);
  }
  $('gen-mask-clear').onclick=resetMask;
  $('gen-source-preview').addEventListener('load',event=>{
    const image=event.currentTarget;
    if(!image.naturalWidth)return;
    maskCanvas.width=maskLayer.width=image.naturalWidth;maskCanvas.height=maskLayer.height=image.naturalHeight;
    maskCanvas.style.backgroundImage='url("'+image.src+'")';
    resetMask();
  });
  function paintMask(event, start){
    const rect=maskCanvas.getBoundingClientRect();
    if(!rect.width||generationSubmitting)return;
    const scale=maskCanvas.width/rect.width;
    const point=[(event.clientX-rect.left)*scale,(event.clientY-rect.top)*maskCanvas.height/rect.height];
    if(start)brushPoint=[point[0]-.1,point[1]];
    for(const [canvas,color] of [[maskCanvas,'#da426f'],[maskLayer,'#fff']]){
      const context=canvas.getContext('2d');
      context.lineCap='round';context.lineJoin='round';context.lineWidth=Number($('gen-mask-size').value)*scale;context.strokeStyle=color;
      context.beginPath();context.moveTo(...brushPoint);context.lineTo(...point);context.stroke();
    }
    brushPoint=point;maskPainted=true;
  }
  maskCanvas.onpointerdown=event=>{
    if(event.button!==0||brushPointer!==null||generationSubmitting)return;
    brushPointer=event.pointerId;maskCanvas.setPointerCapture(brushPointer);paintMask(event,true);
  };
  maskCanvas.onpointermove=event=>{if(event.pointerId===brushPointer)paintMask(event,false);};
  maskCanvas.onlostpointercapture=()=>{brushPointer=null;};
  async function uploadMask(){
    const blob=await new Promise(resolve=>maskLayer.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('無法儲存遮罩');
    const body=new FormData();body.append('image',blob,'edit-mask.png');
    return (await api('/api/upload',{method:'POST',body})).id;
  }
  function syncContinuous() {
    const edit=generationMode==='img2img', chain=edit&&continuous();
    document.querySelectorAll('[data-engine]').forEach(button=>button.disabled=edit&&!supportsEdit(button.dataset.engine));
    $('gen-reference-settings').hidden=!chain;
    $('gen-mask-panel').hidden=!edit||!editUpload||!(chain?engine==='klein'&&catalog?.editMask:['sd','anima'].includes(engine)&&catalog?.inpaint);
    $('gen-klein-settings').hidden=!edit||chain||engine!=='klein';
    $('gen-sd-edit-settings').hidden=!edit||!['sd','zimage','moody','anima','desirex','chroma'].includes(engine);
    $('gen-klein-strength').disabled=$('gen-klein-settings').hidden;
    $('gen-denoise').disabled=$('gen-sd-edit-settings').hidden;
    $('gen-count').disabled=chain||engine==='zimage'||(edit&&engine==='sd'&&chain);
    if(chain||engine==='zimage'||(edit&&engine==='sd'&&chain))$('gen-count').value='1';
    $('gen-prompt').required=!edit;
    $('gen-prompt').placeholder=chain?'選填：選動作時只換動作；未選動作時預設轉寫實':edit&&engine==='qwen'?'可留空套用寫實轉換，或用中文寫要改的地方':edit&&engine==='klein'?'可留空，套用預設寫實轉換指令':edit?'可留空：照原圖重畫（不會改畫風）；要改畫風請寫上風格':'描述主體、場景、光線與你想要的風格…';
    $('gen-model-status').textContent=!edit?'':engine==='anima'?'Anima 圖生圖：保持原圖比例，建議改圖強度 0.4～0.6；塗遮罩去字／去物件時拉到 0.85～0.95。':engine==='desirex'?'Krea 2 圖生圖：保持原圖比例；Krea 改得比較重，建議強度 0.3～0.5（0.6 以上會變另一張）。':engine==='chroma'?'Chroma 圖生圖：只做一般重畫（保持原圖比例），建議強度 0.45～0.65；不支援指令改圖、遮罩、LoRA。':engine==='zimage'?'Z-Image-Turbo':engine==='moody'?(catalog&&!catalog.moodyEdit?'缺少 Moody Moss Mix 模型或圖生圖節點。':'Moody Moss Mix 圖生圖：改圖強度越高，結果越不同。'):engine==='qwen'?(catalog&&!catalog.qwenEdit?'缺少 Qwen-Image 2.1 權重或參考圖節點。':'Qwen 依指令改圖，輸出比例跟原圖一致。'):chain?(catalog&&!catalog.kleinContinuous?'缺少 Klein 權重或連續改圖節點。':'連續改圖可選已安裝的 Klein 9B 權重。'):engine==='sd'?(catalog&&!catalog.sdEdit?'找不到相容的 SD / SDXL checkpoint，或缺少圖生圖節點。':'可切換 SD / SDXL checkpoint；改圖強度越高，結果越不同。塗遮罩去字／去物件時拉到 0.85～0.95。'):(catalog&&!catalog.kleinEdit?'缺少 Klein 權重、寫實 LoRA 或圖生圖節點。':'Klein 寫實轉換使用已安裝的寫實 LoRA。');
    $('edit-sdxl-strengths').hidden=!edit||engine!=='sd'||!chain;
    if(edit&&engine==='sd'&&chain){$('gen-prompt').placeholder='選填：留空即可套用選定動作；想指定場景或細節時再填寫';$('gen-model-status').textContent='SDXL 以目前主圖作底圖；動作以深度圖控制。角色參考強度與改動幅度分開設定。';}
    $('gen-prompt-label').textContent=edit&&chain&&['sd','klein'].includes(engine)?'補充要求（選填）':edit?'這次想改什麼？':'想生成什麼？';
    updateButtons();editStudio?.sync();syncPromptEdit();
  }
  // ── SDXL 中文局部修改：比對原圖提示詞，只改相關標籤，同種子同設定重畫；結果接成同一組改圖紀錄，可以一路接著改 ──
  function promptEditSource(){const m=editSourceMeta;if(!m)return '這張是相簿上傳的圖，沒有生成紀錄；請從作品庫選 SDXL 生成的圖。';if(m.engine!=='sd')return '這張不是 SDXL 生成的圖。';if(!String(m.prompt||'').trim())return '這張圖沒有記錄提示詞。';if(!Number.isFinite(Number(m.seed)))return '這張圖沒有記錄種子。';if(m.mode==='img2img')return '這張本身是圖生圖做的，同種子無法重現，請選文生圖或中文修改出來的圖。';return '';}
  function promptEditActive(){return generationMode==='img2img'&&engine==='sd'&&promptEditMode==='prompt'&&!promptEditSource();}
  function syncPromptEdit(){const box=$('prompt-edit-box');if(!box)return;const show=generationMode==='img2img'&&engine==='sd';box.hidden=!show;document.querySelectorAll('[data-pe-mode]').forEach(button=>button.classList.toggle('selected',button.dataset.peMode===promptEditMode));const problem=promptEditSource();const active=show&&promptEditMode==='prompt';$('prompt-edit-hint').textContent=!active?'':problem||`會比對原圖的提示詞，只改你說的部分，用同一個種子（${editSourceMeta.seed}）、同模型、同 LoRA 重畫。`;if(active&&!problem){$('gen-prompt-label').textContent='用中文說要改什麼？';$('gen-prompt').placeholder='例如：換成白色上衣／頭髮改成粉紅色／背景換成海邊';$('gen-prompt').required=true;}$('gen-sd-edit-settings').hidden=(active&&!problem)||$('gen-sd-edit-settings').hidden;$('gen-denoise').disabled=$('gen-sd-edit-settings').hidden;$('prompt-edit-review').hidden=!(active&&promptEditPlan);updateButtonsLabelOnly();}
  function updateButtonsLabelOnly(){const button=$('generate-submit');if(!button||editUploading||generationSubmitting)return;if(promptEditActive())button.textContent=promptEditPlan?'確認生成（同種子重畫）↗':'分析要改的字 ↗';}
  function showPromptEditPlan(plan){promptEditPlan=plan;$('prompt-edit-text').value=plan.prompt;$('prompt-edit-summary').textContent=plan.summary?'本機 AI：'+plan.summary:'';$('prompt-edit-diff').textContent=`拿掉：${plan.removed.length?plan.removed.join('、'):'（無）'}　加上：${plan.added.join('、')}`;syncPromptEdit();$('prompt-edit-review').scrollIntoView({block:'nearest',behavior:'smooth'});}
  async function submitPromptEdit(){const instruction=$('gen-prompt').value.trim(),meta=editSourceMeta;if(!instruction){toast('請用中文說要改什麼');return;}generationSubmitting=true;updateButtons();try{
      if(!promptEditPlan||promptEditPlan.instruction!==instruction){toast('本機 AI 正在比對提示詞…');const plan=await send('/api/prompt-edit',{prompt:meta.prompt,request:instruction});showPromptEditPlan({...plan,instruction});toast('確認下方改好的提示詞，沒問題再按「確認生成」');return;}
      const prompt=$('prompt-edit-text').value.trim();if(!prompt)throw new Error('改好的提示詞是空的');
      if(!(catalog?.models?.sd||[]).includes(meta.model))throw new Error('原圖的模型已不在電腦上：'+meta.model);
      const installed=new Set(loraChoices()),loras=(meta.loras||[]).filter(item=>installed.has(item.name)),dropped=(meta.loras||[]).filter(item=>!installed.has(item.name)).map(item=>item.name);
      const job={kind:'generate',engine:'sd',mode:'txt2img',model:meta.model,prompt,negative:meta.negative||'',width:meta.width,height:meta.height,steps:meta.steps,cfg:meta.cfg,seed:meta.seed,sampler:meta.sampler,scheduler:meta.scheduler,loras,count:1,
        promptOriginal:meta.prompt,promptEdit:{instruction,removed:promptEditPlan.removed,added:promptEditPlan.added,summary:promptEditPlan.summary||''},editGroup:meta.editGroup||meta.id,parent:meta.id,editId:crypto.randomUUID()};
      await send('/api/jobs',job);toast('已送出：同種子重畫中'+(dropped.length?'（略過找不到的 LoRA：'+dropped.join('、')+'）':'')+'。完成後可在圖庫用「中文改這張」接著改');promptEditPlan=null;$('gen-prompt').value='';tab('jobs');await refresh();
    }catch(error){toast(error.message);}finally{generationSubmitting=false;updateButtons();syncPromptEdit();}}
  document.addEventListener('click',event=>{const mode=event.target.closest?.('[data-pe-mode]');if(mode){promptEditMode=mode.dataset.peMode;promptEditPlan=null;syncContinuous();return;}if(event.target?.id==='prompt-edit-reset'){promptEditPlan=null;syncPromptEdit();}});
  // 上傳前先在手機縮到 1024 以內（電腦本來也會縮到這個大小），省下傳整張原圖的時間；縮圖失敗就照原檔上傳
  async function shrinkForUpload(file,max=1024){
    try{
      if(!file||file.size<300*1024)return file;
      const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
      const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
      const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
      return blob&&blob.size<file.size?new File([blob],String(file.name||'image').replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'}):file;
    }catch{return file;}
  }
  async function selectEditImage(role, file, image) {
    if(editUploading||(!file&&!image))return;
    editUploading=true;
    updateButtons();
    try{
      let uploaded=null;
      if(image){
        // 作品庫的圖：直接請電腦用自己硬碟上的檔案，不經過手機
        if(image.id)try{uploaded=await api('/api/upload/gallery/'+encodeURIComponent(image.id),{method:'POST'});}catch{/* 改用下載後上傳 */}
        if(!uploaded){const response=await fetch(image.url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw new Error('無法讀取作品原圖');file=await response.blob();}
      }
      if(!uploaded){
        file=await shrinkForUpload(file);
        const body=new FormData();
        body.append('image',file,file.name||image?.name||'reference.png');
        uploaded=await api('/api/upload',{method:'POST',body});
      }
      const preview=$(role==='reference'?'gen-reference-preview':'gen-source-preview');
      preview.src=uploaded.url;
      preview.hidden=false;
      if(role==='reference')referenceUpload=uploaded.id;
      else {
        editUpload=uploaded.id;
        editSourceMeta=image?{...(image.meta||{}),id:image.id}:null;promptEditPlan=null;
        resetMask();
        editGroup=image?.meta?.editGroup||'';
        editParent=image?.meta?.editId||image?.id||'';
      }
      if(role==='main')editStudio?.sourceSelected(editUpload,image,image?.meta?.anchorUpload||referenceUpload);
      else editStudio?.persist();
      tab('generate');
      syncContinuous();
      toast(role==='reference'?'參考圖已加入':'主圖已加入');
    }catch(error){toast(error.message);}
    finally{editUploading=false;updateButtons();}
  }
  $('gen-continuous').onchange=()=>{if(continuous()&&!['klein','sd'].includes(engine))chooseEngine('klein');else syncContinuous();};
  $('gen-denoise').addEventListener('change',saveForm);
  $('gen-reference').onchange=event=>{
    void selectEditImage('reference',event.target.files[0]);
    event.target.value='';
  };
  $('gen-reference-clear').onclick=()=>{referenceUpload='';$('gen-reference-preview').hidden=true;editStudio?.persist();};
  const assetRoles={quickedit:'要改的圖',main:'主圖',reference:'參考圖',motion:'影片起始圖',recognize:'待辨識圖片'};
  for(const [id,role] of [['qe-gallery','quickedit'],['gen-source-gallery','main'],['gen-reference-gallery','reference'],['motion-gallery','motion'],['recognize-gallery','recognize']]){
    $(id).onclick=()=>{
      tab('gallery');
      resetTrashSelection();
      galleryRole=role;
      renderTrashSelection();
      $('gallery-pick-title').textContent='選擇'+assetRoles[role]+' · 最新作品在前';
      $('gallery-pick-context').hidden=false;
    };
  }
  $('gallery-pick-cancel').onclick=()=>tab(['motion','recognize','quickedit'].includes(galleryRole)?galleryRole:'generate');
  const pickers={'gen-source':file=>selectEditImage('main',file),'gen-reference':file=>selectEditImage('reference',file),'rec-file':uploadPhoto,'motion-file':uploadMotion};
  for(const [id,apply] of Object.entries(pickers)){
    const zone=document.querySelector('label[for="'+id+'"]');
    zone.addEventListener('dragover',event=>{if(event.dataTransfer.types.includes('Files'))event.preventDefault();});
    zone.addEventListener('drop',event=>{
      event.preventDefault();const file=[...event.dataTransfer.files].find(item=>item.type.startsWith('image/'));if(file)void apply(file);
    });
  }
  document.addEventListener('paste',event=>{
    const id={generate:generationMode==='img2img'?'gen-source':'',recognize:'rec-file',motion:'motion-file'}[document.body.dataset.tab];
    const file=[...event.clipboardData?.files||[]].find(item=>item.type.startsWith('image/'));
    if(id&&file){event.preventDefault();void pickers[id](file);}
  });
  $('image-pixel').onclick=()=>{
    if(!selectedImage?.id)return;
    const source=new URLSearchParams({'gallery-id':selectedImage.id});
    location.assign('/pixel-converter.html?v=4#'+source);
  };
  // 轉 3D：圖庫的圖送 TRELLIS.2（AI-Vault/_system/void-3d），排進共用佇列，跳到 3D 預覽頁看進度
  $('image-3d').onclick=async()=>{
    if(!selectedImage?.id)return;
    const button=$('image-3d');button.disabled=true;
    try{const result=await send('/api/model3d',{gallery:selectedImage.id});toast('已排入轉 3D，約 2 分鐘');location.assign(result.viewer);}
    catch(error){toast(error.message);}
    finally{button.disabled=false;}
  };
  const useEdit=document.createElement('button');
  useEdit.textContent='用這張繼續改圖';
  // 直接帶到「改圖」頁（上傳圖＋中文指令），在那裡接著改
  useEdit.onclick=()=>{
    if(!selectedImage||!window.VoidQuickEdit)return;
    window.VoidQuickEdit.useGallery(selectedImage);
    tab('quickedit');
  };
  $('image-reuse').after(useEdit);
  const usePromptEdit=document.createElement('button');
  usePromptEdit.id='image-prompt-edit';usePromptEdit.textContent='中文改這張';usePromptEdit.hidden=true;
  usePromptEdit.onclick=()=>{
    if(!selectedImage)return;
    setGenerationMode('img2img');
    $('gen-continuous').checked=false;$('gen-continuous').onchange?.();
    chooseEngine('sd');promptEditMode='prompt';promptEditPlan=null;$('gen-prompt').value='';
    void selectEditImage('main',null,selectedImage);
  };
  useEdit.after(usePromptEdit);
  const useRecognition=document.createElement('button');
  useRecognition.textContent='用這張辨識';
  async function recognizeGalleryImage(image){
    if(!image||uploading)return;
    uploading=true;
    updateButtons();
    try{
      const response=await fetch(image.url,{signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw new Error('無法讀取作品原圖');
      const body=new FormData();
      body.append('image',await response.blob(),image.name);
      const uploaded=await api('/api/upload',{method:'POST',body});
      uploadId=uploaded.id;
      localStorage.setItem('void-pocket-upload',uploadId);
      $('rec-preview').src=uploaded.url;
      $('rec-preview').hidden=false;
      $('rec-result').hidden=true;
      tab('recognize');
    }catch(error){toast(error.message);}
    finally{uploading=false;updateButtons();}
  }
  useRecognition.onclick=()=>void recognizeGalleryImage(selectedImage);
  useEdit.after(useRecognition);

  const imageViewer=$('image-viewer');
  const viewerOriginal=$('image-viewer-original');
  const viewerScroll=$('image-viewer-scroll');
  const viewerZoom=$('image-viewer-zoom');
  function setViewerZoom(zoomed){
    imageViewer.toggleAttribute('data-zoomed',zoomed);
    viewerZoom.textContent=zoomed?'縮回全圖':'放大 2 倍';
    const left=zoomed?(viewerScroll.scrollWidth-viewerScroll.clientWidth)/2:0;
    const top=zoomed?(viewerScroll.scrollHeight-viewerScroll.clientHeight)/2:0;
    viewerScroll.scrollTo(left,top);
  }
  function openImageViewer(){
    if(!selectedImage||imageViewer.open)return;
    viewerOriginal.src=selectedImage.url;
    imageViewer.showModal();
    setViewerZoom(false);
  }
  $('image-preview').onclick=openImageViewer;
  $('image-expand').onclick=openImageViewer;
  viewerZoom.onclick=()=>setViewerZoom(!imageViewer.hasAttribute('data-zoomed'));
  $('image-viewer-close').onclick=()=>imageViewer.close();
  imageViewer.addEventListener('close',()=>{
    if(!imageViewer.open)viewerOriginal.removeAttribute('src');
  });

  // 星等：點星直接存；再點目前那顆＝清除評分。失敗就退回原本的星數。
  const starButtons=[...document.querySelectorAll('#image-stars [data-star]')];
  function showStars(rating){
    for(const star of starButtons){const n=Number(star.dataset.star);star.classList.toggle('on',n<=rating);star.setAttribute('aria-pressed',String(n<=rating));}
    $('image-stars-state').textContent=rating?rating+' 星':'未評分';
  }
  let starSaving=0;
  for(const star of starButtons)star.onclick=async()=>{
    const image=selectedImage;
    if(!image||image.shared)return;
    const before=image.meta.rating||0, picked=Number(star.dataset.star), rating=picked===before?0:picked;
    const version=++starSaving;
    image.meta.rating=rating;showStars(rating);
    try{await send('/api/gallery/'+image.id,{rating},'PATCH');if(version===starSaving)toast(rating?`已評 ${rating} 星`:'已清除評分');}
    catch(error){if(version===starSaving){image.meta.rating=before;if(selectedImage===image)showStars(before);}toast(error.message);}
  };
  $('image-save-meta').onclick=async()=>{
    const image=selectedImage;
    if(!image)return;
    const split=value=>value.split(/[,，]/).map(part=>part.trim()).filter(Boolean);
    const fields={tags:split($('image-tags').value),albums:split($('image-albums').value)};
    try{await send('/api/gallery/'+image.id,fields,'PATCH');Object.assign(image.meta,fields);toast('已儲存分類');}
    catch(error){toast(error.message);}
  };
  $('image-trash').onclick=async()=>{
    const image=selectedImage;
    if(!image)return;
    $('image-trash').disabled=true;
    try{await send('/api/trash',{filename:image.meta.filename,subfolder:image.meta.subfolder});tab('gallery');toast('已移至電腦回收區');}
    catch(error){toast(error.message);}
    finally{$('image-trash').disabled=false;}
  };

  async function showVersions(image) {
    const group=image.meta?.editGroup;
    $('image-versions').hidden=!group;
    $('image-version-grid').replaceChildren();
    $('image-compare').hidden=true;
    if(!group)return;
    const query=new URLSearchParams({editGroup:group});
    const rows=[];
    while(true){
      query.set('offset',String(rows.length));
      const page=await api('/api/gallery?'+query);
      rows.push(...page.images);
      if(rows.length>=page.total||!page.images.length)break;
    }
    if(selectedImage?.id!==image.id)return;
    rows.reverse();
    const versions=new Map(rows.map((row,index)=>[row.meta.editId,index+1]));
    for(const [index,row] of rows.entries()){
      const tile=document.createElement('button');
      tile.className='gallery-tile';
      tile.setAttribute('aria-current',String(row.id===image.id));
      const thumbnail=document.createElement('img');
      thumbnail.src=row.thumb;
      thumbnail.alt='';
      thumbnail.loading='lazy';
      const label=document.createElement('p');
      const parent=versions.get(row.meta.parent);
      label.textContent='第 '+(index+1)+' 版'+(parent?' · 從第 '+parent+' 版分支':'');
      label.title=row.meta.prompt||'';
      tile.append(thumbnail,label);
      tile.onclick=()=>{
        if(row.id===selectedImage?.id){$('image-compare').hidden=true;return;}
        $('image-compare').src=row.url;
        $('image-compare').hidden=false;
      };
      const edit=document.createElement('button');
      edit.textContent='開啟第 '+(index+1)+' 版';
      edit.onclick=()=>openImage(row.id).catch(error=>toast(error.message));
      const card=document.createElement('div');
      card.className='version-card';
      card.append(tile,edit);
      $('image-version-grid').append(card);
    }
  }
  let rngBank, rngLoading=false, rngFields=[], rngPrefix='', captionFields=[];
  let rngAdvanced=false, rngBeforeRealistic='';
  const rngDrafts={};
  const rngGroups={
    '角色':['主體與角色','臉部特徵','角色細節','主題','JOB'],
    '服裝':['服裝'],
    '姿勢與構圖':['姿勢／構圖','構圖'],
    '場景與光線':['環境與光線','場景','光線','情緒'],
    '畫風與品質':['風格參考','風格代號','品質標籤','品質'],
  };
  // 部位搭配：比照 VOID Full 的混搭面板（調性、服裝、姿勢、表情・動作、身材、JOB、氛圍、輸出區塊），只用在「角色」辭庫。
  // 選項、分組與關鍵字讀 void-rng/js/rng-mix-data.js，和 Full 共用同一份。
  // 每區可複選；選了就只從對應欄位中含那些關鍵字的詞去抽，沒有符合的詞就照整欄抽。
  const MIX_DATA=typeof SPICY_OUTFIT_MARKERS!=='undefined';
  const lowerAll=list=>list.map(word=>String(word).toLowerCase());
  const mixZones=MIX_DATA?[
    {key:'outfit',title:'服裝',types:SPICY_OUTFIT_TYPES,groups:SPICY_OUTFIT_GROUPS,targets:{'服裝':SPICY_OUTFIT_MARKERS}},
    {key:'pose',title:'姿勢',types:POSE_PRESETS,groups:POSE_PRESET_GROUPS,targets:{'姿勢／構圖':POSE_PRESET_MARKERS}},
    {key:'action',title:'表情・動作',types:SPICY_ACTION_TYPES,groups:SPICY_ACTION_GROUPS,targets:{'臉部特徵':SPICY_ACTION_FACE_MARKERS,'姿勢／構圖':SPICY_ACTION_POSE_MARKERS}},
    {key:'job',title:'JOB',types:JOB_TYPES,groups:JOB_PRESET_GROUPS,targets:{'JOB':JOB_TYPE_MARKERS},noneSkips:'JOB'},
    {key:'env',title:'氛圍',types:ENV_PRESET_TYPES,groups:ENV_PRESET_GROUPS,targets:{'環境與光線':ENV_PRESET_MARKERS}},
  ]:[];
  const BODY_PARTS=MIX_DATA?[['frame','體型',BODY_FRAME_TYPES,BODY_FRAME_MARKERS],['breast','胸部',BODY_BREAST_TYPES,BODY_BREAST_MARKERS],['figure','身材',BODY_FIGURE_TYPES,BODY_FIGURE_MARKERS]]:[];
  const BODY_ROWS=['主體與角色','角色細節'];
  const TONES=['balance','cute','spicy','tempt','contrast','sex'];
  // 反差：臉與角色細節偏可愛，服裝／姿勢／場景／風格偏色氣（同 Full 的 CONTRAST_*_SECTIONS）。
  const CONTRAST_CUTE_ROWS=['臉部特徵','角色細節','主體與角色'];
  const MIX_KEY='void-pocket-rng-mix';
  const mix={tone:'balance',intensity:3,zones:{},body:{frame:[],breast:[],figure:[]},off:[]};
  try{Object.assign(mix,JSON.parse(localStorage.getItem(MIX_KEY)||'{}'));}catch{}
  const saveMix=()=>{try{localStorage.setItem(MIX_KEY,JSON.stringify(mix));}catch{}};
  const mixOn=()=>MIX_DATA&&$('rng-mode').value==='character';
  const zoneIds=zone=>mix.zones[zone.key]||[];
  function zoneMarkers(zone,label){
    const ids=zoneIds(zone), map=zone.targets[label];
    if(!map||!ids.length||ids.includes('none'))return null;
    const words=lowerAll((ids.includes('all')?Object.keys(map):ids).flatMap(id=>map[id]||[]));
    return words.length?words:null;
  }
  const bodyLists=()=>BODY_PARTS.map(([key,,,markers])=>lowerAll((mix.body[key]||[]).flatMap(id=>markers[id]||[]))).filter(list=>list.length);
  // 這一欄在部位搭配下可抽的詞：各區都符合的優先，其次符合任一區，都沒有就整欄。身材依符合的類別數取最高分。
  function mixCandidates(row,choices){
    if(!mixOn())return choices;
    const text=lowerAll(choices), lists=mixZones.map(zone=>zoneMarkers(zone,row.label)).filter(Boolean);
    let picked=choices.map((_,i)=>i);
    if(lists.length){
      const hit=(i,words)=>words.some(word=>text[i].includes(word));
      const every=picked.filter(i=>lists.every(words=>hit(i,words)));
      const some=every.length?every:picked.filter(i=>lists.some(words=>hit(i,words)));
      if(some.length)picked=some;
    }
    const body=BODY_ROWS.includes(row.label)?bodyLists():[];
    if(body.length){
      const scored=picked.map(i=>[i,body.filter(words=>words.some(word=>text[i].includes(word))).length]);
      const best=Math.max(0,...scored.map(item=>item[1]));
      if(best)picked=scored.filter(item=>item[1]===best).map(item=>item[0]);
    }
    return picked.map(i=>choices[i]);
  }
  const rowSkipped=row=>mixOn()&&(mix.off.includes(row.label)||mixZones.some(zone=>zone.noneSkips===row.label&&zoneIds(zone).includes('none')));
  // 調性：符合調性關鍵字的詞權重放大，強度 1～5。
  function toneWeights(row){
    if(!mixOn()||mix.tone==='balance')return row.weights;
    const tone=mix.tone==='contrast'?(CONTRAST_CUTE_ROWS.includes(row.label)?'cute':'spicy'):mix.tone;
    const markers=lowerAll(TONE_MARKERS[tone]||[]);
    if(!markers.length)return row.weights;
    const boost=1+mix.intensity*1.5, weights={};
    for(const word of row.choices){
      const base=Number(row.weights[word])||1, lower=String(word).toLowerCase();
      weights[word]=markers.some(marker=>lower.includes(marker))?base*boost:base;
    }
    return weights;
  }
  function mixChip(text,pressed,onclick,title=''){
    const button=document.createElement('button');
    button.type='button';button.className='mix-chip';button.textContent=text;
    button.setAttribute('aria-pressed',String(pressed));
    if(title)button.title=title;
    button.onclick=onclick;
    return button;
  }
  function mixGroup(label,chips){
    const group=document.createElement('div');group.className='mix-group';
    if(label){const head=document.createElement('p');head.className='mix-group-label';head.textContent=label;group.append(head);}
    const grid=document.createElement('div');grid.className='mix-chips';grid.append(...chips);group.append(grid);
    return group;
  }
  // 「無／不篩選」和其他選項互斥，其餘可複選。
  function toggleIn(list,id){
    if(id==='none')return list.includes('none')?[]:['none'];
    const rest=list.filter(item=>item!=='none');
    return rest.includes(id)?rest.filter(item=>item!==id):[...rest,id];
  }
  function mixZoneSection(title,chosenText,count,groups,open){
    const details=document.createElement('details'), summary=document.createElement('summary');
    details.className='advanced mix-zone';details.open=open;
    summary.append(title);
    const note=document.createElement('span');note.textContent=chosenText+(count==null?'':` · 可抽 ${count}`);
    summary.append(note);details.append(summary,...groups);
    return details;
  }
  const mixOpen=new Set(['tone']);
  function rerollMix(labels){
    if(!rngBank)return;
    rollRng(labels?new Set(labels):null);
  }
  function renderMix(){
    const box=$('rng-mix');
    if(!box)return;
    box.hidden=!(rngAdvanced&&mixOn());
    // 快速抽詞時面板收起，但搭配照樣生效，提示一下。
    const active=mixZones.reduce((sum,zone)=>sum+zoneIds(zone).length,0)+BODY_PARTS.reduce((sum,[key])=>sum+(mix.body[key]||[]).length,0)+mix.off.length+(mix.tone==='balance'?0:1);
    if(box.hidden&&mixOn()&&active&&rngBank)$('rng-state').textContent=`部位搭配生效中（${active} 項），到「進階編輯」調整。`;
    else if(rngBank)$('rng-state').textContent='可挑選、鎖定欄位，或重抽未鎖定欄位。';
    if(box.hidden)return;
    const rowFor=label=>rngFields.find(field=>field.row.label===label)?.row;
    const countFor=labels=>{const rows=labels.map(rowFor).filter(Boolean);return rows.length?rows.reduce((sum,row)=>sum+mixCandidates(row,rngChoices(row)).length,0):null;};
    const keepOpen=details=>{details.ontoggle=()=>details.open?mixOpen.add(details.dataset.zone):mixOpen.delete(details.dataset.zone);return details;};
    const sections=[];
    // 調性與強度
    const toneChips=TONES.map(tone=>mixChip(TONE_LABELS[tone]||tone,mix.tone===tone,()=>{mix.tone=tone;saveMix();renderMix();rerollMix();}));
    const slider=document.createElement('input');
    slider.type='range';slider.min='1';slider.max='5';slider.value=String(mix.intensity);slider.setAttribute('aria-label','調性強度');
    const level=document.createElement('span');level.className='mix-level';
    const levelText=()=>(INTENSITY_LABELS[mix.tone]||INTENSITY_LABELS.balance)[mix.intensity]||'Lv'+mix.intensity;
    level.textContent=levelText();
    slider.disabled=mix.tone==='balance';
    slider.oninput=()=>{mix.intensity=Number(slider.value);level.textContent=levelText();saveMix();};
    slider.onchange=()=>rerollMix();
    const sliderRow=document.createElement('div');sliderRow.className='mix-slider';sliderRow.append('強度',slider,level);
    const tone=mixZoneSection('調性',mix.tone==='balance'?'均衡':levelText(),null,[mixGroup('',toneChips),sliderRow],mixOpen.has('tone'));
    tone.dataset.zone='tone';sections.push(keepOpen(tone));
    for(const zone of mixZones){
      const ids=zoneIds(zone), labelOf=id=>zone.types.find(type=>type.id===id)?.label||id;
      const groups=zone.groups.map(group=>mixGroup(group.label,group.ids.filter(id=>zone.types.some(type=>type.id===id)).map(id=>mixChip(labelOf(id),ids.includes(id),()=>{
        mix.zones[zone.key]=toggleIn(zoneIds(zone),id);saveMix();renderMix();rerollMix(Object.keys(zone.targets));rngPreview();
      }))));
      const chosen=ids.length?ids.map(labelOf).join('、'):'不限';
      const skipped=zone.noneSkips&&ids.includes('none');
      const details=mixZoneSection(zone.title,skipped?'這欄不輸出':chosen,skipped?null:countFor(Object.keys(zone.targets)),groups,mixOpen.has(zone.key));
      details.dataset.zone=zone.key;sections.push(keepOpen(details));
    }
    // 身材：套組一鍵帶入體型／胸部／身材，也可以各自複選。
    const comboChips=(BODY_COMBO_UI_ORDER||Object.keys(BODY_COMBOS)).filter(id=>BODY_COMBOS[id]).map(id=>{
      const combo=BODY_COMBOS[id], on=BODY_PARTS.every(([key])=>String(mix.body[key]||[])===String(combo[key]||[]));
      return mixChip(combo.label,on,()=>{for(const [key] of BODY_PARTS)mix.body[key]=on?[]:[...(combo[key]||[])];saveMix();renderMix();rerollMix(BODY_ROWS);rngPreview();});
    });
    const partGroups=BODY_PARTS.map(([key,label,types])=>mixGroup(label,types.filter(type=>type.id!=='none').map(type=>mixChip(type.label,(mix.body[key]||[]).includes(type.id),()=>{
      const list=mix.body[key]||[];mix.body[key]=list.includes(type.id)?list.filter(id=>id!==type.id):[...list,type.id];saveMix();renderMix();rerollMix(BODY_ROWS);rngPreview();
    }))));
    const bodyChosen=BODY_PARTS.flatMap(([key,,types])=>(mix.body[key]||[]).map(id=>types.find(type=>type.id===id)?.label||id));
    const body=mixZoneSection('身材',bodyChosen.length?bodyChosen.join('、'):'不限',countFor(BODY_ROWS),[mixGroup('套組',comboChips),...partGroups],mixOpen.has('body'));
    body.dataset.zone='body';sections.push(keepOpen(body));
    // 輸出區塊：關掉的欄位不抽也不放進提示詞。
    const outChips=rngFields.map(({row})=>mixChip(row.label,!mix.off.includes(row.label),()=>{
      mix.off=mix.off.includes(row.label)?mix.off.filter(label=>label!==row.label):[...mix.off,row.label];saveMix();renderMix();rngPreview();
    }));
    const out=mixZoneSection('輸出區塊',mix.off.length?`關掉 ${mix.off.length} 欄`:'全部輸出',null,[mixGroup('',outChips)],mixOpen.has('out'));
    out.dataset.zone='out';sections.push(keepOpen(out));
    const head=document.createElement('div');head.className='mix-head';
    const title=document.createElement('strong');title.textContent='部位搭配';
    const reset=document.createElement('button');reset.type='button';reset.textContent='清除搭配';
    reset.onclick=()=>{Object.assign(mix,{tone:'balance',intensity:3,zones:{},body:{frame:[],breast:[],figure:[]},off:[]});saveMix();renderMix();rngPreview();toast('已清除部位搭配');};
    head.append(title,reset);
    box.replaceChildren(head,...sections);
  }
  function setRngUndo(prompt=''){
    rngBeforeRealistic=prompt;
    $('rng-undo-realistic').disabled=!prompt;
  }
  let rngBeforePFormat=null;
  function resetPFormat(){
    rngBeforePFormat=null;
    $('rng-p-undo').disabled=true;
    $('rng-p-status').textContent='';
    $('rng-p-review').value='';
    $('rng-p-negative').value='';
    $('rng-p-review-wrap').hidden=true;
    $('rng-p-negative-wrap').hidden=true;
  }
  function convertRng(kind){
    const preview=$('rng-preview'), source=preview.value;
    if(!source.trim()){toast('先抽詞或填入提示詞');return;}
    try{
      const result=VoidPFormat[kind==='d'?'describe':'local'](source,{formatter:VoidPromptFormatter,lexicon:VoidLexicon});
      const review=[...result.unresolved.map(text=>`尚未轉換，原文保留：${text}`),...result.uncertain.map(text=>`待確認分類，暫放 Subject & Character：${text}`),...result.warnings];
      resetPFormat();
      $('rng-p-review').value=review.join('\n');
      $('rng-p-review-wrap').hidden=!review.length;
      $('rng-p-negative').value=result.negative;
      $('rng-p-negative-wrap').hidden=!result.negative;
      if(result.count){
        rngBeforePFormat=source;
        preview.value=result.text;
        preview.rows=kind==='d'?8:16;
        setRngUndo();
        $('rng-p-undo').disabled=false;
      }
      $('rng-p-status').textContent=`${result.count?(kind==='d'?'已轉成 D 格式（自然語句，適用 Z-Image／Klein 9B）':'已轉成 8 個固定區塊'):'沒有可轉換的標籤，輸入保持原樣'} · ${result.count} 個標籤${review.length?` · ${review.length} 項待確認`:''}${result.negative?' · 負向提示詞另列':''}`;
    }catch(error){toast(`轉換未完成：${error.message}；原文已保留`);}
  }
  $('rng-p-convert').onclick=()=>convertRng('p');
  $('rng-d-convert').onclick=()=>convertRng('d');
  $('rng-p-undo').onclick=()=>{
    if(rngBeforePFormat===null)return;
    $('rng-preview').value=rngBeforePFormat;
    resetPFormat();setRngUndo();
  };
  async function copyRngText(id){
    const field=$(id);
    if(!field.value.trim()){toast('沒有可複製的提示詞');return;}
    try{await navigator.clipboard.writeText(field.value);toast('已複製');}
    catch{field.focus();field.select();toast('內容已選取，請手動複製');}
  }
  $('rng-p-copy').onclick=()=>copyRngText('rng-preview');
  $('rng-p-copy-negative').onclick=()=>copyRngText('rng-p-negative');
  $('rng-preview').addEventListener('input',resetPFormat);
  function rngPreview(){
    resetPFormat();
    setRngUndo();
    $('rng-preview').value=[rngPrefix,...captionFields.filter(field=>field.enabled).map(field=>field.value),...rngFields.filter(field=>!rowSkipped(field.row)).map(field=>field.select.value)].filter(Boolean).join(', ');
  }
  function layoutRngFields(){
    const container=$('rng-fields');
    if(!rngAdvanced){
      container.replaceChildren(...rngFields.map(field=>field.wrapper));
      renderMix();
      return;
    }
    const groups=new Map();
    for(const {row,wrapper} of rngFields){
      const title=Object.keys(rngGroups).find(group=>rngGroups[group].includes(row.label))||row.label;
      if(!groups.has(title)){
        const details=document.createElement('details'), summary=document.createElement('summary');
        details.className='advanced';
        summary.textContent=title;
        details.append(summary);
        groups.set(title,details);
      }
      groups.get(title).append(wrapper);
    }
    container.replaceChildren(...groups.values());
    renderMix();
  }
  function setRngEditor(advanced){
    rngAdvanced=advanced;
    $('rng-quick').setAttribute('aria-pressed',String(!advanced));
    $('rng-advanced').setAttribute('aria-pressed',String(advanced));
    layoutRngFields();
  }
  $('rng-quick').onclick=async()=>{setRngEditor(false);if(!rngBank)await loadRng();rollRng();};
  $('rng-advanced').onclick=()=>setRngEditor(true);
  function renderCaptionFields(){
    const fields=captionFields.map(field=>{
      const row=document.createElement('div'), label=document.createElement('label'), check=document.createElement('input'), input=document.createElement('input');
      row.className='rng-row';
      check.type='checkbox';check.checked=field.enabled;
      label.append(check,' '+field.label);input.value=field.value;input.setAttribute('aria-label',field.label);
      check.onchange=()=>{field.enabled=check.checked;rngPreview();};
      input.oninput=()=>{field.value=input.value;rngPreview();};
      row.append(label,input);
      return row;
    });
    $('rng-caption-fields').replaceChildren(...fields);
  }
  // 姿勢欄、JOB 欄的 R18 過濾：勾選後，露點／性行為等明確 R18 的詞不會出現在選單，也不會被抽到。兩欄各自記住。
  // 「no explicit」「no sex」這類否定寫法先拿掉再判斷，避免把保守的姿勢誤擋。
  const R18_WORDS=/\b(?:explicit|nsfw|hentai|uncensored|nude|naked|nudity|topless|bottomless|nipples?|areolae?|pussy|vagina|vaginal|penis|cock|genitals?|genitalia|anus|anal|sex|sexual|intercourse|penetrat\w*|insertion|mating press|missionary|doggy\s?style|cowgirl position|reverse cowgirl|prone bone|fellatio|\w+job|paizuri|cunnilingus|stimulation|crotch|shaft|strok(?:e|ing)|drool\w*|saliva|fingering|masturbat\w*|orgasm\w*|ejaculat\w*|cum|cumshot|creampie|semen|love fluids|bondage|bdsm|groping|spread pussy|panties aside|pulling panties aside|legs spread|spread legs|spread eagle|cameltoe|[1-9]\+?boys?|multiple boys|doggy|cowgirl(?!\s+(?:hat|outfit|costume|boots))|riding(?!\s+up)|grinding|hip grind|spooning|straddling lap|amazon position|woman on top|pantyjob|condom|tentacles?|lewd|erotic|sucking|thrusts?|rear entry|on partner|partner on back|lower body joined)\b|裸|全裸|露點|乳頭|性交|性愛|插入|口交|手交|乳交|自慰|高潮|射精|內射|陰部|做愛/i;
  const R18_NEGATION=/\bno\s+(?:explicit(?:\s+nudity)?|nudity|sex|intercourse|nsfw)\b/gi;
  const isR18=word=>R18_WORDS.test(String(word).replace(R18_NEGATION,''));
  const r18Field=row=>/姿勢/.test(row.label)?'pose':row.label==='JOB'?'job':'';
  const r18Key=field=>field==='pose'?'void-pocket-rng-r18-filter':'void-pocket-rng-r18-filter-'+field;
  const r18Filter={};
  for(const field of ['pose','job'])try{r18Filter[field]=localStorage.getItem(r18Key(field))==='1';}catch{r18Filter[field]=false;}
  const rngChoices=row=>r18Filter[r18Field(row)]?row.choices.filter(word=>!isR18(word)):row.choices;
  function fillRngSelect(row,select){
    select.replaceChildren(new Option('略過此欄',''));
    const choices=rngChoices(row);
    // 鎖定中的 R18 值仍保留在選單，讓使用者看得到目前選了什麼
    if(row.value&&!choices.includes(row.value))select.add(new Option(row.value,row.value));
    for(const word of choices)select.add(new Option(word,word));
    select.value=row.value;
  }
  function renderRng(){
    if(!rngBank)return;
    const mode=$('rng-mode').value;
    const rows=rngDrafts[mode] ||= rngBank[mode].filter(row=>row.choices.some(word=>typeof word==='string'&&word.trim()))
      .map(row=>({label:row.label, choices:row.choices.filter(word=>typeof word==='string'&&word.trim()), weights:row.weights||{}, value:'', locked:false}));
    rngFields=rows.map(row=>{
      const wrapper=document.createElement('div');
      wrapper.className='rng-row';
      const label=document.createElement('label');
      label.textContent=row.label;
      const select=document.createElement('select');
      fillRngSelect(row,select);
      select.onchange=()=>{row.value=select.value;rngPreview();};
      label.append(select);
      const lockLabel=document.createElement('label');
      const lock=document.createElement('input');
      lock.type='checkbox';
      lock.checked=row.locked;
      lock.onchange=()=>{row.locked=lock.checked;};
      lockLabel.append(lock,' 鎖定');
      const field=r18Field(row);
      if(field){
        wrapper.classList.add('rng-row-r18');
        const filterLabel=document.createElement('label');
        const filter=document.createElement('input');
        filter.type='checkbox';
        filter.checked=r18Filter[field];
        filterLabel.title='勾選後不抽、也不列出露點／性行為等 R18 內容';
        filter.onchange=()=>{
          r18Filter[field]=filter.checked;
          try{localStorage.setItem(r18Key(field),filter.checked?'1':'0');}catch{}
          // 目前選到 R18 姿勢又沒鎖定 → 換成一個安全的
          if(filter.checked&&!row.locked&&row.value&&isR18(row.value)){
            const safe=rngChoices(row);
            row.value=safe.length?pickWeighted(safe,row.weights):'';
          }
          fillRngSelect(row,select);
          rngPreview();
          const removed=row.choices.length-rngChoices(row).length;
          toast(filter.checked?`${row.label} R18 過濾已開，排除 ${removed} 個`:`${row.label} R18 過濾已關`);
        };
        filterLabel.append(filter,' R18 過濾');
        wrapper.append(label,lockLabel,filterLabel);
      }else wrapper.append(label,lockLabel);
      return {row,select,wrapper};
    });
    layoutRngFields();
  }
  async function loadRng(){
    if(rngBank||rngLoading)return;
    rngLoading=true;
    $('rng-state').textContent='讀取電腦上的 RNG 辭庫…';
    try{rngBank=await api('/api/rng');$('rng-state').textContent='可挑選、鎖定欄位，或重抽未鎖定欄位。';renderRng();}
    catch(error){$('rng-state').textContent=error.message;}
    finally{rngLoading=false;}
  }
  $('rng-mode').onchange=()=>{renderRng();rngPreview();};
  $('rng-roll').onclick=()=>{
    if(!rngBank){void loadRng();return;}
    rollRng();
  };
  // 共用辭庫會給權重：你收藏／高分作品常用的詞比較容易被抽到（沒給權重的都是 1）
  function pickWeighted(choices,weights){
    if(!weights||!Object.keys(weights).length)return choices[Math.floor(Math.random()*choices.length)];
    let total=0;const cumulative=choices.map(word=>total+=Math.max(0.01,Number(weights[word])||1));
    const target=Math.random()*total;
    return choices[cumulative.findIndex(sum=>sum>=target)]??choices[choices.length-1];
  }
  // labels：只重抽這些欄（部位搭配改了哪區就重抽哪區）；不給就重抽全部未鎖定欄。
  function rollRng(labels=null){
    if(!rngBank)return;
    for(const {row,select} of rngFields){
      if(row.locked||labels&&!labels.has(row.label)||rowSkipped(row))continue;
      const pool=mixCandidates(row,rngChoices(row));
      const choices=pool.length>1?pool.filter(word=>word!==row.value):pool;
      if(choices.length)row.value=pickWeighted(choices,toneWeights(row));
      select.value=row.value;
    }
    rngPreview();
  }
  // 送去生成＝用 RNG 提示詞取代草稿，直接用生成頁目前的設定送出，留在 RNG 頁
  async function sendRngGenerate(){
    const words=$('rng-preview').value.trim();
    if(!words){toast('先抽詞或填入提示詞');return;}
    $('gen-prompt').value=words;
    saveForm();
    if($('generate-submit').disabled){toast('目前無法直接生成（電腦未連線、模型未載入或正在送出），提示詞已放進草稿');tab('generate');return;}
    const button=$('rng-send');
    button.disabled=true;
    try{if(await submitGeneration(null,true))void learnFromDraw(rngBeforePFormat??words);}
    finally{button.disabled=false;}
  }
  // 從抽詞學習：送出成功後，把各欄抽到的條目與預覽框裡手動加的詞記進共用辭庫（只有「角色」辭庫）
  async function learnFromDraw(prompt){
    if($('rng-mode').value!=='character')return;
    const fields=rngFields.filter(({row})=>row.value).map(({row})=>({label:row.label,value:row.value}));
    try{
      const {result}=await send('/api/rng/draw',{fields,prompt});
      // 本頁先照伺服器規則加 1（同一條目最多 +10），重新載入時再以伺服器為準
      if(result?.bumped)for(const {row} of rngFields){
        if(!row.value)continue;
        const drawn=row.drawn||={};
        if((drawn[row.value]||0)>=10)continue;
        drawn[row.value]=(drawn[row.value]||0)+1;
        row.weights[row.value]=(row.weights[row.value]||1)+1;
      }
      if(result?.extra?.length)toast(`辭庫新增 ${result.extra.length} 個詞：${result.extra.slice(0,3).join('、')}${result.extra.length>3?'…':''}`);
    }catch{}
  }
  $('rng-send').onclick=()=>void sendRngGenerate();
  function removeAnimatedStyle(prompt){
    const styleTag=/^(?:(?:high[- ]detail|vivid|professional|soft|flat|clean|delicate|crisp|classic)\s+)*(?:(?:2d\s+)?(?:anime|manga|cartoon|animation|animated)(?:[- ](?:style|art|illustration|aesthetic|quality|rendering))*|(?:cel|cell)[- ]shad(?:ed|ing)|line\s?art|linework|(?:日系)?(?:動漫|動畫|漫畫)(?:風格|風|插畫|渲染)?|賽璐璐(?:上色|陰影)?|線稿)$/iu;
    const styleModifier=/\b(?:anime|manga|cartoon|animation)(?:[- ]style)?\s+|(?:日系)?(?:動漫|動畫|漫畫)(?:風格|風)/giu;
    const tags=[];
    let start=0, depth=0;
    for(let i=0;i<prompt.length;i++){
      const char=prompt[i];
      if('([<'.includes(char))depth++;
      if(')]>'.includes(char))depth=Math.max(0,depth-1);
      if(!depth&&/[,，\r\n]/u.test(char)){
        tags.push(prompt.slice(start,i));
        start=i+1;
      }
    }
    tags.push(prompt.slice(start));
    let changed=false;
    const cleaned=tags.map(tag=>{
      const text=tag.trim();
      const unweighted=text.replace(/^[(\[]+|[)\]]+$/g,'').replace(/:\s*\d+(?:\.\d+)?$/,'').trim();
      const result=styleTag.test(unweighted)?'':text.startsWith('<')?text:text.replace(styleModifier,'').trim();
      changed ||= result!==text;
      return result;
    });
    return changed?cleaned.filter(Boolean).join(', '):prompt;
  }
  $('rng-realistic').onclick=()=>{
    const preview=$('rng-preview');
    if(!preview.value.trim()){toast('先抽詞或填入提示詞');return;}
    const cleaned=removeAnimatedStyle(preview.value);
    if(cleaned===preview.value){toast('未找到動漫風格詞');return;}
    resetPFormat();
    setRngUndo(preview.value);
    preview.value=cleaned;
    toast('已清理提示詞預覽');
  };
  $('rng-preview').addEventListener('input',()=>setRngUndo());
  $('rng-undo-realistic').onclick=()=>{
    resetPFormat();
    $('rng-preview').value=rngBeforeRealistic;
    setRngUndo();
  };
  $('caption-rng').onclick=()=>{
    const labels={subject:'主體',clothing:'服裝',composition:'構圖',lighting:'光線',setting:'環境',colors:'色彩'};
    const raw=$('rec-text').value.trim();
    captionFields=raw.split(/\r?\n/).map(line=>line.match(/^\s*[*\-]*\s*(\w+)\s*:\s*(.+)$/))
      .filter(match=>match&&labels[match[1].toLowerCase()]).map(match=>({label:labels[match[1].toLowerCase()],value:match[2].trim(),enabled:true}));
    rngPrefix=captionFields.length?'':raw;
    renderCaptionFields();rngPreview();tab('rng');
  };
  $('rng-save-recipe').onclick=()=>{
    const prompt=$('rng-preview').value.trim();if(!prompt){toast('請先填入配方');return;}
    localStorage.setItem('void-pocket-rng-recipe',JSON.stringify({mode:$('rng-mode').value,prompt,rngPrefix,captionFields,drafts:rngDrafts}));
    toast('配方已儲存在這台裝置');
  };
  $('rng-load-recipe').onclick=()=>{
    const recipe=load('void-pocket-rng-recipe',null);if(!recipe){toast('尚未儲存配方');return;}
    $('rng-mode').value=recipe.mode;rngPrefix=recipe.rngPrefix;captionFields=recipe.captionFields;Object.assign(rngDrafts,recipe.drafts);
    resetPFormat();renderRng();renderCaptionFields();setRngUndo();$('rng-preview').value=recipe.prompt;
  };

  let rpState, rpBusy=false;
  function latestRoleplayPrompt(){
    return rpState?.history.findLast(entry=>entry.role==='assistant'&&(entry.prompt||Object.hasOwn(entry,'rawPrompt')))?.prompt;
  }
  function roleplayBusy(busy){
    rpBusy=busy;
    $('rp-submit').disabled=busy||!rpState;
    $('rp-generate').disabled=busy||!latestRoleplayPrompt();
    $('rp-refresh').disabled=busy;
    $('rp-slot').disabled=busy||!rpState?.slots.length;
  }
  let realBackup=null;
  $('gen-cfg').addEventListener('input',syncNegative);
  $('gen-dice').onclick=async()=>{const button=$('gen-dice');if(button.disabled)return;button.disabled=true;try{if(!rngBank)await loadRng();if(!rngBank){toast('讀不到電腦上的 RNG 辭庫');return;}if($('rng-mode').value!=='character'){$('rng-mode').value='character';renderRng();}rollRng();let words=$('rng-preview').value.trim();if(!words){toast('這次沒擲出詞，再按一次');return;}let diceD=false;if(['zimage','klein'].includes(engine)){try{const result=VoidPFormat.describe(words,{formatter:VoidPromptFormatter,lexicon:VoidLexicon});if(result.count){words=result.text;diceD=true;}}catch(error){toast('D 格式轉換失敗，改用一般格式');}}else if($('gen-dice-pformat')?.checked){try{const result=VoidPFormat.local(words,{formatter:VoidPromptFormatter,lexicon:VoidLexicon});if(result.count)words=result.text;}catch(error){toast('Prompt 格式轉換失敗，改用一般格式');}}$('gen-prompt').value=words;$('gen-prompt').dispatchEvent(new Event('input',{bubbles:true}));saveForm();toast('🎲 已擲一組'+(diceD?' · D 格式':'')+'（RNG：角色），再按換一組');}finally{button.disabled=false;}};
  // 骰子 Prompt 格式勾選：記在這支手機
  try{const box=$('gen-dice-pformat');box.checked=localStorage.getItem('void-pocket-dice-pformat')==='1';box.addEventListener('change',()=>{try{localStorage.setItem('void-pocket-dice-pformat',box.checked?'1':'0');}catch{}});}catch{}
  $('gen-paste').onclick=async()=>{const box=$('gen-prompt');let text='';try{text=await navigator.clipboard.readText();}catch{box.focus();toast('瀏覽器不允許直接讀取剪貼簿，請長按輸入框選「貼上」');return;}if(!text){toast('剪貼簿是空的');return;}const start=box.selectionStart??box.value.length,end=box.selectionEnd??start;box.value=box.value.slice(0,start)+text+box.value.slice(end);box.selectionStart=box.selectionEnd=start+text.length;box.dispatchEvent(new Event('input',{bubbles:true}));saveForm();toast('已貼上');};
  $('gen-copy').onclick=async()=>{const box=$('gen-prompt');if(!box.value){toast('提示詞是空的');return;}try{await navigator.clipboard.writeText(box.value);toast('已複製提示詞');}catch{try{box.focus();box.select();toast(document.execCommand('copy')?'已複製提示詞':'無法複製，請手動選取');}catch{toast('無法複製，請手動選取');}}};
  $('gen-real').onclick=async()=>{const box=$('gen-prompt'),text=box.value.trim(),button=$('gen-real');if(!text){toast('請先輸入提示詞');return;}if(generationMode!=='txt2img'){toast('一鍵寫實只用在文生圖，請先切回文字生圖');return;}const target=(catalog?.models?.moody||[]).length&&catalog?.profiles?.engines?.moody?.enabled!==false?'moody':null;if(!target){toast('找不到 Moody Moss（寫實引擎）');return;}button.disabled=true;toast('正在改寫成寫實提示詞…');try{const result=await send('/api/prompt-adapt',{prompt:text,engine:target,mode:'realistic'});if(!result.adapted){toast(result.reason==='busy'?'顯卡忙碌，等目前任務結束再按':result.reason==='declined'?'這段提示詞無法改寫成寫實':'提示詞改寫器沒回應，請稍後再試');return;}realBackup={prompt:text,engine};if(engine!==target)chooseEngine(target);box.value=result.prompt;if(result.negative&&!$('gen-negative').value.trim())$('gen-negative').value=result.negative;saveForm();$('gen-real-undo').hidden=false;toast('已改成寫實提示詞，引擎切到 Moody Moss，確認後再送出');}catch(error){toast('改寫失敗：'+error.message);}finally{button.disabled=false;}};
  $('gen-real-undo').onclick=()=>{if(!realBackup)return;const backup=realBackup;realBackup=null;if(engine!==backup.engine)chooseEngine(backup.engine);$('gen-prompt').value=backup.prompt;saveForm();$('gen-real-undo').hidden=true;toast('已還原原本的提示詞');};
  $('rp-generate').onclick=async()=>{
    const prompt=latestRoleplayPrompt();
    if(rpBusy||!prompt)return;
    roleplayBusy(true);
    try{
      const rpForm={...formData('txt2img'),prompt,count:1};await maybeAdapt(rpForm);await send('/api/jobs',{kind:'generate',...rpForm});
      toast('已提交生圖，可在「任務」查看進度');
      void refresh();
    }catch(error){toast(error.message);}
    finally{roleplayBusy(false);}
  };
  function roleplayEntry(role,content,prompt){
    const article=document.createElement('article');
    article.className='result rp-entry';
    const speaker=document.createElement('strong');
    speaker.textContent=role==='user'?'你':'角色';
    const message=document.createElement('p');
    message.textContent=content;
    article.append(speaker,message);
    if(prompt){
      const editor=document.createElement('textarea');
      editor.rows=3;
      editor.value=prompt;
      editor.setAttribute('aria-label','此刻生圖 Prompt');
      const actions=document.createElement('div');
      actions.className='two';
      const clear=document.createElement('button');
      clear.type='button';
      clear.textContent='清除';
      clear.setAttribute('aria-label','清除此刻生圖 Prompt');
      clear.onclick=()=>{editor.value='';};
      for(const [label,append] of [['追加到生成',true],['取代生成草稿',false]]){
        const button=document.createElement('button');
        button.type='button';
        button.textContent=label;
        button.onclick=()=>{
          const text=editor.value.trim();
          if(!text){toast('請先填入提示詞');return;}
          $('gen-prompt').value=[append?$('gen-prompt').value.trim():'',text].filter(Boolean).join(', ');
          saveForm();
          tab('generate');
        };
        actions.append(button);
      }
      const tools=document.createElement('div');
      tools.className='prompt-tools';
      tools.append(clear);
      article.append(tools,editor,actions);
    }
    $('rp-history').append(article);
    return message;
  }
  function renderRoleplay(state){
    rpState=state;
    const slots=$('rp-slot');
    slots.replaceChildren(new Option('未命名劇情',''),...state.slots.map(name=>new Option(name,name)));
    slots.options[0].disabled=true;
    slots.value=state.slot;
    $('rp-character').textContent=state.character||'送出第一句即可開始預設劇情。';
    $('rp-history').replaceChildren();
    for(const entry of state.history)roleplayEntry(entry.role,entry.content,entry.prompt);
    // 圖片傳出後的劇情分支：點了讓角色往那個方向演（和 Telegram 的 🔀 按鈕相同）。
    const last=state.history.at(-1);
    if(last?.role==='assistant'&&last.options?.length){
      const box=document.createElement('div');
      box.className='rp-options';
      box.setAttribute('aria-label','劇情分支');
      for(const option of last.options){
        const button=document.createElement('button');
        button.type='button';
        button.textContent='🔀 '+option;
        button.onclick=()=>{
          if(rpBusy)return;
          $('rp-input').value='（劇情走向：'+option+'）';
          $('rp-form').requestSubmit();
        };
        box.append(button);
      }
      $('rp-history').append(box);
    }
  }
  async function refreshRoleplay(){
    if(rpBusy)return;
    roleplayBusy(true);
    try{renderRoleplay(await api('/api/roleplay'));$('rp-status').textContent='';}
    catch(error){$('rp-status').textContent=error.message;}
    finally{roleplayBusy(false);}
  }
  $('rp-refresh').onclick=refreshRoleplay;
  $('rp-slot').onchange=async()=>{
    roleplayBusy(true);
    try{
      renderRoleplay(await send('/api/roleplay',{action:'load',name:$('rp-slot').value,revision:rpState.revision}));
      $('rp-status').textContent='';
    }catch(error){
      $('rp-slot').value=rpState.slot;
      $('rp-status').textContent=error.message;
    }finally{roleplayBusy(false);}
  };
  $('rp-form').onsubmit=async event=>{
    event.preventDefault();
    const input=$('rp-input'),text=input.value.trim();
    if(rpBusy||!rpState||!text)return;
    roleplayBusy(true);
    $('rp-status').textContent='角色正在回應…';
    $('rp-history').querySelector('.rp-options')?.remove();
    roleplayEntry('user',text);
    const reply=roleplayEntry('assistant','');
    try{
      const response=await fetch('/api/roleplay',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'turn',text,revision:rpState.revision})});
      if(!response.ok){
        if(response.status===409)renderRoleplay(await api('/api/roleplay'));
        throw new Error((await response.json()).error||'劇情連線失敗');
      }
      const reader=response.body.getReader(),decoder=new TextDecoder();
      let pending='',completed=false;
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        const lines=(pending+decoder.decode(value,{stream:true})).split('\n');
        pending=lines.pop();
        for(const line of lines){
          if(!line)continue;
          const data=JSON.parse(line);
          if(data.error)throw new Error(data.error);
          if(data.reply)reply.textContent=data.reply;
          if(data.state){renderRoleplay(data.state);completed=true;}
        }
      }
      if(!completed)throw new Error('劇情連線中斷，請先同步進度。');
      if(input.value.trim()===text)input.value='';
      $('rp-status').textContent='';
    }catch(error){
      renderRoleplay(rpState);
      $('rp-status').textContent=error.message;
    }finally{roleplayBusy(false);}
  };

  $('resource-profile').onchange=async()=>{
    const select=$('resource-profile');select.disabled=true;
    try{await send('/api/resources',{profile:select.value},'PATCH');toast('資源模式已更新');}
    catch(error){toast(error.message);}finally{select.disabled=false;}
  };
  $('connection').addEventListener('click',()=>{void api('/api/resources').then(result=>{$('resource-profile').value=result.profile;}).catch(error=>toast(error.message));});
  editStudio=new window.VoidEditStudio({api,send,toast,
    context:()=>({engine,mode:generationMode,chain:continuous(),upload:editUpload,anchor:referenceUpload,group:editGroup,parent:editParent}),
    reset:()=>{editUpload='';referenceUpload='';editGroup='';editParent='';$('gen-source-preview').hidden=true;$('gen-reference-preview').hidden=true;resetMask();updateButtons();},
    anchor:id=>{referenceUpload=id||'';if(id){$('gen-reference-preview').src='/upload/'+id;$('gen-reference-preview').hidden=false;}},
    select:image=>{if(image?.meta?.engine==='sd'){$('gen-continuous').checked=true;setGenerationMode('img2img');chooseEngine('sd');}return selectEditImage('main',null,image);},
    changed:()=>{if(catalog)chooseEngine(engine,false);else syncContinuous();},
    restore:saved=>{editUpload=saved.upload||'';referenceUpload=saved.anchor||'';editGroup=saved.group||'';editParent=saved.parent||'';if(editUpload){$('gen-source-preview').src='/upload/'+editUpload;$('gen-source-preview').hidden=false;}if(referenceUpload){$('gen-reference-preview').src='/upload/'+referenceUpload;$('gen-reference-preview').hidden=false;}}
  });
  const recSaved=load('void-pocket-recognition',{});for(const [key,id]of Object.entries({engine:'rec-engine',style:'rec-style',detail:'rec-detail',instruction:'rec-instruction'}))if(recSaved[key])$(id).value=recSaved[key];recSettings();
  if(uploadId){$('rec-preview').src='/upload/'+uploadId;$('rec-preview').hidden=false;}
  engine=localStorage.getItem('void-pocket-gen-engine')||'qwen';if(!defaults[engine])engine='qwen';chooseEngine(engine,false);if(new URLSearchParams(location.search).has('edit')){$('gen-continuous').checked=true;setGenerationMode('img2img');tab('generate');}else if(new URLSearchParams(location.search).has('img2img')){$('gen-continuous').checked=false;setGenerationMode('img2img');chooseEngine('klein');$('gen-klein-strength').value='0.8';tab('generate');}else if(new URLSearchParams(location.search).has('gallery'))tab('gallery');else tab(localStorage.getItem('void-pocket-tab')||'generate');refresh();
  setInterval(()=>{if(!document.hidden)refresh();},3000);
  // 模型清單即時更新：電腦新放的模型／LoRA 不用重新整理頁面。每 60 秒、切回 Pocket 時、按 ↻ 都會重新讀一次，只換選單、不動已填的內容。
  let catalogChecking=false;
  async function refreshCatalog(manual=false){if(catalogChecking||!online||!catalog)return;catalogChecking=true;try{const next=await api('/api/catalog');const pick=c=>JSON.stringify([c.models,c.loras,c.animaLoras,c.sdEditModels]);const modelsChanged=pick(next)!==pick(catalog);catalog=next;syncRecognitionOptions();if(!modelsChanged){if(manual)toast('模型清單已是最新');return;}options('gen-model',currentModels(),$('gen-model').value);options('gen-lora',loraChoices(),$('gen-lora').value,true);for(const row of $('extra-loras').children){const select=row.querySelector('select');const value=select.value;select.replaceChildren(new Option('不使用',''),...loraChoices().map(name=>new Option(name,name)));select.value=value;}toast('模型清單已更新');}catch(error){if(manual)toast(error.message);}finally{catalogChecking=false;}}
  setInterval(()=>{if(!document.hidden)refreshCatalog();},60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCatalog();});
  document.addEventListener('click',event=>{if(event.target?.id==='gen-model-refresh')refreshCatalog(true);});document.addEventListener('visibilitychange',()=>{if(!document.hidden){refresh();if(document.body.dataset.tab==='gallery')loadGallery().catch(()=>{});}});
  if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
})();
