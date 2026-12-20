// Palma.blend supplies one fifteen-joint rest pose. The offline negative
// and the indexed real-time reduction use the same bone weights and UVs.
function northPalma(T, mesh, limbs, common, buffer) {
  const b = buffer,
    d = new DataView(b);
  const n = d.getUint32(0, true),
    count = d.getUint32(4, true);
  const geo = new T.BufferGeometry();
  const pos = new Float32Array(n * 3),
    weights = new Float32Array(n * 4),
    uvw = new Float32Array(n * 4);
  const int = (k) => d.getInt16(k, true);
  for (let j = 0; j < n; j++) {
    const p = 8 + j * 20;
    pos.set([int(p) * 1e-5, int(p + 2) * 1e-5, int(p + 4) * 1e-5], j * 3);
    weights.set(
      [
        d.getUint8(p + 6),
        d.getUint8(p + 7),
        d.getUint8(p + 8) / 255,
        d.getUint8(p + 9),
      ],
      j * 4,
    );
    uvw.set(
      [
        int(p + 10) * 0.001,
        int(p + 12) * 0.01,
        int(p + 14) * 0.01,
        int(p + 16) * 0.001,
      ],
      j * 4,
    );
  }
  for (const [id, buf, size] of [
    ["position", pos, 3],
    ["joint", weights, 4],
    ["mark", uvw, 4],
  ])
    geo.setAttribute(id, new T.BufferAttribute(buf, size));
  geo.setIndex(
    new T.BufferAttribute(new Uint32Array(b, 8 + 20 * n, count * 3), 1),
  );
  geo.computeVertexNormals();
  const entries = [];
  for (const l of limbs) {
    const bones = [l.hand, ...l.fingers.flat(), ...l.thumb];
    const M = () => new T.Matrix4(),
      binding = [M()],
      mats = bones.map(M);
    for (const chain of [...l.fingers, l.thumb]) {
      const inverse = M();
      for (const [j, ph] of chain.entries()) {
        inverse.multiply(M().makeTranslation(...ph.position.toArray()));
        if (chain === l.thumb && !j)
          inverse.multiply(
            M().makeRotationFromEuler(new T.Euler(-0.31, -0.52, 0.81, "ZXY")),
          );
        binding.push(inverse.clone().invert());
      }
    }
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        jointPose: { value: mats },
        barrel: common.barrel,
        along: common.along,
        beamStrength: common.beamStrength,
        contactPt: common.contactPt,
        panel: common.panel,
        indoors: common.indoors,
        soak: common.soak,
        heat: common.heat,
        ember: common.ember,
        opening: common.opening,
      },
      vertexShader: `
      uniform mat4 jointPose[15];
      attribute vec4 joint,mark;
      varying vec3 W,N,P;
      varying vec4 M;
      varying float plate;
      void main(){
        mat4 b=jointPose[int(joint.x)]*(1.-joint.z)+jointPose[int(joint.y)]*joint.z;
        P=position*1000.;M=mark;plate=joint.w;
        W=(b*vec4(position,1.)).xyz;
        N=normalize(mat3(b)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
      }`,
      fragmentShader: `
       varying vec3 W,N,P; varying vec4 M; varying float plate;
       uniform float panel,indoors,soak,heat,opening;
       uniform vec3 ember,contactPt,barrel,along;
       uniform float beamStrength;
       float hash(vec2 p){
         vec3 t=fract(p.xyx*vec3(.1031,.1177,.0973));t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);
       }
       float f(vec2 uv){
         vec2 u=fract(uv),p=floor(uv);u=u*u*(3.-2.*u);
         return mix(mix(hash(p),hash(p+vec2(1.,0.)),u.x),mix(hash(p+vec2(0.,1.)),hash(p+vec2(1.,1.)),u.x),u.y);
       }
       float g(float x){return exp(-x*x);}
       void main(){
         vec3 v=normalize(cameraPosition-W),n=normalize(N);
         vec2 uv=P.xy+vec2(.37,-.52)*P.z;
         float nail=smoothstep(1.1,1.88,plate);
         float sharp=1.-smoothstep(.41,1.54,length(fwidth(uv)));
         float pore=(f(uv*2.53)-.5)*sharp;
         float blood=f(uv*.203)+f(uv*.391)*.55-.77;
         float soft=f(uv*.062)-.5;
         float finger=smoothstep(-.06,.24,M.x);
         float tip=smoothstep(.72,.985,M.x);
         float web=g((P.y-98.)/12.)*(1.-smoothstep(6.8,11.,abs(M.y)));
         float top=smoothstep(0.,9.,P.z);
         float bone=M.w*finger;
         float tendon=0.;
         for(int i=0;i<4;i++){
           float x=P.x-(-30.+float(i)*20.53)*(.44+.56*smoothstep(1.,86.,P.y));
           tendon+=g(x/6.2)*g((P.y-85.)/9.4);
         }
         float j=M.z+.03*M.y*M.y-1.3*f(uv*.578);
         float crimp=(.36+.64*sharp)*bone*(1.-nail)*pow(.5+.5*cos(3.78*j),4.);
         float vein=(g((P.x-8.+2.6*sin(.094*P.y))/.99)+g((P.x+14.-4.6*sin(.085*P.y))/1.29))*g((P.y-37.)/29.)*top;
         vec3 a=vec3(.389,.169,.116);
         a+=vec3(.065,.037,.027)*soft+vec3(.046,.021,.016)*(blood+1.1*pore);
         a+=vec3(.026,-.017,-.013)*(bone+.93*tendon+.85*tip);
         a+=vec3(-.043,.009,.011)*vein;
         a*=1.-.37*crimp-.115*web;
         vec3 keratin=mix(vec3(.46,.226,.17),vec3(.45,.32,.249),smoothstep(2.,3.,plate));
         keratin+=vec3(.052,.049,.048)*g((M.z+13.-M.y*M.y*.046)/1.35);
         a=mix(a,keratin,nail);
         float rough=mix(.12,.033,nail)*sharp;
         n=normalize(n+rough*vec3(pore,f(uv*.99)-.5,f(uv*1.31)-.5));
         vec3 key=normalize(vec3(-.41,.75,.58)),wall=normalize(vec3(.64,-.73,.34));
         vec3 room=normalize(vec3(1.86,2.55,2.93)-W);
         float rim=pow(1.-clamp(dot(n,v),0.,1.),3.5);
         float wrap=max(0.,.39+.61*dot(n,key));
         float screen=pow(max(0.,dot(n,normalize(v+key))),mix(31.,76.,nail));
         float gloss=pow(max(0.,dot(n,normalize(v+room))),mix(28.,64.,nail));
         vec3 sky=mix(vec3(.46,.679,.936),vec3(.46,.92,.96)+opening*vec3(.23,.2,.37),indoors);
         vec3 transmit=vec3(.021,.0054,.003)*(tip+.41)*max(.0,-dot(key,n)+.35);
         vec3 l=vec3(.081,.097,.125)*(.62+.5*dot(wall,n))+sky*(wrap*.445+.035);
         l+=panel*indoors*vec3(.97,.878,.77)*(.19+.81*max(0.,dot(room,n)));
         float line=pow(max(0.,dot(n,normalize(v+wall))),45.);
         vec3 c=a*l*(.94-.24*soak)+transmit;
         float bounce=beamStrength*(1.-smoothstep(.061,.214,distance(contactPt,W)));
         c+=a*bounce*vec3(1.,.921,.831)*(.52+.85*max(.0,dot(n,v)));
         c+=sky*(screen*(.022+nail*.063+soak*.036)+rim*(.013+.023*wrap));
         c+=panel*indoors*gloss*vec3(.063,.069,.071)*(.6+nail*2.3)+line*vec3(.014,.022,.026);
         c*=mix(1.,.68+.32*smoothstep(-.42,.77,n.z),indoors);
         c*=.675+.325*smoothstep(-7.,27.,P.y);
         // Contact occlusion between curled fingers and the ribbed grip.
         vec3 lamp=W-barrel;
         float lpos=dot(lamp,along),rho=length(lamp-along*lpos);
         float ao=(1.-smoothstep(.02,.0285,rho))*(1.-smoothstep(.065,.088,abs(lpos)));
         float valley=pow(abs(sin(3.141593*(P.x+30.)/20.4)),6.)*smoothstep(85.,106.,P.y);
         c*=(1.-.52*ao)*(1.-.231*valley*(1.-.78*nail));
         if(W.y>190.&&W.y<212.)c*=vec3(.54,.49,.55);
         vec3 e=ember-W;
         c+=heat*vec3(.82,.2,.083)*a*(.08+max(0.,dot(n,normalize(e+vec3(.00001)))))/(.057+dot(e,e));
         gl_FragColor=vec4(c,1.);
       }`,
    });
    const part = new T.Mesh(geo, material);
    part.layers.enable(1);
    part.frustumCulled = false;
    mesh.add(part);
    entries.push((show) => {
      part.visible = show && Math.abs(l.hand.scale.x) > 0.003;
      if (part.visible)
        for (let j = 0; j < bones.length; j++)
          mats[j].multiplyMatrices(bones[j].matrixWorld, binding[j]);
    });
  }
  return (right) => {
    entries[0](true);
    entries[1](right);
  };
}

export { northPalma };
