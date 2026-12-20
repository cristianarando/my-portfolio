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

export { common, skycode, snowpack, surface };
