/* Character dressing entry; existing generation controls remain intact. */
(() => {
  const bar=document.querySelector('.full-workspaces')||document.querySelector('.topbar-right');
  if(!bar||document.getElementById('void-dressing-open'))return;
  const link=document.createElement('a');link.id='void-dressing-open';link.className='tb-btn';
  link.textContent='角色搭配 ↗';link.href='http://127.0.0.1:8090/dressing';
  link.target='_blank';link.rel='noopener';
  link.style.cssText='display:inline-flex;align-items:center;padding:8px 12px;border:1px solid #687b5d;border-radius:8px;color:#c4dfb2;font-size:14px;text-decoration:none';
  bar.append(link);
})();
