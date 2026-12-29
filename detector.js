// Local, deliberately conservative candidate detector. It recognizes stable
// geometry, not objects or text. All frames are low-resolution grayscale.
(() => {
 if(globalThis.__vmDetect)return;
 function find(frames,w,h){
  if(frames.length<4||w<32||h<24)return [];
  const N=w*h, count=frames.length, mean=new Float32Array(N), spread=new Float32Array(N), edge=new Float32Array(N), stable=new Float32Array(N);
  let moving=0;
  for(let i=0;i<N;i++){let lo=255,hi=0,s=0;for(const f of frames){lo=Math.min(lo,f[i]);hi=Math.max(hi,f[i]);s+=f[i];}mean[i]=s/count;spread[i]=hi-lo;if(hi-lo>24)moving++;}
  // Paused/static frames cannot distinguish overlays from background.
  if(moving/N<.005)return [];
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;edge[i]=Math.max(Math.abs(mean[i+1]-mean[i-1]),Math.abs(mean[i+w]-mean[i-w]));stable[i]=spread[i]<22&&edge[i]>25?1:0;}
  const cols=16,rows=10, tile=[];
  for(let ty=0;ty<rows;ty++)for(let tx=0;tx<cols;tx++){
   let n=0,s=0,e=0,m=0;for(let y=Math.max(1,Math.floor(ty*h/rows));y<Math.min(h-1,Math.floor((ty+1)*h/rows));y++)for(let x=Math.max(1,Math.floor(tx*w/cols));x<Math.min(w-1,Math.floor((tx+1)*w/cols));x++){const i=y*w+x;n++;s+=stable[i];e+=edge[i]>25?1:0;m+=spread[i]>24?1:0;}
   tile.push({score:n?s/n:0,ratio:e?s/e:0,motion:n?m/n:0});
  }
  const out=[], seen=new Set();
  // Stable textured components (logos, panels, static chat portions).
  for(let i=0;i<tile.length;i++){
   if(seen.has(i)||tile[i].score<.035||tile[i].ratio<.52)continue;
   const q=[i];seen.add(i);let loX=cols,hiX=0,loY=rows,hiY=0,s=0;
   for(let j=0;j<q.length;j++){const k=q[j],x=k%cols,y=Math.floor(k/cols);loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y);s+=tile[k].score;for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){if(a<0||a>=cols||b<0||b>=rows)continue;const p=b*cols+a;if(!seen.has(p)&&tile[p].score>=.035&&tile[p].ratio>=.52){seen.add(p);q.push(p);}}}
   const ww=hiX-loX+1,hh=hiY-loY+1;if(ww*hh>cols*rows*.32||q.length<1||q.length/(ww*hh)<.36)continue;
   out.push({x:loX/cols,y:loY/rows,w:ww/cols,h:hh/rows,score:s/q.length+.02*q.length});
  }
  // Look for persistent rectangular outlines, even if the content inside moves.
  const vx=new Float32Array(w*h),hy=new Float32Array(w*h);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(spread[i]>26)continue;vx[i]=Math.abs(mean[i+1]-mean[i-1])>35?1:0;hy[i]=Math.abs(mean[i+w]-mean[i-w])>35?1:0;}
  const xs=[],ys=[];
  for(let x=2;x<w-2;x++){let s=0;for(let y=1;y<h-1;y++)s+=vx[y*w+x];if(s>=h*.075)xs.push([x,s]);}
  for(let y=2;y<h-2;y++){let s=0;for(let x=1;x<w-1;x++)s+=hy[y*w+x];if(s>=w*.075)ys.push([y,s]);}
  function peaks(a){const chosen=[];for(const [p] of a.sort((a,b)=>b[1]-a[1])){if(chosen.every(v=>Math.abs(v-p)>3))chosen.push(p);if(chosen.length>=12)break;}return chosen.sort((a,b)=>a-b);}
  const X=peaks(xs),Y=peaks(ys);
  function line(a,x1,y1,x2,y2,vertical){let sum=0,n=0;for(let p=vertical?y1:x1;p<=(vertical?y2:x2);p++){let best=0;for(let d=-1;d<=1;d++){const x=vertical?x1+d:p,y=vertical?p:y1+d;best=Math.max(best,a[y*w+x]||0);}sum+=best;n++;}return sum/n;}
  for(let a=0;a<X.length;a++)for(let b=a+1;b<X.length;b++)for(let c=0;c<Y.length;c++)for(let d=c+1;d<Y.length;d++){
   const x=X[a],r=X[b],y=Y[c],bot=Y[d],ww=r-x,hh=bot-y,ratio=ww*hh/N;if(ww<w*.045||hh<h*.045||ratio>.30||ratio<.003)continue;
   const sides=[line(vx,x,y,x,bot,true),line(vx,r,y,r,bot,true),line(hy,x,y,r,y,false),line(hy,x,bot,r,bot,false)];if(Math.min(...sides)<.60)continue;
   out.push({x:x/w,y:y/h,w:ww/w,h:hh/h,score:1+sides.reduce((n,v)=>n+v,0)/4});
  }
  function overlap(a,b){const area=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));return area/Math.min(a.w*a.h,b.w*b.h);}
  const chosen=[];for(const r of out.sort((a,b)=>b.score-a.score)){if(chosen.every(q=>overlap(q,r)<.45))chosen.push(r);if(chosen.length===16)break;}
  return chosen.map(({score,...r})=>r);
 }
 function pick(rgba,w,h,nx,ny){
  const x=Math.max(1,Math.min(w-2,Math.round(nx*(w-1)))),y=Math.max(1,Math.min(h-2,Math.round(ny*(h-1))));
  const diff=(a,b)=>{a*=4;b*=4;return Math.max(Math.abs(rgba[a]-rgba[b]),Math.abs(rgba[a+1]-rgba[b+1]),Math.abs(rgba[a+2]-rgba[b+2]));};
  function edge(pos,vertical){let sum=0,n=0;const center=vertical?y:x,lim=vertical?h:w,rad=Math.max(3,Math.round(lim*.07));for(let j=Math.max(1,center-rad);j<=Math.min(lim-2,center+rad);j++){const i=vertical?j*w+pos:pos*w+j;const d=vertical?1:w;sum+=diff(i-d,i+d)>36?1:0;n++;}return sum/n;}
  function seek(center,dir,lim,vertical){for(let i=center+dir*4;i>=1&&i<lim-1;i+=dir)if(edge(i,vertical)>.48)return i;return dir<0?0:lim-1;}
  const l=seek(x,-1,w,true),r=seek(x,1,w,true),t=seek(y,-1,h,false),b=seek(y,1,h,false);if(r-l<5||b-t<5||(r-l)*(b-t)>w*h*.65)return null;
  return {x:l/w,y:t/h,w:(r-l+1)/w,h:(b-t+1)/h};
 }
 globalThis.__vmDetect={find,pick};
})();
