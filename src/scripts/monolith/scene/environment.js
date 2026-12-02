import {
  Color,
  CubeCamera,
  DirectionalLight,
  FogExp2,
  HalfFloatType,
  HemisphereLight,
  LinearMipmapLinearFilter,
  Mesh,
  PMREMGenerator,
  PointLight,
  Scene,
  SphereGeometry,
  SpotLight,
  Vector3,
  WebGLCubeRenderTarget,
} from "three";
import { createSkyMaterial, skyGlow, skyHorizon, skyZenith } from "./sky.js";
import { releaseObjects } from "./session.js";

export const applyContactShade = (material, power = 1) => {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    if (prev) prev.call(material, shader, r);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
        float lumG = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        diffuseColor.rgb = vec3(pow(lumG, ${power.toFixed(2)})) * diffuse;`,
    );
  };
};

export async function createSceneEnvironment({
  renderer,
  scene,
  palette,
  session,
  nextFrame,
  onProgress,
}) {
  const sceneColors = {
    top: new Color(palette.skyTop),
    horizon: new Color(palette.skyHorizon),
    glow: new Color(palette.skyGlow),
    mist: new Color(palette.mist),
  };

  skyZenith.copy(sceneColors.top);
  skyHorizon.copy(sceneColors.horizon);
  skyGlow.copy(sceneColors.glow).multiplyScalar(0.8);
  scene.fog = new FogExp2(new Color(palette.fog), 0.0036);

  const lightTarget = new Vector3(0, 30, -340);
  const cameraOrigin = new Vector3(0, 2.35, 13);
  const sky = new Mesh(new SphereGeometry(300, 64, 32));
  {
    const rt = new WebGLCubeRenderTarget(512, {
      type: HalfFloatType,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    });
    session.own(() => rt.dispose());
    const bakeScene = new Scene();
    const bakeMesh = new Mesh(
      new SphereGeometry(10, 64, 32),
      createSkyMaterial(true, { bake: true }),
    );
    bakeScene.add(bakeMesh);
    new CubeCamera(0.1, 100, rt).update(renderer, bakeScene);
    bakeMesh.geometry.dispose();
    bakeMesh.material.dispose();
    sky.material.dispose();
    sky.material = createSkyMaterial(true, {
      nebula: rt.texture,
      background: true,
    });
  }
  sky.renderOrder = Number.MAX_SAFE_INTEGER;
  scene.add(sky);

  await nextFrame();
  session.check();

  const environmentGenerator = new PMREMGenerator(renderer);
  const environmentScene = new Scene();
  const reflectionSky = createSkyMaterial(false, {
    nebula: sky.material.uniforms.uNebula.value,
  });
  environmentScene.add(new Mesh(new SphereGeometry(10, 64, 32), reflectionSky));
  const environmentTarget = environmentGenerator.fromScene(
    environmentScene,
    0.02,
  );
  scene.environment = environmentTarget.texture;
  reflectionSky.uniforms.uNebula.value = null;
  releaseObjects(environmentScene);
  session.own(() => environmentTarget.dispose());
  scene.environmentIntensity = 0.85;
  environmentGenerator.dispose();
  onProgress(0.22);

  await nextFrame();
  session.check();

  scene.add(
    new HemisphereLight(
      sceneColors.horizon.clone().multiplyScalar(0.6),
      0x08090e,
      0.42,
    ),
  );
  const keyLight = new DirectionalLight(0xdce4f4, 0.52);
  keyLight.position.set(-9, 11, 7);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1536, 1536);
  Object.assign(keyLight.shadow.camera, {
    left: -12,
    right: 12,
    top: 12,
    bottom: -12,
    near: 1,
    far: 45,
  });
  keyLight.shadow.bias = -4e-4;
  keyLight.shadow.normalBias = 0.03;
  scene.add(keyLight);

  const backLight = new PointLight(
    sceneColors.glow.clone().lerp(new Color("#ffffff"), 0.2),
    24,
    26,
    1.7,
  );
  backLight.position.set(0, 2.3, -3.4);
  scene.add(backLight);

  // Secondary spotlight without shadow pass (-40% geometry shadow draw calls)
  const spotlight = new SpotLight(0xcdd6ea, 36, 22, 0.55, 0.85, 1.4);
  spotlight.position.set(1.5, 9, 6);
  spotlight.target.position.set(0, 0.6, 0);
  spotlight.castShadow = false;
  scene.add(spotlight, spotlight.target);

  const rimLight = new DirectionalLight(new Color(palette.skyGlow), 2.1);
  rimLight.position.copy(lightTarget);
  rimLight.target.position.set(0, 0, -60);
  scene.add(rimLight, rimLight.target);

  const fogUniforms = {
    uGlowDirView: { value: new Vector3(0, 0, -1) },
    uGlowFog: { value: sceneColors.glow.clone().multiplyScalar(0.65) },
  };
  const applyGlowFog = (mat) => {
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, r) => {
      if (prev) prev.call(mat, shader, r);
      Object.assign(shader.uniforms, fogUniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
uniform vec3 uGlowDirView, uGlowFog;`,
        )
        .replace(
          "#include <fog_fragment>",
          `#include <fog_fragment>
          #ifdef USE_FOG
            float gIn = pow(max(dot(normalize(-vViewPosition), uGlowDirView), 0.0), 5.0);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uGlowFog, fogFactor * gIn * 0.9);
          #endif`,
        );
    };
  };

  return {
    sceneColors,
    sky,
    lightTarget,
    cameraOrigin,
    backLight,
    fogUniforms,
    applyGlowFog,
  };
}
