import { snowpack } from "./summit-shaders.js";

const torchFalloff = `
    float lamp(vec3 p,vec3 n,vec3 src,vec3 axis){
      vec3 d=p-src; float l=length(d);d/=max(.01,l);
      float a= dot(d,axis);
      float hot=smoothstep(.960,.998,a),ring=exp(-abs(a-.971)*389.);
      float radiance=.104*smoothstep(.864,.979,a)+.26*smoothstep(.932,.982,a)+.84*hot+.088*ring;
      return radiance*(.185+.815*max(0.,dot(n,-d)))/(.97+.062*l*l);
    }`;

export function createSkyMesh(THREE, U) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(242, 60, 44),
    new THREE.ShaderMaterial({
      uniforms: U,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: ` uniform float tm,squall,halo,zenith,totality,maw;uniform sampler2D skyMap,windMap;varying vec3 ray;
    void main(){vec3 n=normalize(ray);
    vec2 uv=vec2(.5+atan(n.x,n.y)/6.2831853,(.11+asin(n.z))/1.62);
    float aurora=smoothstep(.15,.44,n.z)*smoothstep(.02,.13,length(vec2(n.x+.11,n.z-.309)));
    uv.x+=aurora*(.0021*sin(tm*.45+uv.y*6.)-.006*sin(tm*.157));
    uv.y+=aurora*.0045*sin(uv.x*51.-tm*.18);
    vec3 axis=normalize(vec3(-.11,.944,.31));
    if(totality>0.){
      float r=length(n-axis);
      float spin=totality*(.35+maw*3.)*exp(-r*2.3);
      vec3 fl=n-axis*dot(n,axis);
      vec3 swirl=normalize(n+fl*(cos(spin)-1.)+cross(axis,fl)*sin(spin));
      uv+=vec2((atan(swirl.x,swirl.y)-atan(n.x,n.y))/6.2831853,(asin(clamp(swirl.z,-1.,1.))-asin(clamp(n.z,-1.,1.)))/1.62);
    }
    vec3 c=texture2D(skyMap,uv).rgb;
    c*=.83+.148*sin(tm*.53+uv.x*22.);
    float wave=.5+.5*sin(uv.x*74.+tm*.092+.76*sin(uv.x*154.+tm*.051));
    c*=vec3(.74,.97,1.09)*(.65+.46*halo);
    c+=vec3(.081,.017,.139)*aurora*wave*smoothstep(.08,.37,c.g)*(.71+zenith);
    vec2 cloud=n.xy/(.14+abs(n.z))*.088+vec2(tm*.00231,.008*sin(tm*.05));
    float stratus=texture2D(windMap,cloud*.148).r*.61+texture2D(windMap,cloud*.452).r*.25+texture2D(windMap,cloud*1.02).r*.14;
    float overcast=clamp(squall*1.15+.53*smoothstep(.47,.84,stratus)*(1.-smoothstep(.23,.63,n.z)),0.,1.);
    c=mix(c,vec3(.022,.036,.067)*(.53+.84*stratus),overcast*(.64+.25*smoothstep(.025,.11,length(n-axis))));
    c+=vec3(.042,.116,.112)*zenith*exp(-12.*abs(n.z-.17));
    c=mix(c,vec3(.027,.083,.146),1.-smoothstep(.025,.135,n.z));
    c+=.042*vec3(.74,.85,1.)*exp(-66.*abs(n.z-.084));
    vec2 front=n.xy/(.23+max(n.z,-.08))*.095+vec2(tm*.0027,tm*.00021);
    float deck=texture2D(windMap,front*.161).r*.46+texture2D(windMap,front*.37).r*.29+texture2D(windMap,front*.84).r*.14+texture2D(windMap,front*2.03).r*.11;
    float polar=exp(-length(n-axis)*5.4);
    vec3 nightCloud=mix(vec3(.009,.016,.039),vec3(.043,.084,.126),.36*deck+.64*(1.-smoothstep(.0,.52,n.z)));
    nightCloud*=.53+.71*deck;
    nightCloud+=vec3(.048,.103,.097)*polar*(1.27-deck);
    c=mix(c,nightCloud,squall*squall*.74);
    c+=vec3(.036,.093,.098)*polar*halo*(1.-.6*stratus);
    c*=mix(vec3(.33,.253,.342),vec3(.82,.76,.86),zenith*.69);
    // A small ice halo centred on the moon, muted under cloud and gone at totality.
    float gauze=(1.-.84*overcast)*(1.-smoothstep(.0,.26,totality));
    c+=vec3(.134,.169,.211)*exp(-29.*length(n-axis))*gauze;
    c*=1.+vec3(.13,.24,.19)*aurora*gauze;
    if(totality>.0001){
      // A dark disc grows over the moon. The corona follows magnetic field lines.
      vec3 pole=normalize(vec3(-.11,.944,.31));
      vec3 cross1=normalize(cross(pole,vec3(0.,0.,1.)));
      vec2 r=vec2(dot(n,cross1),dot(n,cross(cross1,pole)));
      float d=length(n-pole);
      float a=atan(r.y,r.x);
      float sun=.026+.068*totality+maw*.98;
      float lensWarp=atan(r.y,r.x)+1.47*log(max(.001,d-sun+.064))-.31*tm;
      float lightArc=texture2D(windMap,vec2(.21*cos(lensWarp),.17*sin(lensWarp))+vec2(d*.4,tm*.013)).r;
      c+=vec3(.14,.21,.23)*totality*exp(-abs(d-sun)*8.)*smoothstep(.37,.81,lightArc);
      float roil=.46+.54*texture2D(windMap,vec2(.049*cos(a),.049*sin(a))+vec2(tm*.0081,d*.14)).r;
      float fray=texture2D(windMap,vec2(.26*cos(a),.26*sin(a))+tm*.002).r;
      float strands=.77+.23*sin(39.*a+4.7*roil+d*22.-tm*.39);
      float limb=abs(d-sun-.0029*roil);
      float edge=exp(-limb*236.)*(.58+.8*fray);
      float flare=exp(-limb*(12.+21.*(1.-fray)))*roil*roil*strands;
      vec3 glow=mix(vec3(.073,.31,.49),vec3(.754,.806,.93),smoothstep(.07,.117,sun));
      c*=1.-totality*vec3(.52,.83,.7);
      c+=totality*(vec3(1.04,1.21,1.32)*edge+glow*flare+.041*glow*exp(-4.*limb));
      c+=totality*vec3(.69,.84,.98)*exp(-170.*abs(r.y+.002)-7.*abs(r.x)) * max(0.,dot(n,pole));
      c=mix(c,vec3(.0011,.002,.006),totality*(1.-smoothstep(sun-.003,sun,d)));
    }

    gl_FragColor=vec4(c,1.);}`,
    }),
  );
  sky.renderOrder = 5;
  return sky;
}

