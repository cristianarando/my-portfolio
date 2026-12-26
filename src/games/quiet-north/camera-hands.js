import { grasp } from "./photographer-hand.js";

// Register the back of the hand in rest space. The index, middle, ring,
// little finger and thumb each bend about different creases in the scan.
// Map between the MCP, PIP, DIP and tip so a nail stays on its last joint.
function registerSkin(surface, weights, marks) {
  const w = new Float32Array((surface.length / 3) * 2);
  const knuckles = [
    [
      [390, 741],
      [351, 423],
      [343, 263],
      [338, 110],
    ],
    [
      [540, 747],
      [520, 404],
      [517, 212],
      [516, 38],
    ],
    [
      [662, 796],
      [675, 465],
      [685, 290],
      [691, 95],
    ],
    [
      [797, 855],
      [818, 593],
      [833, 450],
      [841, 278],
    ],
    [
      [267, 1007],
      [163, 827],
      [117, 707],
      [58, 581],
    ],
  ];
  for (let j = 0; j < surface.length / 3; j++) {
    const p = 4 * j,
      x = surface[3 * j] * 1000,
      y = surface[3 * j + 1] * 1000;
    const palm = Math.min(1, Math.max(0, y / 89));
    let u = 563 + x * (4.1 + 1.93 * palm) + palm * 14,
      v = 1282 - y * 5.78 + Math.max(x, 0) * 2.34 * palm;
    const bone = weights[p + (weights[p + 2] > 0.5 ? 1 : 0)];
    if (bone) {
      const digit = Math.floor((bone - 1) / 3);
      const f = marks[p];
      const at = f < 0.49 ? 0 : f < 0.78 ? 1 : 2;
      const k = knuckles[digit];
      const a = k[at],
        b = k[at + 1];
      const h =
        at === 0 ? f / 0.49 : at === 1 ? (f - 0.49) / 0.29 : (f - 0.78) / 0.22;
      const edge = marks[p + 1] * (digit === 4 ? 3.77 : 5.11);
      u = a[0] + (b[0] - a[0]) * h + edge;
      v = a[1] + (b[1] - a[1]) * h - (digit === 4 ? edge * 0.58 : 0);
    }
    w[j * 2] = u / 1024;
    w[j * 2 + 1] = 1 - v / 1536;
  }
  return w;
}

