export function createPostPipeline(THREE, renderer, camera, U) {
  // Depth based contact shading, eyelids and film response.
  const rt = new THREE.WebGLRenderTarget(1, 1, {
    samples: 0,
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? THREE.HalfFloatType
      : THREE.UnsignedByteType,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  const post = new THREE.Scene(),
    ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // Diffusion before tone mapping. Downsample four bilinear footprints,
  // isolate bright sources, then spread their energy in a separable kernel.
  const diffusion = [0, 1].map(
    () =>
      new THREE.WebGLRenderTarget(1, 1, {
        type: rt.texture.type,
        depthBuffer: false,
      }),
  );
  const optics = new THREE.Scene();
  const opticPass = {
    image04: { value: rt.texture },
    step04: { value: new THREE.Vector2() },
    first04: { value: 1 },
  };
  optics.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: opticPass,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 t;void main(){t=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `varying vec2 t;uniform vec2 step04;uniform sampler2D image04;uniform float first04;
    vec3 tap(vec2 d){return texture2D(image04,t+d).rgb;}
    void main(){
      vec2 k=step04;
      vec3 c;
      if(first04>.5){
        c=.25*(tap(k)+tap(-k)+tap(vec2(-k.x,k.y))+tap(vec2(k.x,-k.y)));
        float brightness=max(c.r,max(c.g,c.b));
        c=min(c,vec3(1.78))*smoothstep(.108,.47,brightness);
      }else{
        c=tap(vec2(0.))*.227027;
        c+=.316216*(tap(1.384615*k)+tap(-1.384615*k));
        c+=.07027*(tap(3.230769*k)+tap(-3.230769*k));
      }
      gl_FragColor=vec4(c,1.);
    }`,
      }),
    ),
  );
  function scatter() {
    const a = diffusion[0],
      b = diffusion[1];
    const stride = 1.42 * Math.max(0.79, a.height / 222);
    opticPass.image04.value = rt.texture;
    opticPass.first04.value = 1;
    opticPass.step04.value.set(1 / rt.width, 1 / rt.height);
    renderer.setRenderTarget(a);
    renderer.render(optics, ortho);
    opticPass.first04.value = 0;
    opticPass.image04.value = a.texture;
    opticPass.step04.value.set(stride / a.width, 0);
    renderer.setRenderTarget(b);
    renderer.render(optics, ortho);
    opticPass.image04.value = b.texture;
    opticPass.step04.value.set(0, stride / b.height);
    renderer.setRenderTarget(a);
    renderer.render(optics, ortho);
  }
  const fx = {
    ...U,
    shaft: { value: 0 },
    sourceGlass: { value: new THREE.Vector3() },
    sourceAxis: { value: new THREE.Vector3() },
    aperture: { value: new THREE.Vector3(0, 0, 1) },
    localLens: { value: 0 },
    breathing: { value: 0 },
    haze04: { value: diffusion[0].texture },
    toWorld: { value: new THREE.Matrix4() },
    observer: { value: camera.position },
    wakeBlur: { value: 0 },
    closed: { value: 0 },
    postMode: { value: 0 },
    picture: { value: rt.texture },
    depth: { value: rt.depthTexture },
    res: { value: new THREE.Vector2() },
  };
  post.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: fx,
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec2 t;void main(){t=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader: `varying vec2 t;uniform sampler2D picture,depth,haze04,windMap;uniform mat4 toWorld;uniform vec3 observer;uniform float heightBase,squall,tm,submerged,localLens,breathing,light04,shaft;uniform vec3 sourceGlass,sourceAxis;uniform vec3 beams[2],directions[2]; uniform vec3 aperture;uniform float postMode,shutter,wakeBlur,closed,plunge,climax,strike,maw,sink;uniform vec2 res;
      float zAt(vec2 p){return .023/(1.0-.9999342857*texture2D(depth,p).x);}
      vec3 tone(vec3 c){return clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),.0,1.);}
      void main(){
        float z=zAt(t),ao=0.;
        vec2 source=t;
        vec3 c=texture2D(picture,clamp(source,.001,.999)).rgb;
        if(postMode>.5){
          // Blend subpixel silhouettes along the local high-contrast edge.
          vec2 px=1./res;
          vec3 l=texture2D(picture,t-vec2(px.x,0.)).rgb,r=texture2D(picture,t+vec2(px.x,0.)).rgb;
          vec3 u=texture2D(picture,t+vec2(0.,px.y)).rgb,b=texture2D(picture,t-vec2(0.,px.y)).rgb;
          vec3 w=vec3(.21,.72,.07);
          vec2 edge=vec2(dot(u-b,w),dot(l-r,w));
          float span=length(edge);
          float contrast=smoothstep(.035,.36,span/(.05+dot(c,w)));
          edge=px*edge/(span+.0003);
          vec3 antialias=.5*(texture2D(picture,t+.74*edge).rgb+texture2D(picture,t-.74*edge).rgb);
          c=mix(c,.73*antialias+.0675*(l+r+u+b),contrast*.56);
          c+=.183*(1.-contrast)*(c-.25*(u+l+b+r));
          c=max(vec3(0.),c);
        }
        if(z<20.&&climax<5.&&postMode>.5){
          float radius=clamp(.048*res.y/z,5.,.054*res.y);
          int taps=postMode>1.5?5:3;
          for(int i=0;i<5;i++){
            if(i>=taps)break;
            float a=float(i)*2.39996;
            vec2 dir=vec2(cos(a),sin(a))*radius*(.17+float(i)*.16)/res;
            float near=z-zAt(t+dir);
            float far=zAt(t-dir)-z;
            // A silhouette can fall on either side of the pair. Do not
            // darken the distant wall behind a much closer foreground edge.
            float dz=max(abs(near),abs(far));
            ao+=smoothstep(.008,.046,near-far)*(1.-smoothstep(.055,.22,dz));
          }
          c*=1.-(postMode>1.5?.105:.15)*ao;
        }
        // Physical depth in metres. The circle of confusion scales with
        // dioptres, so the same pull works on a tiny bell and a distant ridge.
        // In normal play the branch is closed. In the offline pass we can
        // afford an aperture with many more taps than an interactive frame.
        if(aperture.y>0.&&postMode>.5){
          float focal=1./max(.026,aperture.x);
          float defocus=min(.026,aperture.y*abs(1./z-focal));
          if(defocus*res.y>.54){
            vec3 blur=c;float count=1.;
            float jitter=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
            for(int i=1;i<=42;i++){
              float a=float(i)*2.39996+jitter;
              vec2 d=defocus*sqrt(float(i)/42.)*vec2(cos(a)*res.y/res.x,sin(a));
              float d2=zAt(t+d);
              float take=1.-smoothstep(.08,.32,abs(1./d2-1./z))*(1.-smoothstep(.05,.45,abs(1./d2-focal)));
              take*=.17+.83*smoothstep(z*.72,z*.98,d2);
              vec3 v=texture2D(picture,t+d).rgb;
              take*=1.+min(.82,dot(v,vec3(.13,.4,.07)));
              blur+=take*v;
              count+=take;
            }
            c=mix(c,blur/count,smoothstep(.54,1.54,defocus*res.y));
          }
        }
        c*=aperture.z;
        // Momentary loss of near focus on the first blink. Normal play
        // never pays for these taps, and reduced motion skips the effect.
        if(wakeBlur>.01){
          vec3 falloff=c;
          for(int i=1;i<=9;i++){
            float a=2.4*float(i);
            vec2 dp=vec2(cos(a),sin(a))*(.0041*wakeBlur*sqrt(float(i)))*vec2(res.y/res.x,1.);
            falloff+=texture2D(picture,t+dp).rgb;
          }
          c=mix(c,.1*falloff,smoothstep(.0,.4,wakeBlur));
        }
        if(postMode>.5){
          // Project a point back onto this sightline. The shallow banks of
          // ice dust remain in the valley as the player looks around.
          if(z>3.&&observer.y>5.1&&(observer.y<190.||observer.y>212.)&&submerged<.5&&climax<3.){
            vec3 ray=(toWorld*vec4(t*2.-1.,1.,1.)).xyz;
            float span=min(z,41.);
            vec3 field=observer+ray*span*.68;
            vec2 p=vec2(field.x*.29+field.y*.103+tm*(.089+.2*squall),field.z*.81+.066*field.y);
            float billow=texture2D(windMap,p/256.).r*.68+texture2D(windMap,(p*2.9+vec2(.42*tm,7.))/256.).r*.32;
            float slope=field.z-heightBase-.35;
            float dust=exp(-abs(slope)*.61)*smoothstep(.13,.96,billow)*smoothstep(3.,24.,span);
            c=mix(c,vec3(.036,.08,.135),dust*(.28+.38*squall));
          }
          c+=texture2D(haze04,t).rgb*.173;
          // A short cone of light in ice crystals or dust. Stop at the
          // visible wall and start just beyond the actual glass emitter.
          if(light04>.012&&z>.6&&submerged<.5){
             vec3 ray=(toWorld*vec4(t*2.-1.,1.,1.)).xyz;
             vec3 f=observer-beams[0];
             float span=min(z,10.);
             float scatter=0.;
             for(int i=0;i<4;i++){
                float dis=.68+(float(i)+.53)*.25*(span-.68);
                vec3 v=f+ray*dis;
                float a=dot(normalize(v),directions[0]);
                scatter+=(.45*smoothstep(.936,.985,a)+.47*smoothstep(.971,.997,a))/(1.+.161*dis*dis);
             }
             float level=.47+texture2D(windMap,t*.097+vec2(.018,-.005)*tm).r;
             c+=vec3(.0026,.0028,.0031)*light04*scatter*level*max(0.,span-.68)*(.81+squall);
          }
        }
        // Local single scattering projected from the end of the barrel.
        // Work in metres along the optical axis. A continuous closest-point
        // test avoids bright slices on small targets and costs no extra pass.
        if(shaft>.001&&light04>.012&&z>.13&&submerged<.5){
          vec3 ray=(toWorld*vec4(t*2.-1.,1.,1.)).xyz;
          vec3 f=observer-sourceGlass;
          float axial=dot(ray,sourceAxis);
          float start=-dot(f,sourceAxis);
          if(axial>.28&&start>.056&&axial*z>start){
            vec3 stepRay=ray/axial;
            vec3 atGlass=f+stepRay*start;
            vec3 slope=stepRay-sourceAxis;
            float u=-dot(atGlass,slope)/max(.0001,dot(slope,slope));
            float endZ=min(1.34,axial*z-start);
            float s=clamp(u,.0,endZ);
            float d=length(atGlass+slope*s);
            float rad=.026+.158*s;
            float shell=1.-smoothstep(.31,1.75,d/rad);
            float core=1.-smoothstep(.13,1.03,d/rad);
            float fade=(1.-smoothstep(.41,1.34,s))*smoothstep(.0,.055,endZ);
            fade*=smoothstep(-.031,.032,u)*(1.-smoothstep(endZ,endZ+.112,u));
            float fog=mix(.72,1.,step(postMode,.5))+.23*squall;
            c+=vec3(.96,1.,.918)*shaft*light04*fog*fade*(.236*shell+1.13*core)/(1.+s*(9.5+24.*s));
          }
        }
        vec2 q=t*2.-1.;
        c*=1.03-(.145+closed*.089)*dot(q,q);
        if(closed>.0){
          float shade=exp(-.62*dot(q,q));
          c=mix(c,c*vec3(.985,1.012,1.03)*(.76+.29*shade),closed);
        }
        // Meter the ambient snow and walls separately from sky and torch.
        // One linear pass preserves the dark flank of an unlit creature
        // without crushing the cone, a window, or the horizon in a dissolve.
        float home=(1.-smoothstep(4.89,6.35,observer.y))*smoothstep(-1.1,.13,observer.x);
        float interior=smoothstep(187.,191.4,observer.y)*(1.-smoothstep(210.76,214.4,observer.y));
        float ridge=smoothstep(372.,405.,observer.y);
        float skyFraction=smoothstep(110.,193.,z);
        float lake=smoothstep(109.,125.,observer.y)*(1.-smoothstep(158.,179.,observer.y));
        float climb=smoothstep(217.,267.,observer.y);
        float mid=mix(.1937,.2579,climb)+.0298*lake;
        float gorge=smoothstep(61.,83.,observer.y)*(1.-smoothstep(111.,128.,observer.y));
        mid+=.077*gorge;
        mid=mix(mid,.4554,ridge);
        mid=mix(mid,.524,home);
        mid=mix(mid,.242,interior);
        if(light04>.025 && z<24.){
          vec3 viewRay=(toWorld*vec4(t*2.-1.,1.,1.)).xyz;
          vec3 cone=observer-beams[0]+viewRay*z;
          float axis=dot(cone,directions[0]);
          float fill=smoothstep(.878,.989,axis*axis/max(dot(cone,cone),.0001));
          fill*=smoothstep(.045,.59,axis)*(1.-smoothstep(8.,21.,z))*smoothstep(.05,.44,light04);
          mid=mix(mid,mix(.318,.477,interior),fill*(1.-home));
        }
        mid=mix(mid,.65+.06*ridge,skyFraction);
        float y0=dot(c,vec3(.2126,.7152,.0722));
        mid=mix(mid,.793,smoothstep(.245,1.17,y0));
        mid=mix(mid,.853,smoothstep(.0,6.,climax));
        c=tone(c*mid);
        c=pow(c,vec3(.48));
        // Keep breath, contrast and colour in the main pass on GPUs where
        // the second canvas and the cross-API copy exceed the frame budget.
        if(localLens>.5){
          c=mix(c,vec3(dot(c,vec3(.22,.7,.08))),.045+.13*squall);
          if(breathing>.0&&t.y<.56){
            float ex=fract(tm*.186);
            vec2 a=(vec2(t.x,1.-t.y)-vec2(.522-.11*ex,1.06-.29*ex))*vec2(4.,5.2)/(ex+.51);
            float plume=exp(-dot(a,a)*2.2)*sin(3.141593*ex);
            float speckle=.73*texture2D(windMap,(a*5.+vec2(-tm*.54,tm*.27))/256.).r+.27*texture2D(windMap,(a*11.-tm*.48)/256.).r;
            c+=vec3(.66,.78,.85)*plume*smoothstep(.11,.92,speckle)*.23*breathing;
          }
        }
        c+=.009*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
        c*=1.-smoothstep(shutter-.13,shutter+.03,abs(q.y)+.102*q.x*q.x);
        if(plunge>=0.){
          vec2 p=q*vec2(res.x/res.y,1.);
          float immersion=smoothstep(.29,.62,plunge);
          float foam=sin(32.*p.x+2.*sin(p.y*22.+plunge*9.)+plunge*3.)*sin(p.y*26.+6.*sin(p.x*17.-plunge*6.));
          float godray=pow(.5+.5*cos(11.*p.x/(1.4-.57*p.y)+.4*sin(2.*plunge+p.x*7.)),5.);
          vec3 deep=vec3(.005,.039,.063)+vec3(.046,.215,.249)*pow(.5+.5*p.y,3.)*(.83+.17*foam+.46*godray);
          c=mix(c,deep+c*.11,immersion*.18);
          c+=vec3(.08,.15,.16)*exp(-18.*abs(p.y+1.2-(plunge-.71)*5.))*(1.+foam);
          c*=1.-.85*smoothstep(.87,2.04,plunge);
        }
        if(strike>=0.){
          c*=vec3(.91,.81,.83)*(1.-smoothstep(.07,.74,strike));
          c*=1.-smoothstep(.06,1.23,dot(q,q))*.68;
        }

        gl_FragColor=vec4(c,1.);
      }`,
      }),
    ),
  );
  return { rt, post, ortho, diffusion, optics, scatter, fx };
}
