const t = key => chrome.i18n.getMessage(key);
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
reset.addEventListener('click',async()=>{await change(0);if(tabId!==undefined){await chrome.runtime.sendMessage({type:'region-clear',tabId}).catch(()=>{});await setSubtitle(false);regionStatus.textContent='';}});
(async()=>{
  render();
  try {
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if (!Number.isInteger(tab?.id)) throw new Error('Нет активной вкладки');
    tabId=tab.id;
    const result=await chrome.runtime.sendMessage({type:'get',tabId});
    if (!result || result.error) throw new Error(result?.error || 'Нет ответа');
    mode=result.mode; busy=false; render(); loadAdvanced();
  } catch(e) { render('Ошибка: '+e.message); }
})();

const $=s=>document.querySelector(s);
const sub=$('#subtitle'), regionStatus=$('#regionStatus');let subEnabled=false;
async function loadAdvanced(){try{const r=await chrome.runtime.sendMessage({type:'subtitle-get',tabId});subEnabled=!!r?.enabled;sub.setAttribute('aria-pressed',String(subEnabled));}catch{}}
async function setSubtitle(enabled){try{const r=await chrome.runtime.sendMessage({type:'subtitle-set',tabId,enabled});if(r?.error)throw Error(r.error);subEnabled=!!r?.enabled;sub.setAttribute('aria-pressed',String(subEnabled));if(!r?.connected)regionStatus.textContent=t('blocked');}catch(e){regionStatus.textContent=e.message;}}
sub.addEventListener('click',()=>setSubtitle(!subEnabled));
$('#pick').addEventListener('click',async()=>{try{const r=await chrome.runtime.sendMessage({type:'region-pick',tabId,placement:$('#placement').value});if(!r?.ok)throw Error(r?.error||'NO_VIDEO');window.close();}catch(e){regionStatus.textContent=e.message==='NO_VIDEO'?t('noVideo'):e.message;}});
$('#clearRegions').addEventListener('click',async()=>{try{const r=await chrome.runtime.sendMessage({type:'region-clear',tabId});if(r?.error)throw Error(r.error);regionStatus.textContent=t('regionsCleared');}catch(e){regionStatus.textContent=e.message;}});
let releaseUrl='';
function showUpdate(r){$('#version').textContent='v'+chrome.runtime.getManifest().version;const btn=$('#downloadUpdate');btn.hidden=!r?.available;releaseUrl=r?.url||'';if(r?.repo!==undefined && document.activeElement!==$('#repo'))$('#repo').value=r.repo;$('#updateStatus').textContent=r?.error?t('updateError')+' '+r.error:r?.configured===false?t('configureRepo'):r?.available?t('newVersion')+' '+r.latest:t('upToDate');if(r?.available){$('#updates').open=true;}}
async function updateRequest(type,extra={}){const status=$('#updateStatus');status.textContent=t('loading');try{showUpdate(await chrome.runtime.sendMessage({type,...extra}));}catch(e){status.textContent=t('updateError')+' '+e.message;}}
$('#checkUpdate').addEventListener('click',()=>updateRequest('update-check'));
$('#saveRepo').addEventListener('click',()=>updateRequest('update-repo',{repo:$('#repo').value}));
$('#downloadUpdate').addEventListener('click',()=>{if(releaseUrl.startsWith('https://github.com/'))chrome.tabs.create({url:releaseUrl});});
updateRequest('update-state');
