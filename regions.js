(() => {
 if(globalThis.__vmRegions12)return;globalThis.__vmRegions12=true;
 const tr=k=>chrome.i18n.getMessage(k)||k;
 let subtitle=false, regions=[], selection=null, overlay=null, lastDraw=0, raf=0, cachedVideo=null, lastPrimary=0;
 const mode=()=>globalThis.__vmCurrentMode||0;
 const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
 function allVideos(root=document,out=[]){out.push(...root.querySelectorAll('video'));for(const el of root.querySelectorAll('*')){if(el.hasAttribute('data-vm-overlay'))continue;let r;try{r=chrome.dom.openOrClosedShadowRoot(el);}catch{}if(r)allVideos(r,out);}return out;}
 function fullscreen(){let f=document.fullscreenElement;while(f){let r;try{r=chrome.dom.openOrClosedShadowRoot(f);}catch{}if(!r?.fullscreenElement)break;f=r.fullscreenElement;}return f;}
 // The drawn source rectangle is the displayed video content, not the letterbox.
 function geometry(v){
  const r=v.getBoundingClientRect(), w=v.videoWidth,h=v.videoHeight;if(!w||!h||r.width<2||r.height<2||r.right<=0||r.bottom<=0||r.left>=innerWidth||r.top>=innerHeight)return null;
  const st=getComputedStyle(v);if(st.visibility==='hidden'||st.display==='none')return null;
  const sx=r.width/w,sy=r.height/h;let ax=sx,ay=sy;
  if(st.objectFit==='contain'||st.objectFit==='scale-down'||st.objectFit==='cover'||st.objectFit==='none'){
   ax=ay=st.objectFit==='cover'?Math.max(sx,sy):st.objectFit==='none'?1:st.objectFit==='scale-down'?Math.min(1,sx,sy):Math.min(sx,sy);
  }
  // CSS object-position percentages/keywords; unusual offsets are best effort.
  const p=st.objectPosition.split(/\s+/);const pos=(x,free)=>x==='left'||x==='top'?0:x==='right'||x==='bottom'?free:x==='center'?free/2:x?.endsWith('%')?free*parseFloat(x)/100:x?.endsWith('px')?parseFloat(x):free/2;
  const dw=w*ax,dh=h*ay;let ox=pos(p[0],r.width-dw),oy=pos(p[1],r.height-dh);
  if(mode()&1)ox=r.width-dw-ox;if(mode()&2)oy=r.height-dh-oy;
  return {x:r.left+ox,y:r.top+oy,w:dw,h:dh,clip:r,sw:w,sh:h};
 }
 function primary(){const f=fullscreen();return allVideos().filter(v=>!f||f===v||f.contains(v)||v.getRootNode()?.host===f).map(v=>({v,g:geometry(v)})).filter(a=>a.g).sort((a,b)=>b.g.clip.width*b.g.clip.height-a.g.clip.width*a.g.clip.height)[0];}
 function area(){const p=primary();return p?p.g.clip.width*p.g.clip.height:0;}
 function host(){const f=fullscreen();if(f?.tagName==='VIDEO')return null;return f||document.documentElement;}
 function style(el,values){for(const [k,v] of Object.entries(values))el.style.setProperty(k,String(v),'important');}
 function makeLayer(){const el=document.createElement('div');el.setAttribute('data-vm-overlay','');style(el,{position:'fixed',inset:'0',width:'100vw',height:'100vh','z-index':'2147483647','pointer-events':'none',margin:'0',padding:'0',border:'0',transform:'none',scale:'none',filter:'none',background:'transparent',overflow:'hidden'});return el;}
 function ensureOverlay(){const h=host();if(!h)return null;if(!overlay){const outer=makeLayer(),root=outer.attachShadow({mode:'closed'}),canvas=document.createElement('canvas');style(canvas,{position:'absolute',inset:'0',width:'100%',height:'100%','pointer-events':'none'});root.append(canvas);overlay={outer,canvas,ctx:canvas.getContext('2d')};}if(overlay.outer.parentNode!==h)h.append(overlay.outer);return overlay;}
 function stopOverlay(){overlay?.outer.remove();overlay=null;}
 function patch(ctx,v,g,r,placement){
  let x=r.x,y=r.y;if(placement==='follow'){if(mode()&1)x=1-r.x-r.w;if(mode()&2)y=1-r.y-r.h;}else if(placement==='custom'){x=r.dx;y=r.dy;}
  const dx=g.x+x*g.w,dy=g.y+y*g.h,dw=r.w*g.w,dh=r.h*g.h;
  ctx.save();ctx.beginPath();ctx.rect(g.clip.left,g.clip.top,g.clip.width,g.clip.height);ctx.clip();
  try{ctx.drawImage(v,r.x*g.sw,r.y*g.sh,r.w*g.sw,r.h*g.sh,dx,dy,dw,dh);}catch{}ctx.restore();
 }
 function draw(now){raf=0;regions=regions.filter(r=>r.video.isConnected);if(!subtitle&&!regions.length){stopOverlay();return;}
  raf=requestAnimationFrame(draw);if(now-lastDraw<33)return;lastDraw=now;
  if(!mode()&&!regions.some(r=>r.placement==='custom')){stopOverlay();return;}
  if(subtitle && (!cachedVideo?.isConnected || now-lastPrimary>1200)){cachedVideo=primary()?.v;lastPrimary=now;} const pg=cachedVideo&&geometry(cachedVideo);const p=subtitle&&pg?{v:cachedVideo,g:pg}:null;const o=ensureOverlay();if(!o){stopOverlay();return;}
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.ceil(innerWidth*dpr),h=Math.ceil(innerHeight*dpr);if(o.canvas.width!==w||o.canvas.height!==h){o.canvas.width=w;o.canvas.height=h;}
  const c=o.ctx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,innerWidth,innerHeight);
  // Preserve a separate bottom band for captions burned into the video.
  if(p&&mode()&&p.v.readyState>=2)patch(c,p.v,p.g,{x:0,y:.78,w:1,h:.22},'fixed');
  for(const r of regions){const g=geometry(r.video);if(g&&r.video.readyState>=2)patch(c,r.video,g,r,r.placement);}
 }
 function run(){if(!raf)raf=requestAnimationFrame(draw);}
 function cancel(){selection?.remove();selection=null;document.removeEventListener('keydown',escape,true);}
 function escape(e){if(e.key==='Escape'){e.preventDefault();cancel();}}
 function start(placement){
  cancel();const p=primary(),h=host();if(!p||!h)return {error:'NO_VIDEO'};
  const v=p.v,g=p.g,layer=makeLayer();selection=layer;style(layer,{'pointer-events':'auto',cursor:'crosshair'});const root=layer.attachShadow({mode:'closed'});
  const hint=document.createElement('div');hint.textContent=tr('selectHint');style(hint,{position:'absolute',top:'12px',left:'50%',transform:'translateX(-50%)',background:'#142923',color:'#fff',padding:'12px 16px','border-radius':'8px',font:'14px system-ui','white-space':'normal','max-width':'90vw','pointer-events':'none'});
  const box=document.createElement('div');style(box,{position:'absolute',display:'none',border:'2px solid #65e0bf',background:'#65e0bf33','box-sizing':'border-box','pointer-events':'none'});root.append(hint,box);h.append(layer);document.addEventListener('keydown',escape,true);
  const x0=Math.max(g.x,g.clip.left,0),x1=Math.min(g.x+g.w,g.clip.right,innerWidth),y0=Math.max(g.y,g.clip.top,0),y1=Math.min(g.y+g.h,g.clip.bottom,innerHeight);
  const point=e=>({x:clamp(e.clientX,x0,x1),y:clamp(e.clientY,y0,y1)});
  let origin=null,source=null,phase=0;
  function show(x,y,w,h){style(box,{display:'block',left:x+'px',top:y+'px',width:w+'px',height:h+'px'});}
  layer.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(e.button!==0)return;if(phase===1){const q=point(e);source.dx=clamp((q.x-g.x)/g.w-source.w/2,0,1-source.w);source.dy=clamp((q.y-g.y)/g.h-source.h/2,0,1-source.h);regions.push(source);cancel();run();return;}origin=point(e);layer.setPointerCapture(e.pointerId);});
  layer.addEventListener('pointermove',e=>{if(!origin)return;const q=point(e);show(Math.min(q.x,origin.x),Math.min(q.y,origin.y),Math.abs(q.x-origin.x),Math.abs(q.y-origin.y));});
  layer.addEventListener('pointerup',e=>{if(!origin)return;const q=point(e),w=Math.abs(q.x-origin.x)/g.w,h=Math.abs(q.y-origin.y)/g.h;let x=(Math.min(q.x,origin.x)-g.x)/g.w,y=(Math.min(q.y,origin.y)-g.y)/g.h;origin=null;if(w*g.w<8||h*g.h<8)return;if(mode()&1)x=1-x-w;if(mode()&2)y=1-y-h;source={video:v,x:clamp(x),y:clamp(y),w,h,placement};if(placement==='custom'){phase=1;hint.textContent=tr('destinationHint');return;}regions.push(source);cancel();run();});
  layer.addEventListener('pointercancel',cancel);return {ok:true};
 }
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  switch(msg?.type){case 'region-probe':reply({area:area(),count:regions.length});break;case 'region-start':reply(start(msg.placement));break;case 'region-clear-local':regions=[];cancel();if(!subtitle)stopOverlay();reply({ok:true});break;case 'subtitle-apply':subtitle=!!msg.enabled;run();reply({ok:true});break;}
 });
 let subtitleReceived=false;chrome.runtime.onMessage.addListener(msg=>{if(msg?.type==='subtitle-apply')subtitleReceived=true;});
 chrome.runtime.sendMessage({type:'subtitle-get'}).then(r=>{if(!subtitleReceived){subtitle=!!r?.enabled;run();}}).catch(()=>{});
 document.addEventListener('fullscreenchange',()=>{cancel();cachedVideo=null;if(subtitle||regions.length)run();});
})();
