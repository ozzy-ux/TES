import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createProceduralTextures } from '../track/proceduralTextures';
import { buildTrackWorld, type BuiltTrackWorld } from '../track/buildTrackScene';
import {
  TRACK_LENGTH_M,
  sampleTrackAtDistance,
  type TrackSample,
} from '../track/trackMath';

export type CameraMode = 'orbit' | 'driver' | 'chase' | 'top';
export type TreeMode = '3d' | 'xtree';

export interface CameraTargetRequest {
  id: number;
  distanceM: number;
}

interface TrackViewportProps {
  cameraMode: CameraMode;
  treeMode: TreeMode;
  showGuides: boolean;
  wireframe: boolean;
  playing: boolean;
  speedMps: number;
  distanceRef: React.MutableRefObject<number>;
  scrubVersion: number;
  jumpRequest: CameraTargetRequest | null;
  onTelemetry: (sample: TrackSample) => void;
  onUserOrbit: () => void;
}

// Reusable scratch math objects (zero allocations inside render loop)
const _pos = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _left = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _smoothTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function TrackViewport({
  cameraMode,
  treeMode,
  showGuides,
  wireframe,
  playing,
  speedMps,
  distanceRef,
  scrubVersion,
  jumpRequest,
  onTelemetry,
  onUserOrbit,
}: TrackViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Store latest props in refs so WebGLRenderer mounts exactly once
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  const treeModeRef = useRef<TreeMode>(treeMode);
  const showGuidesRef = useRef<boolean>(showGuides);
  const wireframeRef = useRef<boolean>(wireframe);
  const playingRef = useRef<boolean>(playing);
  const speedRef = useRef<number>(speedMps);
  const onTelemetryRef = useRef(onTelemetry);
  const onUserOrbitRef = useRef(onUserOrbit);

  const worldRef = useRef<BuiltTrackWorld | null>(null);
  const transitionGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });
  const requestRenderRef = useRef<() => void>(() => {});
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const lastJumpIdRef = useRef<number>(-1);

  cameraModeRef.current = cameraMode;
  treeModeRef.current = treeMode;
  showGuidesRef.current = showGuides;
  wireframeRef.current = wireframe;
  playingRef.current = playing;
  speedRef.current = speedMps;
  onTelemetryRef.current = onTelemetry;
  onUserOrbitRef.current = onUserOrbit;

  // Apply live visual layer toggles without tearing down renderer
  useEffect(() => {
    const world = worldRef.current;
    if (!world) return;
    world.threeDPinesGroup.visible = treeMode === '3d';
    world.xTreesGroup.visible = treeMode === 'xtree';
    world.guidesGroup.visible = showGuides;
    for (const mat of world.wireframeMaterials) {
      mat.wireframe = wireframe;
    }
    requestRenderRef.current();
  }, [treeMode, showGuides, wireframe]);

  // Apply camera mode switches cleanly
  useEffect(() => {
    const controls = controlsRef.current;
    const cam = cameraRef.current;
    if (!controls || !cam) return;

    const sample = sampleTrackAtDistance(distanceRef.current);
    if (cameraMode === 'orbit') {
      controls.enabled = true;
      transitionGoalRef.current.active = true;
      transitionGoalRef.current.pos.set(160, 620, 1280);
      transitionGoalRef.current.target.set(70, 28, 125);
    } else if (cameraMode === 'top') {
      controls.enabled = true;
      transitionGoalRef.current.active = true;
      transitionGoalRef.current.pos.set(70, 1680, 185);
      transitionGoalRef.current.target.set(70, 20, 155);
    } else {
      controls.enabled = false;
      transitionGoalRef.current.active = false;
      _smoothTarget.set(sample.position.x, sample.position.y, sample.position.z);
    }
    requestRenderRef.current();
  }, [cameraMode, distanceRef]);

  // Apply landmark jump request
  useEffect(() => {
    if (!jumpRequest || jumpRequest.id === lastJumpIdRef.current) return;
    lastJumpIdRef.current = jumpRequest.id;
    distanceRef.current = jumpRequest.distanceM;
    const s = sampleTrackAtDistance(jumpRequest.distanceM);
    onTelemetryRef.current(s);

    if (cameraModeRef.current === 'orbit') {
      transitionGoalRef.current.active = true;
      if (Math.abs(jumpRequest.distanceM - 52) < 5) {
        // Unobstructed 3/4 hero framing above the pit straight clear of grandstand roof & gantry
        transitionGoalRef.current.pos.set(
          s.position.x - s.tangent.x * 46 + s.right.x * 16,
          s.position.y + 15.5,
          s.position.z - s.tangent.z * 46 + s.right.z * 16,
        );
        transitionGoalRef.current.target.set(
          s.position.x - s.right.x * 24,
          s.position.y + 11.5,
          s.position.z - s.right.z * 24,
        );
      } else if (Math.abs(jumpRequest.distanceM - 1900) < 20) {
        // Postcard hero angle showcasing the colossal dam wall, animated spillways, plunge pool & intake towers
        transitionGoalRef.current.pos.set(
          s.position.x + s.tangent.x * 165 + s.right.x * 320,
          s.position.y + 38,
          s.position.z + s.tangent.z * 165 + s.right.z * 320,
        );
        transitionGoalRef.current.target.set(
          s.position.x - s.tangent.x * 18,
          s.position.y - 36,
          s.position.z - s.tangent.z * 18,
        );
      } else if (Math.abs(jumpRequest.distanceM - 1290) < 20) {
        // Dramatic 3/4 view looking directly into the Brutalist amber-lit Entry Portal (1,120m) & basalt massif
        const sp = sampleTrackAtDistance(1120);
        transitionGoalRef.current.pos.set(
          sp.position.x - sp.tangent.x * 68 + sp.right.x * 26,
          sp.position.y + 15.5,
          sp.position.z - sp.tangent.z * 68 + sp.right.z * 26,
        );
        transitionGoalRef.current.target.set(
          sp.position.x + sp.tangent.x * 12,
          sp.position.y + 8.5,
          sp.position.z + sp.tangent.z * 12,
        );
      } else {
        const distBack = 92;
        const distSide = 68;
        const distUp = 48;
        transitionGoalRef.current.pos.set(
          s.position.x - s.tangent.x * distBack + s.right.x * distSide,
          s.position.y + distUp,
          s.position.z - s.tangent.z * distBack + s.right.z * distSide,
        );
        transitionGoalRef.current.target.set(s.position.x, s.position.y + 4, s.position.z);
      }
    } else if (cameraModeRef.current === 'top') {
      transitionGoalRef.current.active = true;
      transitionGoalRef.current.pos.set(s.position.x, s.position.y + 240, s.position.z + 30);
      transitionGoalRef.current.target.set(s.position.x, s.position.y, s.position.z);
    }
    requestRenderRef.current();
  }, [jumpRequest, distanceRef]);

  // Main mount-once Three.js lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = renderer.domElement;
    canvas.setAttribute('data-testid', 'track-canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#3b4963');
    scene.fog = new THREE.FogExp2('#455168', 0.00028);

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    const camera = new THREE.PerspectiveCamera(52, aspect, 0.8, 5200);
    camera.position.set(160, 620, 1280);
    cameraRef.current = camera;

    // Studio/IBL environment reflection for metalness & water reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Golden Dusk / Blue Hour 3-point warm-cool lighting rig
    const hemiLight = new THREE.HemisphereLight('#6f96d6', '#3d2c28', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#ffb97a', 2.45);
    sunLight.position.set(-560, 290, -820);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 100;
      sunLight.shadow.camera.far = 2600;
      const d = 950;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.04;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#6da8e8', 0.65);
    rimLight.position.set(520, 320, 740);
    scene.add(rimLight);

    // Build textures & entire 4km canyon blockout
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const world = buildTrackWorld(textures, isSoftwareGl, maxAniso, () => {
      requestRenderRef.current();
    });
    worldRef.current = world;
    scene.add(world.root);

    // Apply initial toggle states
    world.threeDPinesGroup.visible = treeModeRef.current === '3d';
    world.xTreesGroup.visible = treeModeRef.current === 'xtree';
    world.guidesGroup.visible = showGuidesRef.current;

    // OrbitControls
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.492;
    controls.minDistance = 16;
    controls.maxDistance = 2100;
    controls.target.set(70, 28, 125);
    controls.update();
    controlsRef.current = controls;

    controls.addEventListener('start', () => {
      if (transitionGoalRef.current.active) {
        transitionGoalRef.current.active = false;
      }
      if (cameraModeRef.current === 'orbit' || cameraModeRef.current === 'top') {
        onUserOrbitRef.current();
      }
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Place car & update telemetry helper
    function applyCarPose(s: TrackSample) {
      _pos.set(s.position.x, s.position.y + 0.04, s.position.z);
      _right.set(s.right.x, s.right.y, s.right.z);
      _up.set(s.up.x, s.up.y, s.up.z);
      _fwd.set(s.tangent.x, s.tangent.y, s.tangent.z);
      _left.crossVectors(_up, _fwd).normalize();
      _mat4.makeBasis(_left, _up, _fwd);
      _quat.setFromRotationMatrix(_mat4);
      world.carGroup.position.copy(_pos);
      world.carGroup.quaternion.copy(_quat);
    }

    // Render scheduling with software-WebGL pacing (`afterDraw`)
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTimeMs = performance.now();
    let lastTelemetryMs = 0;
    let elapsedS = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepAndRender(nowMs: number) {
      const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;
      elapsedS += dt;

      // Advance vehicle along track when playing
      if (playingRef.current) {
        distanceRef.current = (distanceRef.current + speedRef.current * dt) % TRACK_LENGTH_M;
      }

      const sample = sampleTrackAtDistance(distanceRef.current);
      applyCarPose(sample);

      // Slowly spin turbine rotor, tunnel jet fans, flow spillway waterfalls, and pulse beacons
      world.turbineRotor.rotation.y += dt * (playingRef.current ? 1.1 : 0.45);
      const fanSpeed = dt * (playingRef.current ? 4.8 : 2.1);
      for (const fan of world.tunnelFanRotors) {
        fan.rotation.z += fanSpeed;
      }
      world.spillwayTexture.offset.y = (world.spillwayTexture.offset.y + dt * (playingRef.current ? 0.65 : 0.35)) % 1;
      const beaconScale = 1 + 0.15 * Math.sin(elapsedS * 3.0);
      for (const bm of world.beaconMeshes) {
        bm.scale.setScalar(beaconScale);
      }

      const mode = cameraModeRef.current;
      if (mode === 'driver') {
        // Low eye-level hood/cockpit camera facing forward along track
        _camGoalPos
          .set(sample.position.x, sample.position.y, sample.position.z)
          .addScaledVector(_up, 2.35)
          .addScaledVector(_fwd, 1.35);
        _camGoalTarget
          .set(sample.position.x, sample.position.y, sample.position.z)
          .addScaledVector(_fwd, 60)
          .addScaledVector(_up, 1.6);
        camera.position.copy(_camGoalPos);
        camera.up.copy(_up);
        camera.lookAt(_camGoalTarget);
      } else if (mode === 'chase') {
        _camGoalPos
          .set(sample.position.x, sample.position.y, sample.position.z)
          .addScaledVector(_fwd, -16.5)
          .addScaledVector(_up, 6.4);
        _camGoalTarget
          .set(sample.position.x, sample.position.y, sample.position.z)
          .addScaledVector(_fwd, 18)
          .addScaledVector(_up, -1.6);
        const k = isSoftwareGl ? 1 : 1 - Math.exp(-9 * dt);
        camera.position.lerp(_camGoalPos, k);
        _smoothTarget.lerp(_camGoalTarget, k);
        camera.up.set(0, 1, 0);
        camera.lookAt(_smoothTarget);
      } else {
        camera.up.set(0, 1, 0);
        if (transitionGoalRef.current.active) {
          const damp = isSoftwareGl ? 1 : 1 - Math.exp(-6.5 * dt);
          camera.position.lerp(transitionGoalRef.current.pos, damp);
          controls.target.lerp(transitionGoalRef.current.target, damp);
          if (
            camera.position.distanceTo(transitionGoalRef.current.pos) < 1.5 &&
            controls.target.distanceTo(transitionGoalRef.current.target) < 1.5
          ) {
            transitionGoalRef.current.active = false;
          }
        }
        controls.update();
      }

      if (nowMs - lastTelemetryMs > 120 || !playingRef.current) {
        lastTelemetryMs = nowMs;
        onTelemetryRef.current(sample);
      }

      renderer.render(scene, camera);

      const keepAnimating =
        playingRef.current ||
        transitionGoalRef.current.active ||
        cameraModeRef.current === 'driver' ||
        cameraModeRef.current === 'chase';

      return keepAnimating;
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((t) => {
        if (disposed) return;
        renderDirty = false;
        const keep = stepAndRender(t);
        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || keep) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', () => {
      if (!transitionGoalRef.current.active) requestRender();
    });

    // Expose read-only inspection attributes on body for smooth testability
    const initialSample = sampleTrackAtDistance(distanceRef.current);
    applyCarPose(initialSample);
    onTelemetryRef.current(initialSample);
    requestRender();

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      world.dispose();
      textures.dispose();
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [distanceRef]);

  // Trigger render loop immediately when play/pause, speed, or scrub position changes
  useEffect(() => {
    requestRenderRef.current();
  }, [playing, speedMps, scrubVersion]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0b101c]/95 text-slate-200 z-20">
          <div className="text-center space-y-2 px-6">
            <p className="text-lg font-semibold">اتصال گرافیکی موقتاً قطع شد</p>
            <p className="text-sm text-slate-400">در حال بازیابی نمای سه‌بعدی پیست...</p>
          </div>
        </div>
      )}
    </div>
  );
}
