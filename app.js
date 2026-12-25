const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const purple="#6251cb", orange="#e9582a";
const selected=id=>$(id+" [aria-pressed=true]").textContent;
function segment(id,render){
  $$(id+" button").forEach(btn=>btn.onclick=()=>{
    $$(id+" button").forEach(el=>el.setAttribute("aria-pressed",el===btn));
    render();
  });
}
function menu(open){
  $("nav").classList.toggle("open",open);
  $(".menu").setAttribute("aria-expanded",open);
}
$(".menu").onclick=()=>menu(!$("nav").classList.contains("open"));
document.addEventListener("click",e=>{if(!e.target.closest(".menu"))menu(false)});
document.addEventListener("keydown",e=>{if(e.key==="Escape")menu(false)});
function active(){
 const links=$$("nav a");
 const current=links.filter(a=>$(a.hash).getBoundingClientRect().top<=130).pop();
 links.forEach(a=>a.classList.toggle("active",a===current));
}
addEventListener("scroll",active,{passive:true});active();

// Axes are recomputed at narrow widths to keep their labels legible.
function graph(id,ticks,unit=""){
  const target=$(id), width=Math.max(310,target.clientWidth), h=width<420?192:223;
  target.setAttribute("viewBox","0 0 "+width+" "+(h+37));
  const x=v=>34+v*(width-50), y=v=>h-v*(h-12);
  let content="";
  const text=(a,b,str,anchor="middle")=>'<text x="'+a+'" y="'+b+'" font-size="12" text-anchor="'+anchor+'" fill="#666774">'+str+'</text>';
  ticks.forEach((v,i)=>{
    const at=y(i/(ticks.length-1));
    content+='<path stroke="#e4e4ec" d="M34 '+at+' H'+x(1)+'"/>'+text(26,at+4,v+unit,"end");
  });
  return {x,y,text,finish:s=>target.innerHTML=content+s};
}
const token=[1,.48,.72,.31,.44,.62,.51,.86], boosted=[1,3,4,6];
function smoothing(){
  const g=Number($("#gain").value), bits=Number(selected("#bits"));
  $("#gainVal").textContent=g+"×";
  const q=2**(bits-1)-1, scale=Math.sqrt(g);
  function round(shared){
    const s=token.map((_,i)=>shared&&boosted.includes(i)?scale:1);
    const z=token.map((v,i)=>v/s[i]);
    const step=Math.max(...z)/q;
    return z.map((v,i)=>Math.round(v/step)*step*s[i]);
  }
  const a=round(true), b=round(false);
  const ceiling=Math.max(...a)>1.001?1.2:1;
  const {x,y,text,finish}=graph("#bars",ceiling>1?[0,.3,.6,.9,1.2]:[0,.25,.5,.75,1]);
  let html="";
  const width=(x(1)-x(0))/8*.22;
  token.forEach((v,i)=>{
    const cx=x((i+.5)/8);
    html+=text(cx,y(0)+23,"C"+(i+1));
    [v,a[i],b[i]].forEach((h,k)=>{
      const px=cx+(k-1)*(width+1)-width/2,ph=Math.max(y(0)-y(h/ceiling),2);
      html+='<rect rx="2" x="'+px+'" y="'+(y(0)-ph)+'" width="'+width+'" height="'+ph+'" fill="'+["#ceced9",orange,purple][k]+'"><title>Channel '+(i+1)+' '+["original","shared","per modality"][k]+': '+h.toFixed(4)+'</title></rect>';
    });
  });
  finish(html);
  const lost=a.filter(v=>!v).length;
  $("#barNote").innerHTML='<b>'+lost+' of 8</b> text values round to zero with shared scaling. With text-specific scaling, <b>'+b.filter(v=>!v).length+' of 8</b> do.';
  $("#worked").textContent="Shared scale = √"+g+" ≈ "+scale.toFixed(3)+".  Code = round(0.48 × "+q+" / √"+g+") = "+Math.round(.48*q/scale)+".  Reconstructed value ≈ "+a[1].toFixed(4)+".  Text-only value ≈ "+b[1].toFixed(4)+".";
}
segment("#bits",smoothing);
$("#gain").oninput=smoothing;
$("#reset").onclick=()=>{$("#gain").value=64;$("#bits button").click()};
function route(){
  const m=selected("#mode"),t=m==="Text",sub=t?"ₜ":m==="Vision"?"ᵥ":"ₐ";
  $("#diagram").classList.toggle("text",t);
  $("#diagram").style.setProperty("--node",t?purple:m==="Vision"?"#bc4314":"#117966");
  $("#token").textContent=m;$("#x").textContent="X"+sub;$("#z").textContent="Z = X"+sub+" S"+sub+"⁻¹";
  $("#sum").textContent=t?"→":"+";
  $("#route").innerHTML=t?"<b>Text uses the base directly.</b> Its scale already matches B, so there is no extra correction.":"<b>"+m+" uses both paths.</b> The correction approximates Z(S"+sub+"W − B), the missing output from using the text weight.";
}
segment("#mode",route);route();

