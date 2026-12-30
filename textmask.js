(() => {
 if(globalThis.__vmTextMask)return;
 // Contrast mask, not OCR. Only selected pixels are drawn or repaired.
 // A chat on a flat background needs a different detector: broad, connected
 // runs of glyphs can be rejected by the generic component filter. Find a
 // dominant RGB background first and keep all sufficiently different colors.
 function flatMask(rgba,w,h,shape){
  const n=w*h,bins=new Uint32Array(4096);let total=0;
  const inside=(x,y)=>{const a=Math.abs((x+.5)/w-.5)*2,b=Math.abs((y+.5)/h-.5)*2;if(shape==='ellipse')return a*a+b*b<=1;if(shape==='rounded'){const r=Math.min(w,h)*.18,dx=Math.max(0,Math.abs(x+.5-w/2)-(w/2-r)),dy=Math.max(0,Math.abs(y+.5-h/2)-(h/2-r));return dx*dx+dy*dy<=r*r;}return true;};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!inside(x,y))continue;const k=(y*w+x)*4;bins[(rgba[k]>>4)*256+(rgba[k+1]>>4)*16+(rgba[k+2]>>4)]++;total++;}
  let peak=0;for(let i=1;i<bins.length;i++)if(bins[i]>bins[peak])peak=i;if(!total||bins[peak]<total*.35)return null;
  const seed=[(peak>>8)*16+8,((peak>>4)&15)*16+8,(peak&15)*16+8],bg=[0,0,0];let count=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!inside(x,y))continue;const k=(y*w+x)*4;if(Math.max(Math.abs(seed[0]-rgba[k]),Math.abs(seed[1]-rgba[k+1]),Math.abs(seed[2]-rgba[k+2]))<=22){for(let ch=0;ch<3;ch++)bg[ch]+=rgba[k+ch];count++;}}
  if(count<total*.62)return null;for(let ch=0;ch<3;ch++)bg[ch]/=count;
  const mask=new Uint8Array(n),glyph=new Uint8ClampedArray(n*4),repair=new Uint8ClampedArray(n*4),rm=new Uint8Array(n);let foreground=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!inside(x,y))continue;const i=y*w+x,k=i*4;if(Math.max(Math.abs(rgba[k]-bg[0]),Math.abs(rgba[k+1]-bg[1]),Math.abs(rgba[k+2]-bg[2]))<20)continue;mask[i]=1;foreground++;glyph.set(rgba.subarray(k,k+3),k);glyph[k+3]=255;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<w&&yy>=0&&yy<h&&inside(xx,yy))rm[yy*w+xx]=1;}}
  for(let i=0;i<n;i++)if(rm[i]){repair.set(bg,i*4);repair[i*4+3]=255;}
  return {mask,glyph,repair,rejected:false,coverage:foreground/n,flat:true};
 }
 function extract(rgba,w,h,shape='rect'){
  const flat=flatMask(rgba,w,h,shape);if(flat)return flat;
  const n=w*h,stride=w+1,core=new Uint8Array(n),mask=new Uint8Array(n),repairMask=new Uint8Array(n);
  const channels=[0,1,2].map(()=>new Uint32Array((w+1)*(h+1)));
  for(let y=0;y<h;y++){const sums=[0,0,0];for(let x=0;x<w;x++){const k=(y*w+x)*4;for(let ch=0;ch<3;ch++){sums[ch]+=rgba[k+ch];channels[ch][(y+1)*stride+x+1]=channels[ch][y*stride+x+1]+sums[ch];}}}
  const inside=(x,y)=>{const a=Math.abs((x+.5)/w-.5)*2,b=Math.abs((y+.5)/h-.5)*2;if(shape==='ellipse')return a*a+b*b<=1;if(shape==='rounded'){const r=Math.min(w,h)*.18,dx=Math.max(0,Math.abs(x+.5-w/2)-(w/2-r)),dy=Math.max(0,Math.abs(y+.5-h/2)-(h/2-r));return dx*dx+dy*dy<=r*r;}return true;};
  const radius=Math.max(3,Math.min(12,Math.round(h/16)));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(!inside(x,y))continue;const a=Math.max(0,x-radius),b=Math.max(0,y-radius),c=Math.min(w,x+radius+1),d=Math.min(h,y+radius+1),k=(y*w+x)*4;let contrast=0;
   for(let ch=0;ch<3;ch++){const sat=channels[ch],avg=(sat[d*stride+c]-sat[b*stride+c]-sat[d*stride+a]+sat[b*stride+a])/((c-a)*(d-b));contrast=Math.max(contrast,Math.abs(rgba[k+ch]-avg));}
   if(contrast>=27)core[y*w+x]=1;
  }
  const visited=new Uint8Array(n),queue=new Int32Array(n);
  for(let i=0;i<n;i++)if(core[i]&&!visited[i]){
   let tail=1,head=0,x0=w,x1=0,y0=h,y1=0;queue[0]=i;visited[i]=1;
   while(head<tail){const k=queue[head++],x=k%w,y=Math.floor(k/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const j=yy*w+xx;if(core[j]&&!visited[j]){visited[j]=1;queue[tail++]=j;}}}
   const ww=x1-x0+1,hh=y1-y0+1,fill=tail/(ww*hh);
   if(tail<2||(ww>=10&&hh>=10&&fill>.85)||(hh>Math.max(32,h*.8)&&ww>Math.max(20,w*.20))||tail>n*.12){for(let j=0;j<tail;j++)core[queue[j]]=0;}
  }
  // Include neighboring pixels of similar RGB color for antialiasing. A separate,
  // slightly wider repair mask reduces remnants without copying a whole rectangle.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!inside(x,y))continue;if(core[i]){mask[i]=1;continue;}for(let dy=-1;dy<=1&&!mask[i];dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const j=yy*w+xx;if(core[j]&&Math.max(Math.abs(rgba[i*4]-rgba[j*4]),Math.abs(rgba[i*4+1]-rgba[j*4+1]),Math.abs(rgba[i*4+2]-rgba[j*4+2]))<48){mask[i]=1;break;}}}
  let count=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(mask[i]){count++;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&xx<w&&yy>=0&&yy<h&&inside(xx,yy))repairMask[yy*w+xx]=1;}}}
  const glyph=new Uint8ClampedArray(n*4),repair=new Uint8ClampedArray(n*4);let repairCount=0;for(const v of repairMask)repairCount+=v;
  if(count>n*.35||repairCount>n*.55)return {mask:new Uint8Array(n),glyph,repair,rejected:true,coverage:count/n};
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=i*4;if(mask[i]){glyph.set(rgba.subarray(k,k+3),k);glyph[k+3]=255;}if(!repairMask[i])continue;let total=0,r=0,g=0,b=0;for(const [dx,dy] of dirs)for(let step=1;step<=20;step++){const xx=x+dx*step,yy=y+dy*step;if(xx<0||xx>=w||yy<0||yy>=h)break;const j=yy*w+xx;if(repairMask[j])continue;const weight=1/step;total+=weight;r+=rgba[j*4]*weight;g+=rgba[j*4+1]*weight;b+=rgba[j*4+2]*weight;break;}if(total){repair[k]=r/total;repair[k+1]=g/total;repair[k+2]=b/total;repair[k+3]=255;}}
  return {mask,glyph,repair,rejected:false,coverage:count/n};
 }
 function canvas(w,h,read=false){const cv=document.createElement('canvas');cv.width=w;cv.height=h;return {cv,ctx:cv.getContext('2d',{willReadFrequently:read})};}
 function dimensions(g,r){const sw=r.w*g.sw,sh=r.h*g.sh,ratio=Math.min(1,960/sw,480/sh,Math.sqrt(100000/(sw*sh)));return {sw,sh,w:Math.max(1,Math.round(sw*ratio)),h:Math.max(1,Math.round(sh*ratio))};}
 function inspect(v,g,r){
  try{const {sw,sh,w,h}=dimensions(g,r),input=canvas(w,h,true);input.ctx.drawImage(v,r.x*g.sw,r.y*g.sh,sw,sh,0,0,w,h);const m=extract(input.ctx.getImageData(0,0,w,h).data,w,h,r.shape);return {coverage:m.coverage,error:m.rejected?'TEXT_COMPLEX':m.coverage<.001&&!m.flat?'NO_TEXT':null,w,h,glyph:m.glyph};}catch{return {error:'READ_BLOCKED'};}
 }
 function prepare(v,g,r,mode){
  const now=performance.now();let cache=r.textCache;
  if(cache?.error&&now-cache.time<1000)return {ok:false};
  if(!cache||cache.error||cache.frame!==v.currentTime||cache.mode!==mode){
   const {sw,sh,w,h}=dimensions(g,r);
   try{
    if(!cache||cache.error||cache.w!==w||cache.h!==h){cache={w,h,input:canvas(w,h,true),glyph:canvas(w,h),repair:canvas(w,h)};}
    const ctx=cache.input.ctx;ctx.drawImage(v,r.x*g.sw,r.y*g.sh,sw,sh,0,0,w,h);
    const m=extract(ctx.getImageData(0,0,w,h).data,w,h,r.shape);
    cache.glyph.ctx.putImageData(new ImageData(m.glyph,w,h),0,0);cache.repair.ctx.putImageData(new ImageData(m.repair,w,h),0,0);
    cache.time=now;cache.frame=v.currentTime;cache.mode=mode;cache.error=null;r.textCache=cache;r.textError=m.rejected?'TEXT_COMPLEX':m.coverage<.001&&!m.flat?'NO_TEXT':null;cache.ok=!r.textError;
   }catch(e){r.textError='READ_BLOCKED';r.textCache={time:now,frame:v.currentTime,mode,error:true};return {ok:false};}
  }
  return cache&&!cache.error?cache:{ok:false};
 }
 function paint(c,g,r,b,mode,cache,phase){
  if(!cache?.ok)return;
  // Remove only the mirrored glyph footprint using local background estimates;
  // then place the upright glyphs at the requested destination.
  c.save();c.beginPath();c.rect(g.clip.left,g.clip.top,g.clip.width,g.clip.height);c.clip();
  const mx=g.x+(mode&1?1-r.x-r.w:r.x)*g.w,my=g.y+(mode&2?1-r.y-r.h:r.y)*g.h;
  if(phase==='repair'){c.save();c.translate(mx+(mode&1?b.w:0),my+(mode&2?b.h:0));c.scale(mode&1?-1:1,mode&2?-1:1);if(mode&4)c.filter='invert(1)';c.drawImage(cache.repair.cv,0,0,b.w,b.h);c.restore();}
  if(phase==='glyph')c.drawImage(cache.glyph.cv,b.x,b.y,b.w,b.h);c.restore();
 }
 globalThis.__vmTextMask={extract,prepare,paint,inspect};
})();
