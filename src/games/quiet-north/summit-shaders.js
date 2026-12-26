const common = `
    uniform highp sampler2D field;
    uniform float tm, age, storm, gentle, ignition;
    uniform vec3 pole;
    float burst(){
      float t=age-ignition;
      return (1.-gentle)*smoothstep(-.20,.17,t)*(1.-smoothstep(.17,1.84,t));
    }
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
    uniform float veilMix, moonStrength, fine;
    uniform vec3 marker;
    varying vec3 ray;

    // Adjacent depth slices occupy the two channels of one filtered sample.
    float lattice(vec3 p){
      vec3 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 st=i.xy+f.xy+vec2(37.,17.)*i.z;
      vec2 n=textureLod(field,(st+.5)/256.,0.).rg;
      return mix(n.x,n.y,f.z);
    }
    float plume(vec3 p){
      vec3 q=p.yzx*2.07+vec3(11.9,9.3,1.7);
      float f=.51*lattice(p)+.267*lattice(q)+.143*lattice(q.zxy*2.12);
      return f+.08*lattice(p*9.13+.83);
    }
    // Emissive ejecta. Integrate along each sightline through a shell of
    // expanding gas. Advect the small eddies more slowly than the outer edge.
    vec3 nebula(vec2 p,float t,float r){
      float size=.035+1.065*(1.-exp(-.264*t));
      if(r>size*1.44)return vec3(0.);
      vec2 q=p/size;
      float thick=sqrt(max(0.,1.78-dot(q,q)));
      float stride=mix(1./8.,1./16.,fine);
      float seed=ns(517.*p);
      float light=0.,heat=0.,filaments=0.;
      for(int i=0;i<16;i++){
        if(float(i)*stride>=1.)break;
        float z=thick*((float(i)+.34+.32*seed)*2.*stride-1.);
        vec3 loc=vec3(q,z);
        float radius=length(loc);
        vec3 flow=loc*(3.8+.18*t)+vec3(.12*t,-.042*t,.111*t);
        float swirl=plume(flow);
        float detail=plume(flow*3.3+2.6*swirl);
        float shell=radius-.82+.8*(swirl-.5)+.34*(detail-.5);
        float density=exp(-33.*shell*shell)*smoothstep(.419,.735,.48*swirl+.52*detail);
        float strand=exp(-134.*shell*shell)*smoothstep(.47,.72,detail);
        light+=density;
        heat+=strand;
        filaments+=density*detail*detail;
      }
      float limb=smoothstep(.13,.79,length(q));
      float cover=1.3*thick*stride*(.33+.67*limb)*(.61+.6*fb(q*3.));
      vec3 gas=light*vec3(.076,.095,.31)+heat*vec3(.198,.27,.44)+filaments*vec3(.29,.48,.67);
      gas*=cover*smoothstep(.02,.72,t)*(1.-.69*smoothstep(6.,11.,t));
      return gas;
    }
    // Sample a second, much narrower volume along the inclined polar axis.
    // The heads expand and decelerate as the outflows hit the older gas.
    vec3 jets(vec2 p,float t){
      float d=abs(p.x), side=sign(p.x);
      float extent=(1.-exp(-.59*t))*(.975-.035*side)+.009*t;
      if(d>extent*1.38+.025)return vec3(0.);
      float u=d/max(.01,extent);
      float cap=exp(-7.5*(u-.863)*(u-.863));
      float curl=ns(vec2(u*14.-.61*t,side*6.8));
      float width=.006+extent*(.038*u+.096*u*cap)*(.807+.414*curl);
      float y=p.y+width*(curl-.5)*.19-side*(.006*sin(17.*d-1.3*t)+.021*sin(7.1*d-.61*t))*d;
      float v=y/width;
      if(abs(v)>3.8)return vec3(0.);
      float fade=1.-smoothstep(.9,1.25,u);
      float stride=mix(1./6.,1./12.,fine);
      float light=0.,crown=0.,ribbon=0.;
      for(int i=0;i<12;i++){
        if(float(i)*stride>=1.)break;
        float z=(float(i)+.5)*4.4*stride-2.2;
        vec3 flow=vec3(13.*u-1.66*t,2.*v,2.2*z)+side*8.83;
        float a=plume(flow*.68);
        float b=plume(flow*2.9+3.4*a);
        float warp=(a-.5)*2.29+(b-.5)*1.25;
        float h=length(vec2(v,z))-.61*warp;
        float tip=length(vec3(v,z,max(u-.846,0.)*7.))-.73*warp;
        float ion=exp(-h*h*1.19)*fade;
        float fire=1.-smoothstep(.29,1.057,tip);
        light+=ion*(.19+.94*b)+.23*exp(-.51*h*h)*fade;
        crown+=fire*cap*(.15+1.11*a+.53*b);
        ribbon+=exp(-5.*h*h)*smoothstep(.23,.83,b)*fade;
      }
      vec3 blue=vec3(.028,.246,1.52)*light+vec3(.151,.58,.97)*ribbon;
      vec3 cloud=vec3(.86,2.21,2.49)*crown;
      vec3 plasma=(blue+cloud)*stride*1.85;
      plasma+=vec3(.036,.091,.67)*exp(-.54*v*v)*fade;
      plasma+=vec3(.149,.424,1.)*exp(-102.*abs(y))*fade*exp(-d*5.);
      return (1.-exp(-plasma))*smoothstep(.025,.53,t);
    }
    vec3 merger(vec2 uv){
      vec2 axis=vec2(.602,.798);
      vec2 p=vec2(dot(uv,axis),dot(uv,vec2(-axis.y,axis.x)))/.39;
      float r=length(p);
      float t=age-ignition;
      float glow=smoothstep(-.41,.19,t);
      float peak=burst();
      vec3 c=vec3(0.);
      if(t>0.&&r<2.){
        c+=nebula(p,t,r);
        c+=jets(p,t)*(.94-.37*smoothstep(6.,11.,t));
        float edge=(1.-exp(-.92*t))*1.55;
        float shock=abs(r-edge+.074*fb(p*12.));
        c+=vec3(.123,.221,.61)*exp(-shock*29.)*exp(-1.43*t);
      }
      if(t<0.){
        float phase=3.02*age+3.3*exp(1.62*t);
        vec2 pair=vec2(cos(phase),.53*sin(phase))*.089*sqrt(-t);
        float a=length(p-pair),b=length(p+pair);
        c+=vec3(1.,.79,.64)*(2.8*exp(-205.*a)+.31*exp(-31.*a));
        c+=vec3(.53,.76,1.)*(2.8*exp(-205.*b)+.31*exp(-31.*b));
        c*=smoothstep(.08,1.31,age);
      }
      float fire=glow*(1.-.38*smoothstep(5.,10.7,t));
      float rim=exp(-abs(r-.135-.009*sin(atan(p.y,p.x+1.e-7)*5.+t))*185.);
      vec2 spark=abs(uv)/.39;
      float flare=exp(-spark.y*670.-spark.x*8.)+.37*exp(-spark.x*623.-spark.y*13.);
      flare+=.48*exp(-abs(p.y)*360.-abs(p.x)*6.);
      c+=vec3(.248,.128,.687)*(fire*exp(-8.*r)+peak*exp(-1.9*r));
      c+=vec3(.174,.055,.275)*rim*fire*exp(-.32*max(0.,t));
      c+=vec3(1.,.62,.94)*(fire+.68*peak)*(.87*exp(-32.*r)+flare);
      c+=vec3(1.,.95,.99)*(fire*3.1+peak*2.)*exp(-r*52./(1.+peak*5.1));
      return c*(1.-.36*gentle);
    }
    void main(){
      vec3 n=normalize(ray);
      float u=atan(n.x,n.y);
      float v=asin(clamp(n.z,-.99999,.99999));
      vec2 uv=vec2(u*.15915494,v*.31830989)+.5;
      float stretch=max(length(dFdx(n)),length(dFdy(n)));
      float lod=clamp(log2(max(.5,stretch*416.)),0.,4.);
      float st=textureLod(stars,uv,lod).r;
      float speck=textureLod(stars,uv*3.37,clamp(log2(max(.5,stretch*908.)),0.,4.)).r;
      float haze=fb(n.xy*4.+n.z*7.);
      float gal=dot(n,normalize(vec3(.57,.11,.81)))-.32+.17*(fb(n.xy*36.+n.z*23.)-.5);
      float stardust=exp(-abs(gal)*11.)*haze*haze;
      float rim=exp(-abs(n.z+.035)*5.);
      float dark=smoothstep(.41,3.88,age);
      vec3 c=vec3(.002,.006,.019)+vec3(.034,.056,.084)*rim;
      c+=vec3(.078,.14,.235)*stardust*(.14+2.*fb(n.xy*96.+n.z*71.));
      c+=veil(n)*(1.-.91*dark);
      c*=1.-.74*dark;
      c+=vec3(.97,.94,1.)*(st*(.041+stardust*.71+st*.87)*(1.-.76*dark)+
        (.27+.68*dark)*speck*(.16+speck*.74));
      float moon=distance(n,marker);
      float lunarMask=1.-smoothstep(.017,.043,moon);
      vec2 moonUV=vec2(.5+u*.15915494,(.11+v)/1.62);
      vec3 silver=textureLod(moonMap,moonUV,0.).rgb;
      float pale=moonStrength*(1.-smoothstep(.73,2.83,age));
      c=mix(c,silver*.68,lunarMask*pale);
      c+=vec3(.063,.091,.114)*exp(-moon*21.)*pale;
      c=mix(c,vec3(.034,.057,.084),storm*.51);
      float toward=dot(n,pole);
      if(age>.01&&toward>.58){
        vec3 east=normalize(vec3(pole.y,-pole.x,0.));
        vec3 up=cross(east,pole);
        c+=merger(vec2(dot(n,east),dot(n,up))/toward);
      }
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
    varying vec3 wp,nn,coord;
    varying float k, shade;
    void main(){
      if(cameraPosition.y<320.&&age<0.){
        float coverage=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
        if(coverage>smoothstep(265.,320.,cameraPosition.y))discard;
      }
      vec3 v=normalize(cameraPosition-wp), N=normalize(nn);
      float d=distance(wp,cameraPosition);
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
      color=mix(color,air,haze);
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
      color*=.90;
      if(age>0.){
        float t=age-ignition;
        float shine=smoothstep(-.45,1.63,t)*(1.-.61*smoothstep(5.,11.,t))*(1.-.38*gentle);
        float peak=burst();
        float light=.19+.81*max(0.,dot(N,pole));
        color*=1.-.35*smoothstep(.16,2.9,age);
        color+=color*vec3(.87,1.86,3.61)*light*(shine+.81*peak);
        color+=vec3(.063,.142,.261)*haze*(shine+.54*peak);
        color+=vec3(.137,.128,.265)*peak*light;
        if(k>1.5&&k<3.5){
          vec3 reflected=reflect(-v,normalize(N+vec3(.071*(a-.5),.04*(fleck-.5),0.)));
          float trail=dot(normalize(reflected.xy),normalize(pole.xy));
          float arc=pow(max(.0,trail),90.)*(.41+.72*a);
          color+=vec3(.22,.42,.76)*arc*(shine+peak);
        }
      }
      float snowfall=1.-exp(-max(0.,d-.9)*storm*storm*.133);
      color=mix(color,vec3(.066,.099,.131),snowfall);
      gl_FragColor=vec4(color,1.);
    }
  `;

export { common, skycode, snowpack, surface };