function experiment(){
  const split=$("#split").value, rows=window.STUDY[split], idx=Number($("#rank").value);
  const [r,plain,white,ps,ws]=rows[idx];
  $("#context").textContent={
    holdout:"New tokens share the six mixing directions seen during calibration.",
    shift:"New tokens use different mixing directions. The correction stays fixed.",
    calibration:"The original calibration tokens, with no activation rounding. This tests the theorem."
  }[split];
  $("#rankVal").textContent=r;
  $("#rank").setAttribute("aria-valuetext","Rank "+r);
  $("#plain").textContent=plain.toFixed(2)+"%";$("#white").textContent=white.toFixed(2)+"%";
  $("#plainSD").textContent="± "+ps.toFixed(2)+" pp";$("#whiteSD").textContent="± "+ws.toFixed(2)+" pp";
  const {x,y,text,finish}=graph("#lines",[0,20,40,60,80]);
  const xx=rank=>x(rank/64), yy=v=>y(v/80);
  let html="";
  [0,8,16,24,32,40,48,56,64].forEach(n=>{html+=text(xx(n),y(0)+22,n)});
  html+='<path stroke="#818196" stroke-dasharray="4 4" d="M'+xx(r)+' 9 V'+y(0)+'"/>';
  [1,2].forEach(k=>{
    const color=k===1?orange:purple;
    html+='<polyline fill="none" stroke="'+color+'" stroke-width="2.7" points="'+rows.map(row=>xx(row[0])+","+yy(row[k])).join(" ")+'"/>';
    rows.forEach((row,j)=>{
      html+='<circle cx="'+xx(row[0])+'" cy="'+yy(row[k])+'" fill="'+color+'" stroke="white" stroke-width="'+(j===idx?2:1)+'" r="'+(j===idx?6:3.4)+'"><title>Rank '+row[0]+', '+row[k].toFixed(3)+'%</title></circle>';
    });
  });
  finish(html);
  $("#lines").setAttribute("aria-label","Mean relative output error (%) against correction rank (0 to 64), "+split);
  const change=Math.abs(plain-white).toFixed(2);
  $("#finding").innerHTML=r===0?"<b>Rank 0.</b> Both routes use only the shared base.":r===64?"<b>Full rank.</b> Both methods recover the complete residual."+(split==="calibration"?"":" Only activation rounding remains."):"At rank "+r+", whitening <b>"+(white<plain?"lowers":"raises")+" error by "+change+" percentage points</b> compared with plain SVD.";
}
$("#rank").oninput=experiment;$("#split").onchange=experiment;
new ResizeObserver(()=>{smoothing();experiment()}).observe($(".wrap.hero"));
smoothing();experiment();

