importScripts('config.js');
const UPDATE_ALARM = 'video-mirror-updates';
const REPO_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/;
const normalizeRepo = s => String(s || '').trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'').replace(/\.git$/i,'');
function versionParts(s) {
  const match = /^v?(\d+)\.(\d+)(?:\.(\d+))?(?:\.(\d+))?$/.exec(String(s));
  return match ? match.slice(1).map(x=>Number(x || 0)) : null;
}
function newer(a,b) { const x=versionParts(a), y=versionParts(b); if(!x||!y)return false; for(let i=0;i<4;i++){if(x[i]!==y[i])return x[i]>y[i];}return false; }
async function updateState(){const s=await chrome.storage.local.get(['updateRepo','updateCache']);const repo=s.updateRepo ?? DEFAULT_REPOSITORY;const cache=s.updateCache?.repo===repo?s.updateCache:null;return {repo,cache,version:chrome.runtime.getManifest().version};}
let checking;
async function checkUpdates(force=false){
  if(checking) return checking;
  checking=(async()=>{
    const {repo,cache,version}=await updateState();
    if(!REPO_PATTERN.test(repo))return {repo,version,configured:false};
    if(!force && cache && Date.now()-cache.checkedAt<6*3600000)return {repo,version,configured:true,...cache,available:newer(cache.latest,version)};
    try{
      const res=await fetch(`https://api.github.com/repos/${repo}/releases/latest`,{headers:{Accept:'application/vnd.github+json'},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
      if(res.status===404){const probe=await fetch(`https://api.github.com/repos/${repo}`,{headers:{Accept:'application/vnd.github+json'},credentials:'omit',signal:AbortSignal.timeout(10000)});if(probe.ok){const next={repo,checkedAt:Date.now(),noRelease:true,url:`https://github.com/${repo}/releases`};if((await updateState()).repo===repo){await chrome.storage.local.set({updateCache:next});await chrome.action.setBadgeText({text:''});}return {repo,version,configured:true,...next,available:false};}}
      if(!res.ok)throw Error(`GitHub HTTP ${res.status}`);
      const release=await res.json();
      if(!versionParts(release.tag_name))throw Error('Use numeric release tags: v1.2.0');
      const latest=release.tag_name, available=newer(latest,version);
      const zip=(release.assets||[]).find(a=>a.name===`VideoMirror-${latest}.zip`)||(release.assets||[]).find(a=>/^VideoMirror-.*\.zip$/i.test(a.name));const assetUrl=zip?.browser_download_url?.startsWith(`https://github.com/${repo}/releases/download/`)?zip.browser_download_url:null;
      const next={repo,latest,assetUrl,checkedAt:Date.now(),url:`https://github.com/${repo}/releases/latest`,error:null};
      if((await updateState()).repo===repo){await chrome.storage.local.set({updateCache:next});await chrome.action.setBadgeText({text:available?'NEW':''});if(available)await chrome.action.setBadgeBackgroundColor({color:'#237a63'});}
      return {repo,version,configured:true,...next,available};
    }catch(e){const next={...cache,repo,checkedAt:Date.now(),error:String(e.message||e)};if((await updateState()).repo===repo)await chrome.storage.local.set({updateCache:next});return {repo,version,configured:true,...next,available:newer(next.latest,version)};}
  })().finally(()=>checking=null);return checking;
}
async function scheduleUpdates(){if(!await chrome.alarms.get(UPDATE_ALARM))await chrome.alarms.create(UPDATE_ALARM,{periodInMinutes:360});}
chrome.runtime.onInstalled.addListener(()=>{scheduleUpdates().catch(()=>{});checkUpdates(true).catch(()=>{});});
chrome.runtime.onStartup.addListener(()=>{scheduleUpdates().catch(()=>{});checkUpdates().catch(()=>{});});
chrome.alarms.onAlarm.addListener(a=>{if(a.name===UPDATE_ALARM)checkUpdates().catch(()=>{});});
scheduleUpdates().catch(()=>{});
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(sender.tab || !['update-state','update-check','update-repo'].includes(msg?.type))return;
 const task=msg.type==='update-repo'?(async()=>{const repo=normalizeRepo(msg.repo);if(repo && !REPO_PATTERN.test(repo))throw Error('Use OWNER/REPO');if(checking)await checking;await chrome.storage.local.set({updateRepo:repo});await chrome.storage.local.remove('updateCache');await chrome.action.setBadgeText({text:''});return checkUpdates(true);})():checkUpdates(msg.type==='update-check');
 task.then(reply,e=>reply({error:e.message}));return true;
});
