(() => {
  'use strict';
  const type='application/x-void-gallery-image';
  let dragged=null;
  const imageFile=file=>file&&(file.type.startsWith('image/')||/\.(png|jpe?g|webp|avif|bmp|gif)$/i.test(file.name));
  const hint=document.createElement('div');hint.className='void-drop-hint';hint.hidden=true;
  hint.textContent='放開圖片以載入 · 主圖／參考圖／辨識';document.body.append(hint);
  const reset=()=>{hint.hidden=true;document.querySelectorAll('.void-drop-active').forEach(el=>el.classList.remove('void-drop-active'));};
  function targetFor(target){
    const ref=target.closest('#studio-reference-controls,label[for="studio-ref"]');
    if(ref)return {node:ref,role:'ref'};
    const studio=target.closest('#studio-dialog');
    if(studio)return {node:target.closest('.studio-hero,.studio-asset')||studio,role:'main'};
    const caption=target.closest('#img2txt-section');
    if(caption)return {node:caption,role:'caption'};
    const source=target.closest('#img2img-section');
    if(source)return {node:source,role:'source'};
    if(target.closest('.main')&&['create',undefined].includes(document.body.dataset.fullView))
      return {node:document.getElementById('center-panel'),role:currentMode==='img2txt'?'caption':'source'};
    return null;
  }
  document.addEventListener('dragstart',event=>{
    const card=event.target.closest('.gallery-card');
    if(!card||!event.target.closest('img,.card-img-wrap'))return;
    const key=crypto.randomUUID();dragged={key,card};
    event.dataTransfer.setData(type,key);event.dataTransfer.effectAllowed='copy';
  },true);
  document.addEventListener('dragover',event=>{
    if(![...event.dataTransfer.types].some(value=>['Files',type,'text/uri-list'].includes(value)))return;
    const target=targetFor(event.target);if(!target)return;
    event.preventDefault();event.stopPropagation();event.dataTransfer.dropEffect='copy';
    reset();target.node?.classList.add('void-drop-active');hint.hidden=false;
  },true);
  document.addEventListener('dragleave',event=>{if(!event.relatedTarget)reset();},true);
  document.addEventListener('dragend',()=>{dragged=null;reset();},true);
  async function readDrop(event){
    const key=event.dataTransfer.getData(type);
    const card=key&&dragged?.key===key?dragged.card:null;
    // Every DataTransfer read happens here, before the first await (browsers clear it afterwards).
    const files=[...event.dataTransfer.files];
    const file=files.find(imageFile)||files[0];
    const uri=event.dataTransfer.getData('text/uri-list').split(/\r?\n/).find(line=>line&&!line.startsWith('#'));
    // A picture dragged from a web page: text/html holds the real <img src>, uri-list may be the link around it.
    const html=event.dataTransfer.getData('text/html');
    const htmlSrc=html?new DOMParser().parseFromString(html,'text/html').querySelector('img[src]')?.getAttribute('src'):null;
    if(card){
      const url=await _cardFullDataUrl(card);
      if(!url)throw new Error('無法讀取作品原圖，請重新整理圖庫');
      const response=await fetch(url);if(!response.ok)throw new Error('作品原圖讀取失敗');
      return new File([await response.blob()],'gallery-image.png',{type:'image/png'});
    }
    if(file)return file;
    const urls=[...new Set([htmlSrc,uri].filter(Boolean))];
    for(const candidate of urls){
      const loaded=await fetchImage(candidate).catch(()=>null);
      if(loaded)return loaded;
    }
    if(urls.length)throw new Error('這個網站不讓 VOID 直接讀圖：在圖片上按右鍵「複製圖片」，回到 VOID 按 Ctrl+V 貼上');
    throw new Error('請拖入圖片檔或 VOID 作品卡');
  }
  // Web image: try a normal fetch (works on CORS-friendly hosts), then a CORS <img> drawn to a canvas.
  async function fetchImage(raw){
    const url=new URL(raw,location.href);
    if(!/^(https?|data|blob):$/.test(url.protocol))return null;
    try{
      const response=await fetch(url.href,{mode:'cors',credentials:'omit'});
      if(response.ok){
        const blob=await response.blob();
        if(blob.type.startsWith('image/'))return new File([blob],'web-image.'+((blob.type.split('/')[1]||'png').replace('jpeg','jpg').replace('+xml','')),{type:blob.type});
      }
    }catch{}
    const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url.href;});
    const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
    canvas.getContext('2d').drawImage(img,0,0);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    return blob?new File([blob],'web-image.png',{type:'image/png'}):null;
  }
  document.addEventListener('drop',event=>{
    const target=targetFor(event.target);if(!target)return;
    if(![...event.dataTransfer.types].some(value=>['Files',type,'text/uri-list'].includes(value)))return;
    event.preventDefault();event.stopImmediatePropagation();reset();
    // Read DataTransfer before leaving the event: browsers clear it afterwards.
    const incoming=readDrop(event);dragged=null;
    void incoming.then(async file=>{
      if(file.size>32*1024*1024)throw new Error('請使用 32 MB 以內的圖片');
      if(target.role==='main'||target.role==='ref')await VoidStudio.addFile(file,target.role);
      else if(target.role==='caption'){setMode('img2txt');_load2txtFile(file);}
      else{setMode('img2img');if(currentMode!=='img2img')throw new Error('請先停止目前的任務再載入圖片');_loadImg2imgFile(file);}
    }).catch(error=>setStatus(error.message,'error'));
  },true);
  // Ctrl+V: paste a clipboard image (e.g. Win+Shift+S screenshot) into the current upload slot.
  // Text pastes are left alone.
  document.addEventListener('paste',event=>{
    const file=[...(event.clipboardData?.files||[])].find(imageFile);
    if(!file)return;
    const studio=document.getElementById('studio-dialog');
    let role;
    if(studio&&!studio.hidden)role=document.activeElement?.closest?.('#studio-reference-controls')?'ref':'main';
    else if(['create',undefined].includes(document.body.dataset.fullView))role=currentMode==='img2txt'?'caption':'source';
    else return;
    event.preventDefault();event.stopImmediatePropagation();
    void (async()=>{
      if(file.size>32*1024*1024)throw new Error('請使用 32 MB 以內的圖片');
      const named=new File([file],'pasted-image.'+((file.type.split('/')[1]||'png').replace('jpeg','jpg')),{type:file.type||'image/png'});
      if(role==='main'||role==='ref')await VoidStudio.addFile(named,role);
      else if(role==='caption'){setMode('img2txt');_load2txtFile(named);}
      else{setMode('img2img');if(currentMode!=='img2img')throw new Error('請先停止目前的任務再載入圖片');_loadImg2imgFile(named);}
      setStatus('已貼上截圖','ok');
    })().catch(error=>setStatus(error.message,'error'));
  },true);})();
