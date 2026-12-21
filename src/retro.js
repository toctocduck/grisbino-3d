import * as THREE from 'three';

export const RETRO_COLOR_LEVELS = 31;
export const retroUniforms = {
  uRetroResolution: { value: new THREE.Vector2(320, 240) },
  uRetroColorLevels: { value: RETRO_COLOR_LEVELS },
};

export function retroResolution(width, height, shortSide = 240, longSide = 480) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }
  const w = width, h = height;
  const scale = Math.min(shortSide / Math.min(w, h), longSide / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

const snappedMaterials = new WeakSet();

export function applyVertexSnap(material) {
  if (snappedMaterials.has(material)) return material;
  snappedMaterials.add(material);
  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile?.call(material, shader, renderer);
    shader.uniforms.uRetroResolution = retroUniforms.uRetroResolution;
    shader.vertexShader = `uniform vec2 uRetroResolution;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      if (gl_Position.w > 0.0) {
        vec2 retroGrid = max(uRetroResolution * 0.5, vec2(1.0));
        vec2 retroNdc = gl_Position.xy / gl_Position.w;
        gl_Position.xy = floor(retroNdc * retroGrid + 0.5) / retroGrid * gl_Position.w;
      }`,
    );
  };
  material.customProgramCacheKey = () => 'grisbino-retro-vertex-v1';
  material.needsUpdate = true;
  return material;
}

const POST_VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const POST_FRAGMENT_SHADER = `
uniform sampler2D tDiffuse;
uniform vec2 uRetroResolution;
uniform float uRetroColorLevels;
varying vec2 vUv;

float retroDither(vec2 pixel) {
  vec2 p = mod(floor(pixel), 2.0);
  return mod(2.0 * p.x + 3.0 * p.y, 4.0) / 4.0;
}

void main() {
  gl_FragColor = texture2D(tDiffuse, vUv);
  #include <colorspace_fragment>
  gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 1.0);
  float dither = retroDither(vUv * uRetroResolution);
  gl_FragColor.rgb = floor(gl_FragColor.rgb * uRetroColorLevels + dither) / uRetroColorLevels;
}
`;

export class RetroRenderer {
  constructor(renderer, { shortSide = 240, longSide = 480 } = {}) {
    this.renderer = renderer;
    this.shortSide = shortSide;
    this.longSide = longSide;
    this.size = { width: 1, height: 1 };
    this.target = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.target.texture.colorSpace = THREE.LinearSRGBColorSpace;
    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uRetroResolution: retroUniforms.uRetroResolution,
        uRetroColorLevels: retroUniforms.uRetroColorLevels,
      },
      vertexShader: POST_VERTEX_SHADER,
      fragmentShader: POST_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMaterial);
    quad.frustumCulled = false;
    this.postScene.add(quad);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
  }

  setSize(width, height) {
    this.size = retroResolution(width, height, this.shortSide, this.longSide);
    this.target.setSize(this.size.width, this.size.height);
    retroUniforms.uRetroResolution.value.set(this.size.width, this.size.height);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
  }

  render(scene, camera) {
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }

  clear() {
    this.renderer.setRenderTarget(this.target);
    this.renderer.clear();
    this.renderer.setRenderTarget(null);
    this.renderer.clear();
  }
}