// Palma.blend supplies one fifteen-joint rest pose. The offline negative
// and the indexed real-time reduction use the same bone weights and UVs.
function northPalma(
  T,
  mesh,
  limbs,
  common,
  buffer,
  skin,
  wetSkin = { value: null },
) {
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
  geo.setAttribute(
    "uv",
    new T.BufferAttribute(registerSkin(pos, weights, uvw), 2),
  );
  const entries = [];
  const captor = grasp(T, limbs[1]);
  for (const l of [...limbs, captor]) {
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
      defines: l === captor ? { CAPTOR: 1 } : {},
      uniforms: {
        jointPose: { value: mats },
        skin: l === captor ? skin : wetSkin,
        barrel: common.barrel,
        along: common.along,
        beamStrength: common.beamStrength,
        northLight: common.northLight,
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
      varying vec2 scan;
      void main(){
        scan=uv;
        mat4 b=jointPose[int(joint.x)]*(1.-joint.z)+jointPose[int(joint.y)]*joint.z;
        P=position*1000.;M=mark;plate=joint.w;
        W=(b*vec4(position,1.)).xyz;
        N=normalize(mat3(b)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
      }`,
      fragmentShader: `
       varying vec3 W,N,P; varying vec4 M; varying float plate;
       varying vec2 scan;
       uniform sampler2D skin;
       uniform float panel,indoors,soak,heat,opening;
       uniform vec3 ember,contactPt,barrel,along;
       uniform float beamStrength,northLight;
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
         float tendon=0.,relief=0.;
         for(int i=0;i<4;i++){
           float x=P.x-(-30.+float(i)*20.53)*(.44+.56*smoothstep(1.,86.,P.y));
           float ridge=g(x/4.8);
           tendon+=ridge*g((P.y-85.)/9.4);
           relief+=x*ridge*g((P.y-59.)/33.);
         }
         float j=M.z+.03*M.y*M.y-1.3*f(uv*.578);
         float crimp=(.36+.64*sharp)*bone*(1.-nail)*pow(.5+.5*cos(3.78*j),4.);
         float fork=P.x-8.+2.6*sin(.094*P.y)+soft*1.84;
         float vein=(g(fork/1.06)+g((P.x+14.-4.6*sin(.085*P.y)+soft*1.63)/1.29)+
                    .62*g((fork+.49*(P.y-34.))/.79)*g((P.y-50.)/13.))*g((P.y-37.)/29.)*top;
         // Extensor tendons, chapped joints and a pale crescent at the
         // root of each nail. Rest-pose millimetres follow finger flexion.
         float knuckle=clamp(tendon*top+.85*bone,.0,1.);
         float cold=smoothstep(5.,16.,W.y)*(1.-indoors);
         float crease=(1.-nail)*knuckle*pow(.5+.5*cos((P.y+soft+.033*M.y*M.y)*2.1),6.);
         float cracked=smoothstep(.52,.9,blood+.48*knuckle+.57*pore);
         vec3 a=vec3(.359,.177,.135);
         a+=vec3(.065,.037,.027)*soft+vec3(.046,.021,.016)*(blood+1.1*pore);
         a+=vec3(.026,-.017,-.013)*(bone+.93*tendon+.85*tip);
         a+=vec3(-.079,.006,.019)*vein;
         a+=vec3(.047,-.026,-.023)*knuckle*(.45+.76*cold)+vec3(.051,-.04,-.034)*cracked;
         a*=1.-.39*crimp-.16*web-.26*crease;
         a=mix(a,a*vec3(.88,.94,1.07),cold*(1.-.65*knuckle));
         float root=M.z+13.-M.y*M.y*.046;
         vec3 keratin=mix(vec3(.43,.243,.204),vec3(.49,.38,.301),smoothstep(2.,3.,plate));
         keratin+=vec3(.073,.071,.082)*g(root/1.26);
         keratin*=1.-.29*smoothstep(4.45,7.,abs(M.y))-.24*g((root+1.93)/.83);
         keratin*=1.-.27*sharp*g((M.z+4.47+.35*soft)/.63);
         #ifdef CAPTOR
         float mottle=f(uv*.119+vec2(blood,soft)*.73)-.5;
         float stain=smoothstep(.44,.91,tip+.36*mottle+.37*crimp);
         a=vec3(.334,.31,.259)*(.91+.53*mottle+.33*soft+.17*pore);
         a*=1.-.53*crimp-.236*web-.41*crease-.44*vein;
         a*=mix(vec3(1.),vec3(.32,.17,.19),clamp(stain+.24*knuckle,0.,1.));
         keratin=vec3(.13,.081,.053)*(.78+.49*sharp+.74*mottle)+vec3(.082,.057,.037)*g(root/1.2);
         #endif
         a=mix(a,keratin,nail);
         #ifdef CAPTOR
         vec3 photo=texture2D(skin,scan).rgb;
         float mask=smoothstep(.027,.18,photo.g);
         vec3 chilly=photo*photo*vec3(1.31,1.29,1.25)*.83;
         a=mix(a*.62,chilly,mask*(.62+.34*max(top,nail)));
         a*=.68+.32*smoothstep(-13.,4.,P.z);
         #endif
         #ifndef CAPTOR
         // A second registered scan belongs to the visitor. Blend only
         // across the back of the hand and keep the fingertip pads procedural.
         float lake=soak*smoothstep(118.,135.,W.y)*(1.-smoothstep(171.,176.,W.y));
         if(lake>0.){
           vec3 scanColour=texture2D(skin,scan).rgb;
           float seen=smoothstep(.12,.28,scanColour.g)*max(top,nail);
           vec3 live=scanColour*scanColour*vec3(.84,.91,1.1);
           a=mix(a,live,seen*.85*lake);
           a*=1.-.13*crimp-.061*web-.046*vein;
         }
         #endif
         float rough=mix(.12,.033,nail)*sharp;
         n=normalize(n+rough*vec3(pore,f(uv*.99)-.5,f(uv*1.31)-.5)
             +vec3(.046*relief*top,.17*crease,.052*vein));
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
         c+=a*bounce*vec3(.96,.951,.921)*(.36+.91*max(.0,dot(n,v)));
         c+=sky*(.08+.24*soak)*pow(max(.0,dot(n,normalize(v+wall))),21.)*top*(.6+soft);
         c+=sky*(screen*(.022+nail*.063+soak*.036)+rim*(.013+.023*wrap));
         c+=panel*indoors*gloss*vec3(.063,.069,.071)*(.6+nail*2.3)+line*vec3(.014,.022,.026);
         #ifndef CAPTOR
         if(lake>0.){
           float beads=smoothstep(.58,.92,f(uv*.48)+pore*.43)*sharp;
           float blue=.24+.76*max(.0,dot(n,normalize(vec3(-.41,-.16,.9))));
           float rimLight=pow(1.-clamp(dot(n,v),0.,1.),2.);
           float water=pow(max(.0,dot(n,normalize(v+normalize(vec3(.17,.73,.86))))),39.);
           vec3 bounceIce=vec3(.204,.458,.796)*(.16+.76*blue);
           vec3 lantern=vec3(.216,.112,.06)*wrap*(.34+.66*top);
           c+=a*(bounceIce+lantern)*lake;
           c+=vec3(.23,.34,.48)*lake*(water*(.46+nail*.21)+.148*rimLight+.19*beads+.076*blue);
         }
         #endif
         c*=mix(1.,.68+.32*smoothstep(-.42,.77,n.z),indoors);
         c*=.675+.325*smoothstep(-7.,27.,P.y);
         // Contact occlusion between curled fingers and the ribbed grip.
         vec3 lamp=W-barrel;
         float lpos=dot(lamp,along),rho=length(lamp-along*lpos);
         float ao=(1.-smoothstep(.02,.0285,rho))*(1.-smoothstep(.065,.088,abs(lpos)));
         float valley=pow(abs(sin(3.141593*(P.x+30.)/20.4)),6.)*smoothstep(85.,106.,P.y);
         c*=(1.-.52*ao)*(1.-.36*valley*(1.-.78*nail));
         c*=1.-.19*web-.09*crimp;
         if(W.y>190.&&W.y<212.)c*=vec3(.54,.49,.55);
         float reflected=northLight*(.41+.59*max(0.,dot(n,normalize(vec3(-.74,-.32,.52)))));
         c+=a*reflected*vec3(.38,.55,.73)+sky*rim*northLight*.038;
         #ifdef CAPTOR
         c+=a*vec3(.571,.379,.24)*(.14+.86*max(.0,dot(n,normalize(vec3(.81,-.354,.452)))));
         c+=vec3(.016,.014,.013)*pow(max(0.,dot(n,normalize(v+wall))),32.)*(.3+photo.r);
         c*=1.-.43*web-.28*crimp;
         c+=vec3(.021,.035,.044)*(rim+line)*(.48+top*.52);
         c*=.6+.4*smoothstep(-17.,31.,P.y);
         #endif
         vec3 e=ember-W;
         c+=heat*vec3(.82,.2,.083)*a*(.08+max(0.,dot(n,normalize(e+vec3(.00001)))))/(.057+dot(e,e));
         gl_FragColor=vec4(c,1.);
       }`,
    });
    const part = new T.Mesh(geo, material);
    part.visible = false;
    part.layers.enable(1);
    // The captor's fingers stay on the tiles when the player looks away.
    // The shared geometry is in bind space, so use his animated wrist.
    part.frustumCulled = l === captor;
    if (part.frustumCulled)
      part.boundingSphere = new T.Sphere(new T.Vector3(), 0.42);
    mesh.add(part);
    entries.push((show) => {
      part.visible = show && Math.abs(l.hand.scale.x) > 0.003;
      if (part.visible) {
        if (part.frustumCulled)
          part.boundingSphere.center.copy(l.hand.position);
        for (let j = 0; j < bones.length; j++)
          mats[j].multiplyMatrices(bones[j].matrixWorld, binding[j]);
      }
    });
  }
  return (right, theft, pistol, actor) => {
    entries[0](true);
    entries[1](right);
    entries[2](captor.update(theft, pistol, actor));
  };
}

export { northPalma };
