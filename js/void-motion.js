'use strict';
// VOID.MOTION 網頁版：工作交給 VOID Pocket（8090）的 MOTION 任務，由 VOID TELA（tela／MiniMax H3）生成，
// 和手機「轉影片」、桌面 Studio 共用同一條佇列與影片庫。
const $=id=>document.getElementById(id), API='http://127.0.0.1:8090';
let ready=false, catalog=null, source=null, sourceURL='', job=null, checking=false, submitting=false;
const phases={queued:'排隊等待中',preparing:'準備起始圖',saving:'取回影片、存最後一格'};
async function api(path,body){const r=await fetch(API+path,{...(body!==undefined?{method:'POST',...(body instanceof FormData?{body}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}:{}),signal:AbortSignal.timeout(60000)});const text=await r.text();let data={};try{data=text?JSON.parse(text):{};}catch{data={error:text};}if(!r.ok)throw Error(data.error||'HTTP '+r.status);return data;}
function status(s){$('status').textContent=s;}
function buttons(){$('generate').disabled=!ready||!source||!!job||submitting;$('cancel').hidden=!job;}
function settings(){return{prompt:$('prompt').value.trim(),seconds:Number($('seconds').value),quality:$('quality').value,engine:$('engine').value==='wan'?'wan':'tela'};}
// 引擎：TELA（預設，有聲音）或 Wan 2.2（本機 ComfyUI，無聲）；Wan 沒就緒就停用
function syncEngine(){const wanReady=!!catalog?.motionWan,option=$('engine').querySelector('option[value=wan]');option.disabled=!wanReady;option.textContent=wanReady?'Wan 2.2（無聲，本機 ComfyUI）':'Wan 2.2（Wan 模型未就緒）';if(!wanReady&&$('engine').value==='wan')$('engine').value='tela';$('engine-note').hidden=wanReady||!catalog;const wan=$('engine').value==='wan';$('quality-box').hidden=wan;$('engine-hint').textContent=wan?'Wan 2.2 · 本機 ComfyUI（無聲）':'VOID TELA · MiniMax H3（含聲音）';ready=wan?wanReady:!!catalog?.motion;}
function wanSize(){const img=$('source'),w=img.naturalWidth,h=img.naturalHeight;return !w||!h?'portrait':w>h*1.15?'landscape':h>w*1.15?'portrait':'square';}
function remember(){localStorage.setItem('void-motion-settings',JSON.stringify(Object.fromEntries(['prompt','seconds','quality'].map(id=>[id,$(id).value]))));const p=settings();$('estimate').textContent=p.engine==='wan'?`約 ${p.seconds} 秒 · Wan 2.2（640×384 級）· 無聲 · 比例跟起始圖`:`約 ${p.seconds} 秒 · ${p.quality==='std'?'標準畫質（約 1280×736 級）':'快速（約 832×480 級）'} · 含聲音 · 比例跟起始圖`;}
async function check(){if(checking)return;checking=true;try{catalog=await api('/api/catalog');syncEngine();const wan=$('engine').value==='wan';$('dot').classList.add('online');$('connection').textContent=ready?'已就緒':wan?'Wan 模型未就緒':'VOID TELA 未開';if(!job)status(ready?(wan?'Wan 2.2 已就緒':'VOID TELA 已就緒')+' · 上傳照片即可開始':wan?'Wan 模型未就緒（放好模型後要重開 ComfyUI）。':'請先開桌面捷徑「VOID TELA」。');}catch(e){ready=false;catalog=null;$('dot').classList.remove('online');$('connection').textContent='未連線';if(!job)status('請先執行 Start-VOID-Full.cmd 啟動本機服務。');}finally{checking=false;buttons();}}
function showSource(url,label){if(sourceURL)URL.revokeObjectURL(sourceURL);sourceURL=url;$('source').src=url;$('source').hidden=false;$('upload-label').hidden=true;$('source-meta').textContent=label;}
async function upload(file){if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024){status('請選擇 20MB 以內的 PNG、JPG 或 WEBP。');return;}source=null;buttons();status('上傳照片至本機…');try{const form=new FormData();form.append('image',file,file.name);const data=await api('/api/upload?preserve=1',form);source={upload:data.id};showSource(URL.createObjectURL(file),file.name);status('照片已載入 · 描述你想要的動態');}catch(e){status('照片上傳失敗：'+e.message);}buttons();}
function busy(on){$('busy').hidden=!on;buttons();}
function finish(message){job=null;localStorage.removeItem('void-motion-active');busy(false);status(message);}
async function generate(){if(job||submitting)return;const p=settings();if(!p.prompt){$('prompt').focus();status('請先描述動作，或點選一個動態範例。');return;}if(!source||!ready)return;remember();submitting=true;buttons();try{const {ids}=await api('/api/jobs',{kind:'motion',...source,prompt:p.prompt,engine:p.engine,size:p.engine==='wan'?wanSize():'portrait',seconds:p.seconds,...(p.engine==='tela'?{quality:p.quality}:{})});job={id:ids[0],started:Date.now()};localStorage.setItem('void-motion-active',JSON.stringify(job));$('progress').value=0;$('phase').textContent='排隊等待中';status('已加入共用佇列；手機和 Studio 的工作會依序執行。');busy(true);void poll();}catch(e){status('無法開始：'+e.message);}finally{submitting=false;buttons();}}
async function poll(){if(!job)return;const active=job;$('elapsed').textContent=`已等待 ${Math.floor((Date.now()-active.started)/1000)} 秒`;try{const record=await api('/api/jobs/'+active.id);if(job!==active)return;const pr=record.progress||{};if(record.state==='done'){$('progress').value=100;finish(`影片已完成（${record.result.seconds||''} 秒），已存進影片庫。`);await library();return;}if(record.state==='error'){finish('生成失敗：'+(record.error||'請查看 VOID TELA／ComfyUI'));return;}if(record.state==='cancelled'){finish('已停止這次生成');return;}if(pr.max)$('progress').value=Math.round(pr.value/pr.max*100);$('phase').textContent=pr.stage||phases[pr.phase]||'處理影片';status(record.state==='running'?'正在生成影片 · 可切換分頁，回來後會恢復進度':'正在佇列中等待');}catch(e){status('連線暫時中斷，正在重試；任務可能仍在本機執行。');}}
async function cancel(){if(!job)return;try{await api('/api/jobs/'+job.id+'/cancel',{});finish('已停止這次生成');}catch(e){status('停止失敗：'+e.message);}}
function selectClip(v,button){
  $('player').src=API+v.url;$('player').hidden=false;$('empty').hidden=true;
  $('download').href=API+v.url;$('download').download=v.name||'void-motion.mp4';$('download').hidden=false;
  document.querySelectorAll('.clip').forEach(x=>x.classList.remove('selected'));button?.classList.add('selected');
  $('reuse').hidden=!v.prompt;
  $('reuse').onclick=()=>{$('prompt').value=v.prompt;remember();status('已沿用動作描述；換一張照片或直接重新生成。');};
  if(!job)status([v.width&&`${v.width} × ${v.height}`,v.duration&&`${Number(v.duration).toFixed(1)} 秒`,v.prompt].filter(Boolean).join(' · '));
}
async function library(){
  try{
    const {videos}=await api('/api/videos');
    $('count').textContent=String(videos.length).padStart(2,'0');
    if(!videos.length)return;
    $('library').replaceChildren();
    for(const v of videos){
      const b=document.createElement('button');b.className='clip';
      const img=document.createElement('img');img.src=API+v.thumb;img.loading='lazy';img.alt='';
      const caption=document.createElement('div');caption.className='caption';
      caption.textContent=[v.width&&`${v.width}×${v.height}`,v.duration&&`${Number(v.duration).toFixed(1)}s`].filter(Boolean).join(' / ')||v.name;
      b.append(img,caption);b.onclick=()=>selectClip(v,b);$('library').append(b);
    }
    selectClip(videos[0],$('library').firstChild);
  }catch(e){if(!job)status('讀取影片列表失敗：'+e.message);}
}
$('file').onchange=e=>upload(e.target.files[0]);$('drop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('file').click();}};for(const kind of ['dragenter','dragover'])$('drop').addEventListener(kind,e=>{e.preventDefault();$('drop').classList.add('over');});for(const kind of ['dragleave','drop'])$('drop').addEventListener(kind,e=>{e.preventDefault();$('drop').classList.remove('over');if(kind==='drop')upload(e.dataTransfer.files[0]);});
document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{$('prompt').value=b.dataset.prompt;remember();});
for(const id of ['prompt','seconds','quality'])$(id).addEventListener('change',remember);
$('engine').addEventListener('change',()=>{syncEngine();remember();check();});
$('generate').onclick=generate;$('cancel').onclick=cancel;$('check').onclick=check;$('refresh').onclick=()=>library();
try{const saved=JSON.parse(localStorage.getItem('void-motion-settings')||'{}');for(const [id,value]of Object.entries(saved))if($(id)&&(id==='prompt'||[...$(id).options].some(o=>o.value===value)))$(id).value=value;job=JSON.parse(localStorage.getItem('void-motion-active')||'null');if(job&&!/^[0-9a-f]{32}$/.test(job.id||''))job=null;}catch{job=null;}
remember();check();library();if(job){busy(true);poll();}setInterval(poll,2000);setInterval(()=>{if(!job)check();},30000);
