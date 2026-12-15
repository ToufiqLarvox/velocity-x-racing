import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { QualityConfig } from '../perf/PerformanceManager';

export class RenderManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private bloomActive = false;
  private contextLost = false;
  private onContextLossChange?: (lost: boolean) => void;

  constructor(private readonly canvas: HTMLCanvasElement, initialQuality: QualityConfig) {
    if (!RenderManager.isWebGLAvailable()) {
      throw new Error('WebGL is not supported or disabled in this browser.');
    }

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: initialQuality.tier !== 'low',
      powerPreference: 'high-performance'
    });
    this.canvas.addEventListener('webglcontextlost', this.onContextLostBound, false);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e14);
    this.scene.fog = new THREE.FogExp2(0x0b0e14, 0.0028);

    this.camera = new THREE.PerspectiveCamera(
      60,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.25,
      initialQuality.farPlane
    );

    this.hemiLight = new THREE.HemisphereLight(0x88b8ff, 0x1a1d26, 0.9);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.8);
    this.sunLight.position.set(80, 140, 60);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const d = 115;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.setupEnvironmentReflections();
    this.setupComposer();
    this.applyQuality(initialQuality);
  }

  private setupEnvironmentReflections(): void {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const roomEnv = new RoomEnvironment();
      this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      this.scene.environmentIntensity = 0.72;
      roomEnv.dispose();
      pmrem.dispose();
    } catch {
      this.envRenderTarget = null;
    }
  }

  public static isWebGLAvailable(): boolean {
    try {
      const testCanvas = document.createElement('canvas');
      return Boolean(
        window.WebGLRenderingContext &&
          (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
      );
    } catch {
      return false;
    }
  }

  private setupComposer(): void {
    try {
      const composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene, this.camera);
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.24,
        0.42,
        0.88
      );
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      this.composer = composer;
      this.bloomPass = bloomPass;
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  public applyQuality(cfg: QualityConfig): void {
    this.renderer.setPixelRatio(cfg.pixelRatio);
    this.renderer.shadowMap.enabled = cfg.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.sunLight.castShadow = cfg.shadowsEnabled;

    if (
      this.sunLight.shadow.mapSize.width !== cfg.shadowMapSize ||
      this.sunLight.shadow.mapSize.height !== cfg.shadowMapSize
    ) {
      this.sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    this.camera.far = cfg.farPlane;
    this.camera.updateProjectionMatrix();

    this.scene.environmentIntensity = cfg.tier === 'low' ? 0.3 : cfg.tier === 'medium' ? 0.58 : 0.78;

    this.bloomActive = cfg.bloomEnabled && this.composer !== null;
    if (this.composer) {
      this.composer.setPixelRatio(cfg.pixelRatio);
    }
  }

  public setSunTarget(targetPos: THREE.Vector3): void {
    this.sunLight.position.set(targetPos.x + 70, targetPos.y + 125, targetPos.z + 55);
    this.sunLight.target.position.copy(targetPos);
    this.sunLight.target.updateMatrixWorld();
  }

  public handleResize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
  }

  private readonly onContextLostBound = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.onContextLossChange?.(true);
  };

  private readonly onContextRestoredBound = () => {
    this.contextLost = false;
    this.setupEnvironmentReflections();
    this.setupComposer();
    this.onContextLossChange?.(false);
  };

  public setOnContextLossChange(cb: (lost: boolean) => void): void {
    this.onContextLossChange = cb;
  }

  public isContextLost(): boolean {
    return this.contextLost;
  }

  public render(): void {
    if (this.contextLost) return;
    if (this.bloomActive && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    this.envRenderTarget?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
