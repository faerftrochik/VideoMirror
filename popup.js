const t = key => key ? chrome.i18n.getMessage(key) : '';
document.querySelector('#version').textContent='v'+chrome.runtime.getManifest().version;
document.documentElement.lang=chrome.i18n.getUILanguage();
for(const el of document.querySelectorAll('[data-i18n]')) el.textContent=t(el.dataset.i18n);
const buttons = [...document.querySelectorAll('.mode[data-bit]')];
const reset = document.querySelector('#reset');
const status = document.querySelector('#status');
let tabId, mode = 0, busy = true;
function render(message) {
  buttons.forEach(b => {b.disabled=busy; b.setAttribute('aria-pressed',String(Boolean(mode & Number(b.dataset.bit))));});
  reset.disabled=busy;
  status.textContent=message ?? (mode ? t('enabled') : t('original'));
}
async function change(next) {
  if (busy) return;
  busy=true; render();
  try {
    const result=await chrome.runtime.sendMessage({type:'set',tabId,mode:next});
    if (!result || result.error) throw new Error(result?.error || 'Нет ответа');
    mode=result.mode;
    busy=false;
    render(result.connected ? (result.count ? t('found')+result.count : t('waiting')) : t('blocked'));
  } catch(e) { busy=false; render('Ошибка: '+e.message); }
}
buttons.forEach(b=>b.addEventListener('click',()=>change(mode ^ Number(b.dataset.bit))));
reset.addEventListener('click',async()=>{await change(0);if(tabId!==undefined){await chrome.runtime.sendMessage({type:'region-clear',tabId}).catch(()=>{});$('#regionStatus').textContent='';}});
(async()=>{
  render();
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if (!Number.isInteger(tab?.id)) throw new Error('Нет активной вкладки');
    tabId=tab.id;
    const result=await chrome.runtime.sendMessage({type:'get',tabId});
    if (!result || result.error) throw new Error(result?.error || 'Нет ответа');
    mode=result.mode; busy=false; render();regionStatus();
  } catch(e) { render('Ошибка: '+e.message); }
})();

const $=s=>document.querySelector(s);
$('#openEditor').addEventListener('click',async()=>{const b=$('#openEditor');b.disabled=true;try{const r=await chrome.runtime.sendMessage({type:'region-editor',tabId});if(!r||r.error)throw Error(r?.error||'NO_VIDEO');window.close();}catch(e){$('#regionStatus').textContent=e.message==='NO_VIDEO'?t('noVideo'):e.message;}finally{b.disabled=false;}});
let releaseUrl='';
function showUpdate(r){$('#version').textContent='v'+chrome.runtime.getManifest().version;const btn=$('#downloadUpdate');btn.hidden=!r?.available;releaseUrl=r?.assetUrl||r?.url||'';btn.textContent=t(r?.assetUrl?'downloadZip':'downloadUpdate');$('#installHint').hidden=!r?.available;if(r?.repo!==undefined && document.activeElement!==$('#repo'))$('#repo').value=r.repo;$('#updateStatus').textContent=r?.error?t('updateError')+' '+r.error:r?.configured===false?t('configureRepo'):r?.noRelease?t('noRelease'):r?.available?t('newVersion')+' '+r.latest:t('upToDate');if(r?.available){$('#updates').open=true;}}
async function updateRequest(type,extra={}){const status=$('#updateStatus');status.textContent=t('loading');try{showUpdate(await chrome.runtime.sendMessage({type,...extra}));}catch(e){status.textContent=t('updateError')+' '+e.message;}}
$('#checkUpdate').addEventListener('click',()=>updateRequest('update-check'));
$('#saveRepo').addEventListener('click',()=>updateRequest('update-repo',{repo:$('#repo').value}));
$('#downloadUpdate').addEventListener('click',()=>{if(releaseUrl.startsWith('https://github.com/'))chrome.tabs.create({url:releaseUrl});});
updateRequest('update-state');

async function regionStatus(){try{const r=await chrome.runtime.sendMessage({type:'region-status',tabId});const warnings=[];if(r?.warnings?.length)warnings.push(t('regionConflict'));const errors=new Set((r?.regions||[]).map(x=>x.textError));if(errors.has('READ_BLOCKED'))warnings.push(t('readBlocked'));if(errors.has('TEXT_COMPLEX'))warnings.push(t('textComplex'));if(errors.has('NO_TEXT'))warnings.push(t('noText'));$('#regionStatus').textContent=warnings.join(' · ');}catch{}}
