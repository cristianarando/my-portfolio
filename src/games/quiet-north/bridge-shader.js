export function createBridgeMaterial(T, U, clock, lamp, frostLight, vec) {
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      railPalm: { value: vec(0, 0, -66) },
      windTime: clock,
      lantern: { value: lamp },
      heat: frostLight,
      slate: U.slate || { value: null },
      hasSlate: { value: U.slate ? 1 : 0 },
      windMap: U.windMap,
      beams: U.beams,
      directions: U.directions,
      light04: U.light04,
      ...(!U.windMap
        ? {
            windMap: { value: null },
            beams: { value: [vec(), vec()] },
            directions: { value: [vec(), vec()] },
            light04: { value: 0 },
          }
        : {}),
    },
    vertexShader: `
    varying vec3 point,axis,base,cut;
    varying vec2 st;
    varying float kind;
    attribute float materialIndex;
    void main(){
      mat4 turn=modelMatrix*instanceMatrix;
      point=(turn*vec4(position,1.)).xyz;
      axis=normalize(transpose(inverse(mat3(turn)))*normal);
      st=uv;kind=materialIndex;base=instanceColor;
      vec3 span=vec3(length(turn[0].xyz),length(turn[1].xyz),length(turn[2].xyz));
      vec3 o=position*span;
      // The longitudinal grain follows the longest side of each plank.
      cut=span.z>max(span.x,span.y)?o.zxy:span.y>span.x?o.yxz:o.xyz;
      cut.x+=fract(6.773*base.r)*7.5;
      gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
    }`,
    fragmentShader: `varying vec3 point,axis,base,cut;
    varying float kind;varying vec2 st;
    uniform vec3 railPalm,lantern,beams[2],directions[2];uniform float light04,windTime,heat;
    uniform sampler2D windMap,slate;
    uniform float hasSlate;
    float noise(vec2 p){return textureLod(windMap,(p+.5)/256.,0.).x;}
    float fb(vec2 p){return noise(p)*.56+noise(p*2.23)*.29+noise(p*4.07)*.15;}
    float sq(float x){return x*x;}
    void main(){
      vec3 e=cameraPosition-point,n=normalize(axis);
      float d=length(e);
      e/=max(.003,d);
      if(kind<3.5||kind>4.5){if(dot(n,e)<0.)n=-n;}
      vec2 p=point.xy+vec2(.39,.72)*point.z;
      float fleck=fb(p*4.3);
      float grit=noise(p*166.);
      float coarse=noise(p*.96);
      float top=max(0.,n.z);
      vec2 edge=abs(st-.5);
      float bevel=smoothstep(.46,.5,max(edge.x,edge.y));
      float patina=fb(p*17.+fleck);
      float frost=smoothstep(.58,.82,coarse*.52+fleck*.27+grit*.12+.19*top)*top;
      vec3 tint=base;
      float gloss=.053,shine=23.;
      float occlusion=1.;
      if(kind<.5){
        // Split cedar, radial growth lines, knots and silvery worn ridges.
        vec2 g=vec2(cut.x,cut.y+cut.z);
        float whorl=fb(g*vec2(3.4,9.7));
        vec2 knot=vec2(fract(g.x*1.33+.23)-.5,g.y*10.+.043);
        float circle=exp(-sq(length(knot*vec2(8.,2.7))));
        g.y+=.027*whorl+.018*circle;
        float bark=fb(g*vec2(3.3,182.));
        float fibre=fb(g*vec2(11.,524.));
        float ring=.5+.5*sin(g.y*423.+whorl*12.+fibre*3.2+circle*19.);
        float split=1.-smoothstep(.15,.32,bark*.64+fibre*.36);
        tint*=vec3(1.,1.09,1.17)*(.15+.74*bark+.44*fibre+.22*ring+.1*grit)*(1.-.78*split)*(1.-.38*circle);
        tint+=vec3(.066,.061,.063)*(.9*bevel+.52*whorl);
        tint*=.81+.26*fibre;
        frost*=.75;
        if(point.z<1.52&&point.z>.6&&abs(point.x+1.2)<.86){
          float side=abs(point.x+1.2);
          float worn=side+.52*coarse+.28*patina+.095*grit;
          frost=max(frost,smoothstep(.854,1.012,worn)*top);
          occlusion*=1.-.47*smoothstep(.38,.81,side);
          occlusion*=1.-.52*smoothstep(.47,.5,edge.y);
          // Pools of melt water follow the worn centre of each tread.
          float melt=top*(1.-smoothstep(.24,.69,side))*smoothstep(.24,.71,patina+.21*fibre);
          gloss+=.29*melt;
          shine+=41.*melt;
          n=normalize(n+vec3(.062*(grit-.5),.081*(bark-.5),0.)*melt);
        }
      }else if(kind<2.5){
        float rust=smoothstep(.52,.76,.39*patina+.32*fleck+.23*coarse+.13*grit);
        float flake=noise(p*76.);
        tint=mix(tint*(.46+.46*patina+.28*flake),vec3(.17,.055,.021)*(.38+grit),rust);
        tint+=vec3(.126,.134,.15)*bevel*(.67+.52*flake);
        gloss=.46*(1.-.84*rust);shine=48.;frost*=.59;
      }else if(kind<3.5){
        float braid=.5+.5*cos(6.283*(st.x*7.+cut.x*31.));
        float fibre=.5+.5*cos(6.283*(st.x*21.+cut.x*114.));
        tint*=.42+.51*braid+.24*fibre+.18*grit;
        if(d<2.25&&point.z>1.97&&point.y>90.1&&point.y<107.8){
          // Laid rope follows world Y so the twists meet across the ferrules.
          float helical=st.x*37.699+point.y*204.;
          float seam=smoothstep(.15,.82,cos(helical));
          vec3 sideDir=normalize(vec3(n.z,.001,-n.x));
          float pitch=sin(helical)+.13*sin(helical*6.+grit*.91);
          float face=1.-smoothstep(.72,2.25,d);
          n=normalize(n+(sideDir*.21+vec3(0.,-.155,0.))*pitch*face);
          tint*=1.-face*(.41*seam+.087*(.5+.5*sin(helical*6.)));
        }
        gloss=.16;frost+=.24*top*braid*fleck;
      }else if(kind<4.5){
        vec2 stratum=vec2(point.x+.391*point.y,point.z+.14*point.x+.22*point.y);
        float shale=fb(stratum*vec2(3.,19.)+fleck*.81);
        float cracks=smoothstep(.27,.43,fb(stratum*vec2(6.,28.)+shale));
        tint=mix(vec3(.015,.029,.042),vec3(.104,.149,.19),shale)*(.38+.81*patina+.21*grit)*(.46+.54*cracks);
        if(hasSlate>.5){
          // Triplanar projection prevents the basalt from stretching around
          // overhangs. Reorient tangent detail into the three world planes.
          vec3 q=point*.371;
          vec3 w=pow(abs(n),vec3(3.7));w/=max(.0001,w.x+w.y+w.z);
          vec3 x=texture2D(slate,q.yz).rgb,y=texture2D(slate,q.xz).rgb,z=texture2D(slate,q.xy).rgb;
          vec3 sampleRock=w.x*x+w.y*y+w.z*z;
          float grain=sampleRock.b;
          vec3 perturb=w.x*vec3(0.,x.rg*2.-1.)+w.y*vec3(y.r*2.-1.,0.,y.g*2.-1.)+w.z*vec3(z.rg*2.-1.,0.);
          n=normalize(n+.68*(perturb-n*dot(n,perturb)));
          tint*=.14+1.86*grain;
          shale*=.53+grain;
        }
        n=normalize(n+vec3(fleck-.5,shale-.5,patina-.5)*.388);
        float topFace=smoothstep(.17,.88,n.z);
        frost=smoothstep(.48,.825,topFace+.37*fleck+.56*shale+.14*grit-.418);
        frost*=.63+.23*grit;gloss=.039;
        bevel=0.;
      }else if(kind<5.5)frost=1.;
      else if(kind<6.5){tint*=.51+.34*fleck+.26*grit;gloss=.47;shine=26.;}
      else if(kind<7.5){
        vec2 page=st;
        float line=abs(fract(page.y*24.)-.5);
        float script=(1.-smoothstep(.025,.115,line))*step(.14,page.x)*step(page.x,.9)*step(.14,page.y)*step(page.y,.92)*noise(page*vec2(39.,21.));
        tint*=.6+.23*grit-.74*script;frost=0.;
      }
      vec3 moon=normalize(vec3(-.46,-.48,.723));
      float facing=max(0.,dot(n,moon));
      vec3 reflectance=mix(tint,vec3(.59,.76,.87)*(.67+.39*fleck+.16*grit),frost);
      float h=point.z-1.41;
      float x=point.x+1.2,y=point.y-90.;
      // Ambient contact at post footings, along bindings and under headers.
      if(abs(y)<.48&&abs(x)<1.44){
        occlusion*=.53+.47*smoothstep(-.034,.311,h);
        occlusion*=1.-.4*exp(-sq((h-1.09)*15.))*step(x,-.52);
        occlusion*=1.-.36*exp(-sq((h-.928)*14.))*step(.52,x);
        if(h>2.11)occlusion*=1.-.46*exp(-sq((h-2.32)*13.));
      }
      if(y>0.&&y<18.){
        float line=smoothstep(.0,.124,abs(abs(x)-.776));
        occlusion*=.74+line*.26;
        // Projected moon shadows of the sagging cable and vertical drops.
        if(h<.07&&abs(x)<.86&&h>-.75){
          float shadowX=x+.776;
          for(int i=0;i<2;i++){
            float dz=i==0?.62:1.24;
            float u=clamp((y-dz*.72)/18.,0.,1.);
            float sag=1.76*u*(1.-u);
            float beam=abs(shadowX-.63*(dz-sag-h));
            occlusion*=.56+.44*smoothstep(.007,.094,beam);
          }
          float stripes=abs(fract((y-shadowX*1.04)/1.5+.5)-.5);
          occlusion*=.68+.32*smoothstep(.009,.062,stripes);
          occlusion*=.61+.39*smoothstep(.092,.233,abs(abs(x)-.776));
        }
      }
      vec3 c=reflectance*vec3(.235,.361,.53)*(.285+.25*top+.62*facing);
      c+=vec3(.016,.033,.048)*gloss*(1.+6.*pow(max(.0,dot(n,normalize(e+moon))),shine));
      c+=vec3(.012,.021,.029)*(1.-.7*frost)*pow(1.-max(0.,dot(n,e)),4.);
      vec3 L=lantern-point;
      float falloff=heat/(.097+dot(L,L)*1.6);
      L=normalize(L);
      float lam=max(0.,dot(n,L));
      c+=vec3(1.,.47,.135)*falloff*(reflectance*(.073+.46*lam)+gloss*.37*pow(max(0.,dot(n,normalize(L+e))),23.));
      if(kind<.5 && point.y>89. && point.y<108. && point.z<1.63){
        vec3 reflected=reflect(-e,n);
        float glint=pow(max(0.,dot(reflected,normalize(vec3(-.11,.944,.31)))),21.);
        c+=vec3(.104,.181,.23)*gloss*(.19+1.47*glint)*(.39+grit);
      }
      c*=occlusion*.63;
      if(kind>7.5&&kind<8.5){
        float core=1.-smoothstep(.018,.102,abs(point.z-lantern.z));
        c=heat*vec3(3.8,1.52,.29)*(.81+.38*grit+.45*core);
      }
      if(light04>0.){
        vec3 away=point-beams[0];float l=length(away);away/=max(.01,l);
        float t=dot(away,directions[0]);
        float ray=(.19*smoothstep(.86,.98,t)+.86*smoothstep(.946,.995,t))*(.154+.846*max(0.,dot(n,-away)))/(.97+.089*l*l);
        c+=vec3(1.04,.996,.906)*ray*light04*(.27+1.8*reflectance)*(1.-.49*(1.-smoothstep(.38,.96,l)));
      }
      vec3 shade=point-railPalm;
      c*=.28+.72*smoothstep(.043,.095,length(shade*vec3(.85,1.,.9)));
      c*=1.-.83*smoothstep(.72,7.,-point.z);
      float roll=noise(point.xy*.37+vec2(.13*windTime,.023*windTime));
      float mist=max(smoothstep(8.,33.,d),smoothstep(-.12,6.2,1.13*roll-point.z));
      gl_FragColor=vec4(mix(c,vec3(.058,.092,.126)*(.79+.37*roll),mist),1.);
    }`,
  });
  return material;
}
