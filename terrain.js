// Three cross-sections of a synthetic activation field, projected onto the page.
(() => {
 const canvas = document.querySelector("canvas"), pen = canvas.getContext("2d");
 const motion = document.querySelector(".motion");
 const profiles = [
   {name:"Vision",color:[246,88,38], y:122, peaks:[[.2,.32,.034,.19,60],[.48,.55,.04,.23,123],[.58,.35,.036,.13,52],[.74,.57,.029,.17,74],[.85,.23,.035,.23,36]]},
   {name:"Audio",color:[6,153,131], y:254, peaks:[[.15,.38,.04,.3,30],[.34,.63,.055,.21,51],[.62,.36,.045,.32,46],[.81,.6,.029,.19,28]]},
   {name:"Text",color:[105,81,217], y:372, peaks:[[.22,.56,.08,.23,20],[.43,.33,.04,.27,32],[.65,.53,.06,.28,19],[.79,.66,.05,.26,22]]}
 ];
 pen.scale(2,2);
 const {sin,cos,exp,PI}=Math;
 function line(a,b,color,width=1){
   pen.strokeStyle=color;pen.lineWidth=width;pen.beginPath();pen.moveTo(...a);pen.lineTo(...b);pen.stroke();
 }
 const projection = (x,z,y,h=0) => [217+x*366-z*160, y+x*62+z*62-h];
 const mix = (rgb,k) => "rgb("+rgb.map(c=>Math.round(255-(255-c)*k)).join(",")+")";
 const rows=30, cols=150;
 const ground = profiles.map((layer,i)=>Array.from({length:rows+1},(_,j)=>{
   const z=j/rows;
   return Array.from({length:cols+1},(_,n)=>{
     const x=n/cols;
     let h=0;
     for(const [a,b,w,d,m] of layer.peaks)
       h += m * exp(-.5*(((x-a)/w)**2+((z-b)/d)**2));
     return [h, x*36+i*6+z*4, sin(x*64+i+z*6)*4+sin(x*105+z*8)*1.5];
   })
 }));
 function paint(t){
   pen.clearRect(0,0,650,500);
   pen.setLineDash([3,5]);
   for(const c of [[0,0],[1,0],[0,1],[1,1]])line(projection(...c,122),projection(...c,372),"#c6c4c6");
   pen.setLineDash([]);
   profiles.slice().reverse().forEach(({y,color,name},index)=>{
     const i=2-index;
     let prev;
     for(let j=0;j<=rows;j++){
       const z=j/rows;
       const cur=ground[i][j].map(([h,phase,rough],n)=>{
          const edge=sin(PI*n/cols);
          const amp=h*(.96+.08*sin(phase*.25+t))+(7+rough+4*cos(phase-t*1.4)+2*sin(phase*2.4+t))*edge;
          return projection(n/cols,z,y,amp);
       });
       if(prev){
         pen.beginPath();
         for(let n=0;n<=cols;n++)pen.lineTo(...prev[n]);
         for(let n=cols;n>=0;n--)pen.lineTo(...cur[n]);
         pen.closePath();
         const grad=pen.createLinearGradient(0,y-57,0,y+112);
         grad.addColorStop(0,mix(color,.88));grad.addColorStop(.64,mix(color,.36));grad.addColorStop(1,mix(color,.13));
         pen.fillStyle=grad;pen.fill();
         for(let n=0;n<=cols;n+=3)line(prev[n],cur[n],mix(color,.62),.68);
       }
       pen.beginPath();cur.forEach(p=>pen.lineTo(...p));pen.lineWidth=j===rows?1.8:1.1;
       pen.strokeStyle=mix(color,.95);pen.stroke();prev=cur;
     }
     const labelY=y+1;
     pen.font=canvas.clientWidth<460?"600 21px DM, Arial":"600 17px DM, Arial";pen.fillStyle="#262732";pen.fillText(name,68,labelY+5);
     pen.fillStyle=mix(color,1);pen.beginPath();pen.arc(53,labelY,5,0,2*PI);pen.fill();
     line([143,labelY],[192,labelY],"#acacb4");line([192,labelY],[208,y+9],"#acacb4");
   });
 }
 let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches, visible=true, time=0,last=0, frame;
 function update(now) {
   if(!playing || !visible)return;
   if(now-last>54){time+=Math.min(now-last,80)*.001;paint(time);last=now}
   frame=requestAnimationFrame(update);
 }
 function refresh(){
   cancelAnimationFrame(frame);
   const desc=(playing?"Pause":"Play")+" animation";
   motion.setAttribute("aria-label",desc);motion.title=desc;
   motion.querySelector("path").setAttribute("d",playing?"M7 5v10m6-10v10":"M6 4 15 10 6 16Z");
   if(playing && visible)frame=requestAnimationFrame(update);
 }
 motion.onclick=()=>{playing=!playing;refresh()};
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()}).observe(canvas);
 new ResizeObserver(()=>paint(time)).observe(canvas);
 paint(0);document.fonts.ready.then(()=>paint(time));refresh();
})();
