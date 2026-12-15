// Project the slab onto the uneven ground in world space. Delaying only
// its projected footprint avoids updating the scene's shadow map twice.
export const surfaceShader = /* glsl */ `
uniform vec3 uAnomaly, uResonance;

vec3 projectedShadow(vec3 light,vec2 ground) {
  float z=ground.y;
  float side=ground.x+uAnomaly.z*z*.88;
  float penumbra=.05+.038*max(0.,z);
  float shade=1.-smoothstep(.74-penumbra,.74+penumbra,abs(side));
  float reach=smoothstep(-.06,.22,z)*(1.-smoothstep(6.,8.,z));
  float sheen=exp(-abs(ground.x-uAnomaly.y*3.)*.94);
  float spark=smoothstep(.66,.95,ah(floor(ground*94.)));
  vec3 glints=vec3(1.,.65,.37)*sheen*(.065+.38*spark);
  return mix(light,(light+glints)*(1.-.94*shade),reach*uAnomaly.x);
}

vec3 nodalSand(vec2 ground) {
  // Render the nodal lines of two transposed standing waves on a
  // square patch in front of the stone. The tones share these modes.
  vec2 uv=(ground-vec2(0.,1.98))/3.08+.5;
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  if(edge>.52) return vec3(0.);
  float grains=ah(floor(ground*116.));
  float vibration=.0028*sin(uSandT*12.+grains*6.28);
  vec2 p=(uv+vibration)*3.141593;
  vec2 a=cos(p*uResonance.xy);
  vec2 b=cos(p*uResonance.yx);
  float wave=a.x*a.y-b.x*b.y;
  float d=abs(wave)/max(fwidth(wave),.025);
  float density=1.-smoothstep(.12,2.6,d);
  float line=exp(-3.9*abs(wave));
  float sand=density*(.055+2.*pow(grains,4.))+line*.085;
  vec3 tone=uResonance.x==4. ? vec3(.39,.78,1.) : vec3(1.,.62,.28);
  return tone*sand*uResonance.z*(1.-smoothstep(.47,.51,edge));
}
`;
