/* VOID FULL and Pocket read the same computer-owned gallery. */
window.VoidSharedGallery = (() => {
  const base='http://127.0.0.1:8090';
  let online=false,lastSignature='',refreshing=false;
  const pathOf=record=>[record.meta?.subfolder||'',record.meta?.filename||record.filename||''].filter(Boolean).join('/').replaceAll('\\','/');
  async function request(path,options={}) {
    const response=await fetch(base+path,{...options,signal:AbortSignal.timeout(12000)});
    const result=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(result.error||'共用服務連線失敗（'+response.status+'）');
    return result;
  }
  async function list(){
    const images=[];let total=Infinity;
    while(images.length<total){const page=await request('/api/gallery?offset='+images.length);total=page.total;if(!images.length)images.revision=page.revision;images.push(...page.images);if(!page.images.length)break;}
    return images;
  }
  function merge(local,remote){
    const byPath=new Map(),duplicates=[];
    for(const record of local){const path=pathOf(record);if(path){if(!byPath.has(path))byPath.set(path,record);}else duplicates.push(record);}
    const records=remote.map(image=>{
      const path=pathOf(image),prior=byPath.get(path);byPath.delete(path);
      return {...prior,id:prior?.id??null,title:prior?.title||image.name,thumbUrl:base+image.thumb,dataUrl:null,ts:image.mtime*1000,
        meta:{...prior?.meta,...image.meta,ts:image.mtime*1000,sharedId:image.id,sharedUrl:base+image.url,sharedFavorite:!!image.favorite}};
    });
    for(const record of [...byPath.values(),...duplicates])if(!record.meta?.sharedId&&!pathOf(record))records.push(record);
    return records.sort((a,b)=>(b.ts||0)-(a.ts||0));
  }
  async function load(local){
    try{const remote=await list();online=true;lastSignature=remote.revision||'';return merge(local,remote);}
    catch(error){online=false;console.warn('[VOID shared gallery]',error);return local;}
  }
  const send=(path,data,method='POST')=>request(path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  async function uploadFile(blob){
    const body=new FormData();body.append('image',blob,'studio-source.png');
    return request('/api/upload?preserve=1',{method:'POST',body});
  }
  const uploadAsset=async blob=>(await uploadFile(blob)).id;
  const submitJob=data=>send('/api/jobs',data);
  const saveProject=data=>send('/api/projects',data);
  const getProject=id=>request('/api/projects/'+encodeURIComponent(id));
  const listProjects=async()=>(await request('/api/projects')).projects;
  const cancelJob=id=>send('/api/jobs/'+encodeURIComponent(id)+'/cancel',{});
  const getJob=id=>request('/api/jobs/'+encodeURIComponent(id));
  let activeDesktopJob=null;
  async function runWorkflow(workflow,saveNodeId,meta,onProgress){
    const {ids}=await submitJob({kind:'workflow',engine:meta.engine||'sd',workflow,saveNodeId,meta,prompt:meta.prompt});
    activeDesktopJob=ids[0];
    let preview;
    try{
      preview=new WebSocket(base.replace(/^http/,'ws')+'/api/jobs/'+encodeURIComponent(ids[0])+'/preview');
      preview.binaryType='arraybuffer';
      preview.onmessage=event=>{
        if(activeDesktopJob!==ids[0]||!(event.data instanceof ArrayBuffer)||event.data.byteLength<8)return;
        const header=new DataView(event.data);
        if(header.getUint32(0)!==1)return;
        const mime=header.getUint32(4)===2?'image/png':'image/jpeg';
        if(typeof showLivePreview==='function')showLivePreview(URL.createObjectURL(new Blob([event.data.slice(8)],{type:mime})));
      };
    }catch(error){console.warn('即時預覽連線失敗，仍繼續等待成品',error);}
    try{
      const until=Date.now()+60*60*1000;
      while(Date.now()<until){
        const job=await getJob(ids[0]);onProgress?.(job);
        if(job.state==='done')return job;
        if(['error','cancelled'].includes(job.state))throw new Error(job.error||'任務已取消');
        await new Promise(resolve=>setTimeout(resolve,1000));
      }
      throw new Error('等待逾時，任務仍可從共用任務查看');
    }finally{
      activeDesktopJob=null;
      if(preview){preview.onmessage=null;preview.close();}
      if(typeof clearLivePreview==='function')clearLivePreview();
    }
  }
  const cancelDesktop=()=>activeDesktopJob?cancelJob(activeDesktopJob):Promise.resolve();
  const update=(id,data)=>send('/api/gallery/'+encodeURIComponent(id),data,'PATCH');
  const favorite=(id,value)=>update(id,{favorite:value});
  function sharedPanel(title){
    let panel=document.getElementById('void-shared-panel');
    if(!panel){
      panel=document.createElement('section');panel.id='void-shared-panel';
      panel.style.cssText='padding:10px;max-height:33vh;overflow:auto;border-bottom:1px solid var(--border,#444);';
      document.getElementById('center-tabs-bar').after(panel);
    }
    const heading=document.createElement('strong'), close=document.createElement('button');
    panel.hidden=false;
    heading.textContent=title;close.textContent='關閉';close.className='tb-btn';close.onclick=()=>{panel.hidden=true;panel.replaceChildren();};
    panel.replaceChildren(heading,' ',close,document.createElement('br'));
    return panel;
  }
  function editMetadata(meta,focus='tags'){
    const panel=sharedPanel('作品分類');
    const form=document.createElement('form'), status=document.createElement('p');
    status.setAttribute('role','status');
    const fields=Object.fromEntries([['albums','相簿'],['tags','標籤']].map(([key,name])=>{
      const label=document.createElement('label'), input=document.createElement('input');
      label.append(name+'（逗號分隔） ',input);input.value=(meta[key]||[]).join(', ');form.append(label,' ');
      return [key,input];
    }));
    const save=document.createElement('button');save.textContent='儲存分類';save.className='tb-btn';form.append(save,status);panel.append(form);
    form.onsubmit=async event=>{
      event.preventDefault();save.disabled=true;
      try{
        const values=Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value.split(/[,，]/).map(v=>v.trim()).filter(Boolean)]));
        await update(meta.sharedId,values);await loadSavedGallery();status.textContent='已同步分類';
      }catch(error){status.textContent=error.message;}finally{save.disabled=false;}
    };
    fields[focus].focus();
  }
  function showRecycle(){
    const panel=sharedPanel('回收區'), form=document.createElement('form'), input=document.createElement('input');
    input.type='search';input.placeholder='搜尋檔名、提示詞、標籤';input.setAttribute('aria-label','搜尋回收區');
    const search=document.createElement('button'), restore=document.createElement('button'), results=document.createElement('div'), status=document.createElement('p');
    results.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,82px);gap:8px;max-height:20vh;overflow:auto;padding:8px 2px';
    search.textContent='搜尋';restore.textContent='還原選取';restore.disabled=true;status.setAttribute('role','status');
    form.append(input,search);panel.append(form,results,restore,status);
    const empty=document.createElement('button'), confirm=document.createElement('div'), explanation=document.createElement('p');
    const cancel=document.createElement('button'), accept=document.createElement('button');
    empty.type=cancel.type=accept.type='button';empty.textContent='清空回收區';
    explanation.textContent='將全部 VOID 回收資料（包含搜尋條件以外的項目）移到 Windows 資源回收筒。之後需從 Windows 還原。';
    cancel.textContent='取消';accept.textContent='確認移到 Windows 資源回收筒';confirm.hidden=true;
    confirm.append(explanation,cancel,accept);panel.append(empty,confirm);
    empty.onclick=()=>{confirm.hidden=false;};
    cancel.onclick=()=>{confirm.hidden=true;};
    accept.onclick=async()=>{
      empty.disabled=accept.disabled=cancel.disabled=restore.disabled=search.disabled=input.disabled=true;
      status.textContent='正在移到 Windows 資源回收筒…';
      try{
        const result=await send('/api/trash/empty',{destination:'windows-recycle-bin'});
        confirm.hidden=true;await load();
        status.textContent='已移到 Windows 資源回收筒 '+result.moved+' 筆資料';
      }catch(error){await load().catch(()=>{});status.textContent=error.message;}
      finally{empty.disabled=accept.disabled=cancel.disabled=search.disabled=input.disabled=false;}
    };
    let revision=0;
    async function load(){
      const token=++revision;restore.disabled=true;results.replaceChildren();status.textContent='讀取回收區…';
      const {items}=await request('/api/trash?q='+encodeURIComponent(input.value));
      if(token!==revision)return;
      for(const item of items){
        const label=document.createElement('label'), check=document.createElement('input');
        check.type='checkbox';check.value=item.id;
        label.style.cssText='position:relative;display:grid;justify-items:center;gap:5px;padding:6px;border:1px solid var(--border,#343a43);border-radius:9px;background:var(--bg2,#15161b);cursor:pointer';
        check.style.cssText='position:absolute;top:5px;left:5px;z-index:1;accent-color:#b9da9a';
        const thumbnail=document.createElement('img');
        thumbnail.alt='';thumbnail.loading='lazy';thumbnail.width=56;thumbnail.height=56;
        thumbnail.style.cssText='object-fit:contain;flex:none;border-radius:5px';
        thumbnail.onerror=()=>{thumbnail.style.visibility='hidden';};
        thumbnail.src=base+'/api/trash/thumbnail/'+encodeURIComponent(item.id);
        const name=document.createElement('span');
        name.textContent=name.title=item.name;
        name.style.cssText='max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:10px';
        label.append(check,thumbnail,name);results.append(label);
      }
      status.textContent=items.length?'共 '+items.length+' 件作品':'沒有符合的作品';
    }
    results.onchange=()=>{restore.disabled=!results.querySelector(':checked');};
    const showError=error=>{status.textContent=error.message;};
    form.onsubmit=event=>{event.preventDefault();void load().catch(showError);};
    restore.onclick=async()=>{
      const ids=[...results.querySelectorAll(':checked')].map(box=>box.value);
      if(ids.length>100){status.textContent='每次最多還原 100 件作品';return;}
      if(!ids.length)return;
      restore.disabled=true;
      try{
        const result=await send('/api/trash/restore',{ids});
        await load();await loadSavedGallery();
        status.textContent='已還原 '+result.restored.length+' 件'+(result.failed.length?'；'+result.failed.length+' 件失敗：'+result.failed[0].error:'');
      }catch(error){showError(error);restore.disabled=false;}
    };
    void load().catch(showError);
  }
  /* 影片作品: a full-screen video gallery — poster grid, hover preview, big player with prev/next. */
  function videoStyles(){
    if(document.getElementById('vv-style'))return;
    const style=document.createElement('style');style.id='vv-style';
    style.textContent=`
#vv{position:fixed;inset:0;z-index:9000;background:var(--bg,#0d0e11);color:var(--text,#e8e8e8);display:flex;flex-direction:column}
#vv .vv-top{display:flex;gap:10px;align-items:center;padding:12px 18px;border-bottom:1px solid var(--border,#2a2d33);flex-wrap:wrap}
#vv .vv-top b{font-size:15px;letter-spacing:.04em}#vv .vv-count{opacity:.6;font-size:12px}
#vv input,#vv select{background:var(--bg2,#15161b);color:inherit;border:1px solid var(--border,#343a43);border-radius:7px;padding:7px 10px;font:inherit}
#vv .vv-grid{flex:1;overflow:auto;padding:16px 18px;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;align-content:start;grid-auto-rows:max-content}
#vv .vv-card{background:var(--bg2,#15161b);border:1px solid var(--border,#2a2d33);border-radius:10px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;text-align:left;padding:0;color:inherit;font:inherit}
#vv .vv-card:hover,#vv .vv-card:focus-visible{border-color:var(--accent,#b9da9a);outline:none}
#vv .vv-media{position:relative;flex:none;width:100%;aspect-ratio:3/4;background:#000;overflow:hidden}
#vv .vv-media img,#vv .vv-media video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#vv .vv-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:46px;height:46px;border-radius:50%;background:rgba(0,0,0,.55);display:grid;place-items:center;font-size:18px;pointer-events:none;transition:opacity .2s}
#vv .vv-card:hover .vv-play{opacity:0}
#vv .vv-dur{position:absolute;right:7px;bottom:7px;background:rgba(0,0,0,.7);border-radius:5px;padding:2px 6px;font-size:11px;font-variant-numeric:tabular-nums}
#vv .vv-info{padding:8px 10px 10px;display:grid;gap:3px}
#vv .vv-title{font-size:12px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.7em}
#vv .vv-sub{font-size:11px;opacity:.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vv .vv-view{position:absolute;inset:0;background:rgba(5,6,8,.97);display:none;grid-template-columns:1fr 320px}
#vv .vv-view.open{display:grid}
#vv .vv-stage{position:relative;display:grid;place-items:center;min-height:0;padding:16px}
#vv .vv-stage video{max-width:100%;max-height:calc(100vh - 32px);background:#000;border-radius:8px}
#vv .vv-nav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:64px;border-radius:8px;background:rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.12);color:#fff;font-size:22px;cursor:pointer}
#vv .vv-nav:disabled{opacity:.25;cursor:default}#vv .vv-prev{left:14px}#vv .vv-next{right:14px}
#vv .vv-side{border-left:1px solid var(--border,#2a2d33);padding:16px;overflow:auto;display:flex;flex-direction:column;gap:10px;font-size:13px}
#vv .vv-side p{margin:0;white-space:pre-wrap;word-break:break-word;line-height:1.5}
#vv .vv-side .vv-k{font-size:10px;letter-spacing:.12em;opacity:.55;text-transform:uppercase}
#vv .vv-actions{display:flex;gap:8px;flex-wrap:wrap}
#vv .vv-empty{grid-column:1/-1;opacity:.6;padding:40px 0;text-align:center}
@media(max-width:900px){#vv .vv-view{grid-template-columns:1fr}#vv .vv-side{display:none}}`;
    document.head.append(style);
  }
  const fmtDur=s=>{if(!s&&s!==0)return '';s=Math.round(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
  const fmtDate=t=>new Date(t*1000).toLocaleString('zh-TW',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const fmtSize=b=>b>1e6?(b/1e6).toFixed(1)+' MB':Math.round(b/1e3)+' KB';
  async function showVideos(){
    videoStyles();
    document.getElementById('vv')?.remove();
    const root=document.createElement('div');root.id='vv';root.setAttribute('role','dialog');root.setAttribute('aria-label','影片作品');
    root.innerHTML=`<div class="vv-top"><b>影片作品</b><span class="vv-count">讀取中…</span>
      <input type="search" class="vv-search" placeholder="搜尋提示詞或檔名" aria-label="搜尋影片">
      <select class="vv-sort" aria-label="排序"><option value="new">新的在前</option><option value="old">舊的在前</option><option value="long">長的在前</option></select>
      <span style="flex:1"></span><button type="button" class="tb-btn vv-close">關閉 Esc</button></div>
      <div class="vv-grid"></div>
      <div class="vv-view"><div class="vv-stage"><video controls playsinline crossorigin="anonymous"></video>
        <button type="button" class="vv-nav vv-prev" aria-label="上一部">‹</button><button type="button" class="vv-nav vv-next" aria-label="下一部">›</button></div>
        <aside class="vv-side"></aside></div>`;
    document.body.append(root);
    const $q=s=>root.querySelector(s), grid=$q('.vv-grid'), view=$q('.vv-view'), player=$q('.vv-stage video'), side=$q('.vv-side');
    let all=[],shown=[],current=-1;
    const close=()=>{player.pause();player.removeAttribute('src');root.remove();document.removeEventListener('keydown',keys);};
    function keys(event){
      if(event.target.matches?.('input,select,textarea'))return;
      if(event.key==='Escape'){event.preventDefault();view.classList.contains('open')?closeView():close();}
      else if(view.classList.contains('open')&&event.key==='ArrowLeft')open(current-1);
      else if(view.classList.contains('open')&&event.key==='ArrowRight')open(current+1);
    }
    document.addEventListener('keydown',keys);
    $q('.vv-close').onclick=close;
    function render(){
      const query=$q('.vv-search').value.trim().toLowerCase(), sort=$q('.vv-sort').value;
      shown=all.filter(v=>!query||(v.prompt+' '+v.name+' '+v.folder).toLowerCase().includes(query));
      shown.sort((a,b)=>sort==='old'?a.mtime-b.mtime:sort==='long'?(b.duration||0)-(a.duration||0):b.mtime-a.mtime);
      $q('.vv-count').textContent=`共 ${shown.length} 部${shown.length!==all.length?`（全部 ${all.length}）`:''}`;
      grid.replaceChildren(...shown.map((v,i)=>{
        const card=document.createElement('div');card.className='vv-card';card.tabIndex=0;card.setAttribute('role','button');
        card.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();card.click();}};
        card.innerHTML=`<div class="vv-media"><img loading="lazy" alt=""><span class="vv-play">▶</span>${v.duration?`<span class="vv-dur">${fmtDur(v.duration)}</span>`:''}</div>
          <div class="vv-info"><div class="vv-title"></div><div class="vv-sub"></div></div>`;
        card.querySelector('img').src=base+v.thumb;
        card.querySelector('img').onerror=e=>{e.target.style.display='none';};
        card.querySelector('.vv-title').textContent=v.prompt||v.name;
        card.querySelector('.vv-sub').textContent=fmtDate(v.mtime)+(v.folder?' · '+v.folder:'');
        card.title=v.name;
        let preview,timer;
        card.onmouseenter=()=>{timer=setTimeout(()=>{preview=document.createElement('video');preview.muted=true;preview.loop=true;preview.playsInline=true;preview.src=base+v.url;card.querySelector('.vv-media').append(preview);preview.play().catch(()=>{});},350);};
        card.onmouseleave=()=>{clearTimeout(timer);if(preview){preview.pause();preview.removeAttribute('src');preview.remove();preview=null;}};
        card.onclick=()=>{card.onmouseleave();open(i);};
        return card;
      }));
      if(!shown.length)grid.innerHTML='<div class="vv-empty">'+(all.length?'沒有符合的影片':'還沒有影片作品')+'</div>';
    }
    function open(index){
      if(index<0||index>=shown.length)return;
      current=index;const v=shown[index];
      view.classList.add('open');
      player.src=base+v.url;player.play().catch(()=>{});
      $q('.vv-prev').disabled=index===0;$q('.vv-next').disabled=index===shown.length-1;
      side.innerHTML=`<div class="vv-actions"><button type="button" class="tb-btn vv-back">← 回列表</button><a class="tb-btn vv-dl">下載</a><button type="button" class="tb-btn vv-cap">擷取畫面改圖</button></div>
        <div><div class="vv-k">提示詞</div><p class="vv-prompt"></p></div>
        <div><div class="vv-k">資訊</div><p class="vv-meta"></p></div>
        <div class="vv-count" style="margin-top:auto">${index+1} / ${shown.length} · ← → 切換 · Esc 返回</div>`;
      side.querySelector('.vv-prompt').textContent=v.prompt||'（沒有記錄提示詞）';
      side.querySelector('.vv-meta').textContent=[v.name,v.folder&&('資料夾：'+v.folder),v.width&&(v.width+' × '+v.height),v.duration&&(v.duration+' 秒'),fmtSize(v.size),fmtDate(v.mtime)].filter(Boolean).join('\n');
      side.querySelector('.vv-dl').href=base+v.url+'&download=1';
      side.querySelector('.vv-back').onclick=closeView;
      side.querySelector('.vv-cap').onclick=()=>{
        if(player.readyState<2){setStatus('請等影片載入','warn');return;}
        player.pause();
        try{
          const canvas=document.createElement('canvas');canvas.width=player.videoWidth;canvas.height=player.videoHeight;
          canvas.getContext('2d').drawImage(player,0,0);
          close();window.VoidStudio.open({url:canvas.toDataURL('image/png'),title:'影片擷取畫面'});
        }catch(error){setStatus(error.message,'error');}
      };
    }
    function closeView(){player.pause();view.classList.remove('open');grid.children[current]?.focus();}
    $q('.vv-prev').onclick=()=>open(current-1);$q('.vv-next').onclick=()=>open(current+1);
    player.onended=()=>{if(current<shown.length-1&&$q('.vv-auto')?.checked)open(current+1);};
    $q('.vv-search').oninput=render;$q('.vv-sort').onchange=render;
    try{
      ({videos:all}=await request('/api/videos'));
      render();
    }catch(error){grid.innerHTML='<div class="vv-empty"></div>';grid.firstChild.textContent='讀取影片失敗：'+error.message+'（Pocket 需要重開才有影片清單）';$q('.vv-count').textContent='';}
  }
  async function fullData(id){
    const response=await fetch(base+'/media/'+encodeURIComponent(id),{cache:'no-store',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw new Error('原圖讀取失敗');
    const blob=await response.blob();return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});
  }
  async function poll(){
    if(refreshing||document.hidden||window.voidGalleryClearing||typeof gallerySelectMode==='undefined'||gallerySelectMode||document.getElementById('modal-bg')?.classList.contains('open'))return;
    refreshing=true;
    try{const {revision:signature}=await request('/api/gallery?revisionOnly=1');if(signature!==lastSignature){const view=document.getElementById('gallery-view'),scroll=view?.scrollTop||0;await loadSavedGallery();if(view)view.scrollTop=scroll;}}catch{}finally{refreshing=false;}
  }
  async function renderJobs(){
    const target=document.getElementById('shared-jobs-results');
    if(!target||target.dataset.loading)return;
    target.dataset.loading='1';
    try{
      const {jobs}=await request('/api/jobs'), list=document.createDocumentFragment();
      const phases={saving:'正在存檔',preparing:'載入模型／準備素材',generating:'生成中'};
      const states={queued:'等待',submitting:'準備提交',running:'執行中',done:'已完成',error:'失敗',cancelled:'已取消'};
      for(const job of jobs.slice(0,40)){
        const row=document.createElement('div'), title=document.createElement('strong'), text=document.createElement('p');
        row.style.cssText='padding:8px 0;border-bottom:1px solid var(--border,#444)';
        const type=job.kind==='motion'?'轉影片':job.kind==='caption'?'圖片辨識':job.request.continuous?'連續改圖':job.request.mode==='img2img'?'圖生圖':'文生圖';
        const progress=job.state==='running'&&job.progress.max?' · '+job.progress.value+'/'+job.progress.max:'';
        const secs=job.state==='done'?job.updated-job.created:['running','submitting','queued'].includes(job.state)?Date.now()/1000-job.created:null;
        const took=secs>0?(job.state==='done'?' · 花費 ':' · 已 ')+(secs<60?secs.toFixed(1)+' 秒':Math.floor(secs/60)+' 分 '+String(Math.round(secs%60)).padStart(2,'0')+' 秒'):'';
        title.textContent=type+' · '+job.engine+' · '+((job.state==='running'&&phases[job.progress?.phase])||states[job.state]||job.state)+progress+took;
        text.textContent=(job.error||job.result.text||job.request.prompt||'').slice(0,400);
        row.append(title,text);
        const action=document.createElement('button');action.type='button';action.className='tb-btn';
        const ended=['done','error','cancelled'].includes(job.state);action.textContent=ended?'再次執行':'取消任務';
        action.onclick=async()=>{
          action.disabled=true;
          try{if(ended)await submitJob({kind:'retry',jobId:job.id});else await cancelJob(job.id);void renderJobs();}
          catch(error){text.textContent=error.message;action.disabled=false;}
        };
        row.append(action);
        if(job.state==='done'&&job.kind==='motion'&&job.result.video){
          const link=document.createElement('a');link.href=base+'/video/'+encodeURIComponent(job.id)+'?download=1';link.textContent='下載影片';row.append(link);
        }
        list.append(row);
      }
      target.replaceChildren(jobs.length?list:'目前沒有共用任務');
    }catch(error){target.textContent=error.message;}
    finally{delete target.dataset.loading;}
  }
  window.addEventListener('load',()=>{
    const toolbar=document.getElementById('gallery-toolbar');
    if(toolbar){const button=document.createElement('button');button.className='tb-btn';button.textContent='更新共用圖庫';button.onclick=async()=>{button.disabled=true;try{await loadSavedGallery();setStatus(online?'共用圖庫已更新':'共用圖庫離線，顯示瀏覽器紀錄',online?'ok':'warn');}finally{button.disabled=false;}};toolbar.prepend(button);}
    if(toolbar){const button=document.createElement('button');button.className='tb-btn';button.textContent='回收區';button.onclick=showRecycle;toolbar.append(button);}
    if(toolbar){const button=document.createElement('button');button.className='tb-btn';button.textContent='▶ 影片作品';button.onclick=showVideos;toolbar.append(button);}
    if(toolbar){
      const label=document.createElement('label'), select=document.createElement('select');
      label.textContent='資源 ';select.setAttribute('aria-label','資源模式');
      for(const [value,name] of [['economy','省資源 · 閒置30秒釋放'],['balanced','均衡 · 閒置5分鐘釋放'],['creative','連續創作 · 閒置30分鐘釋放']])select.add(new Option(name,value));
      label.append(select);toolbar.append(label);select.disabled=true;
      request('/api/resources').then(result=>{select.value=result.profile;select.disabled=false;}).catch(()=>{});
      select.onchange=async()=>{
        select.disabled=true;
        try{await send('/api/resources',{profile:select.value},'PATCH');setStatus('資源模式已更新','ok');}
        catch(error){setStatus(error.message,'error');}
        finally{select.disabled=false;}
      };
    }
    document.getElementById('shared-jobs-refresh')?.addEventListener('click',renderJobs);
    document.querySelector('[data-full-view="queue"]')?.addEventListener('click',renderJobs);
    setInterval(()=>{if(!document.hidden&&document.getElementById('shared-jobs')?.getClientRects().length)void renderJobs();},5000);
    setInterval(poll,8000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
  });
  return {load,list,merge,favorite,update,editMetadata,fullData,uploadAsset,uploadFile,submitJob,getJob,cancelJob,runWorkflow,cancelDesktop,saveProject,getProject,listProjects,base,isOnline:()=>online};
})();
