/*
 * One take: a single continuous camera move from the crowd outside, through the
 * studio doors, into the monitor, around the work ribbon and out to a wall of
 * twelve sites. Hand-written WebGL2, no libraries.
 *
 * Units are metres. +z points into the scene, the studio facade stands at z = 0.
 * Studio renders are Aaron's own. Crowd art: Open Peeps by Pablo Stanley (CC0).
 */
(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var clamp = function (n, a, b) { return n < a ? a : n > b ? b : n; };
  var seg = function (n, a, b) { return clamp((n - a) / (b - a), 0, 1); };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  var smoother = function (t) { return t * t * t * (t * (t * 6 - 15) + 10); };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var outExpo = function (t) { return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };

  /* Monotone cubic through keyframes, so the camera never stops dead or overshoots. */
  function curve(keys) {
    var n = keys.length, m = new Array(n), d = [];
    for (var i = 0; i < n - 1; i++) d[i] = (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
    m[0] = 0; m[n - 1] = 0;
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    return function (x) {
      if (x <= keys[0][0]) return keys[0][1];
      if (x >= keys[n - 1][0]) return keys[n - 1][1];
      var k = 0;
      while (x > keys[k + 1][0]) k++;
      var h = keys[k + 1][0] - keys[k][0], t = (x - keys[k][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * keys[k][1] + (t3 - 2 * t2 + t) * h * m[k] +
        (3 * t2 - 2 * t3) * keys[k + 1][1] + (t3 - t2) * h * m[k + 1];
    };
  }

  /* ---- measured from the two studio renders ---------------------------------- */
  var TH = 0.41421, TW = TH * 16 / 9;                 // half field of view of both renders
  var FH = 5.95, FW = FH * 16 / 9, FD = FH / 2 / TH;  // facade image plane and its viewing distance
  var FBASE = 0.8137, ROOF_V = 0.2752;                // door threshold and roofline, as image v
  var ROOF_Y = (FBASE - ROOF_V) * FH;
  var DOOR_W = 0.844, DOOR_H = 2.605;
  var ROOM_D = 4.557, ROOM_Z = 3.207, ROOM_EYE = 1.355, ROOM_X = 2.136, ROOM_H = 2.605;
  var DESK_Y = 0.699, DESK_Z = 1.95, DESK_X = 1.222;
  var MON_X = 0.755, MON_Y = 0.4235;

  /* ---- timeline, in hundredths of the visible stage height --------------------- */
  var COUNT = 12, PER = 17;
  var T = { sign: [58, 104], doors: [120, 170], desk: [232, 300], browse: [314, 314 + (COUNT - 1) * PER], end: 0 };
  T.unroll = [T.browse[1] + 8, T.browse[1] + 50];
  T.deal = [T.browse[1] + 44, T.browse[1] + 102];
  T.end = T.browse[1] + 122;

  var camZ = curve([[0, -12.2], [40, -10.6], [92, -8.05], [126, -7.7], [168, -5.2], [226, 0.02], [246, 0.42], [300, ROOM_Z - 0.985]]);
  var camY = curve([[0, 2.24], [60, 2.0], [100, 1.866], [150, 1.72], [215, 1.37], [300, ROOM_EYE]]);

  /* ---- ribbon ---------------------------------------------------------------- */
  var STEP = TAU / 7, CW = 1.5, CH = CW / 1.6, RAD = CW / STEP, PITCH = CH * 1.36;
  var TILT_Z = -17 * Math.PI / 180, TILT_X = -9 * Math.PI / 180;

  /* ==== shaders =============================================================== */
  var NOISE = "float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}" +
    "float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}" +
    "float fbm(vec2 p){float a=0.,w=.5;for(int i=0;i<4;i++){a+=w*vn(p);p=p*2.03+17.1;w*=.5;}return a;}" +
    "vec3 dither(vec3 c,vec2 f){return c+(h21(f)-.5)/160.;}";
  var HEAD = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n";

  var VS_FULL = HEAD + "out vec2 vN;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;vN=p;gl_Position=vec4(p,0.,1.);}";

  var FS_SKY = HEAD + "in vec2 vN;out vec4 o;uniform vec2 uTan,uShift;uniform float uNight,uTime;uniform float uCamX;" + NOISE +
    "vec3 ramp(float s,vec3 a,vec3 b,vec3 c,vec3 d,vec3 e){" +
    "vec3 r=mix(a,b,smoothstep(-.02,.055,s));r=mix(r,c,smoothstep(.035,.13,s));r=mix(r,d,smoothstep(.1,.25,s));return mix(r,e,smoothstep(.2,.46,s));}" +
    "void main(){vec2 s=(vN-uShift)*uTan;" +
    "vec3 dusk=ramp(s.y*.74,vec3(.965,.725,.545),vec3(.815,.62,.60),vec3(.40,.53,.72),vec3(.165,.345,.585),vec3(.055,.19,.40));" +
    "vec3 night=ramp(s.y,vec3(.235,.36,.52),vec3(.20,.33,.50),vec3(.135,.265,.43),vec3(.075,.175,.325),vec3(.03,.095,.215));" +
    "float side=exp(-pow(s.x*1.25,2.));dusk=mix(dusk*vec3(.80,.9,1.),dusk,mix(1.,side,.55*(1.-smoothstep(.05,.3,s.y))));" +
    "vec3 c=mix(dusk,night,uNight);" +
    "float cl=fbm(vec2(s.x*2.6+uTime*.006,s.y*15.+s.x*.6));cl=smoothstep(.47,.86,cl)*smoothstep(.0,.08,s.y)*(1.-smoothstep(.16,.42,s.y));" +
    "c=mix(c,mix(vec3(.93,.70,.60),vec3(.20,.31,.47),uNight),cl*.42*(1.-uNight*.4));" +
    "vec2 g=s*95.;vec2 id=floor(g);float r=h21(id);vec2 q=fract(g)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.7;" +
    "float st=step(.94,r)*smoothstep(.11,.0,length(q))*(.55+.45*sin(uTime*(1.+r*2.)+r*90.));" +
    "c+=vec3(.85,.92,1.)*st*smoothstep(.13,.36,s.y)*(.18+.75*uNight);" +
    "o=vec4(dither(c,gl_FragCoord.xy),1.);}";

  var VS_WORLD = HEAD + "layout(location=0) in vec3 aP;uniform vec3 uCam,uMove;uniform vec2 uTan,uShift;out vec3 vW;" +
    "void main(){vec3 p=aP+uMove;vW=p;vec3 r=p-uCam;gl_Position=vec4(r.x/uTan.x+uShift.x*r.z,r.y/uTan.y+uShift.y*r.z,(60.05*r.z-6.)/59.95,r.z);}";

  var FS_WORLD = HEAD + "in vec3 vW;out vec4 o;uniform int uMode;uniform sampler2D uTex;uniform vec3 uCam;" +
    "uniform float uNight,uDoor,uTime,uLit,uAlpha,uSignW,uPulse,uFlip,uHaze;uniform vec3 uMove;" + NOISE +
    "const float TH=.41421,TW=.73637;" +
    // Repeats the window bay beyond the edge of the render, so any screen width sees more building and never a second door.
    "float bay(float u){float z=.2385;if(u<0.){float t=mod(-u,2.*z);return t<z?t:2.*z-t;}if(u>1.){float t=mod(u-1.,2.*z);return 1.-(t<z?t:2.*z-t);}return u;}" +
    "float tri(float x,float a,float b){float w=b-a,t=mod(x,2.*w);return a+(t<w?t:2.*w-t);}" +
    "void main(){vec4 c;" +
    "if(uMode==0){float u=.5+vW.x/10.578,v=.8137-vW.y/5.95;vec2 uv=vec2(bay(u),v);c=textureGrad(uTex,uv,vec2(dFdx(u),dFdx(v)),vec2(dFdy(u),dFdy(v)));" +
    "vec3 warm=max(c.rgb-c.b*.9,0.);c.rgb+=warm*(.42+.4*uPulse);" +
    "c.rgb=mix(c.rgb,c.a*mix(vec3(.63,.60,.66),vec3(.20,.31,.46),uNight),uHaze*.12);c.rgb*=mix(1.12,.95,uNight);}" +
    "else if(uMode==1){float d=vW.z+7.183;float w=max(d,.35);float u=.5+vW.x/w/(2.*TW),v=.5+(1.8665-vW.y)/w/(2.*TH);" +
    "float ext=smoothstep(.955,1.03,v);vec3 slab=mix(vec3(.105,.15,.21),vec3(.15,.20,.27),fbm(vW.xz*vec2(1.3,1.7)));" +
    "float jx=abs(fract(vW.x/1.35+.5)-.5)*1.35,jz=abs(fract(vW.z/.92)-.5)*.92;slab*=1.-.35*(smoothstep(.018,.0,jx)+smoothstep(.02,.0,jz));" +
    "vec2 uv=vec2(bay(u),min(v,.99));vec3 t=texture(uTex,uv).rgb;c=vec4(mix(t,slab,ext),1.);" +
    "float dz=max(-vW.z,0.),hw=.86+dz*.42;float beam=smoothstep(hw,hw*.55,abs(vW.x))*exp(-dz*.38);" +
    "c.rgb+=vec3(1.,.66,.33)*beam*(.10+.62*uDoor+.22*uPulse)*(.55+.45*c.g*3.);" +
    "c.rgb=mix(c.rgb,mix(vec3(.38,.44,.56),vec3(.12,.21,.33),uNight),uHaze*.42);}" +
    "else if(uMode==2){if(abs(vW.z-1.95)<.002&&abs(vW.x)<.86&&vW.y<.58)discard;float w=max(vW.z+1.35,.2);vec2 uv=vec2(.5+vW.x/w/(2.*TW),.5+(1.355-vW.y)/w/(2.*TH));" +
    "if(vW.y<.01&&uv.y>.90){vec2 a=vec2(tri(vW.x*.13+9.,.36,.64),tri(vW.z*.05+9.,.918,.955));vec3 f=textureLod(uTex,a,1.).rgb*(.9+.2*fbm(vW.xz*2.3));" +
    "float jx=abs(fract(vW.x/1.2+.5)-.5)*1.2,jz=abs(fract(vW.z/.8)-.5)*.8;f*=1.-.3*max(smoothstep(.008,.0,jx),smoothstep(.009,.0,jz));c=vec4(mix(texture(uTex,uv).rgb,f,smoothstep(.90,.95,uv.y)),1.);}" +
    "else if(vW.y>2.59&&uv.y<.07){c=mix(textureLod(uTex,vec2(.5+clamp(vW.x*.06,-.12,.12),.05),4.),texture(uTex,uv),smoothstep(.0,.07,uv.y));}" +
    "else{uv.x=uv.x<0.?-uv.x:uv.x>1.?2.-uv.x:uv.x;c=texture(uTex,uv);}" +
    "vec3 warm=max(c.rgb-c.b,0.);c.rgb+=warm*.10;}" +
    "else if(uMode==3){vec2 uv=vec2((vW.x-uMove.x)/.844,1.-vW.y/2.605);if(uFlip>.5)uv.x=1.-uv.x;c=texture(uTex,uv);c.rgb*=mix(1.12,1.,uNight);}" +
    "else{vec2 uv=vec2(vW.x/uSignW+.5,1.-(vW.y-uMove.y));vec4 t=texture(uTex,uv);float k=floor(t.b*13.+.5);float on=clamp(uLit*13.6-k,0.,1.);" +
    "float fl=on*(1.-.75*step(.02,on)*step(on,.98)*step(.45,h21(vec2(k,floor(uTime*26.)))));" +
    "vec3 dark=mix(vec3(.10,.17,.28),vec3(.05,.10,.18),uNight);vec3 core=mix(dark,vec3(1.,.965,.90),fl);" +
    "float halo=t.g*fl;c=vec4(core*t.r,t.r)+vec4(vec3(1.,.67,.34)*halo*.62,halo*.10)*(1.-t.r);c*=uAlpha;}" +
    "o=c;o.rgb+=(h21(gl_FragCoord.xy)-.5)/200.*o.a;}";

  var VS_CROWD = HEAD + "layout(location=0) in vec2 aQ;layout(location=1) in vec4 aA;layout(location=2) in vec4 aB;layout(location=3) in vec4 aC;" +
    "uniform vec3 uCam;uniform vec2 uTan,uShift;out vec2 vUV;out vec4 vC;out float vD,vV,vX;" +
    "void main(){float s=aA.w;vec2 q=vec2((aQ.x-.5)*.8857,1.-aQ.y)*1.19*s;float cs=cos(aB.z),sn=sin(aB.z);q=mat2(cs,sn,-sn,cs)*q;" +
    "vec3 p=vec3(aA.x+q.x,aA.y+q.y,aA.z);float cell=aB.x;vec2 c=vec2(mod(cell,5.),floor(cell/5.));vec2 l=vec2(aB.y<0.?1.-aQ.x:aQ.x,aQ.y);" +
    "l=mix(vec2(.006,.006),vec2(.994,.994),l);vUV=(c+l)/vec2(5.,4.);vV=aQ.y;vC=aC;vX=aA.x;vec3 r=p-uCam;vD=r.z;" +
    "gl_Position=vec4(r.x/uTan.x+uShift.x*r.z,r.y/uTan.y+uShift.y*r.z,0.,r.z);}";

  // The art is two-tone, so ink and paper can each be lit separately.
  var FS_CROWD = HEAD + "in vec2 vUV;in vec4 vC;in float vD,vV,vX;out vec4 o;uniform sampler2D uTex;uniform float uNight,uFar;" +
    "void main(){vec4 t=texture(uTex,vUV);float a=t.a;if(a<.004)discard;float l=clamp((dot(t.rgb/a,vec3(.299,.587,.114))-.12)/.76,0.,1.);" +
    "float f=smoothstep(2.6,uFar,vD);f=mix(f,0.,vC.x);" +
    "vec3 ink=mix(vec3(.045,.115,.225),vec3(.205,.335,.525),f);vec3 paper=mix(vec3(.90,.945,1.),vec3(.52,.635,.785),f);" +
    "paper=mix(paper,paper*vec3(1.06,.93,.80)+vec3(.06,.02,0.),vC.z*.75);ink=mix(ink,ink+vec3(0.,.05,.15),vC.w);" +
    "paper=mix(paper,vec3(1.,.985,.95),vC.x);ink=mix(ink,vec3(.03,.095,.21),vC.x);" +
    "vec3 c=mix(ink,paper,l);c*=mix(1.,.74,uNight*(1.-vC.x));" +
    "float low=smoothstep(.60,.86,vV);c=mix(c,mix(vec3(.30,.41,.57),vec3(.11,.20,.33),uNight),low*.5*(1.-vC.x*.5));" +
    "a*=(1.-smoothstep(.80,.875,vV)*.96)*vC.y;o=vec4(c*a,a);}";

  var FS_RBG = HEAD + "in vec2 vN;out vec4 o;uniform vec4 uView;uniform vec3 uAccent;uniform float uAspect,uTime,uWall,uAt;" + NOISE +
    "void main(){vec2 p=(vN-uView.xy)/uView.z;vec2 q=vec2(p.x*uAspect,p.y);" +
    "vec3 c=mix(vec3(.040,.105,.215),vec3(.022,.058,.135),smoothstep(-.9,1.1,p.y));" +
    "float g=exp(-dot(q-vec2(.1,-.05),q-vec2(.1,-.05))*.62);c+=(uAccent*.30+vec3(.02,.05,.10))*g*(1.-uWall);" +
    "vec2 s=q*21.+vec2(uAt*1.6,-uAt*.55);vec2 id=floor(s);float r=h21(id);vec2 e=fract(s)-.5-(vec2(h21(id+3.),h21(id+7.))-.5)*.7;" +
    "c+=vec3(.6,.75,1.)*step(.93,r)*smoothstep(.055,.0,length(e))*(.35+.3*sin(uTime+r*70.))*(1.-uWall*.8);" +
    "c=mix(c,vec3(.0392,.0980,.1922),uWall);o=vec4(dither(c,gl_FragCoord.xy),1.);}";

  var VS_RIB = HEAD + "layout(location=0) in vec2 aUV;uniform float uAt,uK,uVel,uTime,uD0,uTilt;uniform vec2 uTan,uOff;uniform vec4 uView;" +
    "uniform vec4 uRect[12];uniform float uMix[12],uHover[12];out vec2 vUV,vSize;out vec3 vP,vNr;flat out int vI;out float vM,vH;" +
    "const float R=" + RAD.toFixed(6) + ",STEP=" + STEP.toFixed(6) + ",CW=1.5,CH=.9375,PITCH=" + PITCH.toFixed(6) + ",FILL=.982;" +
    "void main(){int i=gl_InstanceID;float m=uMix[i],h=uHover[i];float a=(float(i)-uAt-(aUV.x-.5)*FILL)*STEP;float k=max(uK,.0008),ka=k*a;" +
    "vec3 n=vec3(-sin(ka),0.,-cos(ka));vec3 p=vec3(-(R/k)*sin(ka),(.5-aUV.y)*CH-PITCH*a/6.2831853,(R/k)*(1.-cos(ka)));" +
    "float wave=sin(a*2.1+uTime*1.3)*.012*uK+sin(a*3.+aUV.y*2.)*uVel*.09;p+=n*(wave+h*.13*(1.-m));" +
    "float tz=" + TILT_Z.toFixed(5) + "*uTilt+uVel*.10,tx=" + TILT_X.toFixed(5) + "*uTilt;" +
    "p.xy=mat2(cos(tz),sin(tz),-sin(tz),cos(tz))*p.xy;n.xy=mat2(cos(tz),sin(tz),-sin(tz),cos(tz))*n.xy;" +
    "p.z-=R*uTilt;p.yz=mat2(cos(tx),sin(tx),-sin(tx),cos(tx))*p.yz;p.z+=R*uTilt;n.yz=mat2(cos(tx),sin(tx),-sin(tx),cos(tx))*n.yz;" +
    "p.xy+=uOff;p.z+=uD0;vec4 r=uRect[i];vec3 f=vec3((r.x+(aUV.x-.5)*2.*r.z)*uTan.x*uD0,(r.y+(.5-aUV.y)*2.*r.w)*uTan.y*uD0,uD0);" +
    "vec3 q=mix(p,f,m);q.z-=sin(m*3.14159)*.35;vP=q;vNr=normalize(mix(n,vec3(0.,0.,-1.),m));vUV=aUV;vI=i;vM=m;vH=h;" +
    "vSize=mix(vec2(CW*FILL,CH),vec2(r.z*uTan.x,r.w*uTan.y)*2.*uD0,m);" +
    "gl_Position=vec4(q.x/uTan.x,q.y/uTan.y,(40.05*q.z-4.)/39.95,q.z);gl_Position.xy=gl_Position.xy*uView.z+uView.xy*gl_Position.w;}";

  var FS_RIB = HEAD + "in vec2 vUV,vSize;in vec3 vP,vNr;flat in int vI;in float vM,vH;out vec4 o;uniform sampler2DArray uWorks;uniform sampler2D uVideo;" +
    "uniform int uVid;uniform float uVidMix,uRadius,uD0;uniform float uReady[12];uniform vec3 uTint[12];" +
    "void main(){vec3 n=normalize(vNr),v=normalize(-vP);float fc=dot(n,v);bool back=fc<0.;vec2 uv=vUV;if(back)uv.x=1.-uv.x;" +
    "vec2 d=abs((vUV-.5)*vSize)-vSize*.5+mix(.034,uRadius,vM);float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-mix(.034,uRadius,vM);" +
    "float aa=fwidth(sd);float a=1.-smoothstep(-aa,aa*.25,sd);if(a<.01)discard;" +
    "vec3 c=mix(uTint[vI]*.6,texture(uWorks,vec3(uv,float(vI))).rgb,uReady[vI]);if(vI==uVid)c=mix(c,texture(uVideo,uv).rgb,uVidMix);" +
    "float f=abs(fc);vec3 L=normalize(vec3(-.45,.75,-.95));float df=max(dot(back?-n:n,L),0.);" +
    "float lit=back?.20+.30*f:.40+.66*df;lit=mix(lit,1.,vM);vec3 s=c*lit;" +
    "vec3 hv=normalize(L+v);float sp=pow(max(dot(back?-n:n,hv),0.),46.);s+=vec3(.85,.93,1.)*sp*(back?.06:.24)*(1.-vM);" +
    "if(back)s=mix(s,vec3(.05,.12,.24),.30*(1.-vM));" +
    "float fog=smoothstep(.75,6.,vP.z-uD0)*(1.-vM);s=mix(s,vec3(.035,.09,.19),fog*.62);" +
    "s+=vec3(.75,.88,1.)*(1.-smoothstep(0.,.012,-sd))*.22*(1.-vM);s*=1.+vH*.12;o=vec4(s*a,a);}";

  /* ==== small GL helpers ====================================================== */
  function program(gl, vs, fs) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (d) {
      var s = gl.createShader(d[0]);
      gl.shaderSource(s, d[1]); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); u[info.name.replace("[0]", "")] = gl.getUniformLocation(p, info.name); }
    return { p: p, u: u };
  }

  /* Opened straight from disk, a browser refuses to hand image files to WebGL.
     local-textures.js carries the same files inline for that one case. */
  var LOCAL = location.protocol === "file:";
  var GLIMPSE = "data:image/webp;base64,UklGRqABAABXRUJQVlA4WAoAAAAQAAAALwAAGgAAQUxQSFoAAAABYBvZtpLvULFDB4TMzxi6cTr6grtnEaHIbROmEzjzivaHUIkFqkvObWa51oSuVbcHjKKNwAJ5K44AJyaZ0CTpMYgBmc4EJGfE9c6qLfzQnzD0m1Zd/q/+B1tWUDggIAEAAJAGAJ0BKjAAGwA+tVKhTSckoyIlazDgFollAKw5jIBQIx1zI/jSAtE1vqRLh8Md3kQYO9eqj0Tk4WeifsAA/u7nwdJhv+ihyg1JQIKXXN2wkmz3idonhdXvDIVOiL40Tg9FWyNvWwbRRE7GB35JN7WfdPDtdIL4G3zhXRx0E2teN/qHM0JsLbTAZguk8UZxkSAzARni3som/AZ3bQ9joX6+YHWfWLMKl7ykTiFvq5aERIPabxELmf/Ri4cg13kS3BgYXY06/9Z5jKJk/x1WV8IQZu6kBS+8bue28NmMjbarHVGkC6UHCT7iC5y11EAg312+PSIMjAiHVLpKvUm7UFgtHQOXDq3tVXQ8KhkMK8nEB00VK62C8sk0D4Xap6boAA=="; // the studio interior, 48 pixels wide
  function source(path) { return LOCAL && window.LOCAL_TEXTURES ? window.LOCAL_TEXTURES[path] || path : path; }
  function image(path) {
    return new Promise(function (ok, no) {
      var im = new Image(); im.decoding = "async";
      im.onload = function () { (im.decode ? im.decode().catch(function () {}) : Promise.resolve()).then(function () { ok(im); }); };
      im.onerror = function () { no(new Error("Could not load " + path)); };
      im.src = source(path);
    });
  }

  /* ==== the scene ============================================================= */
  function Take(options) {
    var stage = options.stage, track = options.track, canvas = options.canvas, overlay = options.overlay;
    var works = options.works, on = options.on || {};
    var gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 is not available");
    var pen = overlay.getContext("2d");
    var aniso = gl.getExtension("EXT_texture_filter_anisotropic");

    var P = {
      sky: program(gl, VS_FULL, FS_SKY), world: program(gl, VS_WORLD, FS_WORLD), crowd: program(gl, VS_CROWD, FS_CROWD),
      rbg: program(gl, VS_FULL, FS_RBG), rib: program(gl, VS_RIB, FS_RIB)
    };

    /* ---- geometry ---- */
    var verts = [], parts = {};
    function quad(name, a, b, c, d) { parts[name] = verts.length / 3; [a, b, c, a, c, d].forEach(function (p) { verts.push(p[0], p[1], p[2]); }); }
    quad("facade", [-30, 0, 0], [30, 0, 0], [30, ROOF_Y, 0], [-30, ROOF_Y, 0]);
    quad("ground", [-30, 0, 0], [30, 0, 0], [30, 0, -14], [-30, 0, -14]);
    quad("wall", [-ROOM_X, 0, ROOM_Z], [ROOM_X, 0, ROOM_Z], [ROOM_X, ROOM_H, ROOM_Z], [-ROOM_X, ROOM_H, ROOM_Z]);
    quad("floor", [-ROOM_X, 0, 0.02], [ROOM_X, 0, 0.02], [ROOM_X, 0, ROOM_Z], [-ROOM_X, 0, ROOM_Z]);
    quad("ceil", [-ROOM_X, ROOM_H, 0.02], [ROOM_X, ROOM_H, 0.02], [ROOM_X, ROOM_H, ROOM_Z], [-ROOM_X, ROOM_H, ROOM_Z]);
    quad("left", [-ROOM_X, 0, 0.02], [-ROOM_X, 0, ROOM_Z], [-ROOM_X, ROOM_H, ROOM_Z], [-ROOM_X, ROOM_H, 0.02]);
    quad("right", [ROOM_X, 0, 0.02], [ROOM_X, 0, ROOM_Z], [ROOM_X, ROOM_H, ROOM_Z], [ROOM_X, ROOM_H, 0.02]);
    quad("deskTop", [-DESK_X, DESK_Y, DESK_Z], [DESK_X, DESK_Y, DESK_Z], [DESK_X, DESK_Y, ROOM_Z - 0.01], [-DESK_X, DESK_Y, ROOM_Z - 0.01]);
    quad("deskFront", [-DESK_X, 0.01, DESK_Z], [DESK_X, 0.01, DESK_Z], [DESK_X, DESK_Y, DESK_Z], [-DESK_X, DESK_Y, DESK_Z]);
    quad("door", [0, 0, 0.05], [DOOR_W, 0, 0.05], [DOOR_W, DOOR_H, 0.05], [0, DOOR_H, 0.05]);
    var worldVAO = gl.createVertexArray();
    gl.bindVertexArray(worldVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    /* ribbon grid: smooth along the curve, light across the height */
    var GX = 36, GY = 6, grid = [], idx = [];
    for (var y = 0; y <= GY; y++) for (var x = 0; x <= GX; x++) grid.push(x / GX, y / GY);
    for (y = 0; y < GY; y++) for (x = 0; x < GX; x++) { var q = y * (GX + 1) + x; idx.push(q, q + 1, q + GX + 1, q + 1, q + GX + 2, q + GX + 1); }
    var ribVAO = gl.createVertexArray();
    gl.bindVertexArray(ribVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

    /* crowd: one instanced quad */
    var MAXP = 220, inst = new Float32Array(MAXP * 12), instBuf = gl.createBuffer(), crowdVAO = gl.createVertexArray();
    gl.bindVertexArray(crowdVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
    for (var a = 0; a < 3; a++) { gl.enableVertexAttribArray(1 + a); gl.vertexAttribPointer(1 + a, 4, gl.FLOAT, false, 48, a * 16); gl.vertexAttribDivisor(1 + a, 1); }
    gl.bindVertexArray(null);

    /* ---- textures ---- */
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    function texture(img, mip) {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (mip) { gl.generateMipmap(gl.TEXTURE_2D); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
      return t;
    }
    var tex = {}, ready = new Float32Array(COUNT), array = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, array);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 11, gl.RGBA8, 1024, 640, COUNT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    var videoTex = texture(new ImageData(2, 2), false);

    /* The rooftop sign is drawn with the site's own typeface. Red is the letter,
       green its glow, blue its position in the switch-on order. */
    function makeSign() {
      var text = "Hi, I\u2019m Aaron", W = 2048, H = 384, size = 236, pad = 60;
      var face = "800 expanded " + size + "px 'Mona Sans', sans-serif";
      var c = document.createElement("canvas"); c.width = W; c.height = H;
      var g = c.getContext("2d");
      g.font = face;
      var total = g.measureText(text).width, k = Math.min(1, (W - pad * 2) / total);
      size *= k; face = "800 expanded " + size + "px 'Mona Sans', sans-serif"; g.font = face;
      total = g.measureText(text).width;
      var x0 = (W - total) / 2, base = H * 0.76;
      function layer(fn) { var l = document.createElement("canvas"); l.width = W; l.height = H; var m = l.getContext("2d"); m.font = face; fn(m); return m.getImageData(0, 0, W, H).data; }
      var core = layer(function (m) { m.fillStyle = "#fff"; m.fillText(text, x0, base); });
      var glow = layer(function (m) { m.filter = "blur(26px)"; m.fillStyle = "#fff"; m.fillText(text, x0, base); m.filter = "blur(9px)"; m.globalAlpha = 0.7; m.fillText(text, x0, base); });
      var order = layer(function (m) {
        for (var i = 0; i < text.length; i++) {
          var a = x0 + g.measureText(text.slice(0, i)).width, b = x0 + g.measureText(text.slice(0, i + 1)).width;
          m.fillStyle = "rgb(" + Math.round(i / 13 * 255) + ",0,0)";
          m.fillRect(i ? Math.round(a) : 0, 0, (i === text.length - 1 ? W : Math.round(b)) - (i ? Math.round(a) : 0), H);
        }
      });
      var out = new Uint8ClampedArray(W * H * 4);
      for (var i = 0; i < W * H; i++) { out[i * 4] = core[i * 4 + 3]; out[i * 4 + 1] = glow[i * 4 + 3]; out[i * 4 + 2] = order[i * 4]; out[i * 4 + 3] = 255; }
      tex.sign = texture(new ImageData(out, W, H), true);
      tex.signAspect = W / H;
    }

    /* ---- view state ---- */
    var W = 0, H = 0, dpr = 1, aspect = 1, tan = [TW, TH], rtan = [1, 1];
    var pace = 0.016, quality = 1, tuned = 0;
    var target = 0, s = 0, last = 0, clock = 0, crowdTime = 0, raf = 0, visible = true, paused = false, dead = false;
    var mouse = { x: 0, y: 0, sx: 0, sy: 0, px: -1, py: -1, inside: false };
    var cam = [0, 2, -12], shift = [0, 0], loaded = false, started = 0;

    /* ---- crowd ---- */
    var people = [], NEAR_Z = -9.35, FAR_Z = -3.75;
    function rand(seed) { var v = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
    function populate() {
      people = [];
      var rows = aspect < 0.8 ? 13 : 15, n = 0;
      for (var r = 0; r < rows; r++) {
        var t = r / (rows - 1), z = mix(FAR_Z, NEAR_Z, Math.pow(t, 0.92)), dist = z + 12.2;
        var half = tan[0] * dist + 0.95, gap = mix(0.80, 0.98, t), count = Math.max(2, Math.round(half * 2 / gap));
        for (var i = 0; i < count && people.length < MAXP; i++) {
          n++;
          var a = rand(n), b = rand(n + 71.3), c = rand(n + 143.9);
          people.push({
            x: -half + (i + 0.5 + (a - 0.5) * 0.7) * (half * 2 / count), z: z + (b - 0.5) * 0.16, half: half,
            dir: c < 0.42 ? -1 : 1, speed: 0.13 + b * 0.27, cell: Math.floor(rand(n * 3.7 + 9) * 20) % 20, size: 0.93 + a * 0.16,
            phase: c * TAU, blue: rand(n + 401) > 0.72 ? 1 : 0, y: 0.777, sx: 0, sy: 0, r: 0, alpha: 1, focus: 0, want: 0, hop: 0, hover: 0, walk: 1, done: 0
          });
        }
      }
      // neighbours should not be twins
      for (var k = 1; k < people.length; k++) if (people[k].cell === people[k - 1].cell) people[k].cell = (people[k].cell + 7) % 20;
      people.sort(function (p, q) { return q.z - p.z; });
      if (on.populate) on.populate(people);
    }

    function project(x, y, z) {
      var w = z - cam[2];
      return { x: ((x - cam[0]) / tan[0] / w + shift[0] + 1) / 2 * W, y: (1 - ((y - cam[1]) / tan[1] / w + shift[1])) / 2 * H, w: w };
    }

    function moveCrowd(dt) {
      var enter = started ? outExpo(clamp((clock - started) / 1.6, 0, 1)) : 1;
      for (var i = 0; i < people.length; i++) {
        var p = people[i], d = p.z - cam[2];
        p.walk += ((p.want ? 0 : 1) - p.walk) * Math.min(1, dt * 5);
        p.focus += (p.want - p.focus) * Math.min(1, dt * 6);
        p.hop = Math.max(0, p.hop - dt / 0.52);
        p.x += p.dir * p.speed * p.walk * dt;
        if (!p.want) { if (p.x > p.half) { p.x = -p.half; p.done = 0; } else if (p.x < -p.half) { p.x = p.half; p.done = 0; } }
        // people step aside as the camera walks through
        var side = p.x < 0 ? -1 : 1, part = smooth(seg(s, 8, 84)), close = smooth(1 - seg(d, 1.0, 5.2));
        p.wx = p.x + side * (part * (1.05 + close * 1.5) + smooth(seg(s, 60, 112)) * 2.6) * mix(1, 0.62, aspect < 0.8 ? 1 : 0);
        p.alpha = smooth(seg(d, 0.55, 1.35)) * (1 - smooth(seg(s, 104, 140)));
        var gait = Math.sin(crowdTime * (3.4 + p.speed * 5) + p.phase);
        var hop = Math.sin(Math.PI * p.hop) * 0.17 + p.hover * 0.045;
        p.y = 0.777 + Math.abs(gait) * 0.021 * p.walk + hop - (1 - enter) * (0.5 + 0.12 * (i % 5));
        p.rot = gait * 0.014 * p.walk;
        var o = i * 12;
        inst[o] = p.wx; inst[o + 1] = p.y; inst[o + 2] = p.z; inst[o + 3] = p.size;
        inst[o + 4] = p.cell; inst[o + 5] = p.dir; inst[o + 6] = p.rot; inst[o + 7] = 0;
        inst[o + 8] = Math.max(p.focus, p.hover * 0.45); inst[o + 9] = p.alpha;
        inst[o + 10] = Math.exp(-Math.pow(p.wx / 2.1, 2)) * seg(p.z, -7.2, -3.8); inst[o + 11] = p.blue;
      }
    }
    function head(p) {
      var q = project(p.wx === undefined ? p.x : p.wx, p.y + 1.19 * p.size * 0.74, p.z);
      return { x: q.x, y: q.y, r: 0.30 * p.size / tan[1] / q.w * H / 2, w: q.w };
    }

    /* ---- ribbon state ---- */
    var rib = { at: 0, k: 1, vel: 0, d0: 2.5, base: 2.5, side: 0, lift: 0.1, off: [0, 0], tilt: 1, mixes: new Float32Array(COUNT), hover: new Float32Array(COUNT), rects: new Float32Array(COUNT * 4), view: [0, 0, 1], index: 0, hot: -1, wall: 0, px: 0.01 };
    var tint = new Float32Array(COUNT * 3), accent = [0.3, 0.4, 0.5];
    works.forEach(function (w, i) { var n = parseInt(w.accent.slice(1), 16); tint[i * 3] = (n >> 16 & 255) / 255; tint[i * 3 + 1] = (n >> 8 & 255) / 255; tint[i * 3 + 2] = (n & 255) / 255; });

    function ribbonPoint(i, u, v) {
      var an = (i - rib.at - (u - 0.5) * 0.982) * STEP, k = Math.max(rib.k, 0.0008), ka = k * an;
      var px = -(RAD / k) * Math.sin(ka), py = (0.5 - v) * CH - PITCH * an / TAU, pz = (RAD / k) * (1 - Math.cos(ka));
      var tz = TILT_Z * rib.tilt + rib.vel * 0.10, tx = TILT_X * rib.tilt, cz = Math.cos(tz), sz = Math.sin(tz);
      var ax = cz * px - sz * py, ay = sz * px + cz * py;
      pz -= RAD * rib.tilt;
      var cx = Math.cos(tx), sx = Math.sin(tx), by = cx * ay - sx * pz, bz = sx * ay + cx * pz;
      bz += RAD * rib.tilt + rib.d0;
      var m = rib.mixes[i], r = i * 4, R = rib.rects;
      var fx = (R[r] + (u - 0.5) * 2 * R[r + 2]) * rtan[0] * rib.d0, fy = (R[r + 1] + (0.5 - v) * 2 * R[r + 3]) * rtan[1] * rib.d0;
      var X = mix(ax + rib.off[0], fx, m), Y = mix(by + rib.off[1], fy, m), Z = mix(bz, rib.d0, m) - Math.sin(m * Math.PI) * 0.35;
      return { x: (X / rtan[0] / Z + 1) / 2 * W, y: (1 - Y / rtan[1] / Z) / 2 * H, z: Z };
    }
    function pick(x, y) {
      var best = -1, bz = 1e9;
      for (var i = 0; i < COUNT; i++) {
        for (var h = 0; h < 6; h++) {
          var poly = [ribbonPoint(i, h / 6, 0), ribbonPoint(i, (h + 1) / 6, 0), ribbonPoint(i, (h + 1) / 6, 1), ribbonPoint(i, h / 6, 1)], sign = 0, inPoly = true;
          for (var e = 0; e < 4; e++) {
            var A = poly[e], B = poly[(e + 1) % 4], cr = (B.x - A.x) * (y - A.y) - (B.y - A.y) * (x - A.x);
            if (cr !== 0) { if (sign && Math.sign(cr) !== sign) { inPoly = false; break; } sign = Math.sign(cr); }
          }
          var mz = (poly[0].z + poly[2].z) / 2;
          if (inPoly && mz < bz) { bz = mz; best = i; }
        }
      }
      return best;
    }

    /* ---- video on the panel facing the viewer ---- */
    var films = works.map(function (w) { return w.video; }), clips = {}, vid = { i: -1, el: null, mix: 0, fresh: false };
    function clip(i) {
      if (!films[i]) return null;
      if (!clips[i]) {
        var v = document.createElement("video");
        v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.setAttribute("muted", ""); v.src = source(films[i]);
        clips[i] = v;
      }
      return clips[i];
    }
    function keepNear(i) { // the next clip starts loading early; clips further away are let go
      Object.keys(clips).forEach(function (k) { if (Math.abs(k - i) > 2) { clips[k].removeAttribute("src"); clips[k].load(); delete clips[k]; } });
      if (i + 1 < COUNT) clip(i + 1);
    }
    // Some browsers accept a video frame and hand over a black one. Check until one is seen, and keep the still pictures if none is.
    var proven = false, blanks = 0, probe = null;
    function arrived(w, h) {
      if (proven) return true;
      if (!probe) probe = gl.createFramebuffer();
      var px = new Uint8Array(h * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, probe); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, videoTex, 0);
      gl.readPixels(w >> 1, 0, 1, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (var k = 0; k < px.length; k += 4) if (px[k] + px[k + 1] + px[k + 2] > 24) { proven = true; gl.deleteFramebuffer(probe); return true; }
      if (++blanks > 40) films.fill(null);
      return false;
    }
    function runVideo(i, dt) {
      var want = i >= 0 && films[i] && rib.wall < 0.02 && !paused ? i : -1;
      if (want !== vid.i) {
        vid.mix = Math.max(0, vid.mix - dt * 7);
        if (vid.mix === 0) {
          if (vid.el) vid.el.pause();
          vid.i = want; vid.el = want >= 0 ? clip(want) : null; vid.fresh = false;
          if (vid.el) { vid.el.currentTime = 0; var pr = vid.el.play(); if (pr) pr.catch(function () {}); keepNear(want); }
        }
      }
      if (vid.el && vid.el.readyState >= 3 && !vid.el.paused) {
        try {
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, videoTex);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid.el);
          vid.fresh = arrived(vid.el.videoWidth, vid.el.videoHeight);
        } catch (err) { films[vid.i] = null; vid.el = null; }
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      }
      if (want === vid.i && vid.fresh) vid.mix = Math.min(1, vid.mix + dt * 3.2);
    }

    /* ==== drawing ============================================================= */
    function use(pr) { gl.useProgram(pr.p); return pr.u; }
    function full(u) { gl.bindVertexArray(worldVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); return u; }

    function drawRibbon(clipRect) {
      gl.enable(gl.SCISSOR_TEST); gl.scissor(clipRect[0], clipRect[1], clipRect[2], clipRect[3]);
      gl.disable(gl.DEPTH_TEST);
      var u = use(P.rbg);
      gl.uniform4f(u.uView, rib.view[0], rib.view[1], rib.view[2], 1); gl.uniform3fv(u.uAccent, accent);
      gl.uniform1f(u.uAspect, aspect); gl.uniform1f(u.uTime, clock); gl.uniform1f(u.uWall, rib.wall); gl.uniform1f(u.uAt, rib.at);
      full();
      u = use(P.rib);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u.uAt, rib.at); gl.uniform1f(u.uK, rib.k); gl.uniform1f(u.uVel, rib.vel); gl.uniform1f(u.uTime, clock);
      gl.uniform1f(u.uD0, rib.d0); gl.uniform1f(u.uTilt, rib.tilt); gl.uniform2fv(u.uTan, rtan); gl.uniform2fv(u.uOff, rib.off);
      gl.uniform4f(u.uView, rib.view[0], rib.view[1], rib.view[2], 1);
      gl.uniform4fv(u.uRect, rib.rects); gl.uniform1fv(u.uMix, rib.mixes); gl.uniform1fv(u.uHover, rib.hover);
      gl.uniform1fv(u.uReady, ready); gl.uniform3fv(u.uTint, tint); gl.uniform1f(u.uRadius, rib.px * rib.d0);
      gl.uniform1i(u.uVid, vid.i); gl.uniform1f(u.uVidMix, smooth(vid.mix));
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, videoTex); gl.uniform1i(u.uVideo, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, array); gl.uniform1i(u.uWorks, 1);
      gl.bindVertexArray(ribVAO);
      gl.drawElementsInstanced(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0, COUNT);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST);
    }

    var pulse = 0;
    function render() {
      var night = smooth(seg(s, 20, 118)), door = smooth(seg(s, T.doors[0], T.doors[1]));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // where the monitor is on screen, and how large the ribbon scene sits inside it
      var dw = Math.max(ROOM_Z - cam[2], 0.05);
      var mx = (0 - cam[0]) / tan[0] / dw + shift[0], my = (ROOM_EYE - cam[1]) / tan[1] / dw + shift[1];
      var rx = MON_X / tan[0] / dw, ry = MON_Y / tan[1] / dw, inside = s >= T.desk[1];
      var scale = inside ? 1 : Math.min(1, Math.max(rx, ry)), settle = inside ? 0 : 1 - smooth(seg(scale, 0.7, 1));
      rib.view = [mx * settle, my * settle, scale];
      var cw = canvas.width, ch = canvas.height, x0 = 0, y0 = 0, x1 = cw, y1 = ch;
      if (!inside) {
        x0 = clamp(Math.floor((mx - rx + 1) / 2 * cw) - 1, 0, cw); x1 = clamp(Math.ceil((mx + rx + 1) / 2 * cw) + 1, 0, cw);
        y0 = clamp(Math.floor((my - ry + 1) / 2 * ch) - 1, 0, ch); y1 = clamp(Math.ceil((my + ry + 1) / 2 * ch) + 1, 0, ch);
      }
      if (inside) { drawRibbon([0, 0, cw, ch]); return; }

      var u = use(P.sky);
      gl.disable(gl.DEPTH_TEST);
      gl.uniform2fv(u.uTan, tan); gl.uniform2fv(u.uShift, shift); gl.uniform1f(u.uNight, night); gl.uniform1f(u.uTime, clock);
      full();
      if (x1 > x0 && y1 > y0) drawRibbon([x0, y0, x1 - x0, y1 - y0]);

      u = use(P.world);
      gl.bindVertexArray(worldVAO);
      gl.uniform3fv(u.uCam, cam); gl.uniform2fv(u.uTan, tan); gl.uniform2fv(u.uShift, shift);
      gl.uniform1f(u.uNight, night); gl.uniform1f(u.uDoor, door); gl.uniform1f(u.uTime, clock); gl.uniform1f(u.uPulse, pulse);
      gl.uniform1f(u.uHaze, seg(-cam[2], 7.4, 12.2)); gl.uniform1i(u.uTex, 0); gl.uniform3f(u.uMove, 0, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      function part(name) { gl.drawArrays(gl.TRIANGLES, parts[name], 6); }

      // the room, only where the doorway shows it
      gl.bindTexture(gl.TEXTURE_2D, tex.interior); gl.uniform1i(u.uMode, 2);
      if (cam[2] < -0.05) {
        var a = project(-0.90, 0, 0), b = project(0.90, 2.64, 0);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.max(0, Math.floor(a.x * dpr)), Math.max(0, Math.floor((H - a.y) * dpr)), Math.max(0, Math.ceil((b.x - a.x) * dpr)), Math.max(0, Math.ceil((a.y - b.y) * dpr)));
      }
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      ["wall", "floor", "ceil", "left", "right", "deskTop", "deskFront"].forEach(part);
      gl.disable(gl.DEPTH_TEST);

      if (cam[2] < 0) {
        gl.bindTexture(gl.TEXTURE_2D, tex.door); gl.uniform1i(u.uMode, 3);
        var slide = door * 0.885;
        gl.uniform1f(u.uFlip, 0); gl.uniform3f(u.uMove, -DOOR_W - slide, 0, 0); part("door");
        gl.uniform1f(u.uFlip, 1); gl.uniform3f(u.uMove, slide, 0, 0); part("door");
        gl.disable(gl.SCISSOR_TEST);
        var signIn = smooth(seg(s, 34, 60));
        if (signIn > 0 && tex.sign) {
          var sw = Math.min(8.6, 2 * tan[0] * 8.6 * 0.94), sh = sw / tex.signAspect;
          gl.bindTexture(gl.TEXTURE_2D, tex.sign); gl.uniform1i(u.uMode, 4); gl.uniform1f(u.uAlpha, signIn);
          gl.uniform1f(u.uLit, seg(s, T.sign[0], T.sign[1])); gl.uniform1f(u.uSignW, sw);
          // the quad is one metre tall in the buffer, so scale through the camera instead of a matrix
          drawSign(u, sw, sh);
        }
        gl.bindTexture(gl.TEXTURE_2D, tex.facade);
        gl.uniform3f(u.uMove, 0, 0, 0);
        gl.uniform1i(u.uMode, 1); part("ground");
        gl.uniform1i(u.uMode, 0); part("facade");
      }
      gl.disable(gl.SCISSOR_TEST);

      if (s < 142 && people.length) {
        u = use(P.crowd);
        gl.uniform3fv(u.uCam, cam); gl.uniform2fv(u.uTan, tan); gl.uniform2fv(u.uShift, shift);
        gl.uniform1f(u.uNight, night); gl.uniform1f(u.uFar, 9.2); gl.uniform1i(u.uTex, 0);
        gl.bindTexture(gl.TEXTURE_2D, tex.crowd);
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, people.length * 12);
        gl.bindVertexArray(crowdVAO); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, people.length);
      }
      gl.bindVertexArray(null);
    }

    /* the sign has its own size, so it gets a tiny dynamic quad */
    var signVAO = gl.createVertexArray(), signBuf = gl.createBuffer();
    gl.bindVertexArray(signVAO); gl.bindBuffer(gl.ARRAY_BUFFER, signBuf); gl.bufferData(gl.ARRAY_BUFFER, 72, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    function drawSign(u, sw, sh) {
      // baseline tucked just behind the parapet; vW.y is remapped to 0..1 by the shader through uMove
      var z = 0.22, hide = z * (ROOF_Y - cam[1]) / Math.max(-cam[2], 3), y0 = ROOF_Y - sh * 0.232 + hide, x = sw / 2;
      gl.bindVertexArray(signVAO); gl.bindBuffer(gl.ARRAY_BUFFER, signBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([-x, 0, z, x, 0, z, x, 1, z, -x, 0, z, x, 1, z, -x, 1, z]));
      // scale y by shrinking the view: draw with a camera whose vertical axis is stretched by 1 / sh
      gl.uniform2f(u.uTan, tan[0], tan[1] / sh);
      gl.uniform3f(u.uCam, cam[0], (cam[1] - y0) / sh, cam[2]);
      gl.uniform3f(u.uMove, 0, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.uniform2fv(u.uTan, tan); gl.uniform3fv(u.uCam, cam);
      gl.bindVertexArray(worldVAO);
    }

    /* ==== per-frame update ==================================================== */
    var prevAt = 0;
    function update(dt) {
      mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3.2); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3.2);
      var free = 1 - smooth(seg(s, 250, 292));
      cam[2] = camZ(s);
      cam[1] = camY(s) + mouse.sy * -0.05 * free;
      var stride = seg(s, 0, 30) * (1 - seg(s, 210, 240));
      cam[1] += Math.sin(cam[2] * 4.4) * 0.012 * stride;
      cam[0] = mouse.sx * mix(0.34, 0.10, seg(s, 60, 230)) * free;
      var focus = s < 120 ? 0.6 - cam[2] : ROOM_Z - cam[2];
      shift[0] = cam[0] / tan[0] / Math.max(focus, 1) * 0.86;
      var wide = clamp((aspect - 1.5) / 1, 0, 1);
      var heroShift = aspect < 0.8 ? -0.30 : mix(-0.20, -0.27, wide), signShift = aspect < 0.8 ? -0.10 : mix(-0.10, -0.30, wide);
      shift[1] = mix(mix(heroShift, signShift, smooth(seg(s, 0, 92))), 0, smooth(seg(s, 128, 206)));

      if (s < 150) moveCrowd(paused ? 0 : dt);
      pulse = Math.max(0, pulse - dt * 1.4);

      // ribbon
      var raw = clamp((s - T.browse[0]) / PER, 0, COUNT - 1), base = Math.floor(raw), f = raw - base;
      var at = base + smoother(seg(f, 0.12, 0.88));
      var arrive = smooth(seg(s, T.desk[0] - 40, T.browse[0]));
      at += (1 - arrive) * 4.6 + Math.sin(clock * 0.4) * 0.8 * (1 - arrive);
      var v = dt > 0 ? (at - prevAt) / dt : 0; prevAt = at;
      if (s < T.browse[0] - 4) v = 0;
      rib.vel += (clamp(v * 0.16, -1, 1) - rib.vel) * Math.min(1, dt * 7);
      var open = smoother(seg(s, T.unroll[0], T.unroll[1])), settle = smooth(seg(s, T.desk[1] - 14, T.browse[0]));
      rib.at = mix(at, (COUNT - 1) / 2, open);
      rib.d0 = mix(rib.base, Math.max(rib.base, Math.min(COUNT * CW / (1.8 * rtan[0]), 15)), smooth(seg(s, T.unroll[0], T.unroll[1] - 4)));
      rib.off = [rib.side * settle * (1 - open), mix(0.02, rib.lift, settle) * (1 - open)];
      rib.k = 1 - open;
      rib.tilt = 1 - smoother(seg(s, T.unroll[0], T.unroll[1] + 6));
      rib.wall = smooth(seg(s, T.deal[0] + 6, T.deal[1] - 4));
      for (var i = 0; i < COUNT; i++) {
        var lag = (COUNT - 1 - i) * 2.1;
        rib.mixes[i] = smoother(seg(s, T.deal[0] + lag, T.deal[0] + lag + (T.deal[1] - T.deal[0] - 2.1 * (COUNT - 1))));
        rib.hover[i] += ((rib.hot === i ? 1 : 0) - rib.hover[i]) * Math.min(1, dt * 9);
      }
      var index = s < T.browse[0] ? 0 : clamp(Math.round(at), 0, COUNT - 1);
      for (i = 0; i < 3; i++) accent[i] += (tint[index * 3 + i] - accent[i]) * Math.min(1, dt * 3);
      runVideo(s > T.desk[0] ? index : s > 150 ? 0 : -1, dt);
      if (index !== rib.index) { rib.index = index; if (on.index) on.index(index); }

      // what the pointer is over
      rib.hot = -1;
      if (mouse.inside && s > T.browse[0] - 6 && s < T.unroll[0]) rib.hot = pick(mouse.px, mouse.py);
      for (i = 0; i < people.length; i++) people[i].hover = Math.max(0, people[i].hover - dt * 5);
      var hovered = mouse.inside && s < 40 ? personAt(mouse.px, mouse.py) : null;
      if (hovered) hovered.hover = Math.min(1, hovered.hover + dt * 14);
      stage.dataset.cursor = hovered ? "person" : rib.hot >= 0 ? "panel" : "";
    }

    function personAt(x, y) {
      var best = null;
      for (var i = people.length - 1; i >= 0; i--) {
        var p = people[i];
        if (p.alpha < 0.6) continue;
        var h = head(p);
        if (Math.abs(x - h.x) < h.r * 1.05 && y > h.y - h.r * 1.25 && y < h.y + h.r * 2.1) { best = p; break; }
      }
      return best;
    }

    function tick(ms) {
      raf = 0;
      if (dead || !visible) return;
      var real = last ? (ms - last) / 1000 : 0.016, dt = Math.min(0.05, real);
      // slower graphics card: draw fewer pixels rather than fewer frames
      if (real < 0.2) pace += (real - pace) * 0.04;
      if (pace > 0.026 && quality > 0.5 && clock - tuned > 1.2) { quality *= 0.8; tuned = clock; pace = 0.016; measure(); }
      last = ms;
      clock += dt; if (!paused) crowdTime += dt;
      var gap = target - s;
      s = Math.abs(gap) > 260 ? target : Math.abs(gap) < 0.004 ? target : s + gap * (1 - Math.exp(-dt / 0.105));
      update(dt); render();
      if (s < 150) { pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.clearRect(0, 0, W, H); }
      if (on.frame) on.frame({ s: s, dt: paused ? 0 : dt, time: crowdTime, pen: pen, W: W, H: H });
      raf = requestAnimationFrame(tick);
    }
    function wake() { if (!raf && visible && loaded && !dead && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }

    /* ==== layout and input ==================================================== */
    var vh = 1;
    function measure() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      var old = aspect, first = !people.length;
      W = w; H = h; aspect = w / h; vh = h / 100;
      dpr = Math.min(window.devicePixelRatio || 1, w * h > 1.6e6 ? 1.5 : 2) * quality;
      var cw = Math.round(w * dpr), ch = Math.round(h * dpr), resized = canvas.width !== cw || canvas.height !== ch;
      if (resized) { canvas.width = overlay.width = cw; canvas.height = overlay.height = ch; }
      if (aspect > 16 / 9) tan = [TW, TW / aspect]; else tan = [TH * aspect, TH];
      rtan = [TH * aspect, TH];
      rib.base = Math.max(2.42, CW / (0.94 * 2 * rtan[0]));
      rib.side = aspect < 0.8 ? 0 : 0.40 * clamp(aspect - 1, 0, 1.1); rib.lift = aspect < 0.8 ? 0.30 : 0.15;
      if (first || Math.abs(old - aspect) > 0.04) populate();
      onScroll();
      if (options.rects) {
        var r = options.rects(), box = r.rects;
        for (var i = 0; i < COUNT; i++) {
          rib.rects[i * 4] = (box[i].x + box[i].w / 2) / W * 2 - 1; rib.rects[i * 4 + 1] = 1 - (box[i].y + box[i].h / 2) / H * 2;
          rib.rects[i * 4 + 2] = box[i].w / W; rib.rects[i * 4 + 3] = box[i].h / H;
        }
        rib.px = r.radius / H * 2 * rtan[1];
      }
      if (resized && loaded && !dead) render(); // a resized canvas is blank until it is drawn again
    }
    function onScroll() { target = clamp(-track.getBoundingClientRect().top / vh, 0, T.end); wake(); }

    function local(e) { var b = stage.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
    var drag = null;
    stage.addEventListener("pointermove", function (e) {
      var l = local(e);
      if (e.pointerType !== "touch") { mouse.x = l.x / W * 2 - 1; mouse.y = l.y / H * 2 - 1; mouse.px = l.x; mouse.py = l.y; mouse.inside = e.target === canvas; }
      if (drag && drag.id === e.pointerId) {
        var dx = l.x - drag.x; drag.moved = Math.max(drag.moved, Math.abs(l.x - drag.sx));
        if (drag.moved > 6 && s > T.browse[0] - 10 && s < T.unroll[0] + 4) { window.scrollBy({ top: dx / (W * (aspect < 0.8 ? 0.62 : 0.24)) * PER * vh, behavior: "instant" }); }
        drag.x = l.x;
      }
    }, { passive: true });
    stage.addEventListener("pointerleave", function () { mouse.inside = false; mouse.x = 0; mouse.y = 0; drag = null; });
    canvas.addEventListener("pointerdown", function (e) { var l = local(e); drag = { id: e.pointerId, x: l.x, sx: l.x, sy: l.y, moved: 0 }; });
    window.addEventListener("pointerup", function (e) {
      if (!drag || drag.id !== e.pointerId) return;
      var l = local(e), d = drag; drag = null;
      if (d.moved > 6 || Math.abs(l.y - d.sy) > 10) return;
      if (s < 40) { var p = personAt(l.x, l.y); if (p && on.person) on.person(p); }
      else if (s > T.browse[0] - 6 && s < T.unroll[0]) { var i = pick(l.x, l.y); if (i >= 0 && on.panel) on.panel(i, i === rib.index); }
    });
    window.addEventListener("pointercancel", function () { drag = null; });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", wake);
    new ResizeObserver(measure).observe(stage);
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (!visible && vid.el) vid.el.pause(); else if (vid.el && !paused) vid.el.play().catch(function () {}); wake(); }, { rootMargin: "80px" }).observe(stage);
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); dead = true; if (on.lost) on.lost(); });

    /* ==== loading ============================================================= */
    var fontReady = document.fonts && document.fonts.load ? document.fonts.load("800 expanded 100px 'Mona Sans'", "Hi, I\u2019m Aaron").catch(function () {}) : Promise.resolve();
    // The first frame needs only the building and the crowd. The room behind the door starts as a
    // tiny blur, and the websites follow once people are already moving.
    var folder = !LOCAL && stage.clientWidth <= 640 ? "assets/scene/phone/" : "assets/scene/";
    var waiting = works.map(function (w, i) { return i; }), busy = 0;
    function loadWork(i) {
      waiting.splice(waiting.indexOf(i), 1); busy++;
      return image(works[i].image).then(function (im) {
        if (dead) return;
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, array);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 1024, 640, 1, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
        ready[i] = 1;
      }).catch(function () {}).then(function () { busy--; });
    }
    function loadWorks() { // nearest to the visitor first, two at a time until they get close
      if (dead) return;
      while (waiting.length && busy < (s > T.doors[1] ? 6 : 2)) {
        loadWork(waiting.reduce(function (a, b) { return Math.abs(b - rib.index) < Math.abs(a - rib.index) ? b : a; })).then(loadWorks);
      }
      if (!waiting.length && !busy && on.works) on.works();
    }
    this.ready = Promise.all([image(folder + "crowd.webp"), image(folder + "facade.webp"), image("assets/scene/door.webp"), image(GLIMPSE), fontReady]).then(function (r) {
      tex.crowd = texture(r[0], true); tex.facade = texture(r[1], true); tex.door = texture(r[2], true); tex.interior = texture(r[3], true);
      makeSign();
      measure(); s = target; loaded = true; started = clock || 0.0001;
      if (on.held && on.held()) clock = crowdTime = 3; // a still of this crowd is already showing: carry on from it
      wake();
    });
    this.room = this.ready.then(function () { return image(folder + "interior.webp"); }).then(function (im) {
      if (dead) return;
      gl.deleteTexture(tex.interior); tex.interior = texture(im, true);
    }).catch(function () {}).then(function () { return loadWork(0); });
    if (options.rects) this.room.then(loadWorks);

    /* ==== what the page can ask for =========================================== */
    this.T = T;
    this.people = function () { return people; };
    this.head = head;
    this.project = project;
    this.door = function () { var p = project(0, 2.72, 0); return p; };
    this.pulse = function () { pulse = 1; };
    this.pause = function (v) { paused = v; if (vid.el) { if (v) vid.el.pause(); else vid.el.play().catch(function () {}); } };
    this.position = function () { return s; };
    this.index = function () { return rib.index; };
    this.hot = function () { return rib.hot; };
    this.scrollFor = function (value) { return window.scrollY + track.getBoundingClientRect().top + value * vh; };
    this.scrollForPanel = function (i) { return this.scrollFor(T.browse[0] + i * PER); };
    this.measure = measure;
    this.still = function (value) { // one finished frame, for reduced motion
      target = s = value; crowdTime = 3; clock = 3; started = 0; update(0.016); update(0.016); render();
      return new Promise(function (ok) { canvas.toBlob(function (b) { ok(b ? URL.createObjectURL(b) : ""); }, "image/webp", 0.9); });
    };
    this.stop = function () { dead = true; if (raf) cancelAnimationFrame(raf); };
  }

  window.Take = Take;
})();
