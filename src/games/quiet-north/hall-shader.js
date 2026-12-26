import { QN } from "./world.js";

export function createHallMaterial(T, uniforms) {
  const mat = new T.ShaderMaterial({
    side: T.FrontSide,
    uniforms,
    vertexShader: `
   attribute vec4 ink;
   attribute vec3 irradiance;
   varying vec3 P,N,bake;
   varying vec4 dye;
   void main(){
     P=(modelMatrix*vec4(position,1.)).xyz;
     N=mat3(modelMatrix)*normal;
     dye=ink;bake=irradiance;
     gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
   }`,
    fragmentShader: `
   varying vec3 P,N,bake;
   varying vec4 dye;
   uniform sampler2D slate,bark;
   uniform vec3 bo,bd,spark,wickPos;uniform float wickPower;
   uniform float heat,lit,t,move,fog,surge,dread,inCase,windowTime;
   uniform sampler2D lampDepth,floorAO,bootInk;
   uniform vec2 otherWalk;
   uniform vec4 spills[12],returnLamp,droppedGun;
   uniform float lastPlate,droppedHeight;
   uniform int spillCount;
   uniform mat4 lampView;
   uniform float shadowOn,shadowMode,shadowTexel,mains,current;
   uniform vec3 blockers[3],prints[4],blackout,breaker;
   float square(float a){return a*a;}
   float lampFall(vec3 at, vec3 normal){
     if(shadowOn<.5)return 1.;
     float dist=distance(at,bo);
     vec4 m=lampView*vec4(at+normal*(.004+.0019*dist),1.);
     vec3 uv=.5+.5*m.xyz/max(.01,m.w);
     if(uv.z>=1.||min(uv.x,uv.y)<.004||max(uv.x,uv.y)>.996)return 1.;
     float z=uv.z-.000028-.0001/(1.+dist*dist);
     float sh=0.;
     if(shadowMode<1.5){
       sh+=step(z,textureLod(lampDepth,uv.xy,0.).r);
       sh+=step(z,textureLod(lampDepth,uv.xy+vec2(shadowTexel,0.),0.).r);
       sh+=step(z,textureLod(lampDepth,uv.xy-vec2(shadowTexel,0.),0.).r);
       sh+=step(z,textureLod(lampDepth,uv.xy+vec2(0.,shadowTexel),0.).r);
       sh+=step(z,textureLod(lampDepth,uv.xy-vec2(0.,shadowTexel),0.).r);
       return .067+.933*sh/5.;
     }
     for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
       // The shadow target has a single level. Avoid implicit gradients at light edges.
       sh+=step(z,textureLod(lampDepth,uv.xy+vec2(float(i),float(j))*shadowTexel,0.).r);
     }
     return .067+.933*sh/9.;
   }
   vec3 localLight(vec3 p,vec3 n,vec3 q,vec3 color,float radius){
     vec3 v=q-p;float d=dot(v,v);
     return color*max(.08,dot(n,v*inversesqrt(d+.00001)))*radius/(d+radius);
   }
   void main(){
     vec3 p=P-vec3(${QN.hallX},190.,${QN.hallZ}),v=normalize(cameraPosition-P),n=normalize(N);
     if(dot(n,v)<0.)n=-n;
     float d=distance(P,cameraPosition),m=dye.w;
     vec2 uv=abs(n.z)>.59?p.xy:abs(n.x)>.62?p.yz:p.xz;
     vec3 mineral=texture2D(slate,uv*.32).rgb;
     float chalk=texture2D(slate,uv*1.27+mineral.r*.02).g;
     float patina=texture2D(bark,uv*vec2(.38,.137)).g;
     vec3 a=dye.rgb*(.55+.71*mineral.g+.36*chalk);
     float metal=step(1.5,m)*(1.-step(2.5,m));
     if(m>.5&&m<1.5)a=dye.rgb*(.25+1.75*patina);
     if(m<.5){
       vec2 r=uv*vec2(.98,2.55);
       r.x+=.5*mod(floor(r.y),2.);
       vec2 edge=abs(fract(r)-.5);
       vec2 grad=max(fwidth(r),vec2(.008));
       a*=.58+.79*patina;
       a*=1.-.48*max(smoothstep(.491-grad.x,.5+grad.x,edge.x),smoothstep(.48-grad.y,.5+grad.y,edge.y));
       a*=.42+.58*smoothstep(-.2,1.4,p.z+mineral.r*.41);
     }
     vec3 L=P-bo;
     float len=length(L);L/=max(.01,len);
     float a0=dot(L,bd);
     float beam=lit*(.16*smoothstep(.873,.967,a0)+.62*smoothstep(.937,.987,a0)+1.38*smoothstep(.972,.996,a0))/(.46+.024*len*len);
     beam*=.98+.038*sin(313.*a0)+.083*exp(-abs(a0-.968)*471.);
     if(beam>.0001)beam*=lampFall(P,n);
     vec3 ll=spark-P;
     float f=heat*6./(1.+dot(ll,ll)*.31);
     float hall=smoothstep(.05,1.9,p.y)*(1.-smoothstep(20.1,22.,p.y));
     vec3 amb=bake*mix(1.,.26,hall);
     vec3 shadowP=p-vec3(1.,.488,-.82)*(p.x+3.89);
     vec2 pane=shadowP.yz;
     float sx=mod(pane.x+.11*mineral.r,4.4)-2.2;
     float sy=pane.y+.062*chalk-2.75;
     float field=(1.-smoothstep(1.15,1.45,abs(sx)))*(1.-smoothstep(1.1,1.34,abs(sy)));
     field*=smoothstep(.14,.36,abs(sin(sx*5.82+1.58)))*smoothstep(.21,.56,abs(sin(sy*4.4)));
     float lightPane=field*max(.0,dot(n,normalize(vec3(-1.,-.488,.82))))*smoothstep(-4.,-3.35,p.x);
     float wing=smoothstep(3.44,4.56,abs(p.x))*hall;
     float floorOcc=texture2D(floorAO,(p.xy+vec2(19.2,.6))/vec2(38.4,23.2)).r;
     float underfoot=mix(1.,floorOcc,(1.-smoothstep(.04,.67,p.z))*hall);
     for(int i=0;i<3;i++){
       vec3 mark=blockers[i];
       vec2 r=p.xy-mark.xy;
       float spread=i==0?6.3:i==1?3.36:2.17;
       float weight=i==0?.53:i==1?.81:.42;
       underfoot*=1.-weight*mark.z*exp(-spread*dot(r,r))*(1.-smoothstep(.04,.35,p.z));
     }
     amb*=underfoot;
     // A failure moves through the fixtures in the same order as the steps
     // in that room. Leave the flashlight and the window rim unattenuated.
     vec3 rooms=vec3(1.-wing,wing*step(p.x,0.),wing*step(0.,p.x));
     float failure=hall*dot(rooms,blackout);
     float trip=hall*dot(rooms,breaker);
     amb+=vec3(.077,.177,.332)*lightPane*hall*(1.-wing)*underfoot;
     if(wing>.001){
       vec3 zone=vec3(.023,.032,.054);
       float west=step(p.x,0.);
       vec3 from=vec3(sign(p.x)*17.5,p.y,2.34);
       vec3 source=normalize(vec3(sign(p.x),.37,.47));
       vec2 s=p.yz+vec2(.37,.47)*(17.52-abs(p.x));
       float win=mod(s.x-.48,2.62)-1.31;
       float haze=smoothstep(.08,.48,abs(sin(4.86*win+1.56)))*smoothstep(.13,.52,abs(sin((s.y-1.04)*3.822)));
       float slot=(1.-smoothstep(.91,1.06,abs(win)))*(1.-smoothstep(1.14,1.37,abs(s.y-2.314)));
       vec3 moon=vec3(.106,.24,.387)*slot*(.29+.71*haze)*max(.0,dot(source,n));
       zone+=moon+localLight(p,n,from,vec3(.115,.251,.337),1.7);
       vec3 shade=mix(vec3(.141,.266,.29),vec3(.78,.286,.048),west);
       vec3 sconce=vec3((abs(p.x)>10.91?14.49:7.48)*sign(p.x),p.y<10.7?4.37:15.21,(west>.5?2.85:3.12)-.16);
       zone+=localLight(p,n,sconce,shade,1.65)*(.9+.087*cos(t*4.+sconce.x));
       if(p.x<0.&&p.y<10.9)zone+=localLight(p,n,p.y<6.1?vec3(-8.66,4.08,1.48):vec3(-13.44,8.11,1.47),vec3(1.8,.621,.081),.66);
       if(p.x>0.&&p.y<11.)zone+=localLight(p,n,vec3(10.43,9.72,2.8),vec3(.83,.038,.014),1.53);
       if(p.y>11.&&p.x<0.)zone+=localLight(p,n,vec3(-10.8,19.,2.61),vec3(.98,.331,.171),2.4);
       if(p.x>0.&&p.y>11.)zone+=localLight(p,n,vec3(9.49,20.,2.81),vec3(.095,.35,.44),3.4);
       amb=mix(amb,zone*underfoot,wing);
     }
     // Light wells on either flight and the line of brass emergency lamps.
     if(abs(p.y-15.4)<4.3){
       float x0=clamp(abs(p.x),4.55,12.39);
       float height=4.254*clamp((12.39-x0)/7.86,0.,1.);
       if(p.z>height-.33){
          float xx=floor(x0/2.65+.5)*2.65*sign(p.x);
          vec3 bulb=vec3(xx,14.237,4.254*clamp((12.39-abs(xx))/7.86,0.,1.)+1.67);
          amb+=localLight(p,n,bulb,mix(vec3(.32,.128,.054),vec3(.861,.421,.13),mains),1.29);
          amb+=localLight(p,n,vec3(0.,15.4,7.94),vec3(.741,.392,.184),2.189);
          amb+=vec3(.019,.039,.054)*mains;
       }
     }
     if(p.x>4.31&&p.z<4.)amb*=.59+.41*mains;
     amb+=localLight(p,n,vec3(-13.163,14.33,1.89),vec3(.181,.47,.291),.86);
     amb+=localLight(p,n,vec3(15.44,16.81,2.67),vec3(.63,.163,.088),1.21);
     amb+=localLight(p,n,vec3(1.82,4.92,1.403),vec3(.46,1.22,.81),.51);
     amb+=localLight(p,n,vec3(0.,-1.5,3.51),vec3(.83,.387,.122),1.48);
     float lantern=abs(mod(p.y+2.2,4.4)-2.2);
     float falloff=1./(.36+square(abs(p.x)-3.36)+square(lantern)+square(p.z-2.46));
     amb+=vec3(.25,.095,.017)*falloff*hall*(1.-smoothstep(2.,4.,abs(p.z-2.46)));
     if(m<1.5)a*=.52+.58*smoothstep(.21,.65,patina+.23*chalk);
     if(m>7.5){
       float warp=smoothstep(.39,.63,.37*chalk+.46*patina+.21*mineral.g);
       a*=.58+.49*warp+.14*mineral.r;
       if(abs(n.z)<.41){
         float ornate=sin(32.*uv.x+1.2*cos(13.*uv.y))*sin(19.*uv.y+.74*sin(37.*uv.x));
         a*=.83+.14*smoothstep(-.35,.95,ornate)*warp;
         a*=.75+.27*smoothstep(.04,1.1,p.z+chalk*.29);
       }
     }
     if(m>.5&&m<1.5&&abs(p.x)<.81&&p.z<.027){
       float pattern=abs(abs(fract(p.y*.82)-.5)*1.43+abs(p.x)-.58);
       a+=vec3(.092,.064,.032)*(1.-smoothstep(.02,.045,pattern))*(.2+chalk);
       a*=.38+.65*smoothstep(.05,.52,abs(p.x)+mineral.r*.56);
     }
     // Keep a hairline of cold light from outside when the mains fail.
     // Only the installed fixtures follow the building's faulty transformer.
     float supply=current*(.91+.083*cos(t*2.11+p.y*.36));
     amb*=mix(.39,.081+.174*supply,hall);
     if(p.y<.02||p.y>21.99||p.z>9.1){
        // Wood lap joints and mineral runoff read in raking moonlight.
        float ice=step(9.5,m);
        float rain=smoothstep(.18,.63,texture2D(bark,uv*vec2(.45,.046)).r);
        float under=1.-smoothstep(0.,.81,abs(p.z-3.98));
        a*=.72+.24*rain+.13*chalk;
        a*=1.-.36*under*step(0.,p.z-3.9);
        float edge=smoothstep(9.,13.6,p.z+mineral.r*.91);
        amb+=vec3(.045,.091,.153)*(.073+.484*edge+.33*ice)*(.41+.59*max(0.,n.z));
        // The cold key grazes snow caps and the projecting timber bays.
        // Warm spill stays local to the two occupied rooms and gate lamps.
        float sky=.26+.74*max(0.,dot(n,normalize(vec3(-.57,-.44,.85))));
        amb+=vec3(.19,.36,.62)*sky*(.52+.41*edge+.42*ice)*(.59+.41*rain);
        if(p.y<0.){
           vec3 bay=vec3(p.x<0.?-9.396:5.47,p.x<0.?-4.56:-1.56,6.27);
           amb+=localLight(p,n,bay,vec3(1.69,.58,.125),2.41);
           amb+=localLight(p,n,vec3(sign(p.x)*3.82,-9.8,1.82),vec3(2.45,1.15,.37),1.57)*supply;
           amb+=localLight(p,n,vec3(0.,-3.1,3.83),vec3(1.24,.58,.22),3.58);
        }
        if(m>8.5&&m<9.5){
           float tiles=abs(fract(dot(p,vec3(.029,1.53,2.47)))-.5);
           a*=.54+.45*(1.-smoothstep(.438,.49,tiles));
        }
     }
     vec3 c=a*(amb+vec3(.89,.93,1.)*beam*(.12+.88*max(0.,dot(n,-L)))+vec3(1.,.433,.119)*f*(.18+.82*max(0.,dot(n,normalize(ll)))));
     // Snow bounce from the open portal edges the brass even if the
     // player has put the lamp away. Occlusion keeps the numerals legible.
     if(abs(p.x)<.447&&p.y>20.058&&p.y<20.572){
       float brassEdge=max(0.,dot(n,normalize(vec3(-.49,-.48,.8))));
       c+=a*vec3(.061,.091,.14)*(.3+1.7*brassEdge);
     }
     float spec=pow(max(0.,dot(n,normalize(v-L))),29.);
     c+=vec3(.85,.9,1.)*beam*spec*(.047+.34*metal)*(.4+chalk);
     c+=metal*vec3(.89,.52,.21)*(.003+.082*pow(1.-max(dot(v,n),0.),3.))*(.4+mineral.r);
     if(abs(p.x-6.52)<1.84&&abs(p.y-7.49)<1.84&&p.z<3.41){
       vec3 B=vec3(6.476,7.383,1.505)-p;
       float k=(.31+.69*mains)*(1.-smoothstep(1.08,1.69,length(B)))/(.29+dot(B,B));
       vec3 R=normalize(B);
       float hot=metal*pow(max(dot(n,normalize(v+R)),0.),29.);
       c+=vec3(.927,.536,.238)*k*(a*(.24+.76*max(dot(n,R),0.))+.114*hot);
       if(p.z<1.093&&p.z>1.076){
         vec2 q=max(vec2(0.),abs(p.xy-vec2(6.227,6.946))-vec2(.149,.196));
         c*=1.-.87*exp(-201.*dot(q,q));
       }
     }
     if(abs(p.y)<1.55&&abs(p.x)<1.53&&p.z<3.28){
        float porch=.069+.391*exp(-2.02*abs(p.x)-.91*abs(p.z-2.87));
        c+=vec3(1.,.442,.139)*a*porch;
        if(m>2.5&&m<3.5)c+=vec3(.086,.034,.014)*(.4+mineral.g);
        if(metal>.5)c+=vec3(.12,.076,.038)*(.53+.39*chalk)*pow(max(0.,dot(n,normalize(vec3(-p.x,-.98,3.51-p.z)+v))),12.);
     }
     if(p.z<.12){
       for(int i=0;i<4;i++){
          vec3 a=prints[i];
          vec2 delta=p.xy-a.xy;
          float dark=exp(-46.*dot(delta,delta)-9.*max(.0,a.z-.078));
          c*=1.-.89*dark*blockers[i/2].z*(1.-smoothstep(.018,.12,p.z));
       }
     }
     if(p.y>4.21&&p.y<5.44&&p.x>.77&&p.x<3.27&&p.z>1.03&&p.z<1.71){
       vec3 B=vec3(1.823,4.945,1.439)-p;
       float k=1./(1.+9.*dot(B,B));
       vec3 R=normalize(B);
       c+=vec3(.25,.429,.302)*k*(a*max(dot(n,R),0.)+metal*.66*pow(max(dot(n,normalize(v+R)),0.),31.));
       if(p.z<1.081&&p.x<1.67){
         vec2 d=p.xy-vec2(1.301,4.513);
         vec2 q=vec2(dot(d,vec2(.920,.393)),dot(d,vec2(.393,-.920)));
         float handle=length(max(vec2(0.),abs(q-vec2(-.007,-.006))-vec2(.018,.046)));
         float slide=length(max(vec2(0.),abs(q-vec2(.05,.067))-vec2(.091,.019)));
         c*=1.-.83*inCase*exp(-square(32.*min(slide,handle)));
         c*=1.-.47*smoothstep(.063,.16,abs(p.y-4.52));
       }
       if(p.z<1.045)c*=1.-.91*exp(-square(8.*length(p.xy-vec2(2.792,4.554))));
     }
     if(m>2.5&&m<3.5){
       // Glazing. Pool light on the wet mullions, with ice along the edges.
       float grime=smoothstep(.27,.72,.41*mineral.r+.43*patina+.2*chalk);
       float bar=smoothstep(.035,.12,abs(cos(p.y*5.81+1.57)))*smoothstep(.051,.124,abs(sin(p.z*8.1)));
       c+=dye.rgb*(.014+.125*grime)*(.39+.61*bar)*(.45+.55*max(0.,sin(p.x*.88+p.y*.41)))*(.68+.32*cos(p.z));
       if(p.y<-.56&&dye.r>.28){
         float curtain=.39+.61*smoothstep(.13,.69,abs(sin(12.4*p.x+.47*patina)));
         float transom=.11+.89*smoothstep(.053,.29,abs(sin(p.z*2.32)));
         float shade=1.;
         if(p.x<0. && windowTime>=0. && windowTime<5.){
           float x=p.x+9.396+.83-1.72*smoothstep(0.,.8,windowTime)*.49-.99*smoothstep(2.6,4.5,windowTime);
           float z=p.z-6.79-.036*sin(t*2.4);
           float head=length(vec2(x+.073,z)*vec2(6.6,4.9));
           float body=length(vec2(x,max(0.,z+.44))*vec2(3.14,3.96));
           shade=1.-.96*(1.-smoothstep(.75,1.22,min(head,body)));
         }
         c+=dye.rgb*shade*(.5+.68*curtain)*(.59+.57*transom)*(.47+1.94*supply)*(.63+.55*patina);
       }
       c*=mix(.91,.42,hall);
     }
     if(m>3.5&&m<4.5){
       c+=dye.rgb*(.39*supply+surge*.32+.008);
       if(p.y<0.) c+=dye.rgb*(.41+supply*1.32)*(.62+.55*chalk);
     }
     if(p.y<-.8 && abs(p.x)<1.68 && p.z>5.8 && p.z<9.34 && m>5.5&&m<6.5)
       c+=dye.rgb*(.29+.24*supply);
     if(m>4.5&&m<5.5){
       float env=pow(1.-abs(v.z),3.);
       float ripple=.06*chalk+.19*patina;
       vec3 r=reflect(-v,n);
       vec2 w=p.xy+r.xy*((3.85-p.z)/max(.02,r.z))+ripple;
       float glint=exp(-square(w.x*.41))*exp(-square((w.y-20.)*.54));
       c+=env*vec3(.19,.34,.41)*(.33+mineral.r)*(.14+glint*.86+abs(sin(1.04*w.y))*.15);
       c+=vec3(1.,.153,.042)*heat*env*.28/(1.+square((w.x-.13)*.65));
     }
     if(m>5.5&&m<6.5)c+=dye.rgb*(.064+.77*move+.69*beam);
     if(m>6.5&&m<7.5)c=c*.106+vec3(.008,.021,.042)*pow(1.-abs(dot(n,v)),3.)*(.3+chalk);
     if(wickPower>.0&&hall>.0){
       vec3 K=wickPos-p;
       float lam=wickPower/(.09+dot(K,K)*3.2);
       c+=vec3(.49,.172,.028)*lam*(m>6.5?.1:.38)*(.061+.939*max(0.,dot(n,normalize(K))))*(.45+chalk);
       if(p.z<.06)c*=1.-.82*exp(-dot(K.xy-vec2(-.28,-.13),K.xy-vec2(-.28,-.13))*8.);
     }
     float eclipse=move*hall*(1.-min(1.,heat*3.));
     float emergency=1.-smoothstep(.012,.43,beam);
     float outwave=1.-smoothstep(.0,3.9,abs(p.y-21.1*trip));
     outwave*=smoothstep(.02,.23,trip)*(1.-smoothstep(.79,1.,trip));
     c*=1.-emergency*clamp(.74*failure+.38*outwave,.0,.88);
     c+=vec3(.003,.007,.013)*failure*max(.0,dot(n,normalize(vec3(.36,.83,.49))));
     if(p.x>4.16&&p.y>10.9)c+=vec3(.113,.008,.005)*failure*(.54+.45*cos(t*2.9))/(1.+.54*square(p.x-8.2)+.19*square(p.y-11.6));
     if(abs(p.x)<3.8&&p.y>4.8&&p.z<6.)c+=vec3(.034,.012,.002)*outwave;
     c*=1.-.72*eclipse*(1.-smoothstep(.015,.4,beam));
     if(m>3.5&&m<4.5&&p.z>1.41)c*=1.-.79*eclipse;
     if(m<3.5)c*=1.-.45*hall*exp(-square(5.*(abs(p.x)-3.67)))*exp(-p.z);
     float sh=clamp(1.-max(abs(p.x)*.19,abs((p.y-11.)*.091)),0.,1.);
     c+=vec3(.0018,.0038,.0071)*min(1.,d*.063)*(.4+sh);
     float veil=smoothstep(16.,104.,d)*(.23+fog*.42);
     c=mix(c,vec3(.029,.052,.093),veil);
     c=mix(c,vec3(.044,.084,.128),smoothstep(22.,98.,d)*(.21+.17*patina)*(1.-smoothstep(.2,5.4,p.z)));
     c*=1.-dread*hall*(.67-.59*smoothstep(.05,.476,beam));
     // Project on the actual lit surface. The radius is clipped in three
     // dimensions so a stain near a skirting board cannot bleed upstairs.
     if (spillCount>0 && hall>.0 && p.z<3.2) {
       float stain=0.;
       for(int j=0;j<12;j++){
         if(j>=spillCount) break;
         vec3 d0=p-spills[j].xyz;
         float size=spills[j].w;
         if(dot(d0,d0)>size*size || size<.001)continue;
         vec3 r=d0/size;
         vec2 uv=abs(n.z)>.6?r.xy:vec2(dot(r.xy,vec2(n.y,-n.x)),r.z);
         if(abs(n.z)<.6 && size>.59)continue;
         float irregular=.13*sin(11.*atan(uv.y,uv.x+.0001))+.64*(chalk-.5)+.52*(mineral.g-.5);
         float edge=length(uv*vec2(1.21,.99))+.42*irregular;
         vec2 scatter=uv*9.;
         vec2 centre=fract(sin(dot(floor(scatter),vec2(31.,7.8)))*vec2(3725.,1904.));
         float spot=1.-smoothstep(.083,.222,length(fract(scatter)-.19-.59*centre));
         float drips=spot*step(.72,centre.x)*(1.-smoothstep(.25,.94,length(uv)));
         stain=max(stain,max(drips,1.-smoothstep(.395,.47,edge)));
       }
       vec3 wet=vec3(.202,.004,.005)*(.049+beam*.41+.22*heat+.34*c.r);
       wet+=vec3(.139,.067,.059)*pow(max(0.,dot(n,v)),28.)*beam*(.43+chalk);
       c=mix(c,c*vec3(.21,.033,.057)+wet,stain*.94);
     }
     // The returning bulb moves from the far side of the locks to the
     // threshold. The fallen reflector grazes the stone and the wet iron.
     if (lastPlate>0. && p.y>14. && abs(p.x)<4.5) {
       vec3 delta=returnLamp.xyz-P;
       float sq=dot(delta,delta);
       vec3 dir=delta*inversesqrt(.0001+sq);
       float glow=returnLamp.w/(.236+sq);
       float rim=pow(max(0.,dot(n,normalize(v+dir))),26.);
       float amb=max(0.,.29+.71*dot(n,dir));
       c+=glow*vec3(1.,.492,.183)*(a*(.9*amb+.204)+(.036+.291*metal)*rim+.012);
       // The player's silhouette crosses the light while the gate rises.
       if (p.y>20.41 && p.y<20.93 && lastPlate<5.25) {
         vec2 shade=p.xz-vec2(.34-.52*smoothstep(3.59,4.44,lastPlate),1.56);
         float person=1.-smoothstep(.22,.336,length(shade*vec2(1.02,.82)));
         person=max(person,(1.-smoothstep(.469,.624,abs(shade.x)))*(1.-smoothstep(-.32,-.144,shade.y)));
         c*=1.-.79*person*smoothstep(3.19,3.66,lastPlate)*(1.-smoothstep(4.17,4.83,lastPlate));
       }
       if(p.x< -1.72 && abs(p.y-17.6)<1.74){
         vec3 H=vec3(-3.39,17.6,2.47)-p;
         float sconce=smoothstep(5.11,6.8,lastPlate);
         c+=vec3(1.,.503,.24)*sconce*(a*(.2+.64*max(.0,dot(n,normalize(H))))+.021)/(.56+dot(H,H));
       }
       if (p.x< -2.1 && abs(p.y-17.51)<.401 && abs(p.z-.86)<.05 && lastPlate>7.21) {
         vec2 D=P.xy-droppedGun.xy;
         vec2 uvGun=vec2(dot(D,droppedGun.zw),dot(D,droppedGun.wz*vec2(1.,-1.)));
         float contact=max(.0,droppedHeight-P.z);
         float blur=.005+.34*contact;
         float shadow=length(vec2(max(abs(uvGun.x)-.091,.0),uvGun.y-.027));
         shadow=min(shadow,length(vec2(uvGun.x+.054,max(abs(uvGun.y+.024)-.048,.0))));
         c*=1.-(.85-.54*smoothstep(.021,.269,contact))*(1.-smoothstep(.014,.038+blur,shadow));
       }
       if (lastPlate>10.44 && p.y>20.29 && p.y<22. && abs(p.x)<1.5 && p.z<2.34) {
         float seep=smoothstep(10.594,11.18,lastPlate)+.37*smoothstep(10.93,14.69,lastPlate);
         vec2 q=p.xy-vec2(-.119,20.995);
         vec2 r=q*vec2(1.,.847);
         float shape=length(r)+.087*(chalk-.5)+.154*(mineral.g-.5)+.036*sin(10.*atan(r.y,r.x+.0001));
         float edge=1.-smoothstep(.506*seep,.521*seep,shape);
         vec2 drops=uv*vec2(13.,14.);
         vec2 seed=fract(sin(vec2(11.14,31.2)*dot(floor(drops),vec2(11.45,81.3)))*3924.);
         float beads=(1.-smoothstep(.035,.18*seed.y+.051,length(fract(drops)-.21-.54*seed)))*
           step(.49,seed.x)*(1.-smoothstep(.52,1.21,length(r)));
         float contact=1.-smoothstep(.21,.42,length(q*vec2(.74,1.25)));
         float pool=smoothstep(10.681,10.837,lastPlate)*max(edge,beads);
         float stain=0.;
         if(p.z<.059){
           c*=1.-.895*contact;
           stain=pool;
         }else if(metal>.1 && abs(p.y-20.61)<.187){
           float drip=.471+.072*cos(31.*p.x)+.124*sin(81.*p.x);
           float trail=abs(p.x+.126)+.571*p.z+chalk*.263+.047*cos(412.*p.x);
           stain=max(1.-smoothstep(drip,drip+.132,trail),beads*.84)*smoothstep(10.468,10.735,lastPlate);
         }
         vec3 wet=vec3(.117,.0021,.003)*(.227+.17*min(1.,beam)+.39*glow+.26*chalk);
         wet*=mix(.76,1.22,smoothstep(.39,.58,mineral.g))*(1.-.31*contact);
         float reflection = max(0.,dot(normalize(vec3(n.xy+.037*(mineral.rg-.5),n.z)),normalize(v+vec3(-.81,-1.61,.41))));
         wet+=vec3(.521,.167,.113)*pow(reflection,51.)*(.161+.87*chalk);
         if(metal>.1) wet*= .42+.53*chalk;
         wet+=vec3(.78,.352,.223)*glow*pow(max(0.,dot(n,normalize(dir+v))),52.)*(.2+.79*chalk);
         wet+=vec3(.178,.079,.067)*pow(1.-abs(dot(n,v)),4.)*(.13+.52*chalk);
         c=mix(c,c*vec3(.174,.042,.087)+wet,stain*.971);
       }
     }
     if(otherWalk.y>0.&&abs(p.x)<.62&&p.z<.037&&p.y>otherWalk.x-.23&&p.y<21.84){
       float index=floor((p.y-otherWalk.x)/.669+.5);
       float side=mod(index,2.),heel=p.y-otherWalk.x-.669*index;
       float px=p.x-.107*(2.*side-1.)-.056*sin(index*.87);
       vec2 loc=vec2(heel*2.92,px*4.78+heel*(side-.5)*.74)+.5;
       if(min(loc.x,loc.y)>0.&&max(loc.x,loc.y)<1.){
         float weight=smoothstep(.0,.33,otherWalk.y-index);
         vec2 st=vec2((side+loc.x)*.5,loc.y);
         float tread=texture2D(bootInk,st).a;
         float crust=texture2D(slate,p.xy*5.86).b;
         float wet=weight*tread*(.44+.56*smoothstep(.08,.78,crust));
         c=mix(c,vec3(.119,.163,.214)*(.472+.74*crust)*(.44+.9*beam),wet);
       }
     }
     gl_FragColor=vec4(max(c,vec3(.0004)),1.);
   }`,
  });
  return mat;
}
