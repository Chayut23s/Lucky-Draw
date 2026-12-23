/* วาดตุ๊กตาถือป้ายชื่อเป็น SVG */
(function (Claw) {
'use strict';
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const pen=document.createElement('canvas').getContext('2d');
const size=t=>{pen.font='600 20px Mitr,"Noto Sans Thai",Thonburi,sans-serif';return Math.min(22,20*86/Math.max(1,pen.measureText(t).width)).toFixed(1)};
// plush: [body, shade, light, ear shape]
const kinds=[['#b9814f','#8d5a30','#f1d7b5','bear'],['#ffb3c4','#ec7f99','#fff0f3','bunny'],['#ffa552','#dc7a25','#ffe7cc','cat'],['#ffd652','#e3a91c','#fff6cf','chick'],['#86cdf0','#4ea2cf','#eaf7fe','bear'],['#c3a5ec','#9674cb','#f4ecff','bunny'],['#8fd3a0','#58a86e','#e9f9ec','cat'],['#f7f1e6','#cdbda3','#ffffff','bunny'],['#f58a86','#cd5a59','#ffe5e2','bear']];
const ears={bear:(a,b,c)=>`<circle cx="26" cy="15" r="13" fill="${a}"/><circle cx="94" cy="15" r="13" fill="${b}"/><circle cx="26" cy="15" r="6" fill="${c}"/><circle cx="94" cy="15" r="6" fill="${c}"/>`,
 bunny:(a,b,c)=>`<ellipse cx="38" cy="2" rx="10" ry="19" transform="rotate(-14 38 2)" fill="${a}"/><ellipse cx="82" cy="2" rx="10" ry="19" transform="rotate(14 82 2)" fill="${b}"/><ellipse cx="38" cy="3" rx="4.500" ry="12" transform="rotate(-14 38 3)" fill="${c}"/><ellipse cx="82" cy="3" rx="4.500" ry="12" transform="rotate(14 82 3)" fill="${c}"/>`,
 cat:(a,b,c)=>`<path d="M14 30L20-1L46 14Z" fill="${a}"/><path d="M106 30L100-1L74 14Z" fill="${b}"/><path d="M21 18L24 6L35 13Z" fill="${c}"/><path d="M99 18L96 6L85 13Z" fill="${c}"/>`,
 chick:(a,b)=>`<path d="M60 14C48 6 50-4 56-6C56 0 58 2 60 4C60-4 66-8 70-7C66-2 70 4 62 14Z" fill="${b}"/>`};
const face={chick:'<path d="M52 33L60 41L68 33Q60 28 52 33Z" fill="#f0862b"/>'};
const hash=t=>{let h=7;for(const c of t)h=(h*31+c.charCodeAt(0))>>>0;return h};
const plush=t=>{const[a,b,c,e]=kinds[hash(t)%kinds.length];
 return `<svg viewBox="0 0 120 84" aria-hidden="true">${ears[e](a,b,c)}<ellipse cx="34" cy="79" rx="15" ry="6" fill="${b}"/><ellipse cx="86" cy="79" rx="15" ry="6" fill="${b}"/>
<rect x="5" y="8" width="110" height="72" rx="35" fill="${a}"/><path d="M80 8A35 35 0 0 1 115 43V45A35 35 0 0 1 80 80H60Q104 74 98 34Q95 16 80 8Z" fill="${b}" opacity=".55"/>
<circle cx="42" cy="29" r="4.200" fill="#33190a"/><circle cx="78" cy="29" r="4.200" fill="#33190a"/><circle cx="43.500" cy="27.500" r="1.400" fill="#fff"/><circle cx="79.500" cy="27.500" r="1.400" fill="#fff"/><ellipse cx="31" cy="36" rx="5" ry="3" fill="#ff6f7d" opacity=".5"/><ellipse cx="89" cy="36" rx="5" ry="3" fill="#ff6f7d" opacity=".5"/>
${face[e]||`<ellipse cx="60" cy="35" rx="11" ry="7" fill="${c}"/><ellipse cx="60" cy="32.500" rx="3.600" ry="2.400" fill="#33190a"/><path d="M55 37Q57.500 40 60 37Q62.500 40 65 37" fill="none" stroke="#33190a" stroke-width="1.500" stroke-linecap="round"/>`}
<rect x="7" y="43" width="106" height="33" rx="7" fill="#fffdf6" stroke="${b}" stroke-width="2"/><text x="60" y="67" text-anchor="middle" font-size="${size(t)}" font-weight="600" fill="#43230f">${esc(t)}</text>
<circle cx="8" cy="56" r="7" fill="${a}"/><circle cx="112" cy="56" r="7" fill="${b}"/></svg>`};
Claw.esc=esc;Claw.plush=plush;
})(self.Claw=self.Claw||{});
