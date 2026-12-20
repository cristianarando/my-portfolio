// The scene is drawn once by Three. The optional WebGPU pass works on the
// resolved canvas without a pixel readback to JavaScript.
async function winterLens(source, stats) {
  if (
    !navigator.gpu ||
    new URLSearchParams(location.search).get("gpu") !== "on"
  )
    return null;
  let output, device, target;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter || adapter.info?.isFallbackAdapter) return null;
    device = await adapter.requestDevice();
    output = document.createElement("canvas");
    output.id = "lens";
    output.style.pointerEvents = "none";
    const ctx = output.getContext("webgpu"),
      format = navigator.gpu.getPreferredCanvasFormat();
    const mod = device.createShaderModule({
      label: "Quiet North • final light",
      code: `
struct Grain { viewport:vec2f, time:f32, exterior:f32, gust:f32, breath:f32, rise:f32, veil:f32 };
@group(0) @binding(0) var resolved:texture_2d<f32>;
@group(0) @binding(1) var filterLinear:sampler;
@group(0) @binding(2) var<uniform> env:Grain;
@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 let tri=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.));
 return vec4f(tri[i],0.,1.);
}
fn at(p:vec2f)->vec3f {return textureSampleLevel(resolved,filterLinear,p,0.).rgb;}
fn rnd(p:vec2f)->f32{return fract(52.982*fract(dot(p,vec2f(.06711,.005837))));}
fn noise(p:vec2f)->f32{
 let i=floor(p);let a=fract(p);let f=a*a*(3.-2.*a);
 return mix(mix(rnd(i),rnd(i+vec2f(1.,0.)),f.x),mix(rnd(i+vec2f(0.,1.)),rnd(i+1.),f.x),f.y);
}
@fragment fn fs(@builtin(position) p:vec4f)->@location(0) vec4f{
 let s=1./env.viewport;let uv=p.xy*s;
 let eye=at(uv);
 let l=at(uv+vec2f(s.x,0.));let r=at(uv-vec2f(s.x,0.));
 let u=at(uv+vec2f(0.,s.y));let d=at(uv-vec2f(0.,s.y));
 let edge=length(l-r)+length(u-d);
 let blur=(l+r+u+d)*.25;
 var c=mix(eye,blur,.26*smoothstep(.18,.84,edge));
 c+=clamp((c-blur)*.21,vec3f(-.029),vec3f(.029));
 let q=s*6.;
 let far=(at(uv+q)+at(uv-q)+at(uv+q*vec2f(1.,-1.))+at(uv-q*vec2f(1.,-1.)))*.25;
 c+=max(vec3f(0.),far-.53)*.21;
 let sat=dot(c,vec3f(.22,.7,.08));
 c=mix(c,vec3f(sat),.045+.13*env.gust);
 let plume=fract(env.time*.186);
 let coord=(uv-vec2f(.522-.11*plume,1.06-.29*plume))*vec2f(4.,5.2)/(plume+.51);
 let shape=exp(-dot(coord,coord)*2.2)*sin(3.14159265*plume);
 let vapor=noise(coord*5.+vec2f(-env.time*.54,env.time*.27))*.73+noise(coord*11.-env.time*.48)*.27;
 c+=vec3f(.66,.78,.85)*shape*smoothstep(.11,.92,vapor)*.23*env.breath;
 let film=rnd(p.xy+123.*fract(env.time*.051))-.5;
 c+=film*(.009+.013*env.gust);
 c*=1.-env.veil*.12;
 return vec4f(c,1.);
}`,
    });
    const pipe = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module: mod, entryPoint: "vs" },
      fragment: { module: mod, entryPoint: "fs", targets: [{ format }] },
      primitive: { topology: "triangle-list" },
    });
    const sampler = device.createSampler({
      magFilter: "linear",
      minFilter: "linear",
    });
    const light = new Float32Array(8);
    const constants = device.createBuffer({
      size: 32,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    source.after(output);
    let w,
      h,
      bindings,
      off = false;
    function disable() {
      off = true;
      output.remove();
      stats.backend = "WebGL 2";
    }
    device.lost.then(disable);
    device.addEventListener("uncapturederror", (e) => {
      e.preventDefault();
      console.warn(e.error.message);
      disable();
    });
    stats.backend = "WebGL 2 + WebGPU";
    function finish(clock, outside, climate, breath, veil) {
      if (off) return;
      try {
        if (w !== source.width || h !== source.height) {
          w = output.width = source.width;
          h = output.height = source.height;
          ctx.configure({ device, format, alphaMode: "opaque" });
          target?.destroy();
          target = device.createTexture({
            size: [w, h],
            format: "rgba8unorm",
            usage:
              GPUTextureUsage.COPY_DST |
              GPUTextureUsage.TEXTURE_BINDING |
              GPUTextureUsage.RENDER_ATTACHMENT,
          });
          bindings = device.createBindGroup({
            layout: pipe.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: target.createView() },
              { binding: 1, resource: sampler },
              { binding: 2, resource: { buffer: constants } },
            ],
          });
        }
        device.queue.copyExternalImageToTexture(
          { source },
          { texture: target },
          [w, h],
        );
        light[0] = w;
        light[1] = h;
        light[2] = clock;
        light[3] = outside;
        light[4] = climate.storm;
        light[5] = breath;
        light[6] = climate.top;
        light[7] = veil;
        device.queue.writeBuffer(constants, 0, light);
        const cmd = device.createCommandEncoder();
        const pass = cmd.beginRenderPass({
          colorAttachments: [
            {
              view: ctx.getCurrentTexture().createView(),
              clearValue: { r: 0, g: 0, b: 0, a: 1 },
              loadOp: "clear",
              storeOp: "store",
            },
          ],
        });
        pass.setPipeline(pipe);
        pass.setBindGroup(0, bindings);
        pass.draw(3);
        pass.end();
        device.queue.submit([cmd.finish()]);
        stats.lensFrames++;
      } catch (err) {
        disable();
        console.warn(err.message);
      }
    }
    finish.suspend = (enabled) => {
      if (off || output.hidden === enabled) return;
      output.hidden = enabled;
      if (enabled) {
        target?.destroy();
        target = null;
        bindings = null;
        ctx.unconfigure();
        w = h = output.width = output.height = 1;
        stats.backend = "WebGL 2";
      } else stats.backend = "WebGL 2 + WebGPU";
    };
    finish.dispose = () => {
      disable();
      try {
        constants?.destroy();
      } catch {}
      try {
        target?.destroy();
      } catch {}
      try {
        ctx.unconfigure();
      } catch {}
      try {
        device.destroy();
      } catch {}
    };
    return finish;
  } catch (err) {
    output?.remove();
    device?.destroy();
    console.warn("Optional lens unavailable", err.message);
    return null;
  }
}
export { winterLens };
