importScripts('updates.js');
const key = id => `video-mirror:${id}`;
const valid = n => Number.isInteger(n) && n >= 0 && n <= 7;
async function getMode(id) {
  const data = await chrome.storage.session.get(key(id));
  return valid(data[key(id)]) ? data[key(id)] : 0;
}
async function setMode(id, mode) {
  if (!Number.isInteger(id) || !valid(mode)) throw new Error('Некорректный режим');
  if (mode) await chrome.storage.session.set({[key(id)]: mode});
  else await chrome.storage.session.remove(key(id));
  await Promise.all([
    chrome.action.setBadgeText({tabId:id,text:mode ? 'ON' : null}).catch(()=>{}),
    chrome.action.setBadgeBackgroundColor({tabId:id,color:'#237a63'}).catch(()=>{})
  ]);
  let connected = false, count = 0;
  try {
    const frames = await chrome.scripting.executeScript({target:{tabId:id,allFrames:true},files:['content.js','detector.js','textmask.js','regions.js']});
    const replies = await Promise.allSettled(frames.map(f=>chrome.tabs.sendMessage(id,{type:'apply',mode},{frameId:f.frameId})));
    for(const r of replies) if(r.status==='fulfilled' && r.value?.ok) { connected=true; count+=r.value.count || 0; }
  } catch {}
  return {mode, connected, count};
}
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!['get','set'].includes(msg?.type)) return;
  const id = sender.tab?.id ?? msg.tabId;
  if (!Number.isInteger(id)) { reply({error:'Нет активной вкладки'}); return; }
  if (msg.type === 'set' && sender.tab) { reply({error:'Недоступно'}); return; }
  const task = msg.type === 'get' ? getMode(id).then(mode=>({mode})) : setMode(id,msg.mode);
  task.then(reply, e=>reply({error:e.message}));
  return true;
});
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'toggle-horizontal' || !Number.isInteger(tab?.id)) return;
  try { await setMode(tab.id, (await getMode(tab.id)) ^ 1); } catch {}
});
chrome.tabs.onRemoved.addListener(id => { chrome.storage.session.remove(key(id)).catch(()=>{}); });

// Region commands are only accepted from extension pages.
async function regionFrames(id) {
 const frames=await chrome.scripting.executeScript({target:{tabId:id,allFrames:true},files:['content.js','detector.js','textmask.js','regions.js']});
 return [...new Set(frames.map(f=>f.frameId))];
}
async function sendRegion(id,frameId,msg){try{return await chrome.tabs.sendMessage(id,msg,{frameId});}catch{return null;}}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(sender.tab||!['region-editor','region-clear','region-status'].includes(msg?.type))return;
 const id=msg.tabId;if(!Number.isInteger(id)){reply({error:'Invalid tab'});return;}
 (async()=>{const frames=await regionFrames(id);
 if(msg.type==='region-clear'){await Promise.all(frames.map(f=>sendRegion(id,f,{type:'region-clear-local'})));return {ok:true};}
 const info=await Promise.all(frames.map(async frameId=>({frameId,...await sendRegion(id,frameId,{type:'region-probe'})})));
 if(msg.type==='region-status')return {regions:info.flatMap(f=>f.regions||[]),warnings:info.flatMap(f=>f.warnings||[])};
 const best=info.filter(f=>f.area>0).sort((a,b)=>b.area-a.area)[0];if(!best)return {error:'NO_VIDEO'};
 return await sendRegion(id,best.frameId,{type:'region-editor-local'})||{error:'NO_VIDEO'};
 })().then(reply,e=>reply({error:e.message}));return true;
});
