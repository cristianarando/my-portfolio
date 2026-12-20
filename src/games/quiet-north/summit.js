import { QN } from "./world.js";
import * as QNOptics from "./optics.js";
import * as QNTiming from "./timeline.js";

// The Quiet North · 25–28. Metric, camera-independent landscape and rigid break-up.
// +Y north, +Z up. Every point on the initial surface has one owner and every
// cut shares its resting boundary with its neighbour. All animation is seekable.
const Summit04 = (() => {
  const { abs, PI, sin, cos, min, max, pow, hypot, floor, exp } = Math;
  const mix = (a, b, u) => a + (b - a) * u;
  const smooth = (a, b, t) => {
    const u = min(1, max(0, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const common = `
    uniform highp sampler2D field;
    uniform float tm, age, storm;
    uniform vec3 pole;
    float ns(vec2 p){return textureLod(field,(p+.5)/256.,0.).x;}
    float fb(vec2 p){vec2 q=mat2(1.65,1.27,-1.27,1.65)*p;return ns(p)*.51+.28*ns(q)+.14*ns(4.37*p)+.07*ns(4.27*q);}
    vec3 veil(vec3 n){
      float u=atan(n.x,n.y);
      float wind=sin(tm*.08)*.06;
      float x=sin(u*2.0+.51)*.66+.3*sin(u*5.+1.2);
      float swell=sin(u*5.+tm*.07)*.044+cos(u*11.-tm*.056)*.036;
      float arc=.263+.081*sin(u*3.0-1.59)+.042*x+swell*.56+wind*.37;
      float z=n.z-arc;
      vec2 uv=n.xy*1.31+vec2(.023*tm,.19*n.z);
      float wisps=ns(uv*223.)*.12+ns(uv*86.)*.38+ns(uv*43.)*.25+.25*ns(uv*14.);
      float wave=z+.029*(fb(uv*21.)-.5);
      float tail=exp(-max(wave,0.)*18.)*smoothstep(-.016,.024,wave);
      float second=z-.18+.084*cos(7.*u+.73)+.041*sin(12.*u+wind*4.);
      float veil2=exp(-max(second,0.)*16.)*smoothstep(-.018,.035,second);
      float fog=exp(-abs(z-.05)*7.);
      float strength=(.12+2.25*wisps*wisps)*(.65+.39*sin(7.*u+tm*.12+.51));
      vec3 base=mix(vec3(.026,.66,.273),vec3(.025,.145,.243),smoothstep(-.01,.125,z));
      vec3 light=base*tail+vec3(.036,.33,.21)*veil2+vec3(.008,.043,.062)*fog;
      return light*strength*smoothstep(-.14,.039,n.z)*(1.-smoothstep(.47,.86,n.z));
    }
  `;
  const skycode = `
    uniform sampler2D stars,moonMap;
    uniform float sizeR, veilMix, moonStrength;
    uniform vec3 marker;
    uniform vec2 train[19];
    varying vec3 ray;
    const float PI=3.14159265;
    // Positions are perspective projections on a tangent frame at the lunar
    // direction. The stream stays attached to the moon through free look.
    vec3 iceTail(vec2 p){
      float mass=0.,silk=0.,width=.00124;
      vec2 delta=p-train[0];
      float head=length(delta);
      if(head>.51)return vec3(0.);
      for(int i=0;i<18;i++){
        vec2 a=train[i],b=train[i+1],path=b-a;
        vec2 r=p-a;
        float k=clamp(dot(path,r)/max(dot(path,path),.0000001),0.,1.);
        float f=(float(i)+k)/18.;
        float d=length(r-path*k);
        float w=width+.0066*f;
        float plume=pow(1.-f,1.43);
        if(dot(a,a)>.0003){
          mass=max(mass,exp(-1.36*d/w)*plume);
          silk=max(silk,exp(-.43*d/w)*plume);
        }
      }
      float heat=fb(p*vec2(56.,560.)-vec2(age*62.,age*4.));
      vec3 c=vec3(.22,.54,1.12)*silk*(.27+heat*.81)+vec3(.84,1.24,1.63)*mass*1.54;
      c+=vec3(.36,.66,1.)*.79*exp(-head*76.)+vec3(3.86,3.31,2.69)*exp(-head*head*61000.);
      return c*smoothstep(2.61,3.08,age)*(1.-smoothstep(5.1,5.54,age));
    }
    // A narrow caustic with two speeds of plasma. It occludes the original
    // disc in its own position. The lens deflects the stars behind it.
    vec3 corona(vec2 p,float r,float radius){
      float turn=atan(p.y,p.x);
      float dr=max(r-radius,0.);
      float line=max(.00061,.029*radius);
      vec2 spiral=vec2(cos(turn+age*.91),sin(turn+age*.91));
      float pattern=.29+.95*fb(spiral*vec2(7.,12.)+vec2(dr*428.,age*.72));
      float beam=.54+.47*cos(turn-.43);
      float radial=exp(-dr/(.008+radius*.38));
      float tide=exp(-pow(abs(age-5.19)*3.67,2.));
      vec3 hot=mix(vec3(.235,.46,.84),vec3(1.,.49,.19),smoothstep(3.89,5.17,age));
      vec3 c=hot*pattern*(.15+.7*beam+.86*tide)*(exp(-dr/line)*2.1+radial*.347);
      c+=vec3(.95,.86,.69)*exp(-dr/(.41*line))*(.8+.4*pattern+1.26*tide);
      c+=hot*tide*exp(-abs(dr-.062*smoothstep(5.09,5.59,age))/.006)*.55;
      return c*smoothstep(.005,.022,radius)*(1.-smoothstep(10.1,13.7,age));
    }
    void main(){
      vec3 D=normalize(ray);
      vec4 q=qnSkyRay(D,pole,sizeR);
      vec3 n=q.xyz;
      float u=atan(n.x,n.y);
      float v=asin(clamp(n.z,-.99999,.99999));
      vec2 uv=vec2(u*.15915494,v*.31830989)+.5;
      float stretch=max(length(dFdx(n)),length(dFdy(n)));
      float lod=clamp(log2(max(.5,stretch*416.)),0.,4.);
      vec3 f=textureLod(stars,uv,lod).r*vec3(.97,.94,1.);
      float haze=fb(n.xy*4.+n.z*7.);
      float gal=dot(n,normalize(vec3(.57,.11,.81)))-.32+.17*(fb(n.xy*36.+n.z*23.)-.5);
      float stardust=exp(-abs(gal)*11.)*haze*haze;
      float rim=exp(-abs(n.z+.035)*5.);
      vec3 c=vec3(.002,.006,.019)+vec3(.034,.056,.084)*rim;
      c+=vec3(.078,.14,.235)*stardust*(.14+2.*fb(n.xy*96.+n.z*71.));
      c+=f*(.046+stardust*.85+f.r*1.33);
      c+=veil(n);
      // Keep the photographic lunar disc independent of the gravitational
      // remapping until the shadow has overtaken its entire limb.
      float moon=distance(D,marker);
      float lunarMask=1.-smoothstep(.017,.043,moon);
      vec2 moonUV=vec2(.5+atan(D.x,D.y)*.15915494,(.11+asin(clamp(D.z,-1.,1.)))/1.62);
      vec3 silver=textureLod(moonMap,moonUV,0.).rgb;
      float pale=moonStrength*(1.-smoothstep(.83,1.93,age));
      c=mix(c,silver*.68,lunarMask*pale);
      c+=vec3(.063,.091,.114)*exp(-moon*21.)*pale;
      c=mix(c,vec3(.034,.057,.084),storm*.51);
      float toward=dot(D,pole);
      if(age>.01&&toward>.2){
        vec3 east=normalize(vec3(pole.y,-pole.x,.00001));
        vec3 up=cross(east,pole);
        vec2 plane=vec2(dot(D,east),dot(D,up))/toward;
        float r=acos(min(1.,toward));
        if(r<sizeR*3.9+.163)c+=corona(plane,r,sizeR);
        if(age>2.6&&age<5.55)c+=iceTail(plane);
      }
      c*=q.w*(1.-smoothstep(10.,14.,age)*.60);
      gl_FragColor=vec4(c,veilMix);
    }
  `;
  // Same world-space sastrugi and shoe impressions on both sides of
  // the contact line. Both materials sample the same moving footprint map.
  const snowpack = `
    vec3 crestSnow(vec3 p,vec3 n){
      vec2 q=p.xy;
      float light=.42+.35*max(0.,dot(n,normalize(vec3(-.48,.62,.69))))+.23*n.z;
      float drift=textureLod(windMap,q*vec2(.011,.023),0.).r;
      float grain=textureLod(windMap,q*vec2(.078,.211)+.013*drift,0.).r;
      float spark=textureLod(windMap,q*.691,0.).r;
      vec3 base=vec3(.109,.188,.287)*light*light*(.62+.43*drift+.21*grain+.12*spark);
      vec3 snowgrain=texture2D(powder,mat2(.45,.13,-.13,.45)*q).rgb;
      base*=.728+.37*snowgrain.b+.18*snowgrain.r;
      vec2 uv=(q-trackBase)/vec2(10.,17.);
      if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
        vec4 printData=textureLod(tracks,uv,0.);
        base*=1.-.76*printData.r;
        base+=printData.b*printData.r*vec3(.053,.081,.11);
      }
      return base;
    }
  `;
  const surface = `
    uniform sampler2D windMap,tracks,powder,slate;
    uniform vec2 trackBase;
    uniform vec3 beams[2],directions[2];
    uniform float light04;
    ${snowpack}
    uniform vec3 attractor;uniform float radiusWorld;
    varying vec3 wp,nn,coord;
    varying float k, shade;
    void main(){
      if(cameraPosition.y<320.&&age<0.){
        float coverage=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(coverage>smoothstep(265.,320.,cameraPosition.y))discard;
      }
      vec3 v=normalize(cameraPosition-wp), N=normalize(nn);
      float d=distance(wp,cameraPosition);
      if(age>5. && distance(wp,attractor)<radiusWorld)discard;
      vec2 p=coord.xy+coord.z*vec2(.89,.52);
      float fleck=fb(p*2.4);
      float g=ns(p*57.);
      float a=fb(p*vec2(.54,1.81)+fleck*.83);
      vec3 sun=normalize(vec3(-.48,.62,.69));
      float lam=max(.0,dot(N,sun));
      float sky=.5+.5*N.z;
      float occ=clamp(.48+shade*.54,.18,1.);
      float key=.14+.42*lam+.29*sky+.28*max(.0,dot(N,vec3(.73,-.39,.37)));
      vec3 snow=vec3(.131,.216,.32)*key*key*(.60+.56*fleck+.21*g);
      vec3 rock=vec3(.022,.037,.057)*key*key*(.51+a+.36*g);
      vec3 color;
      if(k<1.5){
        vec3 detail=texture2D(slate,vec2(coord.x*.73+coord.y*.61,coord.z)*.21).rgb;
        rock*=.48+.85*detail.b+.24*detail.g;
        snow*=.8+.35*detail.g;
        float coal=fb(coord.xy*.6+coord.z*vec2(.74,2.5)+a);
        float snowLine=clamp(N.z*1.12+.24*fleck+.46*a+.18*coal,0.,2.);
        float white=smoothstep(.90,1.39,snowLine);
        color=mix(rock,snow,white)*occ;
        color*=.66+.72*coal;
        if(k>0.5){
          // The exposed bedrock takes skylight even on the shadowed side.
          // 'shade' is the interpolated distance to the broken top edge in metres.
          vec2 cut=vec2(.742*coord.x+.61*coord.y,coord.z);
          float warp=fb(cut*.58+fleck*.071)+.48*fb((coord.xy+coord.z*.31)*.22);
          float seam=cut.y*.94+warp*1.43-.252*cut.x;
          float macro=fb(vec2(cut.x*.17+warp,seam*.48));
          float strata=fb(vec2(cut.x*.91+warp,seam*4.6)+.19*g);
          float ledge=smoothstep(.46,.75,macro*.61+strata*.39);
          float vein=1.-smoothstep(.0,.10,abs(fract(seam*.59+.19*strata)-.48));
          float band=pow(max(.0,sin(11.*seam+5.6*macro)),8.);
          float fracture=smoothstep(.08,.3,abs(fract(cut.x*.25+warp*.49+fleck*.13)-.5)+strata*.21);
          float shingle=(.61+.57*fleck+.26*g+band*.35)*(.39+.93*strata+.21*vein);
          vec3 granite=mix(vec3(.019,.033,.057),vec3(.111,.147,.189),ledge);
          granite*=.57+.92*texture2D(slate,cut*.32).b;
          granite*=shingle*(.48+.83*key+.21*abs(N.x))*(.26+.74*fracture);
          float lip=(1.-smoothstep(.03,.62+fleck*.89,shade))*(.31+.69*a);
          float rime=.72*lip+.25*vein*ledge+.35*band*ledge*fracture;
          float dust=fb(coord.xy*vec2(5.1,8.62)+coord.z*vec2(8.3,2.1));
          color=(granite+vec3(.138,.22,.307)*rime)*(.48+.76*dust+.31*g);
          color+=vec3(.027,.055,.087)*pow(max(0.,1.-abs(dot(N,v))),4.);
        }
      }else if(k<3.5){
        vec3 r=reflect(-v,normalize(N+vec3(.09*(a-.5),.08*(fleck-.5),.001)));
        float fres=pow(max(0.,1.-abs(dot(v,N))),2.);
        vec2 glass=vec2(coord.x+coord.z*.38,coord.y+coord.z*2.67);
        vec2 ice=glass+vec2(a,fb(.33*glass))*.71;
        float veins=fb(vec2(.68*ice.x+.21*ice.y,ice.y*.31));
        float frost=fb(vec2(ice.x*.13-.08*ice.y,ice.y*.73));
        vec2 cells=ice*.29;
        vec2 id=floor(cells),fr=fract(cells);
        float m1=4.,m2=4.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec2 offset=vec2(i,j),seed=id+offset;
          vec2 edge=fr-offset-vec2(ns(seed),ns(seed+vec2(57.,11.)));
          float q=dot(edge,edge);
          m2=min(m2,max(q,m1));
          m1=min(m1,q);
        }
        float crack=sqrt(m2)-sqrt(m1);
        float split=1.-smoothstep(.004,.017+min(.041,.74*fwidth(crack)),crack);
        float crust=smoothstep(.49,.69,.49*frost+.28*fleck+.23*a);
        float filament=1.-smoothstep(.0,.065,abs(veins-.47));
        vec3 glint=vec3(.17,.38,.51)*(.29+.87*a);
        vec3 underneath=mix(vec3(.008,.029,.048),vec3(.045,.124,.18),veins);
        underneath*=.34+.82*frost+.51*fleck;
        color=underneath+fres*(vec3(.018,.043,.086)+.47*veil(r));
        color+=glint*(.048*filament+.29*split+.17*pow(g,6.));
        float spec=pow(max(.0,dot(pole,r)),68.);
        color+=spec*vec3(.15,.27,.43);
        color+=vec3(.17,.255,.32)*crust*(.48+fleck*.72);
        if(k>2.5){
          float edge=pow(max(0.,1.-abs(dot(v,N))),3.);
          float trapped=fb(ice*vec2(22.,.27));
          color*=.76+.6*trapped;
          color+=vec3(.071,.168,.238)*(.18+edge+trapped*veins+filament*.2);
          color+=glint*(.32+.58*split)*exp(-shade*5.);
        }
      }else if(k<4.5){
        color=vec3(.003,.012,.019)*(.19+1.4*key*shade+.35*a);
      }else if(k<5.5)color=(snow*shade+rock)*.73;
      else if(k<6.5){
        vec2 r=coord.xy;
        float micro=fb(p*401.);
        float grit=fb(p*113.)*.24+fb(p*16.)*.45+.31*micro;
        float white=smoothstep(.52,.597,grit+.12*N.z-.12*length(r));
        color=mix(rock*.54,snow,white)*(.20+grit*micro*2.66);
        float crystal=pow(ns(p*324.),20.);
        color+=vec3(.25,.41,.55)*crystal*.46;
        float frost=fb(p*244.+.081);
        color*=.71+.63*frost;
        vec2 hand=vec2(abs(r.x)-.049,r.y);
        color*=1.-.38*exp(-dot(hand,hand)*105.);

        float ray=abs(mod(hand.x+.01,.019)-.0095);
        float trench=(1.-smoothstep(.001,.004,ray))*(1.-smoothstep(.027,.043,abs(hand.x)));
        trench*=smoothstep(.0,.018,r.y+.075)*(1.-smoothstep(.08,.093,r.y));
        color*=1.-.68*trench*smoothstep(9.2,10.3,age);
        float line=abs(r.x-.13*sin(17.*r.y)-.11*(fb(coord.xy*88.)-.5));
        color*=1.-.88*(1.-smoothstep(.001,.004,line))*smoothstep(8.57,9.7,age+.98*r.y);
      }else if(k>7.5){
        // Thin rime follows the end grain and leaves the centre worn bare.
        vec2 cut=shade<.5?vec2(coord.x,coord.y+coord.z):shade<1.5?
          vec2(coord.y+.123,coord.x+coord.z):vec2(coord.z,coord.x+coord.y);
        float warp=.009*fb(cut*vec2(7.,18.));
        vec2 wood=vec2(cut.x,cut.y+warp);
        float grain=fb(wood*vec2(3.3,152.));
        float split=fb(wood*vec2(6.7,477.));
        float edge=shade<.5?abs(fract((coord.y-.32)/.16)-.5)*2.:abs(coord.x)*17.;
        float frost=smoothstep(.52,.84,fb(coord.xy*9.)*.63+.22*grain+.27*edge+.14*g);
        float glow=pow(max(0.,dot(reflect(-v,N),sun)),28.);
        vec3 cedar=vec3(.093,.075,.065)*(.12+.89*grain+.78*split)*(.29+key*.71);
        cedar+=vec3(.021,.036,.052)*(.2+.85*sky+.46*glow);
        cedar*=.72+.25*smoothstep(.3,.87,grain+split*.27);
        color=mix(cedar,snow*(.89+.43*split),frost*smoothstep(.32,.84,N.z));
        if(k>8.5)color=vec3(.014,.022,.031)*(.53+key*.57)+glow*vec3(.27,.41,.56);
      }else{
        vec2 p=coord.xy*vec2(5.7,6.31)+coord.z*vec2(.92,4.71);
        float vein=fb(p*2.+fb(p*6.9));
        float mineral=fb(p*20.5)*.56+.44*fb(p*53.);
        float crack=1.-smoothstep(.001,.026,abs(vein-.529));
        float grit=(.46+.71*vein+.26*g)*(.21+1.08*mineral)*(.87+.43*key);
        vec3 gritRock=vec3(.027,.052,.087)*grit*(1.-.76*crack)*(.53+.47*key);
        float cap=smoothstep(.34,.58,.39*N.z+.24*mineral+.37*vein);
        color=gritRock+cap*vec3(.116,.187,.269)*grit;
      }
      float hf=exp(-abs(coord.z+9.)*.19);
      float vapour=hf*(.18+.74*fb(vec2(coord.x*.065+.11*tm,coord.y*.125)));
      float haze=clamp((1.-exp(-d*.0044))*(.67+.59*vapour)+vapour*smoothstep(12.,73.,d)*.30,0.,.91);
      vec3 air=mix(vec3(.043,.075,.115),vec3(.088,.144,.205),vapour);
      color=mix(color,air,haze*(1.-.82*smoothstep(6.,12.,age)));
      if(age<0.)color*=.37+.63*smoothstep(307.,381.,cameraPosition.y);
      if(k<.5&&coord.y<2.&&abs(coord.x)<10.){
        float meet=(1.-smoothstep(-7.,1.,coord.y))*(1.-smoothstep(4.,10.,abs(coord.x)));
        color=mix(color,crestSnow(wp,N),meet*(1.-smoothstep(.1,4.,age)));
        if(age<8.)color*=1.-.49*(1.-smoothstep(.69,.92,abs(coord.x)))*(1.-smoothstep(.29,.58,abs(coord.y-.63)));
      }
      if(light04>0.&&d<22.){
        vec3 a=wp-beams[0];float len=length(a);
        a/=max(.01,len);
        float cone=dot(a,directions[0]);
        float beam=(.48*smoothstep(.79,.98,cone)+.52*smoothstep(.935,.995,cone))*(.19+.81*max(0.,dot(N,-a)))/(1.+.18*len*len);
        color+=vec3(.75,.88,.99)*beam*light04;
      }
      color*=.90-.57*smoothstep(8.,13.7,age);
      color+=vec3(.067,.137,.171)*pow(1.-abs(dot(v,N)),4.)*smoothstep(4.,10.,age);
      float snowfall=1.-exp(-max(0.,d-.9)*storm*storm*.133);
      color=mix(color,vec3(.066,.099,.131),snowfall);
      gl_FragColor=vec4(color,1.);
    }
  `;
  function create(T, scene, camera, road = {}) {
    const moonMap = road.skyMap?.value;
    const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
      Q = () => new T.Quaternion();
    const root = new T.Group();
    root.name = "Summit · fractured basin";
    root.visible = false;
    scene.add(root);
    const worldX = QN.trail(405),
      worldZ = QN.ground(worldX, 405);
    const origin = V(worldX, 405, worldZ);
    root.position.copy(origin);
    const eye = V(0, 0, 1.62);
    const marker = V(-0.111, 0.945, 0.31).normalize();
    const focus = marker.clone().multiplyScalar(165).add(eye);
    const rng =
      (n = 314159) =>
      () =>
        (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
    const rnd = rng();
    const noise = new Uint8Array(256 * 256);
    for (let i = 0; i < noise.length; i++) noise[i] = floor(rnd() * 256);
    const field = new T.DataTexture(noise, 256, 256, T.RedFormat);
    field.wrapS = field.wrapT = T.RepeatWrapping;
    field.magFilter = field.minFilter = T.LinearFilter;
    field.needsUpdate = true;
    const st = new Uint8Array(2048 * 1024);
    for (let i = 0; i < 39530; i++) {
      const x = floor(rnd() * 2048),
        y = floor(rnd() * 1024);
      const b = 26 + 226 * pow(rnd(), 8),
        scale = 1 - 0.33 * rnd(),
        w = rnd();
      st[y * 2048 + x] = Math.round(b * (w < 0.83 ? 0.77 + 0.23 * scale : 1));
    }
    const stars = new T.DataTexture(st, 2048, 1024, T.RedFormat);
    stars.wrapS = T.RepeatWrapping;
    stars.generateMipmaps = true;
    stars.minFilter = T.LinearMipmapLinearFilter;
    stars.magFilter = T.LinearFilter;
    stars.needsUpdate = true;
    const u = {
      attractor: { value: focus.clone().add(origin) },
      radiusWorld: { value: 0 },
      tm: { value: 0 },
      age: { value: -1 },
      field: { value: field },
      marker: { value: marker },
      pole: { value: V() },
      stars: { value: stars },
      sizeR: { value: 0 },
      train: { value: Array.from({ length: 19 }, () => new T.Vector2()) },
      poleLocal: { value: focus },
      uAlpha: { value: QNOptics.lensTexture(T) },
    };
    Object.assign(u, {
      storm: { value: 0 },
      veilMix: { value: 1 },
      moonStrength: { value: moonMap ? 1 : 0 },
      moonMap: { value: moonMap || field },
    });
    const defaults = {
      windMap: field,
      powder: field,
      slate: field,
      tracks: null,
      trackBase: new T.Vector2(),
      beams: [V(), V()],
      directions: [V(), V()],
      light04: 0,
    };
    for (const [key, value] of Object.entries(defaults))
      u[key] = road[key] || { value };
    const vertex = `
      varying vec3 wp,nn,coord;
      varying float k,shade;
      attribute vec2 layer;
      void main(){
        vec4 p=vec4(position,1.);
        coord=position;k=layer.x;shade=layer.y;
        vec3 localN=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
          localN=mat3(instanceMatrix)*localN;
        #endif
        nn=mat3(modelMatrix)*localN;
        wp=(modelMatrix*p).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`;
    const mat = new T.ShaderMaterial({
      uniforms: u,
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: common + surface,
    });
    const sky = new T.Mesh(
      new T.BoxGeometry(2, 2, 2),
      new T.ShaderMaterial({
        uniforms: u,
        side: T.BackSide,
        depthWrite: false,
        depthTest: false,
        blending: T.CustomBlending,
        blendSrc: T.SrcAlphaFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: `varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position=p.xyww;}`,
        fragmentShader: QNOptics.lensGLSL + common + skycode,
      }),
    );
    sky.renderOrder = -300;
    sky.frustumCulled = false;
    root.add(sky);
    function buffer() {
      const pos = [],
        n = [],
        layer = [],
        index = [];
      function point(x, y, z, a, b, c, k, light = 1) {
        const id = pos.length / 3;
        pos.push(x, y, z);
        n.push(a, b, c);
        layer.push(k, light);
        return id;
      }
      function face(a, b, c, k, l = 1, bl = l, cl = l) {
        const unit = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
        const start = pos.length / 3;
        point(a.x, a.y, a.z, unit.x, unit.y, unit.z, k, l);
        point(b.x, b.y, b.z, unit.x, unit.y, unit.z, k, bl);
        point(c.x, c.y, c.z, unit.x, unit.y, unit.z, k, cl);
        index.push(start, start + 1, start + 2);
      }
      function geom() {
        let g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
        g.setAttribute("layer", new T.Float32BufferAttribute(layer, 2));
        g.setIndex(index);
        g.computeBoundingSphere();
        return g;
      }
      return { point, face, index, geom };
    }
    // A single indexed survey of the basin. The nonuniform grid keeps detail at
    // the hands, on the lake shore and along both apices. Neighbours read exactly
    // the same rows, including vertex normals computed before the pieces separate.
    const noiseAt = (x, y) => {
      let ix = floor(x),
        iy = floor(y);
      const x0 = ix & 255,
        y0 = iy & 255,
        x1 = (ix + 1) & 255,
        y1 = (iy + 1) & 255;
      let t = smooth(0, 1, x - ix),
        s = smooth(0, 1, y - iy);
      return (
        mix(
          mix(noise[x0 + 256 * y0], noise[x1 + 256 * y0], t),
          mix(noise[x0 + 256 * y1], noise[x1 + 256 * y1], t),
          s,
        ) / 255
      );
    };
    const rockNoise = (x, y) =>
      0.61 * noiseAt(x, y) +
      0.25 * noiseAt(2.7 * y + 12.4, -x * 2.9) +
      0.14 * noiseAt(5.5 * x - 1.1 * y, 6.8 * y);
    function elevation(x, y) {
      const r = hypot(x, y);
      const edge = abs(
        x - (6.3 * sin((y - 40) * 0.092) + 3.25 * sin(y * 0.151)),
      );
      const channel = smooth(10, 16, edge) * smooth(17, 36, y);
      const rolling = rockNoise(x * 0.095, y * 0.098);
      const sp = rockNoise(x * 0.48, y * 0.39);
      const shatter = rockNoise(x * 0.26, y * 0.084);
      const south = smooth(7, 84, -y);
      let z =
        -12.8 +
        channel * (1 + 9.5 * rolling + 0.97 * sp) +
        south * (26 * rolling + 7);
      z += smooth(18, 93, abs(x)) * (14 + 19 * rolling + 3 * sp);
      const spike = (x0, y0, width, height) =>
        height *
        pow(
          max(0, 1 - hypot(x - x0 + 0.34 * shatter, (y - y0) * 0.71) / width),
          1.48,
        );
      const crest = max(
        spike(-29, 112, 38, 29),
        spike(19, 117, 35, 32),
        spike(-52, 123, 33, 20),
        spike(41, 124, 35, 19),
        spike(-1, 163, 45, 14),
        spike(63, 91, 34, 17),
      );
      z +=
        smooth(78, 107, y) * (5 + 6 * rolling + 0.92 * sp) +
        crest * (0.49 + 0.29 * shatter + 0.11 * sp);
      z -= smooth(32, 78, abs(x)) * (3.69 + 6.46 * rolling);
      const flank = max(abs(x) * 0.16, -y * 0.29) * smooth(1, 18, r);
      let fore =
        -0.31 * max(0, y - 0.4) -
        0.28 * abs(x) -
        0.28 * flank +
        smooth(1, 9, r) * (1.4 * (sp - 0.55) + 1.1 * (rolling - 0.47));
      const shape = mix(fore, z, smooth(3, 39, r));
      if (y > 1.85) return shape;
      const bank = abs(x + worldX - QN.trail(405 + y));
      const path = QN.ground(x + worldX, 405 + y) - worldZ;
      // Carve a continuous snow bridge for the approach mesh. Farther
      // south, its underside is well below the original walking surface.
      const inset = smooth(10.2, 15.5, -y) * (1.7 + smooth(14, 26, -y) * 8);
      const cut = (1 - smooth(4.2, 14, bank)) * (1 - smooth(0.22, 1.85, y));
      // Fade the southern edge into the substrate *in space*. Previously
      // two white flanks climbed through the pass as the camera approached.
      const rim = mix(path - 17.4, shape, smooth(-96, -24, y));
      return mix(rim, path - inset, cut);
    }
    function coords(bounds, sub) {
      const a = [bounds[0]],
        cuts = [0];
      for (let i = 0; i < sub.length; i++) {
        for (let j = 1; j <= sub[i]; j++)
          a.push(mix(bounds[i], bounds[i + 1], j / sub[i]));
        cuts.push(a.length - 1);
      }
      return [a, cuts];
    }
    const [xx, cx] = coords(
      [-128, -36, -11, -4.2, 4.2, 11, 35, 128],
      [42, 33, 12, 24, 12, 35, 43],
    );
    const [yy, cy] = coords(
      [-103, -12, 3, 24, 43, 63, 85, 125, 184],
      [29, 23, 28, 22, 21, 24, 55, 41],
    );
    const nx = xx.length,
      ny = yy.length;
    const grid = [];
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const x = xx[i],
          y = yy[j],
          f = smooth(4, 26, hypot(x, y));
        const angle = noiseAt(0.17 * x, 0.21 * y);
        const dx =
          (0.04 + 1.61 * f) * (angle - 0.5) +
          0.095 * (rnd() - 0.5) +
          2.7 * f * sin(0.152 * y + 0.321 * sin(x * 0.13));
        const dy =
          (0.05 + 1.84 * f) * (noiseAt(0.23 * x, 0.15 * y) - 0.5) +
          0.12 * (rnd() - 0.5) +
          2.6 * f * cos(0.172 * x - 0.128 * y);
        const flow = smooth(27, 43, y) * (1 - smooth(85, 100, y));
        const ex =
          x + dx + flow * (6.3 * sin((y - 40) * 0.092) + 3.25 * sin(y * 0.151));
        const ey = y + dy;
        const iceEdge = min(i - cx[2], cx[5] - i, j - cy[4], cy[6] - j);
        const bank = 10 + 5 * noiseAt(ex * 0.092, ey * 0.18);
        const z = mix(-12.8, elevation(ex, ey), smooth(0, bank, -iceEdge));
        grid.push(V(ex, ey, z));
      }
    }
    const norm = [];
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        let tangent = grid[i === nx - 1 ? k : k + 1]
          .clone()
          .sub(grid[i ? k - 1 : k]);
        let bitangent = grid[j === ny - 1 ? k : k + nx]
          .clone()
          .sub(grid[j ? k - nx : k]);
        norm.push(tangent.cross(bitangent).normalize());
      }
    const solids = [];
    function moving(mesh, name, pivot, start, end, hinge, kick, swirl = 0) {
      mesh.name = name;
      root.add(mesh);
      const axis = V(0.29 + rnd(), rnd() - 0.58, rnd() - 0.5).normalize();
      const spin = (rnd() - 0.5) * 1.08;
      const destination = focus.clone().sub(pivot);
      const hingeTime = min(1.27, (end - start) * 0.28);
      const movingPart = {
        mesh,
        pivot,
        start,
        end,
        axis,
        kick,
        swirl,
        hinge,
        hingeTime,
        destination,
        spin,
      };
      solids.push(movingPart);
      return movingPart;
    }
    // Fir silhouette, tapering sprays and separate irregular snow shelves.
    function pineMesh(near) {
      const geo = buffer(),
        tier = near ? 11 : 6;
      const a = V(0, 0, 0),
        b = V(0.021, 0, 0),
        c = V(0, 0, 0.82);
      for (let j = 0; j < 4; j++) {
        let h = (j * PI) / 2;
        a.set(0.021 * cos(h), 0.021 * sin(h), 0);
        b.set(0.021 * cos(h + PI / 2), 0.021 * sin(h + PI / 2), 0);
        geo.face(a, b, c, 4, 0.51);
      }
      for (let i = 0; i < tier; i++) {
        const z = 0.128 + (i * 0.805) / tier;
        const radius = 0.159 * (1 - z * 0.82) * (0.77 + 0.34 * rnd());
        const count = near ? 8 : 5;
        let ring = [];
        for (let j = 0; j < count; j++) {
          let angle = (j * 2 * PI) / count + i * 1.58;
          let r = radius * (0.65 + 0.52 * rnd());
          ring.push(
            V(r * cos(angle), r * sin(angle), z + r * (rnd() - 0.74) * 0.65),
          );
        }
        for (let j = 0; j < count; j++) {
          let p = ring[j],
            q = ring[(j + 1) % count];
          const tip = V(0, 0, min(1, z + 0.186));
          if (near) {
            const valley = p.clone().lerp(q, 0.52).multiplyScalar(0.63);
            valley.z = mix(p.z, q.z, 0.5) + 0.4 * radius;
            geo.face(p, valley, tip, 4, 0.66);
            geo.face(valley, q, tip, 4, 0.77);
            const cap = p.clone().lerp(tip, 0.12),
              right = valley.clone().lerp(tip, 0.12);
            cap.z += 0.011;
            right.z += 0.007;
            const summit = V(0, 0, tip.z + 0.012);
            geo.face(cap, right, summit, 5, 0.44 + 0.39 * rnd());
            if (rnd() > 0.3)
              geo.face(
                right,
                q
                  .clone()
                  .lerp(tip, 0.18)
                  .add(V(0, 0, 0.01)),
                summit,
                5,
                0.25 + 0.57 * rnd(),
              );
          } else
            geo.face(p, q, tip, (j + i * 2) % 3 ? 4 : 5, 0.36 + 0.43 * rnd());
        }
      }
      return geo.geom();
    }
    const firs = [pineMesh(false), pineMesh(true)];
    const groves = [];
    function trees(block, items, level) {
      if (!items.length) return;
      const tree = new T.InstancedMesh(firs[level], mat, items.length);
      const dummy = new T.Object3D();
      let i = 0;
      for (const item of items) {
        const [p, size, angle, width] = item;
        dummy.position.copy(p);
        dummy.position.z -= 0.07 * size;
        dummy.scale.set(width * size, width * size, size);
        dummy.rotation.set(
          0.012 * cos(angle * 25),
          0.025 * sin(angle * 6),
          angle,
        );
        dummy.updateMatrix();
        tree.setMatrixAt(i++, dummy.matrix);
      }
      tree.name = block.name + " · spruce";
      tree.userData.near = level === 1;
      tree.computeBoundingSphere();
      block.add(tree);
      groves.push(tree);
    }
    function plate(col, row, i1, i2, j1, j2, ice, kind) {
      const g = buffer();
      let low = 100,
        top = -999;
      const w = i2 - i1 + 1;
      const centre = grid[floor((i1 + i2) / 2) + nx * floor((j1 + j2) / 2)];
      const near = [],
        far = [];
      const boundary = [];
      for (let j = j1; j <= j2; j++)
        for (let i = i1; i <= i2; i++) {
          const k = j * nx + i,
            p = grid[k],
            n = norm[k];
          low = min(low, p.z);
          top = max(top, p.z);
          const ao = clamp(
            0.44 + 0.81 * noiseAt(p.x * 0.43, p.y * 0.36) + 0.24 * n.z,
            0.44,
            1,
          );
          const idx = g.point(p.x, p.y, p.z, n.x, n.y, n.z, ice ? 2 : 0, ao);
          if (j < j2 && i < i2)
            g.index.push(idx, idx + 1, idx + w, idx + 1, idx + w + 1, idx + w);
          if (
            ice ||
            j === j2 ||
            i === i2 ||
            abs(p.x) < 3.25 ||
            p.z > 2 ||
            p.z < -11.98 ||
            n.z < 0.69 ||
            p.y > 108 ||
            (p.y < 0 && abs(p.x + worldX - QN.trail(405 + p.y)) < 9)
          )
            continue;
          let r = hypot(p.x, p.y);
          let chance =
            0.435 * smooth(-2, 2, p.z + 11.6) * (1 - smooth(-2, 2, p.z));
          if (r < 9 && abs(p.x) < 4.5) continue;
          if (rnd() < chance) {
            const size = (1.06 + 2.13 * rnd()) * (r < 14 ? 1.39 : 1.0);
            (r < 24 ? near : far).push([
              p,
              size,
              PI * 2 * rnd(),
              0.69 + 0.53 * rnd(),
            ]);
          }
        }
      const surfaceCount = g.index.length;
      // Counterclockwise ring. Every edge joins a vertical wall, closed by a cap.
      for (let i = i1; i < i2; i++) boundary.push(grid[j1 * nx + i]);
      for (let j = j1; j < j2; j++) boundary.push(grid[j * nx + i2]);
      for (let i = i2; i > i1; i--) boundary.push(grid[j2 * nx + i]);
      for (let j = j2; j > j1; j--) boundary.push(grid[j * nx + i1]);
      const depth = ice ? 1.08 : kind === "foot" ? 2.4 : 4.9;
      const mid = V(centre.x, centre.y, low - depth * (ice ? 1 : 1.93));
      // Chipped shoulder, exposed strata and basal bevel. Keep the exact
      // survey coordinates on the top edge and loft down into the solid.
      let prior = boundary,
        priorDepth = boundary.map(() => 0);
      for (const t of ice
        ? [0.13, 0.78, 1]
        : [0.051, 0.14, 0.36, 0.57, 0.85, 1]) {
        const height = [];
        const band = boundary.map((p) => {
          const n = rockNoise(p.x * 0.32, p.y * 0.31);
          const g = noiseAt(p.x * 0.53 + 3.13 * t, p.y * 0.69 + 2.61 * t);
          const retreat = ice
            ? 0.026 * t
            : (0.19 + 0.28 * n + 0.22 * (g - 0.5)) * t;
          const drop =
            t *
            (depth * (0.83 + n * 0.45) + (ice ? 0 : (p.z - low) * 0.57)) *
            (0.9 + 0.23 * g);
          height.push(drop);
          return V(
            mix(p.x, centre.x, retreat),
            mix(p.y, centre.y, retreat),
            p.z - drop,
          );
        });
        for (let i = 0; i < boundary.length; i++) {
          const n = (i + 1) % boundary.length,
            m = ice ? 3 : 1;
          const a = prior[i],
            b = prior[n],
            aa = band[i],
            bb = band[n];
          g.face(a, bb, b, m, priorDepth[i], height[n], priorDepth[n]);
          g.face(a, aa, bb, m, priorDepth[i], height[i], height[n]);
          if (t === 1) g.face(mid, bb, aa, m, depth * 2, height[n], height[i]);
        }
        prior = band;
        priorDepth = height;
      }
      let t = 0,
        end = 0,
        tilt = 0,
        turn = 0,
        kick = V();
      let sign = centre.x < 0 ? -1 : 1;
      if (ice) {
        t = 5.28 + 0.15 * (row - 4) + 0.1 * (col - 2);
        end = 9.44 + 0.69 * (row - 4) + 0.34 * (col - 2);
        tilt = sign * (0.31 + 0.36 * rnd());
        kick.set(-sign * (6 + rnd() * 12), -4, 14 + rnd() * 11);
        turn = sign * 1.2;
      } else if (kind === "foot") {
        t = 9.57;
        end = 13.69;
        tilt = -0.028;
        kick.set(4, 4, -3.2);
      } else {
        const right = col >= 4;
        t = (right ? 8.53 : 6.03) + 0.22 * abs(row - 4) + 0.29 * rnd();
        if (row < 3) t += 0.73;
        if (row === 0) t = 12.36 + 0.39 * rnd();
        end = min(14.7, t + 4.92 + 1.13 * rnd());
        tilt = sign * (0.07 + 0.129 * rnd());
        turn = sign * mix(0.12, 0.57, rnd());
        kick.set(-sign * (2 + 13 * rnd()), -6 + 8 * rnd(), 5 + 10 * rnd());
        if (row === 1) {
          kick.x = sign * 32;
          turn = sign * 0.77;
          tilt *= 0.29;
        }
        if (row === 0) {
          kick.x = sign * 19;
          turn = sign * 0.49;
          end = 21.2;
        }
        if (col === 1 && row === 4) {
          t = 6;
          end = 9.94;
          turn = -0.24;
          kick.set(24, -6, 21.6);
          tilt = -0.24;
        }
      }
      const mesh = new T.Mesh(g.geom(), mat);
      const pivot = V(centre.x, centre.y, kind === "foot" ? -0.28 : low);
      if (kind === "foot") pivot.set(0, 0.2, -0.84);
      const name = (ice ? "Ice" : "Granite") + " " + col + "/" + row;
      const part = moving(mesh, name, pivot, t, end, tilt, kick, turn);
      if (kind === "foot") {
        part.spin = 0.16;
        part.axis.set(0.91, 0.29, 0.071).normalize();
      }
      // The pass hides the basin for the first stretch. Use the same top
      // vertices on both sides of the crest, even at the highest detail.
      // Add underground strata and instanced stands in small groups, before
      // the line of sight reaches them. All plates stay at their fixed survey.
      part.surfaceCount = surfaceCount;
      part.undercutAt = (row === 0 ? 310.5 : 329) + 0.59 * col + 0.28 * row;
      trees(mesh, far, 0);
      trees(mesh, near, 1);
      for (const stand of mesh.children) {
        const flank = row === 0 || col === 0 || col === 6;
        stand.userData.crest = (flank ? 311 : 323) + 0.94 * row + 0.68 * col;
      }
      return part;
    }
    const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
    let footing;
    for (let row = 0; row < 8; row++) {
      let ix =
        row === 4 || row === 5
          ? [0, 1, 2, 3, 4, 5, 6, 7]
          : row === 6
            ? [0, 1, 3, 5, 6, 7]
            : [0, 1, 2, 5, 6, 7];
      if (row === 1) ix = [0, 1, 2, 3, 4, 5, 6, 7];
      for (let k = 0; k < ix.length - 1; k++) {
        const col = ix[k],
          next = ix[k + 1];
        const ice = (row === 4 || row === 5) && col >= 2 && col <= 4;
        const foot = row === 1 && col === 3;
        const block = plate(
          col,
          row,
          cx[col],
          cx[next],
          cy[row],
          cy[row + 1],
          ice,
          foot ? "foot" : "rock",
        );
        if (foot) footing = block;
      }
    }
    // Nearby loose stones are separate closed solids with their own velocity.
    const rubble = new T.IcosahedronGeometry(1, 2);
    const rp = rubble.getAttribute("position");
    const ash = [];
    for (let i = 0; i < rp.count; i++) {
      let x = rp.getX(i),
        y = rp.getY(i),
        z = rp.getZ(i);
      const q =
        0.77 +
        0.53 * noiseAt(x * 2.37, y * 2 + z * 3) +
        0.18 * noiseAt(y * 7.2, z * 6);
      rp.setXYZ(i, x * q, y * q, z * q);
      ash.push(7, 0.64);
    }
    rubble.setAttribute("layer", new T.Float32BufferAttribute(ash, 2));
    rubble.computeVertexNormals();
    // Pack talus into one submission. Hand holds remain independent from it.
    const matrices = [];
    const pebble = new T.Object3D();
    const addRock = (x, y, z, dx, dy, dz, yaw, tilt = 0) => {
      if (abs(x) < 0.94 + dx && y < 1.59 + dy) return;
      pebble.position.set(x, y, z);
      pebble.scale.set(dx, dy, dz);
      pebble.rotation.set(0.081 * sin(19 * yaw), tilt, yaw);
      pebble.updateMatrix();
      matrices.push(pebble.matrix.clone());
    };
    for (let i = 0; i < 49; i++) {
      const side = i % 2 ? 1 : -1,
        r = i < 8 ? 0.67 + 1.08 * rnd() : 1.25 + 6 * rnd();
      const x = side * r,
        y = 0.34 + (1 + 0.64 * r) * rnd();
      const d = (0.18 + rnd() * 0.55) * (0.74 + r * 0.41);
      const sy = d * (0.56 + 0.65 * rnd()),
        sz = d * (0.14 + 0.49 * rnd());
      const yaw = rnd() * 4;
      const y0 = Math.max(y, 0.61 + d * 1.08);
      addRock(
        x,
        y0,
        elevation(x, y0) + 0.075,
        d,
        sy,
        sz,
        yaw,
        0.15 * sin(yaw * 2.36),
      );
    }
    for (let i = 0; i < 79; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (0.42 + 3.61 * rnd()),
        d = (0.08 + 0.48 * rnd()) / (0.99 + 0.37 * Math.abs(x));
      const y = 0.34 + d * 1.26 + rnd() * 0.43;
      addRock(
        x,
        y,
        elevation(x, y) + d * 0.27,
        d,
        d * 0.78,
        d * (0.74 + 0.54 * rnd()),
        rnd() * 6.28,
        0.28 * side,
      );
    }
    addRock(-0.74, 0.83, 0.14, 0.51, 0.43, 0.76, 2.25, -0.16);
    addRock(0.84, 0.85, 0.16, 0.48, 0.46, 0.49, -0.61, 0.72);
    addRock(-1.04, 0.96, 0.18, 0.51, 0.48, 0.37, 1.1, -0.57);
    addRock(0.05, 0.76, 0.13, 0.58, 0.41, 0.51, 0.08, 0.203);
    const scatter = new T.InstancedMesh(rubble, mat, matrices.length);
    scatter.name = "Talus · snow crust";
    matrices.forEach((m, i) => scatter.setMatrixAt(i, m));
    scatter.computeBoundingSphere();
    footing.mesh.add(scatter);

    const flakeCount = 2350,
      flakes = new T.BufferGeometry();
    const positions = new Float32Array(flakeCount * 3);
    for (let i = 0; i < positions.length; i++) positions[i] = rnd();
    flakes.setAttribute("position", new T.BufferAttribute(positions, 3));
    const flurry = new T.Points(
      flakes,
      new T.ShaderMaterial({
        uniforms: u,
        depthWrite: false,
        transparent: true,
        vertexShader: `
        uniform float tm,age;varying float l;
        void main(){
          float s=position.x;
          vec3 p=vec3(fract(s+.087*tm+.028*sin(2.1*tm+position.y*10.)),
            fract(position.y+.015*tm),fract(position.z-(.067+s*.056)*tm));
          p=(p-.5)*vec3(14.,12.,8.);
          p.y+=2.;
          float d=length(p);
          gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
          gl_PointSize=clamp((3.1+.9*s)/d,1.,6.);
          l=(.28+.39*s)*smoothstep(.15,.63,d)*(1.-smoothstep(5.,8.,d))*(1.-smoothstep(3.,6.,age))*smoothstep(345.,374.,cameraPosition.y);
        }`,
        fragmentShader: `varying float l;void main(){gl_FragColor=vec4(.34,.57,.74,l*(1.-smoothstep(.10,.50,distance(gl_PointCoord,vec2(.5)))));}`,
      }),
    );
    flurry.frustumCulled = false;
    flurry.name = "Snow between eye and hand";
    root.add(flurry);

    // Fragments begin inside the primary faults. Analytic trajectories make
    // stepping to an arbitrary time identical at 30, 60 and 120 Hz.
    const chipCount = 1240;
    const bits = new T.InstancedBufferGeometry();
    const basalt = new T.IcosahedronGeometry(1, 1);
    for (const name of ["position", "normal"])
      bits.setAttribute(name, basalt.getAttribute(name).clone());
    basalt.dispose();
    const seeds = new Float32Array(chipCount * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
    bits.setAttribute("seed", new T.InstancedBufferAttribute(seeds, 4));
    bits.instanceCount = chipCount;
    const shards = new T.Mesh(
      bits,
      new T.ShaderMaterial({
        uniforms: u,
        side: T.DoubleSide,
        vertexShader: `
      uniform float age;uniform vec3 poleLocal;
      attribute vec4 seed;
      varying vec3 tint;
      varying float activeChip;
      mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        float side=seed.x>.55?1.:-1.;
        float y=seed.y*seed.y*73.+.9;
        float k=smoothstep(.0,22.,y);
        float start=mix(10.20,side<0.?6.1:8.35,k)+seed.z*1.72;
        float t=clamp((age-start)/(3.25+seed.w*.8),0.,1.);
        activeChip=step(start,age)*(1.-step(1.,t));
        if(activeChip<.5){tint=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 at=vec3(side*(.31+y*(.08+seed.z*.62)),y,-.16*y-.63);
        vec3 end=poleLocal;
        vec3 p=mix(at,end,t*t)+vec3(side*(seed.w-.36)*18.,-seed.z*16.,4.+seed.y*17.)*sin(t*3.14159);
        float a1=seed.x*10.+t*(1.+seed.y)*4.;
        float a2=seed.z*15.+t*(1.+seed.w)*6.;
        mat2 r1=turn(a1),r2=turn(a2);
        vec3 v=position*vec3(1.,.72,.49);
        v.xy=r1*v.xy;
        v.yz=r2*v.yz;
        vec3 n=normal/vec3(1.,.72,.49);
        n.xy=r1*n.xy;
        n.yz=r2*n.yz;
        n=normalize(n);
        float scale=(.26+.015*y)*(.041+.94*pow(seed.w,10.));
        tint=mix(vec3(.011,.023,.039),vec3(.239,.411,.564),smoothstep(-.03,.9,n.z+.43*n.y))*(1.-t*.76);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+v*scale,1.);
      }`,
        fragmentShader: `varying vec3 tint;varying float activeChip;
        void main(){if(activeChip<.5)discard;gl_FragColor=vec4(tint,1.);}`,
      }),
    );
    root.add(shards);
    shards.frustumCulled = false;
    shards.name = "Basalt spall";

    // Generated on the same fracture seams as the rocks, in a single draw.
    // Powder lifts first, then trails the fallen slab and thins into the wind.
    const flourGeo = new T.BufferGeometry();
    const dustSeeds = [],
      faults = [],
      motes = rng(81242);
    for (const part of solids) {
      const geo = part.mesh.geometry,
        kind = geo.attributes.layer,
        position = geo.attributes.position;
      for (let i = 0; i < kind.count; i++) {
        const layer = kind.getX(i);
        if (
          (layer !== 1 && layer !== 3) ||
          kind.getY(i) > 0.001 ||
          motes() > 0.225
        )
          continue;
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i);
        faults.push(x, y, z);
        dustSeeds.push(part.start, part.end, motes(), motes());
      }
    }
    flourGeo.setAttribute("position", new T.Float32BufferAttribute(faults, 3));
    flourGeo.setAttribute("dust", new T.Float32BufferAttribute(dustSeeds, 4));
    const spray = new T.Points(
      flourGeo,
      new T.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader: `
        attribute vec4 dust;
        varying vec3 params;
        uniform float age;uniform vec3 poleLocal;
        void main(){
          float a=age-dust.x-.41*dust.z;
          float life=clamp(a/(1.12+1.36*dust.w),0.,1.);
          float f=smoothstep(0.,.21,life)*(1.-smoothstep(.19,1.,life));
          if(f<.001){params=vec3(0.);gl_PointSize=0.;gl_Position=vec4(2.,2.,2.,1.);return;}
          float drift=clamp((a-.43)/(dust.y-dust.x),0.,1.);
          vec3 p=mix(position,poleLocal,drift*drift);
          p+=vec3(1.3+5.*(dust.z-.5),-1.5+dust.w*4.,2.+dust.w*3.)*life;
          vec4 mv=modelViewMatrix*vec4(p,1.);
          float d=length(mv.xyz);
          gl_Position=projectionMatrix*mv;
          float r=(.64+dust.z*1.96+life*3.42);
          gl_PointSize=clamp(680.*r/max(d,.25),4.,126.);
          params=vec3(dust.z,dust.w,.227*f*smoothstep(.73,2.86,d));
        }`,
        fragmentShader:
          common +
          `
        varying vec3 params;
        void main(){
          vec2 p=gl_PointCoord-.5;
          float f=fb(p*5.4+151.*params.xy+vec2(.47*age,0.));
          float fall=1.-smoothstep(.06,.5,length(p));
          gl_FragColor=vec4(vec3(.138,.218,.303)*(.83+.39*f),params.z*fall*f);
        }`,
      }),
    );
    spray.frustumCulled = false;
    spray.name = "Snowfall · seam discharge";
    root.add(spray);
    // Hinge carry-over. A released mass still has the angular velocity it
    // had while grounded. The capstone rotates under the player's hands.
    const temp = V(),
      rPivot = V(),
      turn = Q(),
      axisZ = V(0, 0, 1);
    function motion(part, t, q, offset) {
      const {
        pivot,
        start,
        hingeTime: h,
        hinge,
        axis,
        kick,
        destination,
        spin,
        end,
        swirl,
      } = part;
      const a = max(0, t - start),
        bend = min(1, a / h);
      const rest = max(0, a - h);
      let v = clamp(rest / (end - start - h));
      const rot = hinge * (bend * bend + (2 * rest) / h) + spin * v * v;
      q.setFromAxisAngle(axis, rot);
      rPivot.copy(pivot).applyQuaternion(q);
      offset.copy(pivot).sub(rPivot);
      const transfer = v * v * (1 + 0.34 * (1 - v));
      offset.addScaledVector(destination, transfer);
      const swing = 16 * v * v * (1 - v) * (1 - v);
      offset.addScaledVector(kick, swing);
      offset.x += swirl * 8.6 * v * v * (1 - v);
      offset.z += abs(swirl) * 3.8 * v * v * (1 - v);
    }
    const separation = 10.69;
    const leaves = V(),
      previous = V();
    function carrying(t, position) {
      motion(footing, t, turn, temp);
      position.copy(eye).applyQuaternion(turn).add(temp);
    }
    carrying(separation, leaves);
    carrying(separation - 0.0001, previous);
    const velocity = previous
      .subVectors(leaves, previous)
      .multiplyScalar(10000);
    function slip(t, pos) {
      if (t <= separation) return carrying(t, pos);
      const duration = 14 - separation,
        d = t - separation,
        u = clamp(d / duration);
      pos.copy(leaves).addScaledVector(velocity, d * (1 - u) * (1 - u));
      pos.lerp(focus, u * u * (1.08 - 0.08 * u));
      pos.x -= 3.8 * u * u * (1 - u);
      pos.z += 16 * u * u * (1 - u);
    }
    let mode = "full";
    const cameraPath = V(),
      localQ = Q();
    // Sample the bright nucleus and 18 older positions along its two
    // osculating arcs. After capture the last stream of dust curls in too.
    function drift(t, p) {
      const q = t < 4.51,
        s = clamp(q ? (t - 2.61) / 1.9 : (t - 4.51) / 0.64),
        v = 1 - s;
      const b = (x, a, c, y) =>
        v * v * v * x + 3 * v * v * s * a + 3 * v * s * s * c + s * s * s * y;
      if (q)
        p.set(b(-0.935, -0.66, -0.36, -0.139), b(0.174, 0.146, 0.073, -0.023));
      else p.set(b(-0.139, -0.066, 0.081, 0), b(-0.023, -0.055, -0.09, 0));
    }
    function update(w, lowDetail = false) {
      const y = w ? w.player.y : 0;
      const t = w?.collapse ?? -1;
      root.visible = !!w && (y >= 283 || t >= 0);
      if (!root.visible) return;
      u.veilMix.value = smooth(299, 374, y);
      u.storm.value = (w.storm || 0) * (1 - smooth(331, 378, y));
      const f = mode === "sky" ? -1 : t;
      u.tm.value = (w.time || 0) + (w.pictureOffset || 0);
      u.age.value = f;
      u.sizeR.value = QNTiming.radiusAt(t);
      if (t > 2.6 && t < 5.55)
        for (let i = 0; i < u.train.value.length; i++)
          drift(t - i * 0.029, u.train.value[i]);
      u.radiusWorld.value =
        160 * sin(u.sizeR.value) * (1 - 0.3 * smooth(11.8, 13.8, t));
      sky.visible = u.veilMix.value > 0;
      flurry.visible = f < 6 && mode !== "bare" && y > 345;
      shards.visible = f >= 5.6 && mode !== "bare";
      spray.visible = f >= 5.28 && mode !== "bare";
      const distanceAlong = w.player.y;
      scatter.visible = distanceAlong >= 349 || f >= 0;
      for (let i = 0; i < groves.length; i++) {
        const g = groves[i];
        g.visible = distanceAlong >= g.userData.crest || f >= 0;
        if (g.visible && g.userData.near) {
          const want =
            lowDetail || (distanceAlong < 372 && f < 0) ? firs[0] : firs[1];
          if (g.geometry !== want) g.geometry = want;
        }
      }
      for (let i = 0; i < solids.length; i++) {
        const p = solids[i],
          m = p.mesh;
        m.visible = distanceAlong >= 283 || f >= 0;
        const count =
          distanceAlong >= p.undercutAt || f >= 0 ? Infinity : p.surfaceCount;
        if (m.geometry.drawRange.count !== count)
          m.geometry.setDrawRange(0, count);
        if ((f >= 0 && f >= p.start) || m.userData.moved) {
          motion(p, f, m.quaternion, m.position);
          m.updateMatrix();
          m.userData.moved = f >= 0 && f >= p.start;
        }
      }
      // The player remains on bare rock until it comes apart.
      w.moonDirection = (w.moonDirection || V()).copy(marker);
      if (f >= 9.56 && mode !== "fixed") {
        slip(f, cameraPath);
        const fade = w.reduced ? 0.063 : 1;
        camera.position.addScaledVector(cameraPath.sub(eye), fade);
        const roll = w.reduced
          ? 0
          : 0.083 * smooth(9.84, 11.89, f) - 0.132 * smooth(11.6, 13.83, f);
        camera.quaternion.multiply(localQ.setFromAxisAngle(axisZ, roll));
        camera.updateMatrixWorld();
      }
      u.pole.value.copy(focus).add(origin).sub(camera.position).normalize();
    }
    function dispose() {
      scene.remove(root);
      const geometries = new Set(firs),
        materials = new Set();
      root.traverse((m) => {
        if (m.geometry) geometries.add(m.geometry);
        if (m.material) materials.add(m.material);
        if (m.isInstancedMesh) m.dispose();
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of [stars, field, u.uAlpha.value]) t.dispose();
    }
    return {
      root,
      origin,
      focus,
      solids,
      update,
      dispose,
      setLayer: (name) => {
        mode = name;
      },
    };
  }
  return { create, snowpack };
})();
export { Summit04 };