export function createWorldMaterial(THREE, U) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: U,
    vertexShader: `
    attribute vec4 paint;
    uniform float tm,squall,sink,leaving,depress; varying float twinRidge;uniform vec3 summitEye;
    varying vec3 world,N,albedo,objectCoord; varying float kind; varying float lifted;
    void main(){
      mat4 transform=modelMatrix;
      #ifdef USE_INSTANCING
        transform=modelMatrix*instanceMatrix;
      #endif
      twinRidge=step(modelMatrix[2].z,0.);objectCoord=position;
      world=(transform*vec4(position,1.)).xyz;
      if(depress>0.&&abs(position.z-1.02)<.0145&&abs(position.x)<.11&&abs(position.x)>.061&&abs(position.y-4.737)<.097){
        world.z-=depress*(4.803-position.y)*.181;
      }
      // Close subpixel gaps between bevels. Filter the grout in physical units below.
      if(abs(paint.a*255.-1.)<.4){
        float shift=.32*mod(floor(position.x*5.),3.);
        world.x=.2*round(position.x*5.);
        world.y=clamp(shift+1.2*round((position.y-shift)/1.2),0.,5.);
        if(position.y<.01)world.y=0.;
        if(position.y>4.99)world.y=5.;
      }
      if(abs(paint.a*255.-22.)<.4){
        float bend=smoothstep(.01,.56,position.z);
        world.x+=bend*(.018+.127*squall)*(.42+sin(tm*2.46+world.y*.74+world.x*.86)+.31*sin(tm*5.9+world.y*2.12));
      }
      if(abs(paint.a*255.-21.)<.4){
        // Dive below the snowfield at the camera-facing foot of each massif.
        world.z-=34.*(1.-smoothstep(34.,43.,position.y));
      }
      if(abs(paint.a*255.-19.)<.45&&paint.b<.57){
          float age=leaving-(paint.b<.31?2.19:2.86);
          float depression=smoothstep(.0,.124,age-.095*clamp((world.y-(world.y<100.?(paint.b<.31?32.422:33.093):(paint.b<.31?213.151:213.816)))*3.1,.0,1.));
          world.z+=(paint.g*255.-105.)*.00034235*depression;
          objectCoord.z=world.z;
      }
      lifted=0.;
       if(sink>0.){
         vec3 rel=world-summitEye;
         float radius=length(rel);
         float ridge=1.-step(.4,abs(paint.a*255.-21.));
         float nearGround=1.-smoothstep(2.,32.,radius);
         float crack=sin(.34*world.x+2.*sin(world.y*.17))*.45;
         float begin=mix(5.5+nearGround*3.35,2.9,ridge)+crack;
         float u=smoothstep(begin,begin+5.3,sink);
         if(u>0.){
           lifted=u;
           vec3 axis=normalize(vec3(-.11,.944,.31));
           vec3 lateral=rel-axis*dot(rel,axis);
           float a=u*u*.91;
           vec3 arc=cos(a)*lateral+sin(a)*cross(axis,lateral);
           world=summitEye+mix(dot(rel,axis),95.,u)*axis+arc*(1.-u);
         }
       }
       N=normalize(transpose(inverse(mat3(transform)))*normal);
      albedo=paint.rgb*paint.rgb;kind=paint.a*255.;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader: `
    varying vec3 world,N,albedo,objectCoord; varying float kind; varying float lifted;
    varying float twinRidge;  uniform float reverie,sink,maw;uniform float tm,opening,latch,pulse,lcd,notebook,squall,heightBase,zenith,still,halo,iceTime,totality,stress,plunge,hotelPower;
    uniform sampler2D slate,powder,bark,iceScene;uniform mat4 iceProjection;uniform float iceWeight;
    uniform vec4 icePatches[2];
    uniform vec2 puncture;
    uniform sampler2D skyMap,windMap;
    uniform vec2 trackBase;
    uniform highp sampler3D roomLight;
    uniform sampler2D tracks;uniform float seconds,leaving;
    float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){return textureLod(windMap,(p+.5)/256.,0.).r;}
    float fall(vec3 v,float r){return 1./(1.+dot(v,v)*r);}
    float lamp(vec3 n,vec3 p,float r){vec3 l=p-world;return (.11+.89*max(0.,dot(n,normalize(l))))*fall(l,r);}
    float spot(vec2 v){return exp(-dot(v,v));}
    float fb(vec2 p){
      float a=noise(p)*.55;
      p=mat2(1.8,-1.23,1.23,1.8)*p;
      a+=.254*noise(p);
      p=mat2(1.87,-1.04,1.04,1.87)*p;
      return a+.196*noise(p);
    }
    uniform vec3 beams[2],directions[2],heat04;
    uniform float felledPine,light04,echo04,red04,submerged,break04,edge04;
    uniform vec2 opening04,impact04;
    ${snowpack}
    ${torchFalloff}
    void main(){
      vec3 p=world,v=normalize(cameraPosition-p),n=normalize(N);if(dot(n,v)<0.)n=-n;
      float dist=distance(cameraPosition,p);
      int tag=int(kind+.4);
      if(tag==21&&twinRidge>.5)discard;
      if(tag==19){
        if(p.y>90.&&p.y<108.)discard;
        if(submerged>.5)discard;
        if(break04>.5&&(distance(p.xy,opening04)<1.04||distance(p.xy,impact04)<1.03))discard;
      }
      if(sink>0.){
        float angular=length(-v-normalize(vec3(-.11,.944,.31)));
        if(angular<.025+.068*totality+.98*maw && (dist>6.||sink>10.)) discard;
        if(sink>7.1 && tag!=21){
          // Let the last ground split below the camera, clear before the dive.
          float dissolve=smoothstep(7.1,9.,sink);
          if(dissolve>fb(objectCoord.xy*.37+objectCoord.z*.023)*.78)discard;
        }
        if(lifted>.13){
          float cracks=fb(objectCoord.xy*.22+objectCoord.z*.05);
          if(lifted>.15+.43*cracks)discard;
        }
      }
      vec3 a=albedo;
      float rim=pow(1.-abs(dot(n,v)),3.);
      vec3 color=vec3(0.);
      vec3 warm=vec3(1.,.74,.53);
      vec3 cold=vec3(.36,.64,1.);
      vec3 mint=vec3(.015,1.,.71);
      vec3 moon=normalize(vec3(.328,1.,.483));
      bool exterior=p.x<-.087||p.y>5.08||p.z>3.22||p.x>4.11;
      vec2 cloth=vec2(p.x*.73+p.y*.68,p.z*.96+p.x*.24-p.y*.36);
      float pixel=length(fwidth(cloth));
      if(tag==1||tag==2){
        // Local length follows the north-facing axis of the porcelain tiles.
        vec2 co=tag==1?p.yx:vec2(p.y+p.x,p.z+.05*p.y);
        if(tag==2&&abs(n.x)>.8)co=vec2(p.z,p.y);
        float offset=fb(co*vec2(1.36,5.63))-.5;
        float pores=fb(co*vec2(17.,274.)+vec2(0.,offset*4.));
        float ring=.5+.5*sin(co.y*461.+offset*53.+4.*pores);
        float grain=noise(co*vec2(3.,103.)+offset*2.);
        a*=.55+.48*pores+.31*grain+.112*ring;
        if(tag==1){
          n=normalize(n+.058*vec3(grain-.5,.2*(pores-.5),0.));
          float column=floor(co.y*5.);
          float run=(co.x-.32*mod(column,3.))/1.2;
          vec2 joint=abs(fract(vec2(co.y*5.,run)+.5)-.5)*vec2(.2,1.2);
          vec2 filterWidth=max(fwidth(co.yx),vec2(.0001));
          vec2 grout=1.-smoothstep(vec2(0.),.0012+.59*filterWidth,joint);
          a*=(.96+.11*hash(vec2(column,floor(run))))*(1.-.36*max(grout.x,grout.y));
        }
      }
      if(tag==8||tag==12||tag==14||tag==15||tag==17){
        vec2 coord=abs(n.z)>.75?p.xy:cloth;
        float speck=noise(coord*584.);
        float knit=.5+.5*sin(coord.x*963.+1.4*sin(coord.y*1271.))*cos(coord.y*1179.);
        float detail=mix(.5,knit,1.-smoothstep(.0008,.003,pixel));
        a*=.69+.17*detail+.42*speck;
        if(tag==15){
          vec2 quilt=mat2(.707,.707,-.707,.707)*coord*7.43;
          vec2 cells=abs(fract(quilt)-.5);
          float hem=max(cells.x,cells.y);
          a*=.89+.26*smoothstep(.43,.46,hem)-.44*smoothstep(.462,.496,hem);
          a*=.9+.194*noise(coord*vec2(89.,243.));
        }
        if(tag==8){
          float seam=abs(fract((coord.x+.007*sin(39.*coord.y))*27.)-.5);
          float ribs=noise(coord*vec2(1772.,89.));
          a*=.78+.33*ribs+.16*smoothstep(.434,.482,seam);
          n=normalize(n+vec3(.043*(ribs-.5),.03*(detail-.5),.04*(speck-.5)));
        }
        if(tag==14)a*=.87+.33*fb(p.xy*112.);
        if(tag==17)a*=.62+.39*smoothstep(.0,1.,abs(n.y));
        if(tag==12){
          vec2 folds=vec2(p.x+p.y*.69,p.z+p.y*.31);
          float aged=fb(folds*vec2(13.,32.));
          n=normalize(n+vec3(speck-.5,detail-.5,aged-.5)*.084);
          a*=.77+.43*aged;
        }
      }
      if(exterior){
        float ndl=max(0.,dot(n,moon));
        float slope=.79+.22*noise(p.xy*1.67+p.z*.47);
        float edge=.09+.069*cos(p.y*1.02+.32*tm)+.048*sin(p.x*3.1+p.y*1.82);
        float pathX=-1.20+smoothstep(23.,48.,p.y)*(3.66*sin(p.y*.064)+1.73*cos(p.y*.117))*(1.-smoothstep(68.,86.,p.y)+smoothstep(220.,269.,p.y));
        float trough=1.-.33*smoothstep(1.4,5.1,abs(p.x-pathX));
        color=a*(vec3(.092,.166,.347)*(.184+.85*ndl)+vec3(.008,.096,.109)*max(0.,n.z)*trough+edge*vec3(.036,.12,.174))*slope;
        color+=vec3(.003,.012,.018)*rim;
        if(tag==2){
          vec3 fibre=texture2D(bark,vec2(p.x+.76*p.y,p.z)*.85).rgb;
          color*=.38+1.15*fibre.b+.41*fibre.r;
          color+=vec3(.003,.004,.005)*smoothstep(.46,.81,fibre.r);
        }
        if(tag==10){
          // Object-scale scan. Weight the tangent frames, rather than stretching a
          // planar projection down the sides of a boulder. World anchored snow line.
          vec3 weights=pow(abs(n),vec3(4.));
          weights/=max(.001,weights.x+weights.y+weights.z);
          vec3 v1=texture2D(slate,p.zy*.475).rgb,v2=texture2D(slate,p.xz*.475).rgb,v3=texture2D(slate,p.xy*.475).rgb;
          vec3 rock=v1*weights.x+v2*weights.y+v3*weights.z;
          vec3 stoneNormal=normalize(n+1.55*(
             vec3(.0,v1.g-.5,v1.r-.5)*weights.x+vec3(v2.r-.5,.0,v2.g-.5)*weights.y+vec3(v3.r-.5,v3.g-.5,.0)*weights.z));
          vec2 ledge=p.xy+vec2(.77,.51)*p.z;
          float shale=fb(3.7*ledge);
          float damp=smoothstep(.13,.66,rock.b+shale*.26-.07);
          float wear=texture2D(powder,ledge*.88).b;
          float coat=smoothstep(.38,.59,.73*n.z+.27*stoneNormal.z+.56*(shale-.48)+.32*(wear-.5)-.045);
          vec3 granite=mix(vec3(.003,.004,.009),vec3(.036,.041,.049),damp)*(.32+1.03*rock.b);
          float l=.32+.86*max(0.,dot(stoneNormal,normalize(vec3(-.53,.44,.72))));
          color=mix(granite*l,vec3(.145,.226,.301)*(.53+.62*wear)*(.64+.44*shale)*(.52+.61*max(0.,dot(n,moon))),coat);
          color+=vec3(.011,.022,.026)*pow(max(0.,dot(stoneNormal,normalize(moon+v))),12.)*(1.-coat)*damp;
          color*=.59+.41*smoothstep(.03,.66,objectCoord.z+.29);
          n=mix(stoneNormal,n,coat);
        }else if(tag==21){
          vec2 rock=objectCoord.xz+vec2(.61,.38)*objectCoord.y;
          float grain=fb(rock*vec2(4.21,1.73)),ledges=fb(rock*vec2(.78,.27)+grain*.29);
          float strata=fb(rock*vec2(2.7,8.2)+.91*grain);
          float snowpack=smoothstep(.51,.73,n.z+.54*(grain-.42)+.62*(ledges-.5)+.29*(strata-.5)+.007*objectCoord.z);
          vec3 ridges=mix(vec3(.008,.019,.043),vec3(.142,.238,.356),snowpack);
          color=ridges*(.3+.78*max(0.,dot(n,normalize(vec3(-.67,.08,.71)))))*(.29+.68*ledges+.32*grain+.44*strata);
        }else if(tag==7||tag==19){
          if(tag==19){
            vec2 q=p.xy;
            // Packed physical normal + compacted height at two incommensurate
            // scales. The texture follows the ground instead of the viewer.
            vec3 crust=texture2D(powder,mat2(.45,.13,-.13,.45)*q).rgb;
            vec3 sweep=texture2D(powder,mat2(.103,-.13,.169,.084)*q+.46).rgb;
            vec2 detail=(crust.xy-.5)*.78+(sweep.xy-.5)*.45;
            float drift=.32*fb(q*vec2(1.6,3.46))+.68*sweep.b;
            float texture1=crust.b;
            float crystals=noise(q*376.);
            float near=1.-smoothstep(3.,19.,dist);
            float glitter=pow(max(.0,crystals),30.)*(.28+.72*abs(sin(13.*dot(v,moon)+q.x)));
            float shadow=fb(q*vec2(.53,.42)+.16*drift);
            float ripple=fb(q*vec2(.73,9.3)+vec2(0.,2.68*drift));
            vec3 powderN=normalize(n+vec3(detail,0.));
            float sparkle=max(0.,dot(powderN,normalize(vec3(.41,.82,.372))));
            float sharp=pow(max(0.,dot(powderN,normalize(v+moon))),26.);
            float detailAO=smoothstep(.04,.64,crust.b*.7+sweep.b*.3);
            float underPines=smoothstep(.55,4.23,abs(q.x-pathX));
            float canopy=fb(vec2(q.x*.63+q.y*.29,q.y*.83)+.37*drift);
            float occult=smoothstep(.16,.91,1.-a.r)*(.29+.41*canopy);
            float skylight=.53+.47*powderN.z;
            vec3 diffuse=vec3(.039,.077,.134)*skylight+vec3(.151,.217,.293)*sparkle;
            color=diffuse*(.58+.42*detailAO)*(.60+.55*shadow+.22*drift+.17*texture1)*(.88+.24*ripple);
            color+=vec3(.07,.148,.164)*sharp*detailAO*halo;
            color*=(1.-.38*occult)*(.26+.74*sqrt(a.r));
            // The pine bridges two banks. Keep the soft shadow on the snow as
            // the bole reaches the far side, leaving room to crawl below it.
            if(abs(p.y-70.)<2.3&&felledPine>.001){
              float trunkY=69.78+.108*sin(.7*(p.x-pathX+4.15))-.04*sin(1.93*p.x);
              float reach=smoothstep(-4.52,-3.72,p.x-pathX)*(1.-smoothstep(-4.12+10.1*felledPine,-3.12+10.1*felledPine,p.x-pathX));
              float across=abs(p.y-trunkY+.21);
              color*=1.-reach*(.11*exp(-.89*across*across)+(.24+.09*drift)*exp(-7.78*across*across))*sqrt(felledPine);
            }
            // Soft amber falloff from the caged lamp next to the report.
            if(abs(p.y-89.6)<4.4)color+=vec3(.52,.198,.048)*lamp(powderN,vec3(-.243,89.595,3.129),1.31)*(.57+.63*drift);
            color*=1.-.53*smoothstep(.33,.8,canopy)*underPines;
            color*=mix(1.,.74,smoothstep(1.54,4.9,abs(p.x-pathX)));
            color+=near*vec3(.42,.68,.73)*(.006*crystals+glitter*.073)*(.36+.64*(1.-smoothstep(.001,.012,pixel)));
            float scour=fb(vec2(q.x*4.15,q.y*46.)+drift*7.);
            color*=.93+.14*scour;
            if(a.b<.34&&leaving>2.18){
               vec3 face=normalize(cross(dFdx(p),dFdy(p)));
               float compaction=1.-smoothstep(-.031,-.002,p.z-heightBase);
               float sinkArt=clamp((105.-sqrt(a.g)*255.)/79.,-.39,1.);
               float imprint=smoothstep(0.,.167,leaving-(a.b<.1?2.19:2.86));
               float ridge=dot(face,normalize(vec3(-.50,.76,.42)));
               color*=mix(1.,(.77+.53*ridge)*(1.-.632*sinkArt),imprint);
               color+=imprint*pow(max(0.,ridge),5.)*vec3(.016,.025,.041);
            }
            vec2 uvFoot=(q-trackBase)/vec2(10.,17.);
            if(all(greaterThan(uvFoot,vec2(0.)))&&all(lessThan(uvFoot,vec2(1.)))){
              vec4 printData=texture2D(tracks,uvFoot);
              float mark=printData.r*smoothstep(0.,.14,seconds-(24.+printData.g*16.));
              color*=1.-.84*mark;
              color+=mark*printData.b*vec3(.058,.093,.15);
              color+=vec3(.011,.021,.031)*max(0.,texture2D(tracks,uvFoot+vec2(0.,.0014)).r-printData.r);
            }
            // Aurora and lunar disc reflected in the ice. The second pulse lags behind.
            float ice=smoothstep(110.,123.,q.y)*(1.-smoothstep(172.,187.,q.y))*(1.-smoothstep(13.,19.,abs(q.x)));
            if(ice>0.){
              vec3 rr=reflect(-v,normalize(vec3(.021*(texture1-.5),.022*(ripple-.5),1.)));
              vec2 uv=vec2(.5+atan(rr.x,rr.y)/6.2831853,(.11+asin(clamp(rr.z,-1.,1.)))/1.62);
              uv+=vec2(.004*(drift-.5)+.003*sin(q.y+tm*.4),.007*(ripple-.5));
              vec3 refl=textureLod(skyMap,uv,1.7).rgb;
              if(iceWeight>.001){
                vec4 clip=iceProjection*vec4(p.xy,1.42,1.);
                vec2 pos=.5+.5*clip.xy/max(.0001,clip.w);
                vec2 st=pos+.013*detail+.003*vec2(ripple-.5,drift-.5);
                float margin=max(abs(pos.x-.5),abs(pos.y-.5));
                vec3 env=texture2D(iceScene,clamp(st,.002,.998)).rgb;
                float fresnel=clamp(1.-abs(v.z),0.,1.);
                refl=mix(refl,env*vec3(1.31,1.12,1.31),iceWeight*smoothstep(.22,.94,fresnel)*(1.-smoothstep(.41,.495,margin))*.96);
              }
              float veining=abs(fract(q.y*.21+.29*q.x+.78*drift+.084*texture1)-.5);
              float fissure=1.-smoothstep(.002,.015,veining);
              float circle=length(q-vec2(-1.21,141.9));
              float waveTime=iceTime>=4.?iceTime-4.:iceTime;
              float ring=exp(-abs(circle-1.7*max(waveTime,.0)-.22*(drift-.5))*14.)*step(.0,iceTime)*(1.-smoothstep(3.,4.,waveTime));
              vec2 fan=q-vec2(-1.21,141.9);
              float spokes=abs(sin(5.*atan(fan.y,fan.x)+.57*drift+.21*texture1));
              float spread=smoothstep(.0,1.25,iceTime)*(1.-smoothstep(1.7,6.5,circle));
              fissure+=spread*(1.-smoothstep(.001,.041,spokes));
              float sheen=.16+.69*pow(1.-max(0.,v.z),2.);
              vec3 frozen=vec3(.006,.022,.043)+refl*sheen*vec3(.36,.53,.66)+vec3(.147,.289,.344)*(ring+.17*fissure+.022*crystals);
              frozen+=vec3(.31,.57,.61)*exp(-112.*distance(rr,vec3(.09+.13*sin(tm*.41),.94,.31)))*still;
              vec2 cell0=(q-icePatches[0].xy)/icePatches[0].zw;
              vec2 cell1=(q-icePatches[1].xy)/icePatches[1].zw;
              float radius=min(length(cell0),length(cell1));
              float floes=fb(q*vec2(.96,.83));
              float lip=radius+.109*(drift-.49)+.052*(texture1-.51)+.21*(floes-.51);
              float thin=1.-smoothstep(.957,1.04,lip);
              float rimIce=exp(-abs(lip-1.)*68.);
              vec2 loc=q-puncture;
              float lens=atan(loc.y,loc.x);
              float reach=length(loc)+.24*(drift-.52);
              float seams=abs(sin(7.*lens+drift*.88+1.27*sin(3.*lens)+.13*texture1));
              float splits=abs(sin(7.2*reach+3.7*drift+.47*texture1+sin(13.*lens)));
              float fault=(1.-smoothstep(.014,.064,seams))+.6*(1.-smoothstep(.01,.069,splits));
              float warning=smoothstep(.0,.18,stress)*(1.-smoothstep(1.+8.37*stress,2.8+8.36*stress,reach));
              vec3 water=vec3(.002,.010,.018)+refl*.052+vec3(.021,.068,.085)*(.41*drift+.18*texture1);
              water+=vec3(.081,.13,.17)*(.9*fissure+.18*crystals+.31*ring);


               frozen=mix(frozen,water,thin);
              frozen+=vec3(.23,.56,.63)*rimIce*(.45+.23*drift);
              frozen+=vec3(.32,.66,.81)*min(1.,fault)*warning*(.29+.69*stress);
              float safeBand=smoothstep(1.05,1.44,lip)*(1.-smoothstep(1.81,2.5,lip));
              frozen+=vec3(.073,.123,.146)*safeBand*(.32+.65*drift+.21*texture1);
              if(all(greaterThanEqual(uvFoot,vec2(0.)))&&all(lessThan(uvFoot,vec2(1.)))){
                vec4 tread=texture2D(tracks,uvFoot);
                frozen=frozen*(1.-.79*tread.r)+.20*tread.r*vec3(.76,.89,.93);
              }
              color=mix(color,frozen,ice*(1.-(1.-thin)*.78*smoothstep(.54,.81,drift+texture1*.093)));
              if(plunge>=0.){
                vec2 offset=q-puncture;
                float angle=atan(offset.y,offset.x);
                float hole=length(offset)*(.98+.072*cos(7.*angle)+.11*cos(4.*angle))+.07*texture1;
                float open=smoothstep(0.,.36,plunge)*1.12;
                if(hole<open){
                  float glare=pow(max(0.,1.-abs(hole-open)*2.51),3.);
                  vec3 deep=vec3(.0018,.006,.011)+refl*.049*(.55+texture1);
                  color=deep+vec3(.025,.09,.14)*glare*(.54+ripple);
                }
                color+=vec3(.27,.62,.79)*exp(-31.*abs(open-hole));
              }
            }
            color*=vec3(.82,.92,.94);
            color+=vec3(.019,.042,.037)*halo*max(0.,n.z)*(.42+.6*texture1);
          }else {
            float needles=fb(cloth*vec2(54.,93.));
            color*=.54+.64*needles;
            if(p.z>.8&&dist<21.)color*=.84+.19*needles;
          }
        }
        if(tag==22){
          color*=.74+.47*noise(cloth*74.);
          color+=vec3(.009,.012,.015)*(.3+rim);
        }
        if(tag==11){color*=.52+.68*noise(cloth*118.);color+=vec3(.002,.008,.009)*max(0.,n.z);}
        float layer=1.-exp(-.017*max(0.,dist-4.));
        float mist=exp(-.21*abs(p.z-heightBase-1.13))*smoothstep(6.,39.,dist);
        float depth=.33+.63*fb(p.xy*.147+vec2(.015*tm,0.));
        color=mix(color,vec3(.019,.043,.079),.72*layer);
        color=mix(color,vec3(.084,.17,.265),mist*depth*.66);
        color+=vec3(.003,.013,.017)*smoothstep(36.,76.,dist)*smoothstep(9.,23.,p.z-heightBase);
        if(tag!=21)color=mix(color,vec3(.044,.086,.119),smoothstep(24.,67.,dist)*.77);
        float screenFog=1.-exp(-max(0.,dist-.91)*squall*squall*(.032+.027*depth));
        float fogBelt=exp(-abs(p.z-heightBase-.77)*1.26)*smoothstep(3.2,16.,dist);
        float rolling=fb(vec2(p.x*.113+p.y*.084+tm*.092,p.z*.66+p.y*.027));
        float haze=clamp(screenFog+fogBelt*(.038+.76*squall)*rolling,0.,1.);
        color=mix(color,vec3(.030,.060,.094)*(.61+.52*rolling),haze);
        if(tag==19&&p.y>181.&&p.y<220.&&n.z<.81){
          vec2 wall=p.yz*.147+vec2(.062,.13)*p.x;
          vec3 face=texture2D(slate,wall).rgb;
          float ledges=fb(wall*vec2(1.3,6.1));
          vec3 facet=mix(vec3(.011,.018,.029),vec3(.132,.215,.3),smoothstep(.28,.81,n.z+.36*(ledges-.5)+.47*(face.b-.5)));
          color=mix(color,facet*(.53+face.b),.72*(1.-haze));
        }
        if(totality>0.){
          color*=1.-totality*vec3(.19,.57,.44);
          color+=vec3(.13,.043,.013)*totality*pow(max(.0,dot(n,vec3(-.2,.69,.69))),4.);
        }
        if(zenith>.0){
          float basin=smoothstep(3.5,14.1,heightBase-p.z)*zenith;
          vec2 fogUV=v.xy/max(v.z,.042)*.083+vec2(.005*tm,.0);
          float vapour=texture2D(windMap,fogUV*.22).r*.65+texture2D(windMap,fogUV*.77).r*.35;
          color=mix(color,vec3(.039,.088,.141)*(.72+.51*vapour),basin);
        }
        // Restrict reflected sky light on snow. Preserve detail in travel lanes and thin ice.
        float valley=smoothstep(.8,4.7,abs(p.x-pathX));
        float lakeBand=smoothstep(109.,121.,p.y)*(1.-smoothstep(174.,185.,p.y));
        float level=mix(.389-.191*valley,.49,lakeBand);
        level=mix(level,.85,zenith);
        color*=level*vec3(1.01,.898,.91);
        if(tag==19 && p.y>165. && p.y<190. && abs(p.x+1.2)<23.){
          // Light actually falls on the rising snow. Keep a dark contact
          // under the west bay and where each cheek wall meets the drive.
          vec2 q=p.xy-vec2(-1.2,190.);
          float foot=max(0.,-q.y-(abs(q.x+9.4)<3.51?4.1:.89));
          float walls=abs(abs(q.x)-(2.565-.128*q.y));
          float drive=smoothstep(-11.,-9.7,q.y);
          float postDist=length(vec2(abs(q.x)-3.82,q.y+9.8));
          float occlusion=(1.-.74*exp(-1.73*foot))*(1.-.73*drive*exp(-3.*walls))*(1.-.85*exp(-.74*postDist*postDist));
          float pools=lamp(n,vec3(-1.2+sign(q.x)*3.82,180.2,4.94),.16);
          float doorway=lamp(n,vec3(-1.2,188.4,6.33),.087);
          float bank=smoothstep(165.,178.,p.y)*(1.-smoothstep(17.,23.,abs(q.x)));
          vec3 snow=color*(1.28+.34*noise(p.xy*.61))+vec3(.026,.049,.078)*(.33+.67*n.z);
          snow+=vec3(.75,.32,.088)*(pools+.68*doorway)*(.24+.76*hotelPower);
          snow*=.64+.62*texture2D(powder,p.xy*.46).b+.23*noise(p.xy*2.6);
          color=mix(color,snow*occlusion,bank);
        }
        if(tag==21&&sink>1.7){
          float grain=fb(p.xy*.4);
          float lines=fb(objectCoord.xy*.072+vec2(objectCoord.z*.116,.23*grain));
          float ink=smoothstep(1.7,6.,sink+grain*1.7-1.65);
          color=mix(color,vec3(.081,.115,.152)*(.58+.63*lines)*(.50+.52*grain+.29*n.z),.52*ink);
        }
        if(tag==13)color+=vec3(.065,.083,.094)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(.33,-.52,.79)))),22.);
      }else{
        vec4 visibility=texture(roomLight,(p+n*.046)/vec3(4.,5.,3.));
        float occl=.19+.81*visibility.a;
        float sideLight=.17+.83*visibility.g;
        float windowLight=.15+.85*visibility.b;
        vec3 toWindow=vec3(2.,4.76,1.74)-p;
        float s=abs(p.x-2.)-1.102;
        float slit=spot(vec2(s*4.75,(4.96-p.y)*4.8))*exp(-max(abs(p.z-1.59)-.74,0.)*2.2);
        float bounce=lamp(n,vec3(2.54,2.50,2.55),.39);
        float panel=lamp(n,vec3(2.,2.5,2.88),.26);
        float rimlight=lamp(n,vec3(2.34,4.64,1.17),.75);
        float wave=.61+.24*sin(tm*.62-.22*p.x)+.15*sin(1.22*tm+.36*p.z);
        // Only the vertical margins of the casement transmit light when shut.
        // A soft shadow cuts through the right-hand rim before the first look.
        float across=1.-.83*(1.-opening)*smoothstep(.48,.96,sin(tm*.39-1.43+.44*p.z-.53*p.x));
        vec3 l=vec3(.023,.032,.047)+cold*.173*bounce;
        // Warm light grazes the lower panels, opposed by the two cold
        // slits at the edges of the curtain. Leave the far corners dark.
        l+=vec3(.197,.102,.049)*lamp(n,vec3(2.21,.46,1.03),1.35);
        l+=vec3(.045,.123,.169)*lamp(n,vec3(1.71,3.02,2.45),.64);
        l+=vec3(.84,.92,1.)*panel*1.15*pulse*(.21+.79*visibility.r);
        l+=mix(cold,mint,.57)*(.97*slit+sideLight*(.33*lamp(n,vec3(2.,4.61,2.26),.55)+.26*rimlight))*(.81+.3*wave)*across;
        float dx=abs(p.x-2.)-1.13;
        float depth=max(.0,4.95-p.y);
        float shafts=exp(-25.*pow(abs(dx-depth*.138),1.4))+.52*exp(-12.*pow(abs(dx+depth*.18),1.75));
        float reflection=pow(max(.0,dot(reflect(-v,n),normalize(vec3(2.+sign(p.x-2.)*1.08,4.95,1.64)-p))),18.);
        l+=vec3(.028,.181,.213)*across*shafts*(.35+.61*wave+1.2*reflection)*max(0.,n.z)*exp(-.52*depth)*(1.-opening);
        l+=vec3(.019,.056,.079)*windowLight*opening*max(0.,dot(n,normalize(toWindow)));
        l+=cold*opening*windowLight*lamp(n,vec3(2.,4.81,1.8),.47)*1.8;
        l+=cold*(.23+1.57*latch)*lamp(n,vec3(.008,4.49,1.48),1.04);
        l+=warm*.29*lamp(n,vec3(2.6,3.185,1.846),.58);
        l+=vec3(.61,.87,1.)*.18*lamp(n,vec3(2.14,1.07,.87),1.57);
        float floorShadow=1.;
        if(p.z<.052){
          floorShadow-=.69*spot((p.xy-vec2(2.,4.41))*vec2(1.21,2.47));
          floorShadow-=.42*spot((p.xy-vec2(3.13,1.74))*vec2(1.47,1.66));
        }
        if(p.z<.039){
          floorShadow*=.62+.38*smoothstep(.035,.47,min(min(p.x,4.-p.x),min(p.y,5.-p.y)));
          floorShadow*=.4+.60*smoothstep(.013,.4,max(p.x-1.78,p.y-1.96));
          floorShadow*=.54+.46*smoothstep(.012,.38,max(3.62-p.x,abs(p.y-2.982)-.54));
          floorShadow*=.64+.36*smoothstep(.012,.27,max(p.x-.616,abs(p.y-2.95)-.91));
        }
        if(tag==16){
          vec2 uv=abs(n.z)>.7?p.xy:vec2(p.x+p.y,p.z);
          vec3 flake=texture2D(slate,uv*.57).rgb;
          float rough=noise(uv*352.);
          float stain=noise(uv*.82)+.34*noise(uv*6.);
          float damp=smoothstep(.49,1.14,stain)*smoothstep(1.91,3.08,p.z);
          a*=.64+.49*flake.b+.32*rough+.18*noise(uv*19.);
          a*=1.-vec3(.38,.34,.31)*damp;
          l*=.52+.48*smoothstep(.0,.54,min(p.z,3.-p.z));
          if(p.y<.016){
            vec2 shadow=max(abs(p.xz-vec2(.941,1.65))-vec2(.512,.353),0.);
            l*=1.-.62*exp(-32.*length(shadow));
          }
        }
        if(tag==2){
          // Aged walnut takes a narrow glint across the grain.
          vec2 uv=abs(n.z)>.65?p.xy:vec2(p.x+p.y,p.z);
          float oak=noise(uv*vec2(153.,6.));
          float gloss=pow(max(.0,dot(n,normalize(v+normalize(toWindow)))),13.);
          a*=vec3(1.47,1.27,1.17)*(.68+.61*oak);
          l+=vec3(.19,.233,.27)*gloss*(.32+oak);

          if(p.z<.572&&p.x>1.82&&p.x<2.39&&p.y<.49){
            float glow=spot((p.xy-vec2(2.1,.254))*vec2(7.,10.));
            l+=vec3(1.14,.109,.029)*glow*max(0.,n.z);
          }
        }
        if(tag==12&&p.y>4.){
          // Bare upholstery. The seat meets the back along a welt.
          float welt=abs(p.y-4.611)+abs(p.z-.456);
          a*=1.58*(.77+.46*noise(cloth*247.))*(1.-.69*exp(-27.*welt));
        }
        color=a*l*max(.074,floorShadow)*occl;
        if(tag==16)color+=a*vec3(.012,.088,.092)*slit*across;
        if(tag==17){
          float pleat=pow(1.-abs(n.y),1.2);
          float edgeSeep=smoothstep(.87,1.1,abs(p.x-2.))*across;
          float linen=noise(p.xz*vec2(356.,770.));
          color*=.73+.34*linen;
          float edge=abs(p.x-2.)+.015*sin(p.z*6.);
          float hem=1.-smoothstep(.003,.013,abs(p.z-.653));
          float rib=noise(vec2(198.*p.x,4.6*p.z));
          float fold=pow(abs(n.x),1.35)*(.49+.78*rib);
          color+=vec3(.004,.016,.022)*(pleat+fold)*(.51+opening);
          color+=vec3(.003,.019,.022)*(.25+.73*linen)*smoothstep(.46,1.19,edge);
          color*=1.-.52*hem;
          color+=vec3(.003,.044,.047)*edgeSeep*(.42+pleat)*wave*(.86+.28*linen);
        }
        float spec=pow(max(0.,dot(reflect(-v,n),normalize(toWindow))),tag==6?24.:12.);
        color+=(.008+.018*opening+float(tag==6)*.14)*spec*mint;
        color+=rim*(.006+.021*rimlight)*cold*occl;
        if(tag==18){
          float pores=noise(cloth*813.);
          float shade=fb(cloth*149.);
          float warmEdge=1.-smoothstep(.035,.54,abs(p.y-4.61));
          n=normalize(n+vec3(.037*(pores-.5),.071*(shade-.5),.013*(pores-.5)));
          vec3 key=normalize(vec3(.41,-.39,.85));
          float diffuse=.23+.68*max(0.,dot(n,key));
          float scatter=.083+.19*max(0.,dot(n,vec3(-.7,-.4,.55)));
          color=(.78+.14*pores+.27*shade)*a*(vec3(.33,.39,.47)*diffuse+vec3(.18,.38,.54)*scatter);
          color+=a*vec3(.055,.036,.04)*warmEdge*rim;
          color+=vec3(.002,.008,.013)*rim*(.5+opening);
          color+=vec3(.056,.19,.27)*pow(1.-abs(dot(n,v)),5.)*opening;
        }
        if(tag==13)color+=vec3(.076,.096,.112)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(.13,-.62,.67)))),14.);
        if(tag==1||tag==12){
          float refl=pow(max(0.,dot(reflect(-v,n),normalize(toWindow))),5.);
          vec3 reflected=reflect(-v,n);
          float h=(4.82-p.y)/max(.001,reflected.y);
          vec2 hit=p.xz+h*reflected.xz-vec2(2.,1.6);
          float glow=spot(vec2((abs(hit.x)-1.062)*3.6,hit.y*.97))*smoothstep(.1,.37,reflected.y);
          float gloss=.38+.62*smoothstep(.0,1.,rim);
          color+=vec3(.018,.156,.135)*glow*gloss*sideLight;
          color+=vec3(.04,.109,.121)*refl*(.14+opening*.59)*windowLight;
          if(tag==12)color+=vec3(.044,.053,.059)*pow(max(dot(normalize(vec3(2.,2.5,2.91)-p),reflected),0.),13.)*(.22+pulse)*occl;
          color+=.008*vec3(.10,1.,.84)*exp(-1.07*abs(abs(p.x-2.)-1.12))*smoothstep(1.6,4.3,p.y);
        }
        if(tag==3)color+=vec3(.84,.92,1.)*pulse*1.87;
        if(tag==5){
          bool laptop=p.x<2.96;
          vec2 uv=laptop?(p.xz-vec2(2.74,1.102))/vec2(.337,.202):(p.xz-vec2(3.3,1.11))/vec2(.593,.335);
          float phase=fract(tm*(laptop?.74:.61)+.23);
          float band=exp(-pow(abs(uv.y+.64-phase*1.28)*8.,2.));
          float electronic=(.99-.53*dot(uv,uv))*(.84+.21*band+.045*noise(vec2(uv.y*135.,floor(tm*13.))));
          color+=(laptop?vec3(.16,.44,.68)*notebook*.65:vec3(.12,.54,.61)*lcd*.58)*electronic;
        }else if(p.x>2.26&&p.x<3.96&&p.y>1.25&&p.y<2.01&&p.z<1.015){
          float spill=lcd*spot((p.xy-vec2(3.3,1.79))*vec2(2.68,4.91))
            +notebook*spot((p.xy-vec2(2.74,1.885))*vec2(4.6,5.17));
          color+=vec3(.018,.06,.084)*spill*max(0.,n.z)*smoothstep(.74,.79,p.z);
        }
        if(tag==6)color+=vec3(.038,.048,.059)*max(n.z,0.);
        if(tag==5){
          float grazing=pow(1.-abs(dot(v,n)),2.);
          color+=vec3(.008,.022,.025)*(.14+grazing)*(.56+.44*max(n.z,0.));
        }
        if(p.x>2.27&&p.y>1.32&&p.y<2.23&&p.z>.754&&p.z<1.34&&tag!=5){
          float beam=lamp(n,vec3(3.12,1.45,1.93),1.48)*smoothstep(2.27,2.48,p.x)*(1.-smoothstep(3.74,3.95,p.x))
            *smoothstep(1.32,1.51,p.y)*(1.-smoothstep(2.09,2.23,p.y))*smoothstep(.754,.81,p.z)*(1.-smoothstep(1.25,1.34,p.z));
          color+=a*vec3(.13,.156,.21)*beam;
        }
      }
      if(tag==20){
        // A closed, opaque walnut inset with a recessed edge.
        vec2 uv=vec2((3.229-p.y)/.558,(p.z-.9895)/.853);
        float grain=fb(vec2(uv.x*94.,uv.y*4.1)+.82*fb(uv*6.1));
        float border=max(abs(uv.x-.5),abs(uv.y-.5));
        float bevel=smoothstep(.433,.448,border)-smoothstep(.453,.47,border);
        color=vec3(.021,.014,.011)*(.38+.54*grain+.34*bevel)*(vec3(.15,.28,.39)+pulse*.35+opening*vec3(.1,.25,.31));
      }
      if(tag==19&&p.y>376.){
        color=mix(color,crestSnow(p,n),smoothstep(376.,396.,p.y)*(1.-smoothstep(4.,10.,abs(p.x))));
      }
      if(light04>0.){
        float incidence=lamp(p,n,beams[0],directions[0])*light04;
        incidence*=mix(.213,1.,smoothstep(.154,.796,distance(p,beams[0])));
        // Preserve the dark grain and the ruts, even at the centre of the beam.
        vec3 response=clamp(sqrt(max(color,vec3(.0)))*3.71,vec3(.083),vec3(1.34));
        color+=vec3(1.04,.996,.906)*incidence*response;
      }

      if(tag==2&&p.x<.66&&p.y>2.033&&p.z>1.73&&p.z<2.38){
        // The paws press on the lip. The tail curves back under itself,
        // about a hand's width off the front panel.
        vec2 q=p.yz-vec2(3.605,1.979);
        float bend=abs(length(q)-.092);
        float drape=abs(q.x-.092-.226*q.y);
        float tip=length(q+vec2(.092,0.));
        float tail=q.y<0.?bend:min(tip,drape);
        float contact=spot((p.yz-vec2(2.578,2.365))*vec2(2.37,19.))+
          spot((p.yz-vec2(3.441,2.369))*vec2(3.5,19.));
        color*=1.-.76*min(1.,contact+.8*exp(-235.*tail*tail));
      }

      // Handle plate and enamel. Work in door space to keep the brushed
      // grain fixed to the leaf while the hinges turn.
      if(abs(objectCoord.x)<.102&&abs(objectCoord.y-4.477)<.427&&objectCoord.z<1.999){
         vec2 uv=objectCoord.yz;
         float d=length((uv-vec2(4.806,1.017))*vec2(1.,.53));
         float scuff=noise(uv*vec2(51.,324.));
         if(abs(objectCoord.x)>.061&&abs(objectCoord.z-1.02)<.018&&abs(uv.x-4.737)<.1){
            float stripe=abs(sin(25.*uv.x+3.5*scuff));
            vec3 refl=reflect(-v,n);
            color=color*(.45+scuff*.24)+vec3(.073,.113,.125)*(.36+stripe*.27+pow(1.-abs(dot(n,v)),2.)+.58*max(.0,refl.z));
         }else if(abs(objectCoord.x)<.038){
            vec3 enamel=texture2D(slate,uv*vec2(1.51,.39)).rgb;
            color*=.66+.27*enamel.b+.21*scuff;
            color*=.39+.61*smoothstep(.026,.064,d);
            color*=1.-.63*exp(-.81*dot((uv-vec2(4.752,.966))*vec2(10.,49.),(uv-vec2(4.752,.966))*vec2(10.,49.)));
         }else if(abs(uv.x-4.802)<.027&&abs(uv.y-1.02)<.071){
            float screw=length(vec2(uv.x-4.802,abs(uv.y-1.02)-.046));
            color*=.64+.21*scuff+.46*smoothstep(.017,.027,abs(uv.x-4.802));
            color*=.32+.68*smoothstep(.002,.004,screw);
         }
      }
      if(p.x< -1.84&&p.x> -2.78&&p.y>2.18&&p.y<6.32&&p.z>.08&&p.z<1.32){
        // Fresh bark beneath the powder on the trunk blocking the west path.
        float cy=p.z-(.43+.0491*(p.y-2.25)),cx=p.x+2.38-.0607*(p.y-2.25);
        vec2 grain=vec2(atan(cy,cx)*.83,p.y*.36);
        vec3 barkTone=texture2D(bark,grain+fb(grain*2.3)*.167).rgb;
        if(tag==2){
           float cut=step(.66,abs(n.y));
           float ring=sin(208.*length(vec2(cy,cx))+.87*noise(p.xz*39.));
           color*=.256+barkTone.r*.73+.28*cut;
           color+=vec3(.008,.004,.002)*(.78+.61*ring)*cut;
        }
        if(tag==7){
           float bump=texture2D(powder,p.xy*1.7).b;
           color*=.65+.45*bump+.27*max(0.,n.z);
        }
      }
      gl_FragColor=vec4(max(color,vec3(0.)),1.);
    }`,
  });
  return mat;
}

export { torchFalloff };
