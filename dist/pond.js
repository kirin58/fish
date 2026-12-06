"use strict";
(() => {
  const el=id=>document.getElementById(id), stage=el("stage"), canvas=el("scene"), water=el("water"), ctx=water.getContext("2d");
  const tau=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), smooth=(v,t,s)=>v+(t-v)*s;
  const pal=[
    ["Sanke","#f7ecd5 0 32%,#c74525 34% 57%,#252926 59% 75%,#f7ecd5 77% 86%,#bd4829 88%"],
    ["Kohaku","#f6ead4 0 25%,#c83d22 27% 46%,#f6ead4 48% 68%,#cb4125 70%"],
    ["Showa","#202621 0 32%,#b54627 34% 54%,#f1e9d2 56% 66%,#202621 68%"],
    ["Tancho","#eee5d2 0 33%,#c84529 35% 57%,#f8eed8 59%"],
    ["Yamabuki","#f2c369 0 28%,#df9b32 30% 55%,#f8d47a 57% 82%,#e5ab47 84%"]
  ];
  const crewNames=["Shape","Skin","Motion","UI","Audit"], crewColors=["#72519f","#368394","#ba722d","#4c825d","#b34a3e"];
  const labels=["ขึ้นโครงสามมิติ","ถักไหมพรม","ขยับครีบและหาง","จัดเครื่องมือ","ตรวจปลาที่ถักเสร็จ"];
  const crew=el("crew"), crewMarks=crewNames.map((name,i)=>{
    const item=document.createElement("span");item.className="crewmark";item.style.setProperty("--agent",crewColors[i]);item.textContent="Codex · "+name;crew.append(item);return item;
  });
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w=1,h=1,time=0,last=0,view="studio",tool="hand",setting="studio",pattern=0,count=1;
  let yaw=.42,pitch=.51,targetYaw=yaw,targetPitch=pitch,zoom=1,targetZoom=1,focus=0,targetFocus=0;
  let replay=-1,drag=null,lastDash=-10,activeFish=0,material="yarn",macroZoom=3.5;
  const fish=Array.from({length:3},(_,i)=>({x:0,y:0,offsetX:0,offsetY:0,phase:i*2.14,style:0,energy:0,touch:0,touchX:0,spring:0,velocity:0,yaw:0,index:i,scale:1,size:1}));
  let visible=[],pellets=[],rings=[],wake=[];
  const randSeed=n=>{const x=Math.sin(n*52.27+6.8)*41370;return x-Math.floor(x);};
  function select(group,value){
    el(group).querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.value===String(value))));
  }
  function say(s){el("status").textContent=s;}
  function bind(group,fn){el(group).addEventListener("click",e=>{const b=e.target.closest("button[data-value]");if(b){select(group,b.dataset.value);fn(b.dataset.value);}});}
  function drawIcons(){
    const brand=el("brandmark").getContext("2d");brand.scale(2,2);brand.fillStyle="#b64129";brand.beginPath();brand.arc(20,20,19,0,tau);brand.fill();
    brand.save();brand.translate(20,20);brand.rotate(-.5);brand.strokeStyle="#fff8e8";brand.fillStyle="#fff8e8";brand.lineWidth=1.6;brand.lineJoin="round";
    brand.beginPath();brand.moveTo(-12,0);brand.bezierCurveTo(-7,-9,3,-7,8,-1);brand.lineTo(13,-6);brand.lineTo(12,5);brand.lineTo(7,1);brand.bezierCurveTo(1,7,-7,7,-12,0);brand.stroke();
    brand.beginPath();brand.arc(-6,-.8,1.2,0,tau);brand.fill();brand.beginPath();brand.moveTo(-2,-5);brand.quadraticCurveTo(1,0,-3,5);brand.stroke();brand.restore();
    const paths={
      hand:"M6 12V6Q6 4 8 5L9 10V3Q10 1 12 3V9V2Q14 1 15 3V9V4Q17 3 18 5V10Q20 8 20 11V14Q20 21 13 21Q9 21 7 18L3 13Q2 10 4 10Z",
      comb:"M3 7L15 2L18 7L6 12ZM6 12L8 17M9 11L11 16M12 10L14 15M15 9L17 14M18 7L21 11",
      finger:"M8 13V4Q8 2 10 2Q12 2 12 4V11L15 9L20 12V16Q19 21 14 21Q11 21 9 18L5 13Q5 10 8 13Z",
      food:"M4 9Q1 5 5 4Q9 3 9 7Q9 11 4 9ZM13 5Q12 2 15 2Q19 1 19 5Q18 8 15 7ZM11 16Q9 12 13 11Q17 10 17 14Q17 18 11 16ZM3 18Q2 16 4 15Q7 14 8 17Q7 20 4 20Z"
    };
    document.querySelectorAll("[data-icon]").forEach(slot=>{
      const icon=document.createElement("canvas");icon.width=44;icon.height=44;slot.append(icon);
      function paint(){const c=icon.getContext("2d");c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,22,22);c.strokeStyle=slot.parentElement.getAttribute("aria-pressed")==="true"?"#fff":"#314237";c.lineWidth=1.4;c.lineCap="round";c.lineJoin="round";c.stroke(new Path2D(paths[slot.dataset.icon]));}paint();new MutationObserver(paint).observe(slot.parentElement,{attributes:true,attributeFilter:["aria-pressed"]});
    });
  }
  drawIcons();
  pal.forEach(([name,gradient],i)=>{
    const b=document.createElement("button");b.dataset.value=i;b.title=name;b.setAttribute("aria-label","ลาย "+name);b.setAttribute("aria-pressed",String(i===0));const sw=document.createElement("span");sw.style.backgroundImage="linear-gradient(130deg,"+gradient+")";b.append(sw);el("patterns").append(b);
  });
  let draw=KoiModel.makeRenderer(canvas);
  function resize(){
    const r=stage.getBoundingClientRect();w=stage.clientWidth;h=stage.clientHeight;
    const dpr=Math.min(devicePixelRatio||1,1.8);[canvas,water].forEach(c=>{c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);});
    ctx.setTransform(water.width/w,0,0,water.height/h,0,0);
  }
  resize();new ResizeObserver(resize).observe(stage);
  bind("setting",value=>{setting=value;stage.classList.toggle("tank",value==="tank");say(value==="tank"?"เปิดตู้ปลา":"เปิดสตูดิโอ");});
  const hints={hand:"ลากตัวปลาเพื่อย้าย · ลากที่ว่างเพื่อหมุน",comb:"ลากแปรงบนตัวปลาเพื่อสางไหมพรม",finger:"แตะหรือลูบตัวปลาเพื่อกดไหมพรม",food:"แตะตำแหน่งที่ต้องการโยนอาหาร"};
  function toolHint(){
    if(material==="jelly"&&tool==="finger")return "แตะหรือลูบตัวปลาให้เจลลี่เด้ง";
    if(material==="jelly"&&tool==="comb")return "ลากแปรงบนตัวปลาให้ผิวเจลลี่กระเพื่อม";
    return hints[tool];
  }
  function kick(f,v){if(material==="jelly")f.velocity=clamp(f.velocity+v,-2.8,2.8);}
  bind("material",value=>{
    material=value;const jelly=value==="jelly";
    el("materialName").textContent=jelly?"Jelly":"Plush";
    el("fishTitle").textContent=jelly?"ปลาคาร์ฟเจลลี่":"ปลาคาร์ฟไหมพรม";
    el("detailView").textContent=jelly?"ซูมเนื้อเจลลี่":"มาโครเส้นไหม";
    if(view==="crochet")chooseView(view);
    syncReplayButton();
    el("hint").textContent=toolHint();fish.forEach(f=>{f.spring=0;f.velocity=jelly?1.7:0;f.touch=0;});
    say("เลือก"+el("fishTitle").textContent);
  });
  bind("tool",value=>{tool=value;stage.dataset.tool=value;el("hint").textContent=toolHint();say(toolHint());});
  bind("patterns",value=>{pattern=Number(value);fish.forEach((f,i)=>f.style=(pattern+i)%pal.length);el("patternTag").textContent=pal[pattern][0];say("เลือกลาย "+pal[pattern][0]);});
  bind("count",value=>{count=Number(value);activeFish=Math.min(activeFish,count-1);say("ปลา "+count+" ตัว");});
  function chooseView(v){view=v;
    const options={studio:[.42,.51,1,0],top:[.15,1.49,.96,0],belly:[.35,-1.26,1.02,0],head:[.86,.19,1.49,.63],crochet:material==="yarn"?[.18,.32,macroZoom,.34]:[.17,.24,1.85,.13]};
    [targetYaw,targetPitch,targetZoom,targetFocus]=options[v];el("view").value=v;
    const macro=v==="crochet"&&material==="yarn";el("macroControl").hidden=!macro;stage.classList.toggle("macro",macro);
  }
  el("macroZoom").oninput=e=>{
    macroZoom=clamp(Number(e.target.value),2,6);el("macroValue").textContent=macroZoom+"×";
    if(view==="crochet"&&material==="yarn")targetZoom=macroZoom;
  };
  el("view").onchange=e=>chooseView(e.target.value);
  function dash(){
    lastDash=time;fish.slice(0,count).forEach((f,i)=>{f.energy=2.4;kick(f,-2.1);f.offsetX-=.035*(i+1);});
    el("dash").classList.add("running");say("ปลาพุ่งว่าย");
  }
  el("dash").onclick=dash;
  function syncReplayButton(){
    const button=el("replay"),playing=replay>=0,jelly=material==="jelly";
    const label=playing?"หยุดรีเพลย์":jelly?"ดูการขึ้นรูป":"ดูการถัก";
    button.lastElementChild.textContent=label;button.setAttribute("aria-label",label);
    button.dataset.compact=playing?"หยุด":jelly?"ขึ้นรูป":"ดูการถัก";
    button.setAttribute("aria-pressed",String(playing));
  }
  function stopReplay(){replay=-1;crew.hidden=true;el("replayStatus").hidden=true;syncReplayButton();}
  el("replay").onclick=()=>{if(replay>=0){stopReplay();return;}replay=time;chooseView("studio");crew.hidden=false;el("replayStatus").hidden=false;syncReplayButton();say("รีเพลย์จำลองการสร้างปลาโดย Codex ห้าบทบาท");};
  function spawnFood(x,y){if(pellets.length>=10)pellets.shift();pellets.push({x,y,age:0,seed:time});rings.push({x,y,age:0,color:"139,97,37"});say("โยนอาหารแล้ว");}
  function getPoint(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}
  function localTouch(f,p){
    const dx=p.x-f.x,dy=f.y-p.y;const m=f.matrix;
    return (dx*m[0]+dy*m[1])/(f.size*(m[0]**2+m[1]**2+.01));
  }
  function hitTest(p){
    for(const f of visible){
      const local=clamp(localTouch(f,p),-1.65,2.12);const x=f.x+f.size*f.matrix[0]*local, y=f.y-f.size*f.matrix[1]*local;
      if(Math.hypot(p.x-x,p.y-y)<f.size*(local>1.4?.50:.66)+7)return f;
    }
  }
  function pet(f,p){
    kick(f,tool==="finger"?-.78:.41);f.touchX=clamp(localTouch(f,p),-1.68,1.7);f.touch=tool==="comb"?.09:-.18;f.energy=Math.max(f.energy,.44);
    if(!wake.length||time-wake[wake.length-1].born>.065)wake.push({x:p.x,y:p.y,born:time,finger:tool==="finger"});
  }
  canvas.addEventListener("pointerdown",e=>{
    if(drag)return;canvas.focus({preventScroll:true});const p=getPoint(e);
    if(tool==="food"){spawnFood(p.x,p.y);return;}
    const f=hitTest(p);if(f){activeFish=f.index;kick(f,-1.2);}
    drag={id:e.pointerId,p,f,mode:!f?"orbit":tool};canvas.setPointerCapture(e.pointerId);
    if(f&&(tool==="finger"||tool==="comb"))pet(f,p);
  });
  canvas.addEventListener("pointermove",e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const p=getPoint(e),dx=p.x-drag.p.x,dy=p.y-drag.p.y;const f=drag.f;
    if(drag.mode==="orbit"){targetYaw+=dx*.009;targetPitch=clamp(targetPitch+dy*.006,-1.51,1.51);}
    else if(drag.mode==="hand"){f.offsetX+=dx/w;f.offsetY+=dy/h;f.offsetX=clamp(f.offsetX,-.75,.75);f.offsetY=clamp(f.offsetY,-.75,.75);f.energy=.38;}
    else pet(f,p);
    drag.p=p;
  });
  function release(e){if(drag?.id===e.pointerId){if(drag.f)kick(drag.f,2.1);drag=null;}}
  canvas.addEventListener("pointerup",release);canvas.addEventListener("pointercancel",release);canvas.addEventListener("lostpointercapture",release);
  canvas.addEventListener("keydown",e=>{
    const f=fish[activeFish];switch(e.key.toLowerCase()){
      case "arrowleft":targetYaw-=.14;break;case "arrowright":targetYaw+=.14;break;case "arrowup":targetPitch=clamp(targetPitch+.12,-1.51,1.51);break;case "arrowdown":targetPitch=clamp(targetPitch-.12,-1.51,1.51);break;
      case "f":spawnFood(w*.5,h*.61);break;case " ":if(tool==="food")spawnFood(w*.48,h*.60);else if(tool==="hand")dash();else pet(f,{x:f.x,y:f.y});break;
      default:return;
    }e.preventDefault();
  });
  function schoolLayout(i){
    const small=w<650;
    if(count===1)return [small?.48:.546,small?.58:.57,1];
    if(count===2)return i===0?[.42,.65,.81]:[.70,.38,.63];
    return [[.37,.66,.70],[.70,.38,.57],[.77,.73,.53]][i];
  }
  function animateFish(dt){
    const rate=1-Math.exp(-dt*7),motion=reduced?.28:1;
    yaw=smooth(yaw,targetYaw,rate);pitch=smooth(pitch,targetPitch,rate);zoom=smooth(zoom,targetZoom,rate);focus=smooth(focus,targetFocus,rate);
    const baseSize=Math.min(w*(w<650?.205:.174),h*.43);
    visible=fish.slice(0,count);
    for(const f of visible){
      const inspecting=view==="crochet"&&material==="yarn";
      f.focused=inspecting&&f.index===activeFish;
      const [nx,ny,scale]=f.focused?[.51,.55,1]:schoolLayout(f.index),swim=time*.34*motion+f.phase;
      const hold=drag?.f===f&&drag.mode==="hand";
      const follow=pellets[0],canFeed=follow&&follow.age>.22&&!hold;
      f.size=baseSize*scale*(inspecting&&!f.focused?1:zoom);
      const swimYaw=.11*Math.sin(swim)+f.index*.15;
      const tilt=(w<650?.12:.072)+.035*Math.sin(swim+.5)+f.index*.07;
      let goalYaw=0;
      if(canFeed){const dx=follow.x-f.x;goalYaw=dx>f.size*.15?Math.PI-.75:-.18;}
      f.yaw=smooth(f.yaw,goalYaw,1-Math.exp(-dt*(canFeed?5:1.6)));
      f.matrix=KoiModel.orient(yaw+swimYaw+f.yaw,pitch+.025*Math.sin(swim*.9),tilt);
      const boost=f.energy>.8?Math.sin((time-lastDash)*8+f.phase)*.024*f.energy:0;
      const homeX=(nx+Math.sin(swim)*.018*motion+boost)*w+focus*f.size*f.matrix[0];
      const homeY=(ny+Math.cos(swim*1.2)*.012*motion)*h-focus*f.size*f.matrix[1];
      if(canFeed){
        const mouthX=-1.71*f.size*f.matrix[0],mouthY=1.71*f.size*f.matrix[1];
        const step=1-Math.exp(-dt*3.8);f.offsetX=smooth(f.offsetX,(follow.x-mouthX-homeX)/w,step);f.offsetY=smooth(f.offsetY,(follow.y-mouthY-homeY)/h,step);
        f.energy=Math.max(f.energy,.84);
        if(Math.hypot(homeX+f.offsetX*w+mouthX-follow.x,homeY+f.offsetY*h+mouthY-follow.y)<Math.max(12,f.size*.12)){
          rings.push({x:follow.x,y:follow.y,age:0,color:"72,122,99"});pellets.shift();kick(f,2.3);say("ปลางับอาหารแล้ว");
        }
      }else if(!hold){const decay=Math.exp(-dt*.95);f.offsetX*=decay;f.offsetY*=decay;}
      f.x=homeX+f.offsetX*w;f.y=homeY+f.offsetY*h;
      f.velocity+=(-130*f.spring-4.8*f.velocity)*dt;f.spring=clamp(f.spring+dt*f.velocity,-.29,.29);
      f.energy*=Math.exp(-dt*1.65);f.touch*=Math.exp(-dt*3.8);
    }
    if(time-lastDash>1.1)el("dash").classList.remove("running");
  }
  // The paper contour lines and aquarium floor are baked once per scene/viewport.
  let scenery=null, sceneryKey="";
  function backdrop(){
    const key=[w,h,setting].join("/");if(key===sceneryKey)return scenery;
    sceneryKey=key;const c=document.createElement("canvas");c.width=Math.round(w);c.height=Math.round(h);const g=c.getContext("2d");
    const wash=setting==="tank"?g.createLinearGradient(0,0,w*.40,h):g.createRadialGradient(w*.32,h*.22,0,w*.32,h*.22,w*.85);
    const stops=setting==="tank"?[[0,"#c3e2d7"],[.42,"#8ebcb0"],[1,"#406c66"]]:[[0,"#fcfaf3"],[.53,"#eeede3"],[1,"#d7dece"]];
    stops.forEach(([offset,color])=>wash.addColorStop(offset,color));g.fillStyle=wash;g.fillRect(0,0,w,h);
    if(setting==="tank"){
      for(let i=0;i<7;i++){
        g.beginPath();const x=(i/7-.16)*w;g.moveTo(x,0);g.lineTo(x+w*.09,0);g.lineTo(x+w*.38,h);g.lineTo(x+w*.17,h);g.closePath();
        const ray=g.createLinearGradient(0,0,0,h);ray.addColorStop(0,"rgba(254,255,231,.22)");ray.addColorStop(1,"rgba(249,253,224,0)");g.fillStyle=ray;g.fill();
      }
      const floor=g.createLinearGradient(0,h*.68,0,h);floor.addColorStop(0,"rgba(152,152,116,0)");floor.addColorStop(1,"rgba(154,149,110,.95)");g.fillStyle=floor;g.fillRect(0,h*.68,w,h*.32);
      for(let i=0;i<780;i++){const x=randSeed(i)*w,t=randSeed(i+1600),y=h*(.79+.21*t)+Math.sin(x/w*9)*h*.012;const r=(1.2+randSeed(i+800)*4.8)*(.3+.7*t);g.fillStyle=["#8c987e","#bdbaa0","#7d8776","#c8c3a6","#999d88"][i%5];g.beginPath();g.ellipse(x,y,r,r*.52,randSeed(i+9),0,tau);g.fill();}
      for(let k=0;k<12;k++){const px=(k%2? .86+randSeed(k)*.15:randSeed(k+4)*.14)*w;const len=h*(.11+randSeed(k+32)*.20);
        for(let j=0;j<5;j++){const sway=(randSeed(k*5+j+2)-.5)*w*.07;g.fillStyle=["#437260","#527c66","#74916f"][j%3];g.beginPath();g.moveTo(px,h*.91);g.quadraticCurveTo(px+sway*.2,h*.91-len*.52,px+sway,h*.91-len*(.45+.55*randSeed(k+j+90)));g.quadraticCurveTo(px+sway*.3+7,h*.91-len*.35,px+3,h*.91);g.fill();}}
    }else{
      g.strokeStyle="rgba(125,144,123,.16)";g.lineWidth=1;
      for(let group=0;group<2;group++)for(let j=0;j<7;j++){
        const cx=(group?1.12:-.14)*w,cy=(group?.10:1.09)*h;g.beginPath();
        for(let k=0;k<=140;k++){
          const a=k/140*tau;const r=1+.042*Math.sin(a*3+group)+.032*Math.cos(a*5+.3);const x=cx+Math.cos(a)*w*(.21+j*.016)*r, y=cy+Math.sin(a)*h*(.31+j*.03)*r;
          if(k)g.lineTo(x,y);else g.moveTo(x,y);
        }g.stroke();
      }
      for(let i=0;i<Math.min(16000,w*h/60);i++){g.fillStyle=i%2?"rgba(115,106,78,.052)":"rgba(255,255,250,.2)";g.fillRect(randSeed(i)*w,randSeed(i+38001)*h,1,1);}
    }
    scenery=c;return c;
  }
  function background(dt){
    ctx.clearRect(0,0,w,h);ctx.drawImage(backdrop(),0,0,w,h);
    for(const f of visible){
      const flip=Math.cos(pitch)<.4?.6:1,sz=f.size, y=f.y+sz*(.54+(1-flip)*.40);
      ctx.save();ctx.translate(f.x+sz*.09,y);ctx.rotate(-.08);ctx.scale(sz*1.94,sz*.30);const shadow=ctx.createRadialGradient(0,0,.03,0,0,1);shadow.addColorStop(0,"rgba(49,50,33,.22)");shadow.addColorStop(.55,"rgba(63,64,42,.13)");shadow.addColorStop(1,"rgba(67,70,47,0)");ctx.fillStyle=shadow;ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fill();ctx.restore();
    }
    if(setting==="tank"){
      for(let i=0;i<20;i++){const t=(randSeed(i+82)+time*(.018+.012*randSeed(i)))%1;const x=randSeed(i+31)*w+Math.sin(t*9+i)*9;const y=h*(1-t);const r=1.4+randSeed(i+61)*4;ctx.strokeStyle="rgba(240,253,238,.50)";ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.stroke();}
    }
    for(const p of pellets){
      p.age+=dt;const fall=Math.max(0,1-p.age/.30);const py=p.y-fall*fall*45;
      ctx.save();ctx.translate(p.x,py);ctx.rotate(.7);ctx.fillStyle="#ae7437";ctx.strokeStyle="#734b25";ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(0,0,5,3.7,0,0,tau);ctx.fill();ctx.stroke();ctx.fillStyle="#e4ad62";ctx.fillRect(-2,-1.4,2,1);ctx.restore();
    }
    rings=rings.filter(r=>r.age<.85);for(const ring of rings){ring.age+=dt;ctx.strokeStyle="rgba("+ring.color+","+Math.max(0,.43-ring.age*.50)+")";ctx.lineWidth=1.3;ctx.beginPath();ctx.ellipse(ring.x,ring.y,5+ring.age*28,3+ring.age*12,0,0,tau);ctx.stroke();}
    wake=wake.filter(s=>time-s.born<.44);for(const s of wake){const age=time-s.born;ctx.strokeStyle="rgba(132,95,58,"+Math.max(0,.65-1.4*age)+")";ctx.lineWidth=1.4;ctx.beginPath();if(s.finger)ctx.arc(s.x,s.y,5+age*20,0,tau);else for(let k=-1;k<=1;k++){ctx.moveTo(s.x+k*3,s.y+3);ctx.lineTo(s.x+7+k*3,s.y-4);}ctx.stroke();}
  }
  function replayFrame(){
    if(replay<0)return 1;
    const elapsed=time-replay,idx=Math.min(4,Math.floor(elapsed/1.65));
    if(elapsed>=8.3){stopReplay();say("สร้างและตรวจปลาเสร็จแล้ว");return 1;}
    const coords=[[.22,.49],[.53,.36],[.78,.56],[.64,.79],[.33,.75]];
    crewMarks.forEach((mark,i)=>{const [x,y]=coords[i];mark.style.left=(x*100+1.2*Math.sin(time+i))+"%";mark.style.top=(y*100+1.1*Math.cos(time*.8+i))+"%";mark.classList.toggle("active",idx===i);});
    el("replayStatus").textContent="รีเพลย์ · "+crewNames[idx]+" · "+(material==="jelly"&&idx===1?"เทเจลลี่ลงพิมพ์":material==="jelly"&&idx===4?"ตรวจปลาที่ขึ้นรูปเสร็จ":labels[idx]);
    return clamp((elapsed-1.25)/2.55,0,1);
  }
  function frame(stamp){
    requestAnimationFrame(frame);if(document.hidden){last=stamp;return;}
    if(last&&stamp-last<1000/40)return;
    const dt=Math.min(.06,(stamp-(last||stamp))/1000);last=stamp;time+=dt;
    animateFish(dt);background(dt);draw({w,h,time:reduced?time*.35:time,fish:visible,progress:replayFrame(),jelly:material==="jelly",backdrop:backdrop()});
  }
  requestAnimationFrame(frame);
})();
