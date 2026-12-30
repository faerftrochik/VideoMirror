(() => {
 if(globalThis.__vmRegions12)return;globalThis.__vmRegions12=true;
 const tr=k=>chrome.i18n.getMessage(k)||k;
 let regions=[], editor=null, overlay=null, lastDraw=0, raf=0, sequence=0;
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
 const shapes=['rect','ellipse','rounded'];const kinds=['normal','dynamic'];const isText=r=>r?.kind==='dynamic';const placements=['follow','fixed','custom'];
 const cleanShape=s=>shapes.includes(s)?s:'rect',cleanPlacement=p=>placements.includes(p)?p:'follow';
 function destination(r,m=mode()){
  let x=r.x,y=r.y;if(r.placement==='follow'){if(m&1)x=1-r.x-r.w;if(m&2)y=1-r.y-r.h;}else if(r.placement==='custom'){x=r.dx??r.x;y=r.dy??r.y;}
  return {x,y,w:r.w,h:r.h};
 }
 function bounds(g,r){return {x:g.x+r.x*g.w,y:g.y+r.y*g.h,w:r.w*g.w,h:r.h*g.h};}
 function path(c,b,shape,points){c.beginPath();if(shape==='lasso'&&points?.length>=3){points.forEach((p,i)=>{const x=b.x+p.x*b.w,y=b.y+p.y*b.h;if(i)c.lineTo(x,y);else c.moveTo(x,y);});c.closePath();}else if(shape==='ellipse')c.ellipse(b.x+b.w/2,b.y+b.h/2,b.w/2,b.h/2,0,0,Math.PI*2);else if(shape==='rounded')c.roundRect(b.x,b.y,b.w,b.h,Math.min(b.w,b.h)*.18);else c.rect(b.x,b.y,b.w,b.h);}
 function clipVideo(c,g){c.beginPath();c.rect(g.clip.left,g.clip.top,g.clip.width,g.clip.height);c.clip();}
 function patch(c,v,g,r,b){c.save();clipVideo(c,g);path(c,b,r.shape,r.points);c.clip();try{c.drawImage(v,r.x*g.sw,r.y*g.sh,r.w*g.sw,r.h*g.sh,b.x,b.y,b.w,b.h);}catch{}c.restore();}
 // Source coordinates are normalized, independent of orientation or viewport size.
 function sourceDisplay(r,m=mode()){return {x:m&1?1-r.x-r.w:r.x,y:m&2?1-r.y-r.h:r.y,w:r.w,h:r.h};}
 function originalCoords(b,m=mode()){return {x:m&1?1-b.x-b.w:b.x,y:m&2?1-b.y-b.h:b.y,w:b.w,h:b.h};}
 function overlaps(a,b){return a.x<b.x+b.w-1e-6&&b.x<a.x+a.w-1e-6&&a.y<b.y+b.h-1e-6&&b.y<a.y+a.h-1e-6;}
 function same(a,b){return Math.abs(a.x-b.x)<1e-6&&Math.abs(a.y-b.y)<1e-6;}
 function effectiveDestination(r,m=mode()){return destination(r,m);}
 // First resolve final destination conflicts. Source footprints are repaired
 // before any protected patch is drawn, so a valid destination may cross a source.
 function renderPlan(input,m=mode()){
  const plan=[],warnings=[];
  for(const r of input){const a=sourceDisplay(r,m);if(plan.some(p=>overlaps(p.a,a))){warnings.push({id:r.id,kind:'source'});continue;}plan.push({r,a,b:destination(r,m)});}
  // Reverting a conflicting move can introduce another conflict. Repeat until
  // no collision remains; each iteration reverts at least one move.
  for(let changed=true;changed;){changed=false;
   outer:for(let i=0;i<plan.length;i++)for(let j=i+1;j<plan.length;j++){
    const p=plan[i],q=plan[j];if(!overlaps(p.b,q.b))continue;
    const loser=!same(q.a,q.b)?q:!same(p.a,p.b)?p:null;
    if(loser){loser.b=loser.a;warnings.push({id:loser.r.id,kind:'move'});changed=true;break outer;}
   }
  }
  return {plan,warnings};
 }
 // Low-frequency inpainting from a two-dimensional neighborhood. Never stretch
 // a thin row/column across the footprint. Hidden background is unknowable.
 let fillCanvas, sampleCanvas;
 function scratch(which,w,h){let cv=which==='fill'?fillCanvas:sampleCanvas;if(!cv){cv=document.createElement('canvas');if(which==='fill')fillCanvas=cv;else sampleCanvas=cv;}if(cv.width!==w)cv.width=w;if(cv.height!==h)cv.height=h;return cv;}
 function fillOld(c,v,g,r,a,protectedRegions=[]){
  const sw=g.sw,sh=g.sh,x=r.x*sw,y=r.y*sh,rw=r.w*sw,rh=r.h*sh;
  const pad=Math.max(12,Math.min(96,Math.max(rw,rh)*.22));
  const sx=Math.max(0,x-pad),sy=Math.max(0,y-pad),ex=Math.min(sw,x+rw+pad),ey=Math.min(sh,y+rh+pad),ww=ex-sx,hh=ey-sy;
  const scale=Math.min(1,80/Math.max(ww,hh)),w=Math.max(3,Math.round(ww*scale)),h=Math.max(3,Math.round(hh*scale));
  const fill=scratch('fill',w,h),sample=scratch('sample',w,h),fc=fill.getContext('2d'),sc=sample.getContext('2d',{willReadFrequently:true});
  const old=bounds(g,a),m=mode();let readable=false;
  try{
   sc.clearRect(0,0,w,h);sc.drawImage(v,sx,sy,ww,hh,0,0,w,h);
   const image=sc.getImageData(0,0,w,h),d=image.data,n=w*h,unknown=new Uint8Array(n),rgb=new Float32Array(n*3),dist=new Int32Array(n),queue=new Int32Array(n);let head=0,tail=0;
   const blocked=protectedRegions.length?protectedRegions:[r];
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i,px=(sx+(i+.5)*ww/w)/sw,py=(sy+(j+.5)*hh/h)/sh;
    unknown[k]=blocked.some(b=>px>=b.x-ww/w/sw&&px<=b.x+b.w+ww/w/sw&&py>=b.y-hh/h/sh&&py<=b.y+b.h+hh/h/sh)?1:0;
    if(!unknown[k]){queue[tail++]=k;dist[k]=0;for(let ch=0;ch<3;ch++)rgb[k*3+ch]=d[k*4+ch];}else dist[k]=-1;
   }
   if(tail){
    const visit=(from,to)=>{if(dist[to]>=0)return;dist[to]=dist[from]+1;for(let ch=0;ch<3;ch++)rgb[to*3+ch]=rgb[from*3+ch];queue[tail++]=to;};
    while(head<tail){const k=queue[head++],i=k%w,j=k/w|0;if(i)visit(k,k-1);if(i+1<w)visit(k,k+1);if(j)visit(k,k-w);if(j+1<h)visit(k,k+w);}
    // Relax the interior against known pixels, suppressing directional bands.
    for(let iter=0;iter<48;iter++)for(let parity=0;parity<2;parity++)for(let j=0;j<h;j++)for(let i=(j+parity)&1;i<w;i+=2){const k=j*w+i;if(!unknown[k])continue;let count=0,s0=0,s1=0,s2=0;
     const add=q=>{count++;s0+=rgb[q*3];s1+=rgb[q*3+1];s2+=rgb[q*3+2];};if(i)add(k-1);if(i+1<w)add(k+1);if(j)add(k-w);if(j+1<h)add(k+w);if(count){rgb[k*3]=s0/count;rgb[k*3+1]=s1/count;rgb[k*3+2]=s2/count;}}
    for(let k=0;k<n;k++){for(let ch=0;ch<3;ch++)d[k*4+ch]=rgb[k*3+ch];d[k*4+3]=255;}fc.putImageData(image,0,0);readable=true;
   }
  }catch{ // A tainted canvas remains tainted until reset, even after clearRect.
   sample.width=w;
  }
  c.save();clipVideo(c,g);path(c,old,r.shape);c.clip();c.translate(old.x+(m&1?old.w:0),old.y+(m&2?old.h:0));c.scale(m&1?-1:1,m&2?-1:1);if(m&4)c.filter='invert(1)';
  if(readable){c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(fill,(x-sx)*w/ww,(y-sy)*h/hh,rw*w/ww,rh*h/hh,0,0,old.w,old.h);}
  else{ // No safe pixel read: use neutral fill, not a duplicated or streaked frame.
   c.fillStyle='#181818';c.fillRect(0,0,old.w,old.h);
  }c.restore();
 }
 function drawRegions(c,v,g,plan){
  // Repair all old footprints first. Then paint all protected regions, so a
  // repair cannot erase a different region's final destination.
  for(const p of plan){const {r,a,b}=p;p.text=isText(r)?globalThis.__vmTextMask?.prepare(v,g,r,mode()):null;
   if(p.text?.ok){globalThis.__vmTextMask.paint(c,g,r,bounds(g,b),mode(),p.text,'repair');}
   else if(!same(a,b))fillOld(c,v,g,r,a,plan.map(p=>p.r));
  }
  for(const {r,b,text} of plan){const target=bounds(g,b);if(text?.ok)globalThis.__vmTextMask.paint(c,g,r,target,mode(),text,'glyph');else patch(c,v,g,r,target);}
 }
 function draw(now){raf=0;regions=regions.filter(r=>r.video.isConnected);
  if(editor){if(!editor.v.isConnected||!host()){closeEditor(false);return;}layoutEditor();}
  if(editor||!regions.length||(!mode()&&!regions.some(r=>r.placement==='custom'))){stopOverlay();if(editor)raf=requestAnimationFrame(draw);return;}
  raf=requestAnimationFrame(draw);if(now-lastDraw<33)return;lastDraw=now;
  const o=ensureOverlay();if(!o){stopOverlay();return;}
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.ceil(innerWidth*dpr),h=Math.ceil(innerHeight*dpr);if(o.canvas.width!==w||o.canvas.height!==h){o.canvas.width=w;o.canvas.height=h;}
  const c=o.ctx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,innerWidth,innerHeight);
  for(const v of new Set(regions.map(r=>r.video))){const g=geometry(v);if(!g||v.readyState<2)continue;drawRegions(c,v,g,renderPlan(regions.filter(r=>r.video===v)).plan);}
 }
 function run(){if(!raf)raf=requestAnimationFrame(draw);}
 const ru=chrome.i18n.getUILanguage().startsWith('ru');const L=(r,e)=>ru?r:e;
 const UI={title:L('Редактор областей','Region editor'),manual:L('Вручную','Manual'),auto:L('Найти неподвижные','Find stable regions'),save:L('Сохранить и закрыть','Save & close'),cancel:L('Отмена','Cancel'),clear:L('Удалить все','Clear all'),rect:L('Прямоугольник','Rectangle'),ellipse:L('Эллипс','Ellipse'),rounded:L('Скруглённый','Rounded'),normal:L('Обычная область','Normal region'),dynamic:L('Меняющийся текст (β)','Changing text (β)'),follow:L('При отражении','Follow mirror'),fixed:L('На месте','Original position'),custom:L('Своё место','Custom position'),hint:L('Рисуй области; три списка рядом с номером меняют форму, позицию и режим текста. За рамку — перемещение, за маркеры — размер. Эффект виден после сохранения.','Draw regions; three menus beside each number set shape, placement and text mode. Drag the outline to move; drag handles to resize. Effects appear after saving.'),search:L('Ищу неподвижные границы…','Finding stable edges…'),empty:L('Ничего не найдено. Выдели вручную.','No regions found. Draw manually.'),overlap:L('Перекрывающиеся позиции: используется отражённая позиция.','Overlapping positions: using mirrored position.'),blocked:L('Плеер не разрешает читать кадры или видео остановлено.','Pixel readback blocked or video paused.')};
 const editorCSS=`:host{all:initial} *{box-sizing:border-box} .stage{position:absolute;inset:0;pointer-events:none;touch-action:none} .zone{position:absolute;pointer-events:auto;cursor:crosshair;touch-action:none} .panel{position:absolute;right:12px;top:12px;width:min(390px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;background:#151c24;color:#edf6f6;border:1px solid #40565b;border-radius:12px;box-shadow:0 10px 35px #0009;padding:14px;font:13px/1.45 system-ui;pointer-events:auto;touch-action:auto} .panel.left{left:12px;right:auto} h2{font-size:17px;margin:0 0 8px} p{margin:8px 0;color:#aabdc4} button,select{font:inherit;background:#25343e;color:#edf6f6;border:1px solid #48616a;border-radius:7px;padding:8px;cursor:pointer;min-width:0} button:disabled{opacity:.5;cursor:default} button:hover{border-color:#65e0bf} .row{display:flex;gap:6px;align-items:center;margin:7px 0} .row>*{flex:1} .save{background:#216e59;border-color:#65e0bf;font-weight:700;width:100%;margin-top:8px} .full{width:100%;margin:4px 0} .item{display:flex;gap:6px;align-items:center;padding:5px;border:1px solid #394a54;border-radius:7px;margin:5px 0;cursor:pointer}.item.active{border-color:#65e0bf;background:#233e3c}.item span{flex:1;min-width:24px}.item select{width:68px;flex:0 0 68px;padding:5px 3px;font-size:13px;margin:0}.item select:focus{outline:2px solid #65e0bf}.bulk{border-top:1px solid #394a54;padding-top:8px;margin-top:8px}.bulk .row{margin:4px 0}.bulk select{width:100%;font-size:12px;padding:5px}.bulk summary{cursor:pointer;color:#aabdc4}.list{max-height:42vh;overflow:auto;padding-right:2px}.legend{font-size:11px;color:#aabdc4;text-align:right;margin:4px 22px 4px 0}.item button{padding:4px 8px}.box{position:absolute;border:2px solid #65e0bf;background:#65e0bf20;pointer-events:auto;cursor:move;touch-action:none}.box.conflict{border-color:#f5ae63}.box.active{border-color:white;box-shadow:0 0 10px #65e0bf}.outline{position:absolute;inset:0;border:1px dashed #65e0bf;pointer-events:none}.label{position:absolute;top:2px;left:2px;background:#183c34;color:white;font: bold 12px system-ui;padding:2px 6px;border-radius:4px;pointer-events:none}.handle{position:absolute;width:13px;height:13px;background:#fff;border:2px solid #237d65;border-radius:3px;transform:translate(-50%,-50%);pointer-events:auto;touch-action:none}.preview{position:absolute;border:2px dashed white;background:#65e0bf26;pointer-events:none}.hidden-guides .box:not(.active){border-color:transparent;background:transparent}.hidden-guides .box:not(.active) .label,.hidden-guides .box:not(.active) .outline{display:none}.hidden-guides .box:not(.active){pointer-events:none} label{display:block;color:#aabdc4;margin-top:8px}.mini{font-size:12px}.status{min-height:18px;color:#e5ca87} [hidden]{display:none!important}`;
 function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
 function openEditor(){
  if(editor)return {ok:true};const p=primary(),h=host();if(!p||!h)return {error:'NO_VIDEO'};
  const outer=makeLayer(),root=outer.attachShadow({mode:'closed'}),css=node('style');css.textContent=editorCSS;
  const stage=node('div','stage'),zone=node('div','zone'),panel=node('section','panel');stage.append(zone);root.append(css,stage,panel);h.append(outer);
  const e=editor={v:p.v,outer,root,stage,zone,panel,draft:regions.filter(r=>r.video===p.v).map(r=>({...r,kind:r.kind||'normal',textCache:null})),active:null,boxes:new Map(),shape:'rect',drag:null,scanId:0,show:true,geomKey:'',status:''};
  const action=(txt,fn,cls='')=>{const b=node('button',cls,txt);b.type='button';b.addEventListener('click',fn);return b;};
  const select=(values,fn)=>{const s=node('select','full');for(const k of values){const o=node('option','',UI[k]);o.value=k;s.append(o);}s.addEventListener('change',()=>fn(s.value));return s;};
  const title=node('h2','',UI.title), top=node('div','row');const side=action('↔',()=>panel.classList.toggle('left'));side.title=L('Перенести панель на другую сторону','Move panel to other side');top.append(title,side);panel.append(top,node('p','mini',UI.hint));
  const tools=node('div','row');const manual=action(UI.manual,()=>{e.active=null;e.status='';e.drawEnabled=true;refreshEditor();});e.auto=action(UI.auto,()=>scanEditor(e));tools.append(manual,e.auto);panel.append(tools);
  panel.append(node('p','legend',L('Форма · Позиция · Текст','Shape · Position · Text')));
  e.list=node('div','list');panel.append(e.list);
  const bulk=node('details','bulk');bulk.append(node('summary','',L('Изменить все области','Change all regions')));const bulkRow=node('div','row');bulk.append(bulkRow);panel.append(bulk);
  const groups=[['shape',shapes,L('Форма','Shape')],['placement',placements,L('Позиция','Position')],['kind',kinds,L('Режим','Mode')]];
  e.bulk=groups.map(([key,values,label])=>{const sel=select(values,value=>{for(const r of e.draft)setProperty(r,key,value);refreshEditor();});const placeholder=node('option','',label+' ▾');placeholder.value='';placeholder.disabled=true;sel.prepend(placeholder);sel.title=label;sel.setAttribute('aria-label',label);bulkRow.append(sel);return {key,sel};});
  e.dest=node('div','row');const coord=(axis)=>{const input=node('input');input.type='range';input.min=0;input.step=.001;input.setAttribute('aria-label',axis);input.addEventListener('input',()=>{const r=selected(e);if(r){r[axis]=Number(input.value);updateEditorStatus(e);}});return input;};e.dx=coord('dx');e.dy=coord('dy');e.dest.append(e.dx,e.dy);panel.append(e.dest);
  const settings=node('div','row'),glow=node('label','mini');const check=node('input');check.type='checkbox';check.checked=true;glow.append(check,document.createTextNode(L(' Подсветка',' Guides')));check.addEventListener('change',()=>{e.show=check.checked;stage.classList.toggle('hidden-guides',!e.show);});settings.append(glow,action(UI.clear,()=>{e.scanId++;e.auto.disabled=false;e.draft=[];e.active=null;refreshEditor();}));panel.append(settings);
  e.textMsg=node('p','mini');e.maskPreview=node('canvas');e.maskPreview.style.cssText='display:block;width:100%;max-height:120px;object-fit:contain;background:repeating-conic-gradient(#39444c 0% 25%,#202830 0% 50%) 0 0/14px 14px;border:1px solid #40565b;border-radius:6px';e.maskPreview.hidden=true;panel.append(e.textMsg,e.maskPreview);e.msg=node('p','status');e.msg.setAttribute('role','status');panel.append(e.msg,action(UI.save,()=>closeEditor(true),'save'),action(UI.cancel,()=>closeEditor(false),'full'));
  zone.addEventListener('pointerdown',ev=>{if(ev.button!==0||e.drag||!e.drawEnabled)return;const q=pointIn(e,ev);if(!q)return;ev.preventDefault();e.active=null;e.drag={kind:'new',start:q,shape:'rect'};capture(e,zone,ev);});
  for(const type of ['pointerdown','pointerup','click','dblclick'])outer.addEventListener(type,ev=>ev.stopPropagation());
  outer.addEventListener('keydown',ev=>{if(ev.key==='Escape'){ev.stopPropagation();closeEditor(false);}});
  e.escape=ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();closeEditor(false);}};document.addEventListener('keydown',e.escape,true);
  e.drawEnabled=true;refreshEditor();run();return {ok:true};
 }
 function selected(e){return e.draft.find(r=>r.id===e.active);}
 function closeEditor(save){const e=editor;if(!e)return;editor=null;e.scanId++;document.removeEventListener('keydown',e.escape,true);e.outer.remove();if(save){regions=regions.filter(r=>r.video!==e.v).concat(e.draft.map(r=>({...r,textCache:null})));}run();}
 function pointIn(e,ev){const g=geometry(e.v);if(!g)return null;return {x:clamp((ev.clientX-g.x)/g.w),y:clamp((ev.clientY-g.y)/g.h)};}
 function frameBox(el,g,b){style(el,{left:(g.x+b.x*g.w)+'px',top:(g.y+b.y*g.h)+'px',width:(b.w*g.w)+'px',height:(b.h*g.h)+'px'});}
 function updateEditorStatus(e){
  const notes=[e.status];const {warnings}=renderPlan(e.draft);
  for(const warning of warnings){const n=e.draft.findIndex(r=>r.id===warning.id)+1;notes.push('#'+n+' '+(warning.kind==='source'?L('пересекается с другой областью; не применяется.','overlaps another area; not applied.'):L('перенос конфликтует; остаётся в зеркальной позиции.','move conflicts; stays at mirrored position.')));}
  e.msg.textContent=notes.filter(Boolean).join(' · ');
 }
 function textInfo(e){const r=selected(e);e.textMsg.hidden=!isText(r);e.maskPreview.hidden=true;if(e.textMsg.hidden)return;
  const g=geometry(e.v);if(!g)return;const result=globalThis.__vmTextMask?.inspect(e.v,g,r);if(result?.glyph&&!result.error){e.maskPreview.width=result.w;e.maskPreview.height=result.h;e.maskPreview.getContext('2d').putImageData(new ImageData(result.glyph,result.w,result.h),0,0);e.maskPreview.hidden=false;}
  e.textMsg.textContent=result?.error==='READ_BLOCKED'?L('Плеер запрещает чтение пикселей. Будет показана обычная область.','Pixel readback blocked. Falling back to a normal region.'):result?.error==='TEXT_COMPLEX'?L('Слишком много деталей. Будет показана обычная область. Уменьши выделение.','Too much detail. Falling back to a normal region. Select a smaller area.'):result?.error==='NO_TEXT'?L('Контрастный текст не найден. Кадр пока не меняется.','No contrast text found. Frame stays unchanged for now.'):result?L('Маска: ','Mask: ')+(result.coverage*100).toFixed(1)+'% '+L('пикселей. Это не OCR.','of pixels. Not OCR.'):'';
 }
 function setProperty(r,key,value){
  if(key==='shape'&&shapes.includes(value))r.shape=value;
  if(key==='placement'&&placements.includes(value)&&r.placement!==value){const d=effectiveDestination(r);r.placement=value;if(value==='custom'){r.dx=d.x;r.dy=d.y;}}
  if(key==='kind'&&kinds.includes(value)){const old=isText(r);r.kind=value;if(value==='dynamic'&&!old)r.placement='fixed';}
  r.textCache=null;r.textError=null;
 }
 function refreshEditor(){const e=editor;if(!e)return;const r=selected(e),scroll=e.list.scrollTop;e.list.replaceChildren();
  const groups=[['shape',shapes,L('Форма','Shape'),{rect:'▭',ellipse:'◯',rounded:'▢'}],['placement',placements,L('Позиция','Placement'),{follow:'↔',fixed:'⌖',custom:'✥'}],['kind',kinds,L('Режим текста','Text mode'),{normal:'▧',dynamic:'Aa'}]];
  for(const [i,a] of e.draft.entries()){
   const item=node('div','item'+(a===r?' active':''));item.append(node('span','',`#${i+1}`));
   for(const [key,values,label,icons] of groups){const sel=node('select');sel.setAttribute('aria-label',label+' #'+(i+1));for(const value of values){const o=node('option','',icons[value]+' '+UI[value]);o.value=value;sel.append(o);}sel.value=a[key]||(key==='kind'?'normal':'');sel.title=label+': '+UI[sel.value];sel.addEventListener('click',ev=>ev.stopPropagation());sel.addEventListener('pointerdown',ev=>ev.stopPropagation());sel.addEventListener('change',()=>{e.active=a.id;setProperty(a,key,sel.value);refreshEditor();});item.append(sel);}
   const del=node('button','','×');del.title=L('Удалить','Delete');del.addEventListener('click',ev=>{ev.stopPropagation();e.draft=e.draft.filter(b=>b!==a);if(e.active===a.id)e.active=null;refreshEditor();});item.append(del);item.addEventListener('click',()=>{e.active=a.id;refreshEditor();});e.list.append(item);
  }
  e.list.scrollTop=scroll;for(const {key,sel} of e.bulk){const first=e.draft[0]?.[key]||(key==='kind'?'normal':'');sel.disabled=!e.draft.length;sel.value=e.draft.length&&e.draft.every(a=>(a[key]||(key==='kind'?'normal':''))===first)?first:'';}
  e.dest.hidden=!r||r.placement!=='custom';if(r){e.dx.max=1-r.w;e.dy.max=1-r.h;e.dx.value=r.dx??r.x;e.dy.value=r.dy??r.y;}updateEditorStatus(e);textInfo(e);layoutEditor(true);
 }
 function layoutEditor(force=false){const e=editor;if(!e)return;const g=geometry(e.v);if(!g)return;const h=host();if(h&&e.outer.parentNode!==h)h.append(e.outer);
  const key=[g.x,g.y,g.w,g.h,g.clip.left,g.clip.top,g.clip.right,g.clip.bottom,mode()].join(':');if(!force&&key===e.geomKey&&!e.drag)return;e.geomKey=key;
  const left=Math.max(0,g.x,g.clip.left),top=Math.max(0,g.y,g.clip.top),right=Math.min(innerWidth,g.x+g.w,g.clip.right),bottom=Math.min(innerHeight,g.y+g.h,g.clip.bottom);style(e.zone,{left:left+'px',top:top+'px',width:Math.max(0,right-left)+'px',height:Math.max(0,bottom-top)+'px'});
  for(const [id,b] of e.boxes)if(!e.draft.some(r=>r.id===id)){b.remove();e.boxes.delete(id);}
  const invalid=new Set(renderPlan(e.draft).warnings.map(w=>w.id));
  for(const [i,r] of e.draft.entries()){
   let box=e.boxes.get(r.id);if(!box){box=node('div','box');box.append(node('div','outline'),node('span','label'));e.stage.append(box);e.boxes.set(r.id,box);
    box.addEventListener('pointerdown',ev=>{if(ev.button!==0||e.drag)return;ev.preventDefault();ev.stopPropagation();const q=pointIn(e,ev);if(!q)return;e.active=r.id;e.drag={kind:ev.target.dataset.handle?'resize':'move',handle:ev.target.dataset.handle,start:q,initial:sourceDisplay(r),r};capture(e,box,ev);refreshEditor();});
    for(const [handle,x,y] of [['nw',0,0],['n',50,0],['ne',100,0],['e',100,50],['se',100,100],['s',50,100],['sw',0,100],['w',0,50]]){const a=node('div','handle');a.dataset.handle=handle;style(a,{left:x+'%',top:y+'%',cursor:handle+'-resize'});box.append(a);}
   }box.classList.toggle('active',e.active===r.id);box.classList.toggle('conflict',invalid.has(r.id));box.querySelector('.label').textContent='#'+(i+1);for(const handle of box.querySelectorAll('.handle'))handle.hidden=e.active!==r.id;const b=sourceDisplay(r);frameBox(box,g,b);box.style.borderRadius=r.shape==='ellipse'?'50%':r.shape==='rounded'?'18%':'0';
  }
  if(e.drag?.kind==='new'&&e.drag.current){if(!e.preview){e.preview=node('div','preview');e.stage.append(e.preview);}frameBox(e.preview,g,dragRect(e.drag.start,e.drag.current));}else{e.preview?.remove();e.preview=null;}
 }
 function dragRect(a,b){return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)};}
 function resizeRect(b,handle,dx,dy){let l=b.x,t=b.y,r=l+b.w,bt=t+b.h;const min=.008;if(handle.includes('w'))l=clamp(l+dx,0,r-min);if(handle.includes('e'))r=clamp(r+dx,l+min,1);if(handle.includes('n'))t=clamp(t+dy,0,bt-min);if(handle.includes('s'))bt=clamp(bt+dy,t+min,1);return {x:l,y:t,w:r-l,h:bt-t};}
 function capture(e,el,ev){const id=ev.pointerId;el.setPointerCapture(id);const move=event=>{if(event.pointerId!==id||!e.drag)return;const q=pointIn(e,event),d=e.drag;if(!q)return;d.current=q;if(d.r){const dx=q.x-d.start.x,dy=q.y-d.start.y,b=d.initial;const next=d.kind==='move'?{...b,x:clamp(b.x+dx,0,1-b.w),y:clamp(b.y+dy,0,1-b.h)}:resizeRect(b,d.handle,dx,dy);Object.assign(d.r,originalCoords(next),{textCache:null});if(d.r.placement==='custom'){d.r.dx=clamp(d.r.dx??d.r.x,0,1-d.r.w);d.r.dy=clamp(d.r.dy??d.r.y,0,1-d.r.h);}}updateEditorStatus(e);layoutEditor(true);};
  const finish=event=>{if(event.pointerId!==id)return;el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',finish);el.removeEventListener('pointercancel',finish);if(el.hasPointerCapture(id))el.releasePointerCapture(id);if(editor!==e)return;const d=e.drag;e.drag=null;if(d&&event.type==='pointerup'&&d.kind==='new'){const q=pointIn(e,event);if(q){const b=dragRect(d.start,q);const g=geometry(e.v);if(g&&b.w*g.w>=8&&b.h*g.h>=8&&e.draft.length<32){const r={...originalCoords(b),id:'r'+(++sequence),video:e.v,shape:d.shape,placement:'follow',kind:'normal'};e.draft.push(r);e.active=r.id;}}}else if(d?.r&&event.type==='pointercancel')Object.assign(d.r,originalCoords(d.initial));refreshEditor();};
  el.addEventListener('pointermove',move);el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);
 }
 async function scanEditor(e){if(e.auto.disabled)return;e.auto.disabled=true;const scan=++e.scanId;e.status=UI.search;updateEditorStatus(e);const v=e.v,w=384,h=Math.max(48,Math.min(288,Math.round(w*v.videoHeight/v.videoWidth))),cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d',{willReadFrequently:true});const frames=[];
  try{if(v.paused||v.readyState<2)throw Error('paused');for(let i=0;i<9;i++){if(editor!==e||scan!==e.scanId)return;c.drawImage(v,0,0,w,h);const rgba=c.getImageData(0,0,w,h).data,gray=new Uint8Array(w*h);for(let j=0;j<gray.length;j++){let k=j*4;gray[j]=(rgba[k]*77+rgba[k+1]*150+rgba[k+2]*29)>>8;}frames.push(gray);if(i<8)await new Promise(r=>setTimeout(r,350));}if(editor!==e||scan!==e.scanId)return;const found=globalThis.__vmDetect.find(frames,w,h);let added=0;for(const b of found){if(e.draft.length>=32)break;if(e.draft.some(r=>{const ix=Math.max(0,Math.min(r.x+r.w,b.x+b.w)-Math.max(r.x,b.x)),iy=Math.max(0,Math.min(r.y+r.h,b.y+b.h)-Math.max(r.y,b.y));return ix*iy/Math.max(.000001,Math.min(r.w*r.h,b.w*b.h))>.75;}))continue;e.draft.push({...b,id:'r'+(++sequence),video:v,shape:'rect',placement:'follow',kind:'normal'});added++;}e.status=added?L('Добавлено: ','Added: ')+added:UI.empty;e.active=e.draft.at(-1)?.id??null;}
  catch{e.status=UI.blocked;}finally{if(editor===e&&scan===e.scanId){e.auto.disabled=false;refreshEditor();}}
 }
 chrome.runtime.onMessage.addListener((msg,sender,reply)=>{switch(msg?.type){case 'region-probe':reply({area:area(),regions:regions.map(({id,x,y,w,h,placement,shape,kind,textError})=>({id,x,y,w,h,placement,shape,kind,textError})),warnings:[...new Set(regions.map(r=>r.video))].flatMap(v=>renderPlan(regions.filter(r=>r.video===v)).warnings),candidates:[]});break;case 'region-editor-local':reply(openEditor());break;case 'region-clear-local':closeEditor(false);regions=[];stopOverlay();reply({ok:true});break;case 'apply':run();break;}});
 document.addEventListener('fullscreenchange',()=>{if(editor&&!host())closeEditor(false);run();});window.addEventListener('resize',()=>{layoutEditor(true);run();});window.addEventListener('scroll',()=>{layoutEditor(true);run();},true);
})();
