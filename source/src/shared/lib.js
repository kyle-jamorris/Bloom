// Opens the reveal game over the whole screen. Closing it calls done().
function openReveal(opt,done){
  const box=document.createElement('div');box.id='rvbox';box.innerHTML='<div></div>';document.body.appendChild(box);document.body.style.overflow='hidden';
  const g=revealGame(box.firstChild,Object.assign({},opt,{onClose(){box.shut();if(done)done()}}));
  box.shut=()=>{g.stop();box.remove();document.body.style.overflow=''};
}
const closeReveal=()=>{const b=document.querySelector('#rvbox');if(b)b.shut()};
const DAY=864e5,$=s=>document.querySelector(s),app=$('#app');
const today=()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),n.getDate())};
const parse=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
// Covers the page until the latest pause has been checked, so nobody sees a week that should be hidden. It lets go by itself if something goes wrong.
let holdT=null;const held=()=>document.body.classList.contains('hold');
function hold(on){clearTimeout(holdT);document.body.dataset.wait=REST.wait;document.body.classList.toggle('hold',on);if(on){app.setAttribute('aria-hidden','true');holdT=setTimeout(()=>hold(false),9000)}else app.removeAttribute('aria-hidden')}
// Each week arrives in three parts: 'w' the new week, 'g' something growing from the fourth day, 'q' a quiet word from the sixth. The Worker uses the same days.
const partOf=g=>g>286?'':g%7>4?'q':g%7>2?'g':'w';
const leadOf=w=>XP.find(i=>i.week===w&&i.lead)||XP.find(i=>i.week===w); // the one to highlight: "lead" marks it where the first would repeat that week's milestone
const timed=(p,ms)=>Promise.race([p,new Promise((ok,no)=>setTimeout(()=>no(new Error('no answer yet')),ms))]);
const pick=w=>{let r=D[0];for(const e of D)if(e[0]<=w)r=e;return r};
const cm=v=>v<0.1?'microscopic':v<10?v.toFixed(1)+' cm':Math.round(v)+' cm';
const inch=v=>v<0.1?'':(v/2.54).toFixed(1)+' in';
const wt=g=>g<1?'under 1 g':g>=1000?(g/1000).toFixed(1)+' kg ('+(g/453.6).toFixed(1)+' lb)':g+' g ('+(g/28.35).toFixed(1)+' oz)';