// Published W4A8 rows and FP16 references from Tables 1 and 2, CVPR p. 8712.
const data={
 VL:{
  "3B":[[42.2,79.3,69.1,81.9,77.9,70.1],[25.6,0,0,0,0,5.1],[25.6,66.9,57.5,72.1,63.9,57.4],[41.2,66.9,65,76.7,73.4,64.6],[46.7,67.2,62.7,77.9,69.2,64.7]],
  "7B":[[46.7,83.8,70.8,88.4,82.9,74.5],[43.3,68.3,63.2,85.2,76.9,67.4],[37.8,70.2,61.5,83.3,71.1,64.8],[43.3,74.1,64.3,86,74.8,68.5],[43.3,72.8,66.4,85.7,77,69]]
 },
 Omni:{
  "3B":[[3.9,7.5,43.3,43.8],[109.7,105.6,28.9,29.7],[77.4,94.2,30,27.3],[9.5,8.5,27.8,36.7],[3.6,8.7,36.7,41.4]],
  "7B":[[2.9,7.1,50,45.3],[9,8.7,42.2,35.2],[8.6,8.3,42.2,36.7],[3.8,8.2,47.8,40.6],[2.9,8,48.8,43.8]]
 }
};
function results(){
  const family=selected("#family"),size=selected("#size"),omni=family==="Omni";
  const model="Qwen2.5-"+family+"-"+size;
  $("#modelName").textContent=model;
  const rows=data[family][size];
  const labels=omni?["LibriSpeech ↓","WenetSpeech ↓","MMMU ↑","OmniBench ↑"]:["MMMU ↑","OCRBench ↑","VizWiz ↑","ScienceQA ↑","TextVQA ↑","Average ↑"];
  const methods=["Dense (FP16)","RTN","SmoothQuant","MBQ","MASQuant"];
  let html='<thead><tr><th scope="col">Method</th>'+labels.map(c=>'<th scope="col">'+c+'</th>').join("")+'</tr></thead><tbody>';
  rows.forEach((row,i)=>{
    html+='<tr><th scope="row">'+methods[i]+'</th>';
    row.forEach((v,j)=>{
      const winner=i>0&&v===(omni&&j<2?Math.min:Math.max)(...rows.slice(1).map(a=>a[j]));
      html+="<td>"+(winner?"<b>":"")+v.toFixed(1)+(winner?"</b>":"")+"</td>";
    });
    html+="</tr>";
  });
  $("#bench").innerHTML=html+"</tbody>";
  $("#bench").setAttribute("aria-label",model+" results in percent");
  $("#benchNote").textContent=omni?
    (size==="3B"?"LibriSpeech word error rate falls from 77.4% with SmoothQuant to 3.6% with MASQuant. MBQ still has a slight edge on WenetSpeech.":"On LibriSpeech, MASQuant matches the dense model at 2.9% word error rate. It trails the dense model by 1.5 points on OmniBench.")+" Lower word error rates (↓) and higher accuracies (↑) are better. Insertions can push word error rates above 100%.":
    (size==="3B"?"MASQuant gains 5.5 points over MBQ on MMMU but loses 4.2 on TextVQA.":"MASQuant leads MBQ by 2.2 points on TextVQA but trails by 1.3 on OCRBench.")+" All columns show accuracy in percent. Averages are as published.";
}
segment("#size",results);segment("#family",results);results();

const movie=$("#movie"),video=$("video");
$("#watch").onclick=()=>{movie.querySelector("div").append(video);movie.showModal();video.currentTime=0;video.play().catch(()=>{})};
$("#close").onclick=()=>movie.close();
movie.onclick=e=>{if(e.target===movie)movie.close()};
movie.onclose=()=>{video.pause();$(".film").prepend(video)};
$("#copyBtn").onclick=async()=>{
  const btn=$("#copyBtn span");
  try {await navigator.clipboard.writeText($("#bib").textContent);btn.textContent="Copied"}
  catch{
   const range=document.createRange();range.selectNodeContents($("#bib"));
   const sel=getSelection();sel.removeAllRanges();sel.addRange(range);
   btn.textContent=document.execCommand("copy")?"Copied":"Selected for copying";
  }
  setTimeout(()=>btn.textContent="Copy BibTeX",2300);
};
