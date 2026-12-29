(() => {
 if(globalThis.__vmTextMask)return;
 // Contrast mask, not OCR. Only selected pixels are drawn or repaired.
 function extract(rgba,w,h,dark=false){
  const n=w*h, gray=new Uint8Array(n), sat=new Float64Array((w+1)*(h+1)), stride=w+1;
  for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){let i=y*w+x,k=i*4;gray[i]=(rgba[k]*77+rgba[k+1]*150+rgba[k+2]*29)>>8;row+=gray[i];sat[(y+1)*stride+x+1]=sat[y*stride+x+1]+row;}}
  const radius=Math.max(3,Math.min(10,Math.round(h/18))), core=new Uint8Array(n), mask=new Uint8Array(n);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const a=Math.max(0,x-radius),b=Math.max(0,y-radius),c=Math.min(w,x+radius+1),d=Math.min(h,y+radius+1);
   const avg=(sat[d*stride+c]-sat[b*stride+c]-sat[d*stride+a]+sat[b*stride+a])/((c-a)*(d-b));
   const i=y*w+x,g=gray[i];if(dark?g<165&&avg-g>20:g>85&&g-avg>20)core[i]=1;
  }
  // Reject broad texture/filled shapes rather than copying the whole HUD panel.
  const visited=new Uint8Array(n),queue=new Int32Array(n);
  for(let i=0;i<n;i++)if(core[i]&&!visited[i]){
   let tail=1,head=0,x0=w,x1=0,y0=h,y1=0;queue[0]=i;visited[i]=1;
   while(head<tail){const k=queue[head++],x=k%w,y=Math.floor(k/w);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const j=yy*w+xx;if(core[j]&&!visited[j]){visited[j]=1;queue[tail++]=j;}}}
   const ww=x1-x0+1,hh=y1-y0+1,fill=tail/(ww*hh);
   if(tail<2||(ww>=8&&hh>=8&&fill>.82)||(hh>Math.max(28,h*.70)&&ww>Math.max(18,w*.12))||tail>n*.10){for(let j=0;j<tail;j++)core[queue[j]]=0;}
  }
  // Include adjacent antialiased edges only where local luminance is similar.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x;if(core[i]){mask[i]=1;continue;}
   for(let dy=-1;dy<=1&&!mask[i];dy++)for(let dx=-1;dx<=1;dx++){
    const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const j=yy*w+xx;
    if(core[j]&&(dark?gray[i]<gray[j]+45:gray[i]>gray[j]-45)){mask[i]=1;break;}
   }
  }
  // Avoid repainting a large area if the contrast heuristic sees background textures.
  let count=0;for(const m of mask)count+=m;
  if(count>n*.35)return {mask:new Uint8Array(n),glyph:new Uint8ClampedArray(n*4),repair:new Uint8ClampedArray(n*4),rejected:true,coverage:count/n};
  const glyph=new Uint8ClampedArray(n*4),repair=new Uint8ClampedArray(n*4);
  const directions=[[1,0],[-1,0],[0,1],[0,-1]];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=y*w+x;if(!mask[i])continue;const k=i*4;glyph.set(rgba.subarray(k,k+3),k);glyph[k+3]=255;
   let total=0,r=0,g=0,b=0;
   for(const [dx,dy] of directions)for(let step=1;step<=20;step++){
    const xx=x+dx*step,yy=y+dy*step;if(xx<0||xx>=w||yy<0||yy>=h)break;const j=yy*w+xx;if(mask[j])continue;
    const weight=1/step;total+=weight;r+=rgba[j*4]*weight;g+=rgba[j*4+1]*weight;b+=rgba[j*4+2]*weight;break;
   }
   if(total){repair[k]=r/total;repair[k+1]=g/total;repair[k+2]=b/total;repair[k+3]=255;}
  }
  return {mask,glyph,repair,rejected:false,coverage:count/n};
 }
 function canvas(w,h,read=false){const cv=document.createElement('canvas');cv.width=w;cv.height=h;return {cv,ctx:cv.getContext('2d',{willReadFrequently:read})};}
 function dimensions(g,r){const sw=r.w*g.sw,sh=r.h*g.sh,ratio=Math.min(1,960/sw,480/sh);return {sw,sh,w:Math.max(1,Math.round(sw*ratio)),h:Math.max(1,Math.round(sh*ratio))};}
 function inspect(v,g,r){
  try{const {sw,sh,w,h}=dimensions(g,r),input=canvas(w,h,true);input.ctx.drawImage(v,r.x*g.sw,r.y*g.sh,sw,sh,0,0,w,h);const m=extract(input.ctx.getImageData(0,0,w,h).data,w,h,r.shape==='textDark');return {coverage:m.coverage,error:m.rejected?'TEXT_COMPLEX':m.coverage<.001?'NO_TEXT':null,w,h,glyph:m.glyph};}catch{return {error:'READ_BLOCKED'};}
 }
 function draw(c,v,g,r,b,mode){
  const now=performance.now();let cache=r.textCache;
  if(!cache||now-cache.time>150||cache.mode!==mode){
   const {sw,sh,w,h}=dimensions(g,r);
   try{
    if(!cache||cache.w!==w||cache.h!==h){cache={w,h,input:canvas(w,h,true),glyph:canvas(w,h),repair:canvas(w,h)};}
    const ctx=cache.input.ctx;ctx.drawImage(v,r.x*g.sw,r.y*g.sh,sw,sh,0,0,w,h);
    const m=extract(ctx.getImageData(0,0,w,h).data,w,h,r.shape==='textDark');
    cache.glyph.ctx.putImageData(new ImageData(m.glyph,w,h),0,0);cache.repair.ctx.putImageData(new ImageData(m.repair,w,h),0,0);
    cache.time=now;cache.mode=mode;cache.error=null;r.textCache=cache;r.textError=m.rejected?'TEXT_COMPLEX':m.coverage<.001?'NO_TEXT':null;
   }catch(e){r.textError='READ_BLOCKED';r.textCache={time:now,mode,error:true};return;}
  }
  if(!cache||cache.error)return;
  // Remove only the mirrored glyph footprint using local background estimates;
  // then place the upright glyphs at the requested destination.
  c.save();c.beginPath();c.rect(g.clip.left,g.clip.top,g.clip.width,g.clip.height);c.clip();
  const mx=g.x+(mode&1?1-r.x-r.w:r.x)*g.w,my=g.y+(mode&2?1-r.y-r.h:r.y)*g.h;
  c.save();c.translate(mx+(mode&1?b.w:0),my+(mode&2?b.h:0));c.scale(mode&1?-1:1,mode&2?-1:1);if(mode&4)c.filter='invert(1)';c.drawImage(cache.repair.cv,0,0,b.w,b.h);c.restore();
  c.drawImage(cache.glyph.cv,b.x,b.y,b.w,b.h);c.restore();
 }
 globalThis.__vmTextMask={extract,draw,inspect};
})();
