export function createBodyMaterial(T, U, bones, V, { torso, torch, pistol }) {
  const uniforms = {
    weave04: U.fleece || { value: null },
    tailor: { value: U.fleece ? 1 : 0 },
    frames: { value: bones.map((b) => b.matrixWorld) },
    panel: U.pulse || { value: 0 },
    opening: U.opening || { value: 1 },
    barrel: { value: V(0, 0, -72) },
    along: { value: V(0, 1, 0) },
    carried: { value: 0 },
    beamStrength: U.light04 || { value: 0 },
    contactPt: { value: V() },
    northLight: { value: 0 },
    soak: { value: 0 },
    indoors: { value: 1 },
    ember: { value: V() },
    heat: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms,
    vertexShader: `
        attribute float joint; attribute vec4 softJoint,sew04;
        attribute vec4 dye;
        uniform mat4 frames[${bones.length}];
        uniform float carried;
        varying vec4 fabric;
        varying vec3 N,W,P;
        void main(){
          mat4 pose=frames[int(joint)];
          W=(pose*vec4(position,1.)).xyz;
          P=position*1000.;
          N=normalize(mat3(pose)*normal);
          if(softJoint.w!=0.)P.y=softJoint.w;
          if(softJoint.y>0.){
            mat4 dest=frames[int(softJoint.x)];
            // Root flexes about its own pivot in the palm's basis. Both frames
            // share the same translation after the pivot has been removed.
            vec3 end=softJoint.z<0.?pose[3].xyz+mat3(dest)*position
              :(dest*vec4(position-vec3(0.,softJoint.z,0.),1.)).xyz;
            W=mix(W,end,softJoint.y);
            N=normalize(mix(N,mat3(dest)*normal,softJoint.y));
          }
          fabric=dye;
          if(abs(joint-${torso.userData.slot}.)<.1 && dye.w<.5 && position.z<.62)fabric.w=-1.;
          if(sew04.z>0.){
            mat4 a=frames[int(sew04.x)],b=frames[int(sew04.y)];
            vec3 p=position-vec3(0.,0.,sew04.z);
            W=mix((a*vec4(position,1.)).xyz,(b*vec4(p,1.)).xyz,sew04.w);
            N=normalize(mix(mat3(a)*normal,mat3(b)*normal,sew04.w));
            fabric.w=-2.;
          }
          gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
          // Only the held items use the foreground depth band. World-space
          // anchors, the uncollected weapon, glass, and the sight stay put.
          if(joint>=${torch.userData.slot}.&&joint<${pistol.userData.slot}.)
            gl_Position.z-=carried*.095*gl_Position.w;
        }`,
    fragmentShader: `
        varying vec4 fabric;
        varying vec3 N,W,P;
        uniform float panel,opening,indoors,heat,soak,tailor,beamStrength;
        uniform vec3 contactPt;
        uniform float northLight;
        uniform sampler2D weave04;
        uniform vec3 ember,barrel,along;
        float hash(vec2 p){return fract(52.98*fract(dot(floor(p),vec2(.06711,.005837))));}
        float fibre(vec2 p){
          vec2 k=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(hash(k),hash(k+vec2(1.,0.)),f.x),mix(hash(k+vec2(0.,1.)),hash(k+1.),f.x),f.y);
        }
        float bell(float x){return exp(-x*x);}
        void main(){
          vec3 v=normalize(cameraPosition-W),n=normalize(N);
          vec2 uv=vec2(P.x+.622*P.y,P.z-.47*P.y);
          float scale=max(fwidth(uv.x),fwidth(uv.y));
          float detail=1.-smoothstep(1.3,4.3,scale);
          float grain=mix(.5,hash(uv*1.48),detail);
          float skin=step(.5,fabric.w)*(1.-step(1.9,fabric.w));
          float metal=step(1.99,fabric.w)*(1.-step(2.5,fabric.w));
          float cloth=1.-step(.5,fabric.w);
          float nail=step(1.35,fabric.w)*skin;
          float bump=detail*mix(.041,.13,cloth);
          n=normalize(n+bump*vec3(grain-.5,hash(uv*1.6)-.5,hash(uv.yx)-.5));
          if(dot(n,v)<0.)n=-n;
          vec3 key=normalize(vec3(-.46,.79,.69)),fill=normalize(vec3(.6,-.5,.48));
          vec3 sky=mix(vec3(.41,.67,1.),vec3(.32,.912,1.)+opening*vec3(.27,.23,.46),indoors);
          vec3 ceiling=normalize(vec3(1.88,2.53,2.93)-W);
          vec3 glow=ember-W;
          float fire=heat/(.057+dot(glow,glow));
          float fresnel=pow(1.-max(.0,dot(v,n)),3.);
          float kd=max(.0,dot(n,key)),kf=max(.0,dot(n,fill));
          float spec=pow(max(.0,dot(n,normalize(v+key))),48.);

          float wet=soak*(1.-.67*cloth);

          float yarn=fibre(uv*.185);
          float weave=(1.-smoothstep(.49,1.63,scale))*(.67*cos(uv.y*3.18+.68*sin(uv.x*4.21))+.42*sin(uv.x*3.71));
          float selvedge=bell((P.z-302.)/1.4)*step(1.,length(P.xy)/34.);
          float spin=atan(P.z,P.x+.001)*57.;
          float knurl=cos(spin+P.y*1.71)*cos(P.y*1.71-spin);
          float scuff=fibre(vec2(uv.x*.137,uv.y*3.12));

          vec3 albedo=fabric.rgb*(1.+.22*(grain-.5)+.07*weave*cloth)*(1.-.33*wet);
          float tuck=sin(P.z*.027+1.55*sin(P.x*.037)+sin(.041*P.y));
          float ribbing=cos(P.z*.65+P.x*.076);
          float velour=(.91+.09*smoothstep(-1.,.24,tuck))*(1.+detail*.06*ribbing);
          albedo*=mix(1.,velour*(.84+.34*yarn+.15*weave+.34*selvedge),cloth);
          if(tailor>.5 && fabric.w<-.5){
            float bib=1.-step(1.5,-fabric.w);
            vec2 topUV=vec2(.5035-P.x*.00188,.016+.0016*P.z);
            vec2 armUV=vec2(.069+.047*sin(atan(P.y,P.x)+.28),.817-.00096*P.z);
            vec2 sewUV=clamp(mix(armUV,topUV,bib),.016,.988);
            float fleecy=texture2D(weave04,sewUV).g;
            float surface=mix(.69,smoothstep(.0,54.,P.y)*(1.-smoothstep(532.,638.,P.z)),bib);
            vec3 canvas=vec3(.91,.94,1.01)*pow(fleecy,1.9)*(.77+.19*grain);
            float ash=bell((P.x-1.)/3.7)*bib*smoothstep(25.,95.,P.y)*(1.-smoothstep(517.,564.,P.z));
            canvas+=vec3(.063,.066,.067)*ash*(.7+.27*cos(P.z*2.03));
            float shoulder=1.-smoothstep(-24.,80.,P.z);
            canvas=mix(canvas,mix(vec3(.034,.037,.04),canvas,.18),shoulder*(1.-bib));
            float piping=bell((abs(P.x)-152.+.26*(P.z-461.))/2.2)*smoothstep(385.,421.,P.z)*bib;
            float doubleSeam=bell((abs(P.x)-17.)/1.6)*bib*smoothstep(104.,131.,P.y);
            albedo=mix(albedo,canvas*(1.-wet*.34),surface*.82);
            albedo+=vec3(.012,.014,.016)*(piping+doubleSeam)*(.6+.4*sin(P.z*1.54));
          }
          albedo*=mix(1.,.92+.22*yarn+.11*knurl*detail+.09*scuff,metal);
          albedo*=1.+skin*.09*sin(.065*P.x+.084*P.y);
          float tip=smoothstep(62.,92.,P.y);
          float knuckle=bell((P.y-41.)/6.)+.7*bell((P.y-67.)/4.);
          float crease=bell((P.y-40.-.04*P.x*P.x)/.59)+bell((P.y-66.-.05*P.x*P.x)/.57);
          albedo*=1.+skin*(.127*(yarn-.5)-.271*crease*detail);
          albedo+=skin*vec3(.047,.009,.008)*(tip+.46*knuckle);
          albedo+=vec3(-.036,.024,.011)*skin*bell((P.x-4.+5.*sin(P.y*.076))/1.3)*smoothstep(8.,43.,P.y);
          vec3 diffuse=sky*(.081+.33*kd)+vec3(.079,.098,.165)*(.51+kf)*(1.-.37*indoors);
          diffuse+=vec3(.77,.87,.94)*max(0.,dot(n,ceiling))*panel*indoors;
          vec3 slant=normalize(vec3(.24,-.33,.91));
          float wrap=max(0.,dot(n,slant)*.68+.32);
          diffuse+=vec3(.074,.118,.155)*(.6+wrap)*cloth;
          diffuse+=vec3(.018,.037,.079)*skin*wrap;
          vec3 col=albedo*diffuse;
          float bounce=beamStrength*(1.-smoothstep(.061,.214,distance(contactPt,W)));
          col+=albedo*bounce*vec3(1.,.921,.831)*(.52+.85*max(0.,dot(n,v)));
          col*=1.+.076*cloth+.23*metal;
          col*=1.+skin*indoors*vec3(.17,.17,.14);
          float threadSheen=cloth*(.4+.6*grain)*(.62+.38*tuck);
          col+=sky*((.003+.011*kd+.042*wet+.027*threadSheen)*fresnel+(.008+.018*nail+.094*wet)*spec);
          col+=vec3(.023,.012,.008)*skin*(.38+.62*kf)*max(0.,dot(-key,n)+.39);
          float sheen=pow(max(0.,dot(n,normalize(v+fill))),42.);
          col+=vec3(.11,.224,.201)*sheen*(.028+metal*.59+.09*skin);
          col+=sky*metal*(.119+.11*knurl*detail)*pow(max(0.,dot(n,normalize(v+slant))),28.);
          col+=metal*sky*.048*pow(fresnel,.46)*(.78+.35*scuff);
          col+=skin*vec3(.012,.008,.006)*(1.-wrap);
          // Secondary skin folds shift over the tendons as the hand clenches.
          float wrinkles=.89*bell((P.y-37.9-.025*P.x*P.x-.47*yarn)/.39)+.61*bell((P.y-42.6-.021*P.x*P.x+.56*yarn)/.47)
             +.72*bell((P.y-64.-.03*P.x*P.x-.46*yarn)/.43);
          float valley=smoothstep(6.4,10.9,abs(P.x))*(1.-smoothstep(10.98,14.,abs(P.x)));
          col*=1.-skin*(1.-nail)*(.16*wrinkles*detail+.18*valley+.11*knuckle);
          col=mix(col,col*vec3(1.13,1.16,1.24)+.012*spec,nail);
          float grip=skin*smoothstep(.28,.85,abs(n.z));
          col*=1.-.09*grip;
          col+=cloth*vec3(.01,.012,.017)*smoothstep(.31,.76,wrap)*threadSheen;
          if(W.y>190.&&W.y<212.){
            col*=mix(vec3(.47,.48,.54),vec3(.78,.735,.59),metal);
            // Cool spill as the portcullis lifts catches the blued slide.
            col+=northLight*(albedo*vec3(.43,.59,.86)*(.44+wrap)+sky*metal*(.148*fresnel+.218*sheen));
            // Raking light from the last wall sconce as the slide tumbles.
            if(W.x< -1.715 && W.y>207. && W.y<209.11){
              vec3 h=vec3(-4.59,207.6,5.59)-W;
              vec3 l=normalize(h);
              float reach=smoothstep(1.715,2.56,-W.x);
              float reflection=pow(max(0.,dot(n,normalize(l+v))),31.);
              col+=reach*vec3(1.,.658,.342)*(albedo*(.22+max(.0,dot(n,l)))+
                metal*(.117*fresnel+.781*reflection))/(.63+.25*dot(h,h));
            }
            vec3 B=vec3(.623,194.945,4.57)-W;
            float k=1./(1.+8.*dot(B,B));
            vec3 R=normalize(B);
            col+=vec3(.44,.701,.553)*k*(albedo*max(dot(n,R),0.)+metal*.54*pow(max(dot(n,normalize(v+R)),0.),17.));
          }
          col+=fire*vec3(.721,.105,.036)*(albedo*(.08+max(0.,dot(n,normalize(glow+vec3(0.,0.,.001)))))+.022*fresnel);
          // Reflected window light is stopped by the torso on its far side.
          float slit=smoothstep(.19,.85,n.y+.25*n.z);
          float relief=(.52+.47*slit+.18*wrap);
          col*=mix(vec3(1.),vec3(1.02,.86,.77)*relief,indoors*cloth);
          col*=mix(vec3(1.),vec3(1.03,.82,.78)*(.65+.37*slit+.19*wrap),indoors*skin);
          col+=indoors*cloth*vec3(.006,.014,.017)*slit*fresnel;
          if(wet>.01&&W.y>117.&&W.y<174.){
            float sheen=pow(max(0.,dot(n,normalize(v+normalize(vec3(.19,.48,.77))))),24.);
            float frost=smoothstep(.62,.84,grain)*fibre(uv*.054);
            float skyLight=.23+.77*max(0.,dot(n,normalize(vec3(-.23,-.18,.92))));
            col+=vec3(.046,.076,.102)*wet*(.19*skin+.68*sheen+.176*wrap);
            col+=vec3(.054,.094,.137)*wet*cloth*skyLight*(.31+.87*threadSheen+.64*frost);
          }
          if(metal>.01){
             vec3 D=W-barrel;
             float a=dot(D,along);
             float span=1.-smoothstep(-.078,.019,a);
             if(fabric.w>2.32){
               // Subtle brushed facets on the grip, with a warm edge only
               // at the front lip when the emitter is powered.
               col*=vec3(.68,.637,.60);
               col+=vec3(.047,.045,.039)*spec*.65;
               col+=vec3(.335,.39,.361)*smoothstep(.115,.12,a)*beamStrength*(.12+fresnel);
             }
             col*=1.-.32*span*(1.-smoothstep(.022,.037,length(D-along*a)));
           }
           if(fabric.w>2.5)col=fabric.rgb;
          gl_FragColor=vec4(col,1.);
        }`,
  });
  return { uniforms, material };
}
