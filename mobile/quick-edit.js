/* 改圖（仿 Grok Image）：上傳一張圖 → 直接用中文說要怎麼改 → 結果可以接著改。
   模型兩種：Klein 9B 連續改圖（快、照指令）、Qwen-Image 2.1 改圖（最像原圖）。 */
(()=>{
  const $=id=>document.getElementById(id);
  const KEY='void-pocket-quickedit';
  const KEEP='除了這個修改以外，保持同一個人：臉、髮型、髮色、服裝、配件與畫風都不變。';
  // 精準模式：先用 Qwen-VL 看一次原圖，列出要保留的人物特徵（每一版只看一次）
  const LOOK='只描述圖中人物的外觀，用繁體中文寫成一行，以逗號分隔，依序寫：性別與年齡感、髮色與髮型（含辮子、瀏海、髮飾）、眼睛顏色與臉部特徵、服裝（上身、下身、鞋襪，含顏色、材質與款式）、配件（項圈、項鍊、手環、臂環、緞帶等）、畫風（寫實照片、cosplay 照片或動漫插畫）。不要寫姿勢、動作、表情、背景與構圖。不確定的細節略過，不要猜測。';
  const precise=(text,look)=>`${text}。除了上面要修改的部分以外，其他都保持原圖一樣：${look}。同一個人、同樣的臉與畫風。`;
  let state;try{state=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{state={};}
  if(!Array.isArray(state.versions))state.versions=[];
  if(!['klein','qwen'].includes(state.engine))state.engine='klein';
  // 參考圖（衣服、場景、姿勢）：原圖之外最多 3 張，Klein／Qwen 都會一起看；換一張圖時保留
  const MAX_REFS=3;
  let refs;try{refs=JSON.parse(localStorage.getItem(KEY+'-refs')||'[]');}catch{refs=[];}
  if(!Array.isArray(refs))refs=[];refs=refs.filter(item=>item&&item.upload&&item.url).slice(0,MAX_REFS);
  const saveRefs=()=>localStorage.setItem(KEY+'-refs',JSON.stringify(refs));
  const refHint=()=>`第 1 張是要修改的原圖，第 ${refs.length===1?'2 張':'2～'+(refs.length+1)+' 張'}是參考圖。`;
  let busy=false,catalog=null,live='',socket=null;
  const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
  async function api(path,options={}){
    const response=await fetch(path,options);const text=await response.text();let data={};
    try{data=text?JSON.parse(text):{};}catch{throw new Error('服務回應異常，請重試');}
    if(!response.ok)throw new Error(data.error||`連線失敗（${response.status}）`);
    return data;
  }
  const post=(path,data)=>api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  function toast(message){const box=$('toast');if(!box)return;box.textContent=message;box.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>{box.hidden=true;},2800);}
  const current=()=>state.versions[state.current]||null;

  function render(){
    const version=current();
    $('qe-image').hidden=!version;$('qe-empty').hidden=!!version;
    const shown=busy&&live?live:version?.url;
    if(shown&&$('qe-image').getAttribute('src')!==shown)$('qe-image').src=shown;
    $('quickedit').classList.toggle('qe-live',busy&&!!live);
    $('qe-download').hidden=!version?.gallery;
    if(version?.gallery){$('qe-download').href=version.url+(version.url.includes('?')?'&':'?')+'download=1';$('qe-download').download='void-edit.png';}
    $('qe-new').hidden=!version;
    const strip=$('qe-strip');strip.hidden=state.versions.length<2;
    strip.replaceChildren(...state.versions.map((item,index)=>{
      const button=document.createElement('button');button.type='button';button.setAttribute('aria-pressed',String(index===state.current));
      button.setAttribute('aria-label',index?`第 ${index} 次修改`:'原圖');
      const img=document.createElement('img');img.src=item.url;img.alt='';button.append(img);
      button.onclick=()=>{if(busy)return;state.current=index;save();render();};
      return button;
    }));
    if(busy&&version){
      // 生成中的佔位縮圖（轉圈），完成後換成新的一版
      const pending=document.createElement('button');pending.type='button';pending.className='qe-pending';pending.setAttribute('aria-pressed','true');pending.setAttribute('aria-label','生成中');pending.append(document.createElement('i'));
      strip.querySelectorAll('[aria-pressed=true]').forEach(button=>button.setAttribute('aria-pressed','false'));
      strip.insertBefore(pending,strip.children[state.current+1]||null);strip.hidden=false;
    }
    document.querySelectorAll('[data-qe-engine]').forEach(button=>{
      const engine=button.dataset.qeEngine;
      button.classList.toggle('selected',engine===state.engine);
      button.disabled=!!catalog&&!(engine==='klein'?catalog.kleinContinuous:catalog.qwenEdit);
    });
    $('qe-submit').disabled=busy||!version;
    $('qe-file').disabled=$('qe-gallery').disabled=$('qe-ref-file').disabled=busy;
    renderRefs();
  }
  function renderRefs(){
    const items=refs.map((item,index)=>{
      const button=document.createElement('button');button.type='button';button.className='qe-ref-item';button.disabled=busy;
      button.setAttribute('aria-label',`移除參考圖 ${index+2}`);
      const img=document.createElement('img');img.src=item.url;img.alt='';
      const tag=document.createElement('span');tag.className='qe-ref-tag';tag.textContent=`圖${index+2}`;
      button.append(img,tag);
      button.onclick=()=>{if(busy)return;refs.splice(index,1);saveRefs();render();};
      return button;
    });
    if(refs.length<MAX_REFS){
      const add=document.createElement('button');add.type='button';add.className='qe-ref-add';add.disabled=busy;add.textContent='＋';
      add.setAttribute('aria-label','加入參考圖');add.onclick=()=>$('qe-ref-file').click();
      items.push(add);
    }
    $('qe-refs').replaceChildren(...items);
  }
  async function addRef(file){
    if(!file||busy||refs.length>=MAX_REFS)return;
    setBusy('上傳參考圖…');
    try{
      const body=new FormData();body.append('image',await shrink(file),file.name||'reference.jpg');
      const uploaded=await api('/api/upload',{method:'POST',body});
      refs.push({upload:uploaded.id,url:uploaded.url});saveRefs();
      toast(`已加入參考圖 ${refs.length+1}，說明時可以寫「圖${refs.length+1}的衣服」`);
    }catch(error){toast(error.message);}
    finally{setBusy('');}
  }
  function setBusy(text){busy=!!text;$('qe-busy').hidden=!busy;$('qe-busy-text').textContent=text||'';$('quickedit').classList.toggle('qe-working',busy);if(!busy)stopLive();render();}
  // 即時預覽：電腦每算幾步就傳一張小圖過來，霧化畫面逐步變清楚
  function watchLive(id){
    stopLive();
    try{
      socket=new WebSocket(location.origin.replace(/^http/,'ws')+'/api/jobs/'+encodeURIComponent(id)+'/preview');socket.binaryType='arraybuffer';
      socket.onmessage=event=>{
        if(!(event.data instanceof ArrayBuffer)||event.data.byteLength<8)return;
        const header=new DataView(event.data);if(header.getUint32(0)!==1)return;
        const url=URL.createObjectURL(new Blob([event.data.slice(8)],{type:header.getUint32(4)===2?'image/png':'image/jpeg'}));
        if(live)URL.revokeObjectURL(live);live=url;render();
      };
    }catch{/* 沒有預覽就只顯示霧化動畫 */}
  }
  function stopLive(){if(socket){socket.onmessage=null;socket.close();socket=null;}if(live){URL.revokeObjectURL(live);live='';}}

  async function shrink(file,max=2048){
    if(!file.type.startsWith('image/')||file.type==='image/gif')return file;
    const bitmap=await createImageBitmap(file).catch(()=>null);if(!bitmap)return file;
    const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
    if(scale===1&&file.size<6e6){bitmap.close?.();return file;}
    const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
    return await new Promise(resolve=>canvas.toBlob(blob=>resolve(blob||file),'image/jpeg',.93));
  }
  async function start(file){
    if(!file||busy)return;
    setBusy('正在上傳…');
    try{
      const body=new FormData();body.append('image',await shrink(file),file.name||'edit.jpg');
      const uploaded=await api('/api/upload',{method:'POST',body});
      state={engine:state.engine,versions:[{upload:uploaded.id,url:uploaded.url}],current:0,group:crypto.randomUUID()};save();
      toast('圖片已上傳，直接用中文說要怎麼改');
    }catch(error){toast(error.message);}
    finally{setBusy('');}
  }
  function useGallery(image){
    if(!image||busy)return;
    state={engine:state.engine,versions:[{gallery:image.id,url:image.url}],current:0,group:image.meta?.editGroup||crypto.randomUUID()};save();render();
    toast('已選好圖片，直接用中文說要怎麼改');
  }
  // 輸出尺寸跟著目前這張的比例，總像素約 1MP；Klein 取 16 的倍數，Qwen 取 32 的倍數
  function outputSize(engine){
    const img=$('qe-image'),w=img.naturalWidth||1024,h=img.naturalHeight||1024,step=engine==='qwen'?32:16;
    const scale=Math.sqrt(1048576/(w*h)),fit=n=>Math.max(256,Math.min(2048,Math.round(n*scale/step)*step));
    return {width:fit(w),height:fit(h)};
  }
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function runJob(job,label,preview=false){
    const {ids}=await post('/api/jobs',job);
    const id=ids[0];let record;if(preview)watchLive(id);
    for(;;){
      await sleep(1500);
      record=await api('/api/jobs/'+encodeURIComponent(id));
      if(['done','error','cancelled'].includes(record.state))break;
      const p=record.progress||{};
      setBusy(record.state==='queued'?'排隊中……':p.max?`${label} ${Math.round(p.value/p.max*100)}%`:p.phase==='saving'?'快好了……':label);
    }
    if(record.state!=='done')throw new Error(record.state==='cancelled'?'已取消':(record.error||'改圖失敗'));
    return record;
  }
  async function submit(){
    const version=current(),text=$('qe-prompt').value.trim();
    if(busy||!version)return;
    const engine=state.engine,from=state.current;
    setBusy('準備中……');
    try{
      if(!version.upload){const uploaded=await api('/api/upload/gallery/'+encodeURIComponent(version.gallery),{method:'POST'});version.upload=uploaded.id;save();}
      let prompt=!text?'':$('qe-keep').checked?`${text}。${KEEP}`:text;
      if(text&&$('qe-precise').checked){
        if(!version.look){
          setBusy('看懂原圖中……');
          version.look=await runJob({kind:'caption',engine:'qwen',upload:version.upload,instruction:LOOK},'看懂原圖中……').then(record=>String(record.result?.text||'').trim().replace(/[。.\s]+$/,''));
          save();
        }
        if(version.look)prompt=precise(text,version.look);
      }
      if(refs.length&&text)prompt=refHint()+prompt;
      window.__qePrompt=prompt;
      const job={kind:'generate',engine,mode:'img2img',upload:version.upload,prompt,negative:'',seed:-1,count:1,...outputSize(engine),
        ...(engine==='klein'?{continuous:true,editGroup:state.group||(state.group=crypto.randomUUID()),parent:version.gallery||''}:{}),
        ...(refs.length?{referenceUploads:refs.map(item=>item.upload)}:{})};
      const record=await runJob(job,'生成中……',true);
      const galleryId=record.result?.gallery?.[0];
      const item=await api('/api/gallery/'+encodeURIComponent(galleryId));
      state.versions.splice(from+1,0,{gallery:galleryId,url:item.url,prompt:text||'（空白：轉真人）',engine});
      state.current=from+1;save();
      toast(`完成（${record.result.seconds||'?'} 秒），可以接著改`);
    }catch(error){toast(error.message);}
    finally{setBusy('');}
  }

  $('qe-file').onchange=event=>{void start(event.target.files[0]);event.target.value='';};
  $('qe-ref-file').onchange=event=>{void addRef(event.target.files[0]);event.target.value='';};
  $('qe-prompt').addEventListener('input',render);
  $('qe-prompt').addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();void submit();}});
  $('qe-submit').onclick=()=>void submit();
  $('qe-new').onclick=()=>{if(busy)return;state={engine:state.engine,versions:[],current:0};save();render();};
  document.querySelectorAll('[data-qe-engine]').forEach(button=>button.onclick=()=>{state.engine=button.dataset.qeEngine;save();render();});
  $('qe-image').onload=render;
  $('qe-precise').checked=localStorage.getItem(KEY+'-precise')==='1';
  $('qe-precise').onchange=()=>localStorage.setItem(KEY+'-precise',$('qe-precise').checked?'1':'0');
  api('/api/catalog').then(data=>{catalog=data;render();}).catch(()=>{});
  window.VoidQuickEdit={useGallery};
  render();
})();
