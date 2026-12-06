"use strict";
const KoiModel = (() => {
  const pi = Math.PI, tau = 2*pi, vertexSize=15;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,s) => a.map(v=>v*s);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => mul(a,1/(Math.hypot(...a)||1));
  const mix = (a,b,t) => a+(b-a)*t;
  function hash(x){return (Math.sin(x*91.731+6.31)*42147.83)%1;}
  function body(u,a){
    u=Math.max(0,Math.min(1,u));
    const radius=Math.pow(Math.max(0,Math.sin(pi*u)),.50)*(1.12-.76*u);
    return [-1.72+3.36*u, .62*radius*Math.cos(a)+.015*Math.sin(u*pi*2), .78*radius*Math.sin(a)];
  }
  function surfaceNormal(u,a){
    if(u<=0)return [-1,0,0];if(u>=1)return [1,0,0];
    return unit(cross(sub(body(u,a+.003),body(u,a-.003)),sub(body(u+.0003,a),body(u-.0003,a))));
  }
  function fishGeometry(){
    const vertices=[], indices=[], wires=[], samples=[], fins=[], pile=[], distantStitches=[];
    function point(p,n,u=0,a=0,kind=0,shade=1,s=0,t=0,tangent=[1,0,0]){
      vertices.push(...p,...n,u,a,kind,shade,s,t,...tangent);
      return vertices.length/vertexSize-1;
    }
    function quad(a,b,c,d){indices.push(a,b,c,a,c,d);}
    function grid(cols,rows,make,wire=false){
      const begin=vertices.length/vertexSize, stride=cols+1;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)make(i/cols,j/rows);
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const k=begin+j*stride+i;
        quad(k,k+1,k+stride+1,k+stride);
        if(wire)wires.push(k,k+1,k,k+stride);
      }
    }
    function tube(path,radius,props,ref=[1,0,0],sides=5){
      const start=vertices.length/vertexSize;
      path.forEach((p,i)=>{
        const tangent=unit(sub(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]));
        let axis=unit(cross(tangent,ref));
        if(Math.hypot(...axis)<.5)axis=unit(cross(tangent,[0,0,1]));
        const up=unit(cross(tangent,axis));
        for(let j=0;j<=sides;j++){
          const arc=i/(path.length-1), angle=j/sides*tau;
          const textile=props[2]===1||props[2]===10||props[2]===12;
          const twist=textile?arc*tau*.58:0;
          const phi=angle+twist, n=add(mul(axis,Math.cos(phi)),mul(up,Math.sin(phi)));
          const lobe=textile?.92+.08*Math.cos(3*angle):1;
          const r=typeof radius==="function"?radius(i/(path.length-1)):radius;
          point(add(p,mul(n,r*lobe)),n,...props,arc,phi/tau,tangent);
        }
        if(i>0)for(let j=0;j<sides;j++){
          const k=start+i*(sides+1)+j;
          quad(k-sides-1,k-sides,k+1,k);
        }
      });
    }
    grid(38,26,(u,v)=>{
      const a=v*tau,n=surfaceNormal(u,a);
      point(body(u,a),n,u,a,0,.8);
    },true);
    const shellEnd=indices.length;
    const rows=38;
    for(let i=0;i<rows;i++){
      const u=(i+.5)/rows;
      const count=Math.max(5,Math.round(2*pi*body(u,pi/2)[2]/.118));
      for(let j=0;j<count;j++){
        const a=(j+(i%2)*.43)*tau/count;
        const shift=hash(i*79+j)*.013, shade=.94+.055*hash(i*79+j+7);
        const path=[];
        for(let k=0;k<9;k++){
          const t=k/8, corner=Math.abs(2*t-1);
          const uu=u+(.40-.87*Math.pow(corner,1.27))/rows;
          const aa=a+((t-.5)*1.09-.066*Math.sin(tau*t)+shift)*tau/count;
          const lift=.013+.033*Math.sin(pi*t)+.011*Math.sin(tau*t);
          path.push(add(body(uu,aa),mul(surfaceNormal(uu,aa),lift)));
        }
        const r=Math.min(.034, .25*(body(u,pi/2)[2]*tau/count+.02));
        const normal=surfaceNormal(u,a);
        const tubeStart=vertices.length/vertexSize;
        tube(path,t=>r*(.82+.18*Math.sin(pi*t)),[u,a,1,shade],normal,7);
        // At school distance, a loop projects to a few pixels. Reuse alternate
        // axial rings and five angular spans of the very same vertex buffer.
        const profile=[0,1,3,4,6,7];
        for(let ring=0;ring<8;ring+=2)for(let span=0;span<profile.length-1;span++){
          const lo=tubeStart+ring*8+profile[span],hi=tubeStart+ring*8+profile[span+1];
          distantStitches.push(lo,hi,hi+16,lo,hi+16,lo+16);
        }
        // Loose staple fibers bend along the yarn and lift briefly off the surface.
        for(let strand=0;strand<3;strand++){
          const seed=i*179+j*7+strand, noise=k=>Math.abs(hash(seed+k));
          const k=1+Math.floor(noise(13)*6), tangent=unit(sub(path[k+1],path[k-1]));
          const side=unit(cross(normal,tangent));
          const root=add(path[k],mul(normal,r*(.61+.33*noise(21))));
          const direction=add(mul(tangent,noise(25)>.5?1:-1),mul(side,(noise(41)-.5)*1.1));
          const sweep=mul(unit(direction),.028+.049*noise(58)),lift=.012+.032*noise(71);
          const fiber=Array.from({length:5},(_,l)=>{
            const v=l/4;
            return add(add(root,mul(sweep,v)),mul(normal,lift*(Math.sin(pi*v*.89)+v*.16)));
          });
          pile.push({fiber,normal,u,a,shade:.85+.15*noise(12),tier:strand});
        }
        samples.push({p:body(u,a),n:normal,u,a,shade,path,r});
      }
    }
    const stitchesEnd=indices.length;
    // Each paddle has a full rounded cross-section and raised, diverging yarn ribs.
    function paddle(def,rows=19){
      const {at,along,across,thick,width,kind}=def;
      const normal=unit(cross(along,across));
      function surface(t,a){
        const fan=Math.pow(Math.max(0,Math.sin(pi*t)),.55)*(.55+.46*t);
        const side=Math.cos(a)*fan*width, depth=Math.sin(a)*fan*thick;
        const spine=add(at,mul(along,t));
        const curve=(def.bend||0)*Math.sin(pi*t);
        return add(add(spine,mul(across,side+curve)),mul(normal,depth));
      }
      grid(rows,16,(t,v)=>{
        const a=v*tau;
        const tang=sub(surface(Math.min(1,t+.001),a),surface(Math.max(0,t-.001),a));
        const other=sub(surface(t,a+.01),surface(t,a-.01));
        let n=unit(cross(tang,other));
        const mid=surface(t,0),opp=surface(t,pi);
        if(n.reduce((d,x,i)=>d+x*(surface(t,a)[i]-(mid[i]+opp[i])/2),0)<0)n=mul(n,-1);
        point(surface(t,a),n,t,a,kind,.98,t,v);
      });
      fins.push({surface,kind,along,normal,width});
      for(let j=0;j<15;j++){
        const a=(j+.5)/15*tau;
        const path=Array.from({length:10},(_,k)=>{const t=k/9;return surface(.045+(.83+.08*Math.cos(a))*t,a+.20*(1-t)*Math.sin(a));});
        tube(path,t=>.009*(1-.60*t),[.5,a,kind+1,.97],along,4);
      }
    }
    for(const side of [-1,1]){
      paddle({at:[-.80,-.15,side*.42],along:[.51,-.36,side*.66],across:unit([.83,.24,-side*.48]),width:.31,thick:.087,bend:-.05,kind:2});
      paddle({at:[.47,-.18,side*.27],along:[.37,-.26,side*.37],across:unit([.8,.23,-side*.48]),width:.19,thick:.062,kind:2});
      paddle({at:[1.42,side*.025,0],along:[1.10,side*.46,.08],across:unit([-.24,side*.93,.17]),width:.32,thick:.086,bend:side*.015,kind:2});
    }
    paddle({at:[-.43,.45,0],along:[1.40,-.26,0],across:unit([.15,.99,-.06]),width:.30,thick:.08,kind:2});
    function sphere(center,radii,kind){
      grid(16,10,(u,v)=>{
        const a=u*tau,b=v*pi,n=[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)];
        point(add(center,n.map((x,i)=>x*radii[i])),n,0,0,kind);
      });
    }
    for(const side of [-1,1]){
      const a=side*1.15,n=surfaceNormal(.137,a);
      const center=add(body(.137,a),mul(n,.043));
      sphere(add(center,mul(n,-.022)),[.108,.107,.098],8);
      sphere(center,[.091,.094,.086],4);
      const gleam=add(center,[-.032,.041,side*.062]);
      sphere(gleam,[.024,.021,.016],5);
      sphere(add(center,[.036,-.026,side*.071]),[.012,.009,.008],5);
      const gill=Array.from({length:14},(_,k)=>{
        const t=k/13, u=.235+.035*Math.sin(t*pi),a=side*(.78+t*1.45);
        return add(body(u,a),mul(surfaceNormal(u,a),.034));
      });
      tube(gill,t=>.009+.007*Math.sin(pi*t),[0,0,9,.98],[1,0,0],5);
      const barbel=[[-1.64,-.055,side*.19],[-1.73,-.092,side*.24],[-1.80,-.175,side*.25],[-1.82,-.206,side*.31],[-1.85,-.198,side*.34]];
      tube(barbel,t=>.022-.013*t,[0,0,6,1],[0,1,0],7);
    }
    const mouth=Array.from({length:13},(_,i)=>{const s=i/12*2-1;return[-1.708+.064*s*s,-.055+.04*s*s,.147*s];});
    tube(mouth,.016,[0,0,7,1],[0,1,0],6);
    const featuresEnd=indices.length;
    // A bound edge and continuous scalloped rounds lace across the lengthwise rays.
    for(const {surface,width,along} of fins){
      const rimPath=[];
      for(let j=0;j<=26;j++)rimPath.push(surface(.025+.95*j/26,0));
      for(let j=26;j>=0;j--)rimPath.push(surface(.025+.95*j/26,pi));
      rimPath.push(rimPath[0]);
      tube(rimPath,.013+width*.018,[.80,0,10,.96],unit(cross(along,[0,1,0])),6);
      const rounds=Math.max(6,Math.round(Math.hypot(...along)*11));
      for(let k=1;k<rounds;k++){
        const t=k/rounds;
        const row=Array.from({length:41},(_,j)=>{
          const a=tau*j/40;
          const serration=.018*Math.cos(a*8+k*pi);
          return surface(t+serration,a);
        });
        tube(row,.008+width*.013,[t,k,12,.95],along,5);
      }
    }
    const knitEnd=indices.length;
    const pileEnds=[];
    for(let tier=0;tier<3;tier++){
      for(const item of pile){
        if(item.tier!==tier)continue;
        const {fiber,normal,u,a,shade}=item,base=vertices.length/vertexSize;
        fiber.forEach((p,i)=>{
          const dir=unit(sub(fiber[Math.min(i+1,4)],fiber[Math.max(0,i-1)]));
          for(const side of [-1,1])point(p,normal,u,a,11,shade,i/4,side,dir);
          if(i)quad(base+i*2-2,base+i*2-1,base+i*2+1,base+i*2);
        });
      }
      pileEnds.push(indices.length);
    }
    const distantStart=indices.length;
    for(const index of distantStitches)indices.push(index);
    return {vertices:new Float32Array(vertices),indices,wires,samples,fins,shellEnd,stitchesEnd,featuresEnd,knitEnd,pileEnds,distantStart};
  }
  const vertexShader = `
    attribute vec3 position, normal, fiberTangent;
    attribute vec2 skinUV, yarnUV;
    attribute vec2 material;
    uniform mat3 orient;
    uniform vec2 scaleXY, center;
    uniform float clock, phase, activity, layer;
    uniform vec3 touch;
    uniform float bounce, pixelScale;
    varying vec3 vt;
    varying vec3 vn; varying vec2 uv, yarn; varying float kind, tone, along;
    void main(){
      vec3 p=position;
      float flex=bounce*(.70+.30*cos(p.x*1.6));
      p.x*=1.+flex*.60;p.y*=1.-flex;p.z*=1.+flex*.35;
      p.y+=bounce*.085*sin(p.x*2.);
      float nearTouch=exp(-9.*(p.x-touch.x)*(p.x-touch.x));
      p+=normal*nearTouch*touch.y*(.7+.3*cos(p.x*18.+touch.z));
      float t=clamp((p.x+.72)/3.25,0.,1.);
      float wave=clock*(2.05+activity*2.)+phase;
      p.z+=(.24+activity*.29)*t*t*sin(wave-3.3*t);
      p.y+=.055*t*t*cos(wave-3.3*t);
      vec3 q=orient*p;
      vt=orient*fiberTangent;
      if(material.x>10.5 && material.x<11.5){
        vec2 d=vt.xy;
        vec2 edge=vec2(-d.y,d.x)/max(.02,length(d));
        float radius=max(.00125,.54/max(12.,pixelScale));
        q.xy+=edge*yarnUV.y*radius*(1.-.72*yarnUV.x);
      }
      gl_Position=vec4(q.xy*scaleXY+center,clamp(-q.z*.09+layer,-.95,.95),1.);
      vn=normalize(orient*(normal*vec3(1.-flex*.60,1.+flex,1.-flex*.35))); uv=skinUV; yarn=yarnUV; kind=material.x; tone=material.y; along=position.x;
    }`;
  const fragmentShader = `
    precision mediump float;
    varying vec3 vn; varying vec2 uv, yarn; varying float kind, tone, along;
    uniform float style, build, wire, gel;
    uniform vec2 resolution;
    uniform sampler2D scenery, yarnRelief;
    varying vec3 vt;
    float sq(float x){return x*x;}
    vec3 colorAt(float u, float a){
      float side=cos(a);
      float x=u+.035*sin(3.*a+u*15.)+.016*sin(7.*a-u*22.);
      float hi=max(max(1.-sq((x-.16)/.13),1.-sq((x-.48)/.165)),1.-sq((x-.79)/.108));
      hi+=side*.74+.30*sin(a+u*12.);
      float ink=max(max(1.-sq((x-.36)/.056),1.-sq((x-.59)/.065)),1.-sq((x-.83)/.048));
      ink+=side*.58+.5*sin(2.*a-u*16.)-.38;
      vec3 ivory=vec3(.98,.926,.79), red=vec3(.83,.207,.086), black=vec3(.12,.135,.13);
      if(style>3.5)return mix(vec3(.91,.60,.19),vec3(1.,.82,.37),clamp(.5+side*.4+.15*sin(32.*u+2.*a),0.,1.));
      if(style>2.5){float cap=sq((u-.16)/.123)+sq((1.-side)/.79);return mix(red,ivory,smoothstep(.90,1.05,cap));}
      if(style>1.5){red=vec3(.72,.125,.066); ink+=.70;}
      vec3 c=mix(ivory,red,smoothstep(.15,.20,hi)*smoothstep(-.83,-.55,side));
      if(style<.5||style>1.5)c=mix(c,black,smoothstep(.15,.21,ink)*smoothstep(-.69,-.39,side));
      return c;
    }
    float bubble(vec2 coord,float seed){
      vec2 cell=floor(coord);
      float noise=fract(sin(dot(mod(cell,17.),vec2(2.7,5.3))+seed)*97.7);
      vec2 d=fract(coord)-vec2(.36+.26*noise,.35+.27*fract(noise*9.));
      float r=.058+.076*noise,dist=length(d);
      float edge=1.-smoothstep(.012,.042,abs(dist-r));
      float glint=1.-smoothstep(.012,.046,length(d+vec2(.35,.47)*r));
      return step(.69,noise)*(edge*.36+glint*.65);
    }
    vec3 gelatin(vec3 pigment,vec3 n,float diffuse,bool fin){
      float facing=clamp(n.z,0.,1.),rim=pow(1.-facing,2.5);
      vec2 bend=n.xy*(.020+.012*facing)*(fin?.45:1.);
      vec2 uvScreen=gl_FragCoord.xy/resolution;
      vec3 behind=texture2D(scenery,clamp(uvScreen-bend,0.,1.)).rgb;
      float distanceInGel=(fin?.18:.38)+facing*(fin?.32:1.2);
      vec3 dye=mix(vec3(.80,.99,.94),pigment,fin?.18:.77);
      vec3 filtered=behind*exp(-(vec3(1.)-dye)*distanceInGel*1.9);
      vec3 bodyColor=mix(filtered,pigment,fin?.07:.12)+vec3(.025,.035,.027)*diffuse;
      float wide=dot(n,normalize(vec3(-.29,.67,.72)));
      float strip=exp(-sq((n.y-.66+.20*n.x)/.078))*smoothstep(-.30,.64,n.z)*(.64+.36*n.x);
      float rimLight=rim*(.38+.35*max(n.y,0.));
      vec3 result=mix(bodyColor,vec3(.87,1.,.975),rimLight);
      result+=vec3(.39,.49,.45)*pow(max(wide,0.),26.);
      result+=vec3(.57,.59,.56)*strip;
      result+=vec3(.12,.22,.20)*pow(max(dot(n,normalize(vec3(.67,-.56,.48))),0.),18.);
      if(!fin){
        vec2 pockets=vec2(uv.x*14.,uv.y*1.83)+n.xy*.20;
        float air=bubble(pockets,1.7)+.55*bubble(pockets*1.45+2.3,4.1);
        result=mix(result,vec3(.97,1.,.99),min(.84,air)*smoothstep(.05,.64,facing));
      }
      return clamp(result,0.,1.);
    }
    void main(){
      if(wire>.5){gl_FragColor=vec4(.23,.41,.38,.84);return;}
      vec3 n=normalize(vn), light=normalize(vec3(-.48,.79,.72));
      float diffuse=max(0.,dot(n,light));
      float fill=max(0.,dot(n,normalize(vec3(.7,-.25,.7))));
      if((kind>.5 && kind<1.5 || kind>1.5) && along > mix(-2.05,2.75,build))discard;
      vec3 c=colorAt(uv.x,uv.y);
      if(gel>.5 && (kind<.5 || (kind>1.5 && kind<3.5)) && along<=mix(-2.05,2.75,build)){
        bool fin=kind>1.5;
        if(fin)c=style>3.5?vec3(1.,.80,.37):mix(vec3(.86,.52,.43),vec3(.94,.98,.94),smoothstep(.03,.66,uv.x));
        gl_FragColor=vec4(gelatin(c,n,diffuse,fin),1.);return;
      }
      if(kind>10.5&&kind<11.5){
        float opacity=(.17+.49*sqrt(max(0.,1.-abs(n.z))))*sin(.38+2.66*yarn.x);
        c=mix(c,vec3(.97,.94,.84),.20+.13*diffuse);
        gl_FragColor=vec4(c*(.81+.22*diffuse),opacity);return;
      }
      if(kind<.5)c*=.70;
      if(kind<.5 && build<.999 && along>mix(-2.05,2.75,build))c=vec3(.71,.75,.68);
      if(kind>1.5&&kind<3.5){
        c=vec3(.985,.945,.82);
        float rib=.5+.5*cos(uv.y*17.);
        if(kind<2.5)c=mix(c,style>3.5?vec3(.91,.64,.24):vec3(.816,.282,.16),(1.-smoothstep(.02,.68,uv.x))*(.32+.62*pow(rib,3.)));
        else c*=.94+.04*cos(yarn.x*66.+yarn.y*12.);
        if(kind<2.5)c*=.969+.031*cos(uv.y*32.+6.*uv.x)*smoothstep(.06,.28,uv.x);
      }
      if(kind>3.5&&kind<4.5){
        c=vec3(.065,.069,.060);
        c+=vec3(.62)*pow(max(0.,dot(n,normalize(vec3(-.32,.49,.81)))),19.);
      }
      if(kind>4.5)c=kind<5.5?vec3(1.):kind<6.5?vec3(.96,.9,.76):vec3(.40,.24,.18);
      if(kind>7.5)c=kind<8.5?vec3(.57,.396,.22):vec3(.74,.59,.44);
      bool isTrim=kind>9.5;
      if(isTrim){
        float red=(1.-smoothstep(.04,.54,uv.x))*(.35+.17*cos(uv.y));
        c=mix(vec3(.94,.876,.72),style>3.5?vec3(.95,.66,.28):vec3(.82,.31,.19),red);
      }
      float strand=1.;
      if((kind>.5&&kind<1.5)||isTrim){
        // Mipmapped tangent-space relief keeps the separate plies tactile at macro
        // scale and averages fine wool fibers smoothly when the fish swims away.
        vec2 coords=vec2(yarn.x*(isTrim?8.:1.),yarn.y);
        vec4 yarnMap=texture2D(yarnRelief,coords);
        vec3 axis=vt-n*dot(vt,n);axis/=max(length(axis),.01);
        vec3 bitangent=normalize(cross(n,axis));
        n=normalize(n+axis*(yarnMap.r*2.-1.)*.90+bitangent*(yarnMap.g*2.-1.)*.91);
        diffuse=max(0.,dot(n,light));
        fill=max(0.,dot(n,normalize(vec3(.7,-.25,.7))));
        strand=.67+.38*yarnMap.b;
        float sheen=pow(max(0.,1.-abs(dot(axis,normalize(light+vec3(0.,0.,1.))))),3.);
        c+=vec3(.083,.070,.050)*sheen*yarnMap.a*(.35+.65*diffuse);
      }
      float shade=.65+.36*diffuse+.065*fill;
      float fuzz=.043*pow(1.-abs(n.z),2.);
      gl_FragColor=vec4(clamp(c*shade*tone*strand+fuzz,0.,1.),1.);
    }`;
  function shaders(gl,type,source){
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  function orient(yaw,pitch,roll){
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
    function rot(x,y,z){const xx=cy*x+sy*z, zz=-sy*x+cy*z, yy=cp*y-sp*zz;return [xx*cr-yy*sr,xx*sr+yy*cr,sp*y+cp*zz];}
    return [...rot(1,0,0),...rot(0,1,0),...rot(0,0,1)];
  }
  function makeRenderer(canvas){
    const model=fishGeometry();
    const gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:"low-power"});
    if(!gl)return fallback(canvas,model);
    const prog=gl.createProgram();
    gl.attachShader(prog,shaders(gl,gl.VERTEX_SHADER,vertexShader));gl.attachShader(prog,shaders(gl,gl.FRAGMENT_SHADER,fragmentShader));gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const index32=model.vertices.length/vertexSize>65535;
    const indexed=!index32||!!gl.getExtension("OES_element_index_uint");
    const indexType=index32?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT;
    const vb=gl.createBuffer(),ib=gl.createBuffer(),wireBuffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    // WebGL1 also supports the full model on devices with only 16-bit indices.
    const expanded=indexed?model.vertices:new Float32Array(model.indices.length*vertexSize);
    if(!indexed)model.indices.forEach((id,i)=>expanded.set(model.vertices.subarray(id*vertexSize,(id+1)*vertexSize),i*vertexSize));
    gl.bufferData(gl.ARRAY_BUFFER,expanded,gl.STATIC_DRAW);
    const layout=[["position",3,0],["normal",3,3],["skinUV",2,6],["material",2,8],["yarnUV",2,10],["fiberTangent",3,12]].map(([name,size,offset])=>[gl.getAttribLocation(prog,name),size,offset]);
    function attributes(){
      for(const [loc,size,offset] of layout){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,vertexSize*4,offset*4);
      }
    }
    attributes();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
    if(indexed)gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index32?new Uint32Array(model.indices):new Uint16Array(model.indices),gl.STATIC_DRAW);
    const wireVertices=new Float32Array(model.wires.length*vertexSize);
    model.wires.forEach((id,i)=>wireVertices.set(model.vertices.subarray(id*vertexSize,(id+1)*vertexSize),i*vertexSize));
    gl.bindBuffer(gl.ARRAY_BUFFER,wireBuffer);gl.bufferData(gl.ARRAY_BUFFER,wireVertices,gl.STATIC_DRAW);
    const un={};for(const name of ["orient","scaleXY","center","clock","phase","activity","layer","style","build","wire","touch","bounce","gel","resolution","scenery","yarnRelief","pixelScale"])un[name]=gl.getUniformLocation(prog,name);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
    const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([240,239,226,255]));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.uniform1i(un.scenery,0);
    // Tile an analytically generated triple-ply cord. Slopes encode lighting,
    // groove depth supplies occlusion, and finer ridges follow the ply's twist.
    const textureSize=256,relief=new Uint8Array(textureSize*textureSize*4);
    for(let y=0;y<textureSize;y++)for(let x=0;x<textureSize;x++){
      const u=x/textureSize,v=y/textureSize;
      const braid=tau*(3*v-2*u), crown=.5+.5*Math.cos(braid);
      const micro=tau*(39*v-25*u)+1.15*Math.sin(braid);
      const groove=Math.sin(braid)*(.43+.32*(1-crown));
      const filaments=Math.sin(micro)*.105+Math.sin(micro*2+Math.sin(braid))*.046;
      const idx=(y*textureSize+x)*4;
      relief[idx]=Math.round(127.5*(1+groove*.54+filaments*.74));
      relief[idx+1]=Math.round(127.5*(1-groove-filaments));
      relief[idx+2]=Math.round(255*(.42+.55*Math.sqrt(crown)+.03*Math.cos(micro)));
      relief[idx+3]=Math.round(255*(.5+.5*Math.cos(micro)));
    }
    const cordTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,cordTexture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,textureSize,textureSize,0,gl.RGBA,gl.UNSIGNED_BYTE,relief);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(un.yarnRelief,1);gl.activeTexture(gl.TEXTURE0);
    let cachedBackdrop=null;
    function drawRange(start,end){
      if(indexed)gl.drawElements(gl.TRIANGLES,end-start,indexType,start*(index32?4:2));else gl.drawArrays(gl.TRIANGLES,start,end-start);
    }
    return function(frame){
      const {w,h,time,fish,progress,jelly,backdrop}=frame;
      if(jelly&&backdrop!==cachedBackdrop){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,backdrop);cachedBackdrop=backdrop;
      }
      gl.uniform1f(un.gel,jelly?1:0);gl.uniform2f(un.resolution,canvas.width,canvas.height);
      gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(un.clock,time);gl.uniform1f(un.build,progress);
      fish.forEach((f,i)=>{
        gl.uniformMatrix3fv(un.orient,false,f.matrix);gl.uniform2f(un.center,f.x/w*2-1,1-f.y/h*2);
        gl.uniform2f(un.scaleXY,f.size/w*2,f.size/h*2);gl.uniform1f(un.phase,f.phase);gl.uniform3f(un.touch,f.touchX||0,f.touch||0,time*9.);
        gl.uniform1f(un.bounce,jelly?f.spring:0);gl.uniform1f(un.activity,f.energy);gl.uniform1f(un.style,f.style);gl.uniform1f(un.layer,f.focused?-.36:i*.14);gl.uniform1f(un.pixelScale,f.size*canvas.width/w);
        gl.bindBuffer(gl.ARRAY_BUFFER,vb);attributes();gl.uniform1f(un.wire,0);
        if(progress>0){
          if(jelly){drawRange(0,model.shellEnd);drawRange(model.stitchesEnd,model.featuresEnd);}
          else{
            if(f.size*canvas.width/w<145){
              drawRange(0,model.shellEnd);drawRange(model.distantStart,model.indices.length);
              drawRange(model.stitchesEnd,f.size<70?model.featuresEnd:model.knitEnd);
            }else drawRange(0,model.knitEnd);
            const tier=f.size>225?2:f.size>95?1:0;
            gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
            gl.depthMask(false);drawRange(model.knitEnd,model.pileEnds[tier]);gl.depthMask(true);gl.disable(gl.BLEND);
          }
        }
        if(progress<.98){gl.bindBuffer(gl.ARRAY_BUFFER,wireBuffer);attributes();gl.uniform1f(un.wire,1);gl.drawArrays(gl.LINES,0,model.wires.length);}
      });
    };
  }
  function fallback(canvas,model){
    const ctx=canvas.getContext("2d");
    // Project the same smooth shell in software when WebGL is unavailable.
    const panels=[];
    const columns=48,bands=34;
    for(let i=0;i<columns;i++)for(let j=0;j<bands;j++){
      const u=(i+.5)/columns,a=(j+.5)/bands*tau;
      const corners=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([x,y])=>body(x/columns,y/bands*tau));
      panels.push({p:body(u,a),n:surfaceNormal(u,a),u,a,shade:1,corners,bubble:Math.abs(hash(i*bands+j))>.982});
    }
    const mini=document.createElement("canvas");mini.width=64;mini.height=64;
    const sampler=mini.getContext("2d",{willReadFrequently:true});
    let backdropSource=null,pixels=null;
    return ({w,h,time,fish,progress,jelly,backdrop})=>{
      if(jelly&&backdrop!==backdropSource){
        sampler.drawImage(backdrop,0,0,64,64);pixels=sampler.getImageData(0,0,64,64).data;backdropSource=backdrop;
      }
      const dpr=canvas.width/w;
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      for(const f of fish.slice().reverse()){
        const m=f.matrix, s=f.size;
        const project=p=>[f.x+s*(p[0]*m[0]+p[1]*m[3]+p[2]*m[6]),f.y-s*(p[0]*m[1]+p[1]*m[4]+p[2]*m[7]),p[0]*m[2]+p[1]*m[5]+p[2]*m[8]];
        function bend(p){
          const t=Math.max(0,(p[0]+.72)/3.25),flex=jelly?f.spring*(.70+.30*Math.cos(p[0]*1.6)):0;
          return [p[0]*(1+flex*.60),p[1]*(1-flex),p[2]*(1+flex*.35)+(.24+.29*f.energy)*t*t*Math.sin(time*2.05+f.phase-t*3.3)];
        }
        const shapes=[];
        for(const {surface} of model.fins){
          const outline=[];for(let j=0;j<=16;j++)outline.push(project(bend(surface(j/16,0))));
          for(let j=16;j>=0;j--)outline.push(project(bend(surface(j/16,pi))));
          shapes.push({z:project(surface(.5,.5))[2],draw(){ctx.beginPath();outline.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=jelly?"rgba(176,226,209,.51)":"#f2e8ce";ctx.fill();ctx.strokeStyle=jelly?"#d9f4e8":"#cbbfa6";ctx.lineWidth=.8;ctx.stroke();for(let j=0;j<8;j++){const a=j*pi/8;ctx.beginPath();for(let k=0;k<=10;k++){const p=project(bend(surface(.06+.79*k/10,a)));if(k)ctx.lineTo(...p.slice(0,2));else ctx.moveTo(...p.slice(0,2));}ctx.strokeStyle=jelly?"rgba(244,255,248,.35)":j%3?"#d8cbb1":"#c78669";ctx.stroke();}}});
        }
        for(const sample of (jelly?panels:model.samples)){
          const {p,n,u,a,shade}=sample, d=n[0]*m[2]+n[1]*m[5]+n[2]*m[8];
          if(d<(jelly?-.03:-.17))continue;
          const pos=project(bend(p));const side=Math.cos(a), x=u+.036*Math.sin(3*a+u*15);
          const hi=Math.max(...[[.16,.13],[.48,.165],[.79,.108]].map(([c,r])=>1-((x-c)/r)**2))+.74*side;
          const ink=Math.max(...[[.36,.056],[.59,.065],[.83,.048]].map(([c,r])=>1-((x-c)/r)**2))+.55*side+.4*Math.sin(2*a-u*16);
          let rgb=[250,236,202];if(hi>.20&&side>-.7)rgb=[211,54,24];if((f.style===0||f.style===2)&&ink>(f.style===2?-.25:.4)&&side>-.7)rgb=[39,42,39];
          if(f.style===3)rgb=((u-.16)/.123)**2+((1-side)/.79)**2<1?[211,54,24]:[249,237,206];
          if(f.style===4)rgb=[248,186,71];if(p[0]>mix(-2.05,2.75,progress))rgb=[167,185,171];
          if(jelly){
            const nx=n[0]*m[0]+n[1]*m[3]+n[2]*m[6],ny=n[0]*m[1]+n[1]*m[4]+n[2]*m[7],front=Math.max(0,d);
            const gx=Math.max(0,Math.min(63,Math.floor((pos[0]/w-nx*.026)*64)));
            const gy=Math.max(0,Math.min(63,Math.floor((pos[1]/h+ny*.026)*64))),offset=(gx+gy*64)*4;
            const rim=(1-front)**2.5,strip=Math.exp(-(((ny-.66+nx*.20)/.085)**2))*Math.max(0,Math.min(1,front*2));
            const glow=Math.max(0,-nx*.29+ny*.67+front*.72)**26;
            const color=rgb.map((v,k)=>{
              const dye=.77*v/255+[.80,.99,.94][k]*.23;
              const filtered=pixels[offset+k]*Math.exp(-(1-dye)*(.38+front*1.2)*1.9);
              return Math.min(255,Math.round(mix(filtered*.88+v*.12,[222,255,248][k],rim*.55)+86*glow+105*strip));
            });
            const corners=sample.corners.map(p=>project(bend(p)));
            shapes.push({z:pos[2],draw(){
              ctx.fillStyle="rgb("+color.join(",")+")";ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.65;
              ctx.beginPath();corners.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();ctx.stroke();
              if(sample.bubble&&front>.40&&progress>.9){const r=Math.max(1.1,s*.027);ctx.strokeStyle="rgba(250,255,251,.70)";ctx.beginPath();ctx.arc(pos[0],pos[1],r,0,tau);ctx.stroke();ctx.fillStyle="#f4fffa";ctx.fillRect(pos[0]-r*.45,pos[1]-r*.62,Math.max(1,r*.48),Math.max(1,r*.37));}
            }});
            continue;
          }
          const l=(.77+.20*(n[1]*m[4]+n[0]*m[1]+n[2]*m[7])+.15*d)*shade;
          const cord=sample.path.map(p=>project(bend(p))),diameter=2*sample.r*s;
          const tint=(gain)=>'rgb('+rgb.map(v=>Math.max(0,Math.min(255,Math.round(v*gain)))).join(',')+')';
          shapes.push({z:pos[2],draw(){
            ctx.beginPath();ctx.ellipse(pos[0],pos[1],s*.077,s*.077*(.54+.46*Math.max(0,d)),.2,0,tau);
            ctx.fillStyle=tint(l*.77);ctx.fill();
            ctx.lineCap="round";ctx.lineJoin="round";ctx.beginPath();
            cord.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
            ctx.lineWidth=diameter;ctx.strokeStyle=tint(l);ctx.stroke();
            const interval=s>165?1:2;
            ctx.beginPath();
            for(let k=1;k<cord.length;k+=interval){
              const [x,y]=cord[k],q=cord[k-1],dx=x-q[0],dy=y-q[1],len=Math.hypot(dx,dy)||1;
              const ox=-dy/len*diameter*.30,oy=dx/len*diameter*.30;
              ctx.moveTo(q[0]+ox,q[1]+oy);ctx.quadraticCurveTo(x+ox*.35,y+oy*.35,x-ox*.59,y-oy*.59);
            }
            ctx.lineWidth=Math.max(.36,diameter*.14);ctx.strokeStyle=tint(l*1.18+.04);ctx.stroke();
            if(s>100&&Math.abs(hash(u*137+a))>.63){
              const root=cord[4];ctx.beginPath();ctx.moveTo(root[0],root[1]);
              ctx.quadraticCurveTo(root[0]+diameter*.7,root[1]-diameter*.8,root[0]+diameter*.95,root[1]-diameter*.36);
              ctx.strokeStyle="rgba(183,159,126,.47)";ctx.lineWidth=Math.max(.45,s*.0018);ctx.stroke();
            }
          }});
        }
        for(const side of [-1,1]){
          const n=surfaceNormal(.137,side*1.15), p=project(bend(add(body(.137,side*1.15),mul(n,.065))));
          shapes.push({z:p[2]+.05,draw(){ctx.fillStyle="#896144";ctx.beginPath();ctx.arc(p[0],p[1],s*.105,0,tau);ctx.fill();ctx.fillStyle="#1c201d";ctx.beginPath();ctx.arc(p[0],p[1],s*.09,0,tau);ctx.fill();ctx.fillStyle="white";ctx.beginPath();ctx.arc(p[0]-s*.025,p[1]-s*.025,s*.019,0,tau);ctx.fill();}});
        }
        shapes.sort((a,b)=>a.z-b.z).forEach(e=>e.draw());
      }
    };
  }
  return {makeRenderer,orient};
})();
