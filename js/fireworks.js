/* พลุบน canvas: onBoom ถูกเรียกทุกครั้งที่แตก เพื่อให้เสียงตรงกับภาพ */
(function (Claw) {
'use strict';
let raf=0;
const stop=c=>{cancelAnimationFrame(raf);c.width=c.width};
const fire=(c,alive,onBoom)=>{stop(c);const k=Math.min(devicePixelRatio||1,2),W=c.clientWidth,H=c.clientHeight,x=c.getContext('2d');
 c.width=W*k;c.height=H*k;x.scale(k,k);x.lineCap='round';
 const col=['#94cfee','#ffffff','#ffc83d','#4fb0e6','#ffd9ae'],R=Math.random,u=Math.min(W,H)/800;
 const spots=[.5,.16,.84,.33,.68,.12,.9,.5,.25,.76];
 let rockets=spots.map((p,i)=>({x:W*p,y:H,top:H*(.1+R()*.16),at:i*330,c:col[i%5],d:col[(i+2)%5]})),bits=[],t0=performance.now(),last=t0;
 const step=now=>{const dt=Math.min(40,now-last)/16.7;last=now;x.clearRect(0,0,W,H);
  rockets=rockets.filter(r=>{if(now-t0<r.at)return true;r.y-=(r.y-r.top)*.075*dt+3*dt;
   x.strokeStyle=r.c;x.lineWidth=4;x.globalAlpha=.9;x.beginPath();x.moveTo(r.x,r.y);x.lineTo(r.x,r.y+34);x.stroke();
   if(r.y>r.top)return true;onBoom();
   for(let i=0;i<84;i++){const a=i/84*6.283,v=(i%3?8.5+R()*2:4.5+R())*Math.max(.7,u);bits.push({x:r.x,y:r.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,l:1,f:.011+R()*.007,c:i%3?r.c:r.d})}
   return false});
  bits=bits.filter(b=>{const q=Math.pow(.962,dt);b.vx*=q;b.vy=b.vy*q+.055*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.l-=b.f*dt;if(b.l<=0)return false;
   x.globalAlpha=Math.min(1,b.l*1.6);x.strokeStyle=b.c;x.lineWidth=1+3*b.l;x.beginPath();x.moveTo(b.x,b.y);x.lineTo(b.x-b.vx*3.5,b.y-b.vy*3.5);x.stroke();return true});
  if((rockets.length||bits.length)&&alive())raf=requestAnimationFrame(step);else x.clearRect(0,0,W,H)};
 raf=requestAnimationFrame(step)};
Claw.fireworks={fire,stop};
})(self.Claw);
