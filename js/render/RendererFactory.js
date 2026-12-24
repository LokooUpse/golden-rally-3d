// Фабрика рендерера Neon Rally 3D:
// auto -> WebGPURenderer (WebGPU) -> WebGPURenderer (WebGL2) -> Legacy THREE.WebGLRenderer
// Поддерживает URL-флаг ?renderer=auto|webgpu|webgl2|legacy и восстановление при потере контекста.

import * as THREE from 'three';

export const VALID_RENDERER_MODES = ['auto', 'webgpu', 'webgl2', 'legacy'];

export function parseRendererMode(searchStr = (typeof window !== 'undefined' ? window.location.search : '')) {
  try {
    const params = new URLSearchParams(searchStr || '');
    const raw = (params.get('renderer') || 'auto').trim().toLowerCase();
    return VALID_RENDERER_MODES.includes(raw) ? raw : 'auto';
  } catch (_) {
    return 'auto';
  }
}

function createLegacyWebGLRenderer() {
  const attempts = [
    { antialias: true, powerPreference: 'high-performance' },
    { antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
    { antialias: false }
  ];
  let lastErr = null;
  for (const opts of attempts) {
    try {
      const r = new THREE.WebGLRenderer(opts);
      if (r && r.getContext()) return r;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('WebGL не поддерживается текущим браузером.');
}

async function tryInitWebGPURenderer(forceWebGL) {
  const webgpuMod = await import('three/webgpu');
  const WebGPURendererCtor = webgpuMod.WebGPURenderer;
  if (!WebGPURendererCtor) throw new Error('WebGPURenderer недоступен');

  if (!forceWebGL) {
    if (typeof navigator === 'undefined' || !navigator.gpu) {
      throw new Error('navigator.gpu недоступен');
    }
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('WebGPU адаптер не получен');
  }

  const renderer = new WebGPURendererCtor({
    antialias: true,
    powerPreference: 'high-performance',
    forceWebGL: !!forceWebGL
  });
  await renderer.init();

  const actuallyWebGPU = !forceWebGL && !!renderer.backend?.isWebGPUBackend;
  return { renderer, webgpuMod, actuallyWebGPU };
}

export async function createRendererContext({
  mode = parseRendererMode(),
  container = null,
  onDeviceLost = null,
  onDeviceRestored = null
} = {}) {
  const requestedMode = VALID_RENDERER_MODES.includes(mode) ? mode : 'auto';
  const attempts =
    requestedMode === 'legacy' ? ['legacy'] :
    requestedMode === 'webgl2' ? ['webgl2', 'legacy'] :
    ['webgpu', 'webgl2', 'legacy'];

  let renderer = null;
  let backendId = 'legacy';
  const errors = [];

  for (const step of attempts) {
    try {
      if (step === 'webgpu') {
        const res = await tryInitWebGPURenderer(false);
        renderer = res.renderer;
        backendId = res.actuallyWebGPU ? 'webgpu' : 'webgl2';
        break;
      } else if (step === 'webgl2') {
        const res = await tryInitWebGPURenderer(true);
        renderer = res.renderer;
        backendId = 'webgl2';
        break;
      } else {
        renderer = createLegacyWebGLRenderer();
        backendId = 'legacy';
        break;
      }
    } catch (err) {
      errors.push({ step, message: err?.message || String(err) });
    }
  }

  if (!renderer) {
    throw new Error('Не удалось инициализировать 3D-рендерер');
  }

  const isNodeRenderer = backendId === 'webgpu' || backendId === 'webgl2';
  const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  if (container && renderer.domElement) {
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
  }

  const canvas = renderer.domElement;
  if (canvas) {
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      onDeviceLost?.({ reason: 'webglcontextlost' });
    });
    canvas.addEventListener('webglcontextrestored', () => {
      onDeviceRestored?.({ reason: 'webglcontextrestored' });
    });
  }

  const labels = {
    webgpu: 'WebGPU',
    webgl2: 'WebGL2 (Node)',
    legacy: 'Legacy WebGL'
  };

  return {
    renderer,
    backendId,
    backendLabel: labels[backendId] || backendId,
    isNodeRenderer,
    errors,
    setAnimationLoop(fn) {
      renderer.setAnimationLoop(fn);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      renderer.dispose?.();
    }
  };
}
