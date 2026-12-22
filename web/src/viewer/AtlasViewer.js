import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { resolveAsset } from '../utils/assets.js';
import {
  FROSTED_CORTICAL_IDS,
  STRUCTURE_COLORS,
  VENTRICULAR_IDS,
  applyMaterialAlertPulse,
  applyMriSectionClipping,
  createBrainstemRefMaterial,
  createCortexGlassMaterial,
  createStructureMaterial,
  setMaterialMasteryColor,
  setMaterialVisualState,
} from './materials.js';
import { getDeviceProfile } from '../utils/deviceProfile.js';
import { PathwayRenderer } from './pathways.js';
import { FiberTractRenderer } from './FiberTractRenderer.js';
import { LabelOverlay } from './LabelOverlay.js';
import { MriSlice3D } from './MriSlice3D.js';
import { describeRasTopography, prefersReducedMotion } from '../utils/a11y.js';

export const CAMERA_PRESETS = {
  anterolateral: { pos: [-165, 62, -160], target: [0, -6, -8] },
  frontal: { pos: [0, 12, -235], target: [0, -6, -8] },
  left: { pos: [-235, 10, -8], target: [0, -6, -8] },
  right: { pos: [235, 10, -8], target: [0, -6, -8] },
  superior: { pos: [0, 245, -18], target: [0, -6, -8] },
  deep: { pos: [-115, 36, -110], target: [0, -8, -4] },
};

const SMALL_FOCUS_IDS = new Set([
  'stn',
  'vta',
  'snc',
  'snr',
  'lc',
  'raphe',
  'pag',
  'vep',
  'accumbens',
  'gpi',
  'gpe',
  'exa',
  'hypothalamus',
  'pituitary',
  'mammillary',
  'amygdala',
  'r3_heschl',
  'r3_tlv',
  'r4_entorhinal',
  'r4_ifg_orbitalis',
  'r5_cc_genu',
]);

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function createAlertHaloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const cx = 64;
  const cy = 64;

  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 62);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.35)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class AtlasViewer {
  constructor(
    container,
    { onSelect, onHover, onDisambiguateTap, onDissectStateChange, onA11yAnnounce, onSceneItemsChange } = {}
  ) {
    this.container = container;
    this.onSelect = onSelect;
    this.onHover = onHover;
    this.onDisambiguateTap = onDisambiguateTap;
    this.onDissectStateChange = onDissectStateChange;
    this.onA11yAnnounce = onA11yAnnounce;
    this.onSceneItemsChange = onSceneItemsChange;
    this._keyboardCandidateIndex = -1;
    this._keyboardCandidateObject = null;
    this._lastSceneItemsKey = '';

    this._dissectUndoStack = [];
    this._dissectRedoStack = [];
    this._dissectedKeys = new Set();
    this.directDissectMode = false;
    this._dissectToolsRevealed = false;

    const dev = getDeviceProfile();
    this._isTouchDevice = Boolean(dev.isTouch);
    this._formFactor = dev.formFactor || 'desktop';
    this._gpuTier = dev.gpuTier || 'high';
    this._currentDpr = this._computeInitialDpr();
    this._fpsSampleFrames = 0;
    this._fpsSampleTotalMs = 0;
    this._dirtyFrames = 12;
    this._renderSuspended = false;
    this._lastInteractionTs = performance.now();
    this._lastParticleRenderTs = 0;
    this._activePointers = new Set();
    this._gestureHadMultiTouch = false;
    this._masteryHeatmapEnabled = false;
    this._masteryMap = null;

    this.centroids = {};
    this.allCentroids = {};
    this.chaptersData = null;
    this.guidedStudy = null;
    this.pharmacology = null;
    this.examsBank = null;
    this.activeSubmodule = null;
    this.activeIntervention = null;
    this.isComparingBasal = false;
    this.ventriclesOnly = false;
    this.activeStructureIds = new Set();

    this.cortexMeshes = [];
    this.brainstemRefMeshes = [];
    this.structureMeshes = [];
    this.meshesById = new Map();

    // Bases Neuroanatômicas auxiliary meshes & data (bases_r2..bases_r5 + HCP1065 tracts)
    this.basesMeshes = [];
    this.basesMeshesById = new Map();
    this.basesCentroids = {};
    this.neuroBases = null;
    this._basesLoadPromise = null;
    this._userCortexOpacity = 0.55;
    this.basesConfig = {
      active: false,
      submoduleId: null,
      submode: 'cpf_controle',
      hasSubmodes: false,
      submodeStructures: null,
    };

    this.selectedObject = null;
    this.hoveredObject = null;
    this.externalFocus = null;
    this.guidedFocus = null;
    this.pulsingStructureId = null;
    this._pulseElapsed = 0;
    this.studyTargetSelected = false;
    this.studyBlindHover = false;
    this._alertPulseElapsed = 0;
    this._alertMap = new Map();
    this._alertSprites = [];
    this._alertHaloTexture = null;

    this.hemiFilter = 'both';
    this.layers = {
      cortex: true,
      structures: true,
      pathways: true,
    };

    this.clipConfig = {
      sagittal: { enabled: false, value: 0, flip: false },
      coronal: { enabled: false, value: 10, flip: false },
      axial: { enabled: false, value: 20, flip: false },
    };

    this._mriSplitActive = false;
    this._mriOverlayClip = null;
    this.cameraTween = null;
    this._bottomCardObstructionPx = 0;
    this._viewOffsetCurrentY = 0;
    this._viewOffsetTargetY = 0;
    this.customRenderHook = null;
    this._guidedZoomScale = 1.0;

    this._initScene();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 1, 1200);
    this.camera.position.set(...CAMERA_PRESETS.anterolateral.pos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this._currentDpr);
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.localClippingEnabled = true;
    const dom = this.renderer.domElement;
    dom.id = 'viewport-canvas-target';
    dom.tabIndex = 0;
    dom.dataset.a11yCanvas = 'true';
    dom.setAttribute('role', 'application');
    dom.setAttribute('aria-roledescription', 'Visualizador neuroanatômico 3D interativo');
    dom.setAttribute(
      'aria-label',
      'Cérebro 3D MNI152. Use as setas para girar, mais e menos para zoom, colchetes para percorrer estruturas visíveis, Enter para selecionar, D para dissecar, Z para desfazer ou interrogação para atalhos.'
    );
    this.container.appendChild(dom);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.78);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(-140, 180, -140);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    fillLight.position.set(160, 60, 140);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.45);
    rimLight.position.set(0, -140, 120);
    this.scene.add(rimLight);

    this.labelOverlay = new LabelOverlay(this.container);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 38;
    this.controls.maxDistance = 420;
    this.controls.target.set(...CAMERA_PRESETS.anterolateral.target);
    this.controls.update();

    this._onControlsStart = () => {
      this.cameraTween = null;
      this.requestRender(6);
    };
    this._onControlsChange = () => {
      this.requestRender(3);
    };
    this.controls.addEventListener('start', this._onControlsStart);
    this.controls.addEventListener('change', this._onControlsChange);

    // Single -90 deg X rotation on root group to map MNI152 RAS (Z-up) -> Three.js (Y-up)
    this.brainRootGroup = new THREE.Group();
    this.brainRootGroup.name = 'mni152_2009c_root';
    this.brainRootGroup.rotation.x = -Math.PI / 2;
    this.scene.add(this.brainRootGroup);

    this.cortexMaterial = createCortexGlassMaterial(0.55);
    this.brainstemRefMaterial = createBrainstemRefMaterial();
    this.pathwayRenderer = new PathwayRenderer(this.brainRootGroup);
    this.fiberTractRenderer = new FiberTractRenderer(this.brainRootGroup);
    this.mriSlice3D = new MriSlice3D(this.brainRootGroup);
    this.alertHalosGroup = new THREE.Group();
    this.alertHalosGroup.name = 'pharma_alert_halos';
    this.brainRootGroup.add(this.alertHalosGroup);
    this._alertHaloTexture = createAlertHaloTexture();

    this.raycaster = new THREE.Raycaster();
    this.raycaster.params.Line = { threshold: 2.0 };
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = new THREE.Vector2();
    this.clock = new THREE.Clock();
  }

  async load() {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(resolveAsset('draco/'));

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    const [gltf, centroidsResp, chaptersResp, guidedResp, pharmaResp, examsResp] = await Promise.all([
      gltfLoader.loadAsync(resolveAsset('models/mental_health_atlas.glb')),
      fetch(resolveAsset('data/centroids.json')),
      fetch(resolveAsset('data/dsm5_chapters.json')),
      fetch(resolveAsset('data/guided_study.json')),
      fetch(resolveAsset('data/pharmacology.json')),
      fetch(resolveAsset('data/exams_bank.json')),
    ]);

    if (!centroidsResp.ok) throw new Error(`Failed to load centroids.json (${centroidsResp.status})`);
    if (!chaptersResp.ok) throw new Error(`Failed to load dsm5_chapters.json (${chaptersResp.status})`);
    if (!guidedResp.ok) throw new Error(`Failed to load guided_study.json (${guidedResp.status})`);
    if (!pharmaResp.ok) throw new Error(`Failed to load pharmacology.json (${pharmaResp.status})`);
    if (!examsResp.ok) throw new Error(`Failed to load exams_bank.json (${examsResp.status})`);

    this.centroids = await centroidsResp.json();
    this.chaptersData = await chaptersResp.json();
    this.guidedStudy = await guidedResp.json();
    this.pharmacology = await pharmaResp.json();
    this.examsBank = await examsResp.json();

    const structureMaterials = new Map();

    gltf.scene.traverse((obj) => {
      if (!obj.isMesh) return;
      const meta = obj.userData?.id ? obj.userData : obj.parent?.userData;
      if (!meta?.id) return;

      const sid = meta.id;
      obj.userData = {
        kind: 'structure',
        id: sid,
        name: meta.name || sid,
        atlas: meta.atlas || 'MNI152_2009c',
        hemisphere: meta.hemisphere || 'unknown',
      };

      if (sid === 'cortex_glass') {
        obj.material = this.cortexMaterial;
        obj.renderOrder = 1;
        this.cortexMeshes.push(obj);
      } else if (sid === 'brainstem_ref') {
        obj.material = this.brainstemRefMaterial;
        obj.renderOrder = 1;
        this.brainstemRefMeshes.push(obj);
      } else {
        if (!structureMaterials.has(sid)) {
          structureMaterials.set(sid, createStructureMaterial(sid));
        }
        const mat = structureMaterials.get(sid).clone();
        mat.userData = { ...structureMaterials.get(sid).userData };
        obj.material = mat;
        obj.renderOrder = FROSTED_CORTICAL_IDS.has(sid) ? 0.5 : 0;
        this.structureMeshes.push(obj);

        if (!this.meshesById.has(sid)) {
          this.meshesById.set(sid, []);
        }
        this.meshesById.get(sid).push(obj);
      }
    });

    this.brainRootGroup.add(gltf.scene);
    this.brainRootGroup.updateMatrixWorld(true);
    this.allCentroids = { ...this.centroids };
    this.labelOverlay.registerCentroids(this.allCentroids);
    this.setFreeOverview({ animateCamera: false });
    dracoLoader.dispose();

    return {
      chaptersData: this.chaptersData,
      centroids: this.centroids,
      guidedStudy: this.guidedStudy,
      pharmacology: this.pharmacology,
      examsBank: this.examsBank,
    };
  }

  async ensureBasesLoaded() {
    if (this.neuroBases) {
      return {
        neuroBases: this.neuroBases,
        basesCentroids: this.basesCentroids,
        allCentroids: this.allCentroids,
      };
    }
    if (this._basesLoadPromise) return this._basesLoadPromise;

    this._basesLoadPromise = (async () => {
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath(resolveAsset('draco/'));
      const gltfLoader = new GLTFLoader();
      gltfLoader.setDRACOLoader(dracoLoader);

      const [
        gltfR2,
        gltfR3,
        gltfR4,
        gltfR5,
        r2CentroidsResp,
        r3CentroidsResp,
        r4CentroidsResp,
        r5CentroidsResp,
        hcpMetaResp,
        hcpBinResp,
        basesResp,
      ] = await Promise.all([
        gltfLoader.loadAsync(resolveAsset('models/bases_r2.glb')),
        gltfLoader.loadAsync(resolveAsset('models/bases_r3.glb')),
        gltfLoader.loadAsync(resolveAsset('models/bases_r4.glb')),
        gltfLoader.loadAsync(resolveAsset('models/bases_r5.glb')),
        fetch(resolveAsset('data/bases_r2_centroids.json')),
        fetch(resolveAsset('data/bases_r3_centroids.json')),
        fetch(resolveAsset('data/bases_r4_centroids.json')),
        fetch(resolveAsset('data/bases_r5_centroids.json')),
        fetch(resolveAsset('data/hcp1065_tracts.json')),
        fetch(resolveAsset('data/hcp1065_tracts.bin')),
        fetch(resolveAsset('data/neuro_bases.json')),
      ]);

      if (!r2CentroidsResp.ok) {
        throw new Error(`Failed to load bases_r2_centroids.json (${r2CentroidsResp.status})`);
      }
      if (!r3CentroidsResp.ok) {
        throw new Error(`Failed to load bases_r3_centroids.json (${r3CentroidsResp.status})`);
      }
      if (!r4CentroidsResp.ok) {
        throw new Error(`Failed to load bases_r4_centroids.json (${r4CentroidsResp.status})`);
      }
      if (!r5CentroidsResp.ok) {
        throw new Error(`Failed to load bases_r5_centroids.json (${r5CentroidsResp.status})`);
      }
      if (!hcpMetaResp.ok || !hcpBinResp.ok) {
        throw new Error(`Failed to load HCP1065 tractography (${hcpMetaResp.status}/${hcpBinResp.status})`);
      }
      if (!basesResp.ok) {
        throw new Error(`Failed to load neuro_bases.json (${basesResp.status})`);
      }

      const [r2Centroids, r3Centroids, r4Centroids, r5Centroids, hcpMeta, hcpBuffer] =
        await Promise.all([
          r2CentroidsResp.json(),
          r3CentroidsResp.json(),
          r4CentroidsResp.json(),
          r5CentroidsResp.json(),
          hcpMetaResp.json(),
          hcpBinResp.arrayBuffer(),
        ]);

      this.fiberTractRenderer.loadFromBuffers(hcpMeta, hcpBuffer);
      this.basesCentroids = {
        ...r2Centroids,
        ...r3Centroids,
        ...r4Centroids,
        ...r5Centroids,
        ...this.fiberTractRenderer.getCentroidsMap(),
      };
      this.neuroBases = await basesResp.json();

      const basesMaterials = new Map();
      const registerBasesScene = (gltfScene) => {
        gltfScene.traverse((obj) => {
          if (!obj.isMesh) return;
          const meta = obj.userData?.id ? obj.userData : obj.parent?.userData;
          if (!meta?.id) return;
          const sid = meta.id;
          obj.userData = {
            kind: 'structure',
            isBasesMesh: true,
            id: sid,
            name: meta.name || sid,
            atlas: meta.atlas || 'CerebrA',
            hemisphere: meta.hemisphere || 'unknown',
          };
          if (!basesMaterials.has(sid)) {
            basesMaterials.set(sid, createStructureMaterial(sid));
          }
          const mat = basesMaterials.get(sid).clone();
          mat.userData = { ...basesMaterials.get(sid).userData };
          obj.material = mat;
          obj.visible = false;
          obj.renderOrder = FROSTED_CORTICAL_IDS.has(sid) ? 0.5 : 0;

          this.basesMeshes.push(obj);
          if (!this.basesMeshesById.has(sid)) {
            this.basesMeshesById.set(sid, []);
          }
          this.basesMeshesById.get(sid).push(obj);

          if (!this.meshesById.has(sid)) {
            this.meshesById.set(sid, []);
          }
          this.meshesById.get(sid).push(obj);
        });
        this.brainRootGroup.add(gltfScene);
      };

      registerBasesScene(gltfR2.scene);
      registerBasesScene(gltfR3.scene);
      registerBasesScene(gltfR4.scene);
      registerBasesScene(gltfR5.scene);
      this.brainRootGroup.updateMatrixWorld(true);
      dracoLoader.dispose();

      this.allCentroids = {
        ...this.centroids,
        ...this.basesCentroids,
      };
      this.labelOverlay.registerCentroids(this.allCentroids);
      this._applyVisibility();

      return {
        neuroBases: this.neuroBases,
        basesCentroids: this.basesCentroids,
        allCentroids: this.allCentroids,
      };
    })().catch((err) => {
      this._basesLoadPromise = null;
      throw err;
    });

    return this._basesLoadPromise;
  }

  _resetInteractionState() {
    this.selectedObject = null;
    this.hoveredObject = null;
    this.externalFocus = null;
    this.pulsingStructureId = null;
    this.studyTargetSelected = false;
    this.renderer.domElement.style.cursor = 'grab';
    this.onHover?.(null);
    this._refreshCrossHighlight();
    this.requestRender(6);
  }

  setFreeOverview({ animateCamera = true, ventriclesOnly = false } = {}) {
    this.activeSubmodule = null;
    this.guidedFocus = null;
    this.activeIntervention = null;
    this.isComparingBasal = false;
    this._alertMap.clear();
    this._rebuildAlertHalos();
    this.labelOverlay.setInterventionAlerts(null);
    this.ventriclesOnly = Boolean(ventriclesOnly);
    this.activeStructureIds = this.ventriclesOnly
      ? new Set(VENTRICULAR_IDS)
      : new Set(Array.from(this.meshesById.keys()).filter((id) => !this.basesMeshesById.has(id)));
    this.pathwayRenderer.clear();
    this._resetInteractionState();
    this._syncEffectiveCortexOpacity();
    this._applyVisibility();
    if (animateCamera) {
      if (this.ventriclesOnly) {
        this._tweenTo([-152, 38, -132], [0, -8, 10], 620);
      } else {
        this._tweenTo(CAMERA_PRESETS.anterolateral.pos, CAMERA_PRESETS.anterolateral.target, 620);
      }
    }
  }

  setSubmodule(submodule, { animateCamera = true } = {}) {
    this.activeSubmodule = submodule;
    this.guidedFocus = null;
    this.activeIntervention = null;
    this.isComparingBasal = false;
    this._alertMap.clear();
    this._rebuildAlertHalos();
    this.labelOverlay.setInterventionAlerts(null);
    this.ventriclesOnly = false;
    this.activeStructureIds = new Set(submodule?.structures || []);
    const centroidsMap = this.allCentroids && Object.keys(this.allCentroids).length > 0
      ? this.allCentroids
      : this.centroids;
    this.pathwayRenderer.setSubmodule(submodule, centroidsMap, this.chaptersData?.pathwayPalette);
    this.pathwayRenderer.setHemisphereFilter(this.hemiFilter);
    this._resetInteractionState();
    this._syncEffectiveCortexOpacity();
    this._applyVisibility();
    if (animateCamera) {
      this._frameSubmoduleGently();
    }
  }

  _clearAlertHalos() {
    for (const item of this._alertSprites) {
      this.alertHalosGroup.remove(item.sprite);
      item.sprite.material.dispose();
    }
    this._alertSprites = [];
  }

  _rebuildAlertHalos() {
    this._clearAlertHalos();
    if (!this.activeIntervention || this.isComparingBasal || this.labelOverlay.studyState.active) {
      return;
    }

    const centroidsMap = this.allCentroids && Object.keys(this.allCentroids).length > 0
      ? this.allCentroids
      : this.centroids;

    for (const [sid, alert] of this._alertMap.entries()) {
      const entry = centroidsMap[sid];
      if (!entry) continue;
      const anchors =
        this.hemiFilter === 'left'
          ? [entry.left]
          : this.hemiFilter === 'right'
          ? [entry.right]
          : entry.center && Math.abs(entry.center.x) < 3.5
          ? [entry.center]
          : [entry.left, entry.right];

      const hex = alert.severity === 'danger' ? 0xef4444 : 0xf59e0b;
      const baseScale = SMALL_FOCUS_IDS.has(sid) ? 14 : 21;

      for (const pos of anchors) {
        if (!pos) continue;
        const mat = new THREE.SpriteMaterial({
          map: this._alertHaloTexture,
          color: hex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          depthTest: false,
        });
        const sprite = new THREE.Sprite(mat);
        sprite.position.set(pos.x, pos.y, pos.z);
        sprite.scale.set(baseScale, baseScale, 1);
        sprite.renderOrder = 0.85;
        this.alertHalosGroup.add(sprite);
        this._alertSprites.push({ sprite, sid, baseScale, severity: alert.severity });
      }
    }
  }

  setIntervention(interventionOrNull, { compareBasal = false } = {}) {
    this.activeIntervention = interventionOrNull || null;
    this.isComparingBasal = Boolean(compareBasal);
    this._alertPulseElapsed = 0;

    if (!this.activeIntervention || this.isComparingBasal || !this.activeSubmodule) {
      this._alertMap.clear();
      this._rebuildAlertHalos();
      this.pathwayRenderer.setPathwayOverrides(null);
      this.labelOverlay.setInterventionAlerts(null);
      this._refreshCrossHighlight();
      return;
    }

    const overridesMap = new Map();
    for (const pe of this.activeIntervention.pathwayEffects || []) {
      overridesMap.set(pe.pathwayName, pe);
    }
    this.pathwayRenderer.setPathwayOverrides(overridesMap);

    this._alertMap.clear();
    for (const al of this.activeIntervention.adverseAlerts || []) {
      const prev = this._alertMap.get(al.structureId);
      if (!prev || al.severity === 'danger') {
        this._alertMap.set(al.structureId, al);
      }
    }
    this.labelOverlay.setInterventionAlerts(this._alertMap);
    this._rebuildAlertHalos();
    this._refreshCrossHighlight();
    this.requestRender(6);
  }

  _frameSubmoduleGently() {
    const centroidsMap = this.allCentroids && Object.keys(this.allCentroids).length > 0
      ? this.allCentroids
      : this.centroids;
    const pts = [];
    for (const sid of this.activeStructureIds) {
      const entry = centroidsMap[sid];
      if (!entry) continue;
      const c = this.hemiFilter === 'left' ? entry.left : this.hemiFilter === 'right' ? entry.right : entry.center;
      if (c) pts.push(new THREE.Vector3(c.x, c.y, c.z));
    }
    if (pts.length === 0) return;

    const avgRas = pts.reduce((acc, v) => acc.add(v), new THREE.Vector3()).divideScalar(pts.length);
    this.brainRootGroup.updateMatrixWorld(true);
    const worldTarget = avgRas.applyMatrix4(this.brainRootGroup.matrixWorld);

    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const dist = THREE.MathUtils.clamp(dir.length(), 165, 250);
    dir.normalize().multiplyScalar(dist);
    const nextPos = new THREE.Vector3().addVectors(worldTarget, dir);
    this._tweenTo([nextPos.x, nextPos.y, nextPos.z], [worldTarget.x, worldTarget.y, worldTarget.z], 580);
  }

  setHemisphere(hemi) {
    if (hemi !== 'left' && hemi !== 'right' && hemi !== 'both') return;
    this.hemiFilter = hemi;
    this.pathwayRenderer.setHemisphereFilter(hemi);
    this._resetInteractionState();
    this._applyVisibility();
    this._rebuildAlertHalos();
    this.requestRender(4);
  }

  setLabelMode(mode) {
    this.labelOverlay.setMode(mode);
    this.requestRender(2);
  }

  setLayerVisible(layerName, visible) {
    if (!(layerName in this.layers)) return;
    this.layers[layerName] = visible;
    this._applyVisibility();
    this.requestRender(4);
  }

  setCortexOpacity(opacity01) {
    const clamped = THREE.MathUtils.clamp(opacity01, 0, 1);
    this._userCortexOpacity = clamped;
    this._syncEffectiveCortexOpacity();
    this.requestRender(3);
  }

  _syncEffectiveCortexOpacity() {
    if (!this.basesConfig.active || !this.basesConfig.hasSubmodes) {
      this.cortexMaterial.uniforms.uOpacity.value = this._userCortexOpacity;
      return;
    }
    const submode = this.basesConfig.submode;
    if (submode === 'macroscopia' || submode === 'giros_ft') {
      this.cortexMaterial.uniforms.uOpacity.value = Math.min(this._userCortexOpacity, 0.14);
    } else if (submode === 'conectividade_hcp1065') {
      this.cortexMaterial.uniforms.uOpacity.value = Math.min(this._userCortexOpacity, 0.15);
    } else if (submode === 'cpf_controle') {
      this.cortexMaterial.uniforms.uOpacity.value = Math.min(this._userCortexOpacity, 0.16);
    } else {
      this.cortexMaterial.uniforms.uOpacity.value = Math.min(this._userCortexOpacity, 0.2);
    }
  }

  setBasesConfig(nextConfig = {}) {
    this.basesConfig = {
      ...this.basesConfig,
      ...nextConfig,
    };
    this._syncEffectiveCortexOpacity();
    this._applyVisibility();
    this._refreshCrossHighlight();
    this.requestRender(6);
  }

  _getActiveMultiSubmodeIds() {
    if (!this.basesConfig.active || !this.basesConfig.hasSubmodes) {
      return new Set();
    }
    const submode = this.basesConfig.submode;
    const smObj = (this.activeSubmodule?.submodes || []).find((s) => s.id === submode);
    const list =
      this.basesConfig.submodeStructures ||
      this.activeSubmodule?.submodeStructures?.[submode] ||
      smObj?.structures ||
      this.activeSubmodule?.structures ||
      [];
    return new Set(list);
  }

  setClippingPlane(axis, config) {
    this.clipConfig[axis] = { ...this.clipConfig[axis], ...config };
    this._updateClippingPlanes();
  }

  resetClippingPlanes() {
    this.clipConfig.sagittal.enabled = false;
    this.clipConfig.coronal.enabled = false;
    this.clipConfig.axial.enabled = false;
    this._updateClippingPlanes();
  }

  _updateClippingPlanes() {
    if (this._mriSplitActive || this._mriOverlayClip) return;
    const planes = [];
    const { sagittal, coronal, axial } = this.clipConfig;

    if (sagittal.enabled) {
      const sign = sagittal.flip ? 1 : -1;
      planes.push(new THREE.Plane(new THREE.Vector3(sign, 0, 0), sagittal.flip ? -sagittal.value : sagittal.value));
    }
    if (coronal.enabled) {
      const sign = coronal.flip ? -1 : 1;
      planes.push(new THREE.Plane(new THREE.Vector3(0, 0, sign), coronal.flip ? -coronal.value : coronal.value));
    }
    if (axial.enabled) {
      const sign = axial.flip ? 1 : -1;
      planes.push(new THREE.Plane(new THREE.Vector3(0, sign, 0), axial.flip ? -axial.value : axial.value));
    }

    // Apply clipping planes ONLY to cortical shell, never to solid internal structures
    this.cortexMaterial.clippingPlanes = planes;
    this.cortexMaterial.needsUpdate = true;
    this.requestRender(3);
  }

  _buildMriPlane(plane, sliceMm, flip = false, planeOffsetMm = 0) {
    if (plane === 'axial') {
      return flip
        ? new THREE.Plane(new THREE.Vector3(0, 1, 0), -(sliceMm + planeOffsetMm))
        : new THREE.Plane(new THREE.Vector3(0, -1, 0), sliceMm - planeOffsetMm);
    }
    if (plane === 'coronal') {
      return flip
        ? new THREE.Plane(new THREE.Vector3(0, 0, -1), -(sliceMm + planeOffsetMm))
        : new THREE.Plane(new THREE.Vector3(0, 0, 1), sliceMm - planeOffsetMm);
    }
    return flip
      ? new THREE.Plane(new THREE.Vector3(1, 0, 0), -(sliceMm + planeOffsetMm))
      : new THREE.Plane(new THREE.Vector3(-1, 0, 0), sliceMm - planeOffsetMm);
  }

  getMriActiveStructureIds() {
    const isolatedPwNodes = this._getSelectedPathwayNodeSet();
    const isMultiBases = Boolean(this.basesConfig.active && this.basesConfig.hasSubmodes);

    if (isMultiBases) {
      const multiSet = this._getActiveMultiSubmodeIds();
      if (!isolatedPwNodes) return multiSet;
      const intersected = new Set();
      for (const sid of multiSet) {
        if (isolatedPwNodes.has(sid)) intersected.add(sid);
      }
      return intersected;
    }

    return isolatedPwNodes || this.activeStructureIds;
  }

  getMriFocusedStructureIds() {
    if (this.labelOverlay.studyState.active) {
      if (this.labelOverlay.studyState.hideAllLabels && !this.labelOverlay.studyState.revealedName) {
        return null;
      }
      return this.labelOverlay.studyState.targetId
        ? new Set([this.labelOverlay.studyState.targetId])
        : null;
    }
    const selData = this.selectedObject?.userData;
    if (selData?.id && (selData.kind === 'structure' || selData.kind === 'tract')) {
      return new Set([selData.id]);
    }
    if (this.guidedFocus?.structureIds?.size > 0) {
      return this.guidedFocus.structureIds;
    }
    return null;
  }

  setMriState({
    modality,
    plane,
    mode,
    planeMeta,
    sliceIndex,
    localIndex = null,
    sliceMm,
    texture,
    sliceOpacity = 0.85,
    brightness = 1.0,
    contrast = 1.0,
    cutStructures = true,
    flipCut = false,
  }) {
    const internalTargets = [
      ...this.structureMeshes,
      ...this.brainstemRefMeshes,
      ...this.basesMeshes,
    ];

    if (!modality || modality === 'off' || !planeMeta) {
      this._mriSplitActive = false;
      this._mriOverlayClip = null;
      this.mriSlice3D.hideAll();
      applyMriSectionClipping(internalTargets, null);
      this.pathwayRenderer.setClippingPlane(null);
      this._updateClippingPlanes();
      this.requestRender(4);
      return;
    }

    if (mode === 'split') {
      this._mriSplitActive = true;
      this._mriOverlayClip = null;
      this.pathwayRenderer.setClippingPlane(null);
      this.mriSlice3D.update({
        visibleMode: 'guide',
        plane,
        planeMeta,
        sliceIndex,
        localIndex,
        sliceMm,
      });

      const sectionPlane = this._buildMriPlane(plane, sliceMm, flipCut, 0);
      this.cortexMaterial.clippingPlanes = [sectionPlane];
      this.cortexMaterial.needsUpdate = true;

      if (cutStructures) {
        applyMriSectionClipping(internalTargets, sectionPlane);
      } else {
        applyMriSectionClipping(internalTargets, null);
      }
      this.requestRender(4);
      return;
    }

    this._mriSplitActive = false;
    const clipPlane = this._buildMriPlane(plane, sliceMm, flipCut, 0.18);
    this._mriOverlayClip = { plane, sliceMm, flip: flipCut };

    this.cortexMaterial.clippingPlanes = [clipPlane];
    this.cortexMaterial.needsUpdate = true;
    applyMriSectionClipping(internalTargets, clipPlane);
    this.pathwayRenderer.setClippingPlane(clipPlane);

    this.mriSlice3D.update({
      visibleMode: 'overlay',
      plane,
      planeMeta,
      sliceIndex,
      localIndex,
      sliceMm,
      texture,
      opacity: sliceOpacity,
      brightness,
      contrast,
      isColor: modality === 'postmortem',
    });
    this.requestRender(4);
  }

  _syncCameraViewOffset() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;

    if (this._viewOffsetCurrentY > 0.25) {
      const clampedOffsetY = Math.min(this._viewOffsetCurrentY, h * 0.34);
      this.camera.setViewOffset(w, h, 0, clampedOffsetY, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  setGuidedViewportObstruction(bottomPx = 0, { expanded = false, adjustZoom = false } = {}) {
    const effectiveBottom = expanded ? Math.max(0, bottomPx) : 0;
    this._bottomCardObstructionPx = effectiveBottom;
    this._viewOffsetTargetY = effectiveBottom * 0.5;

    const prevScale = this._guidedZoomScale;
    const nextScale = expanded ? 1.18 : 1.0;
    this._guidedZoomScale = nextScale;

    if (adjustZoom && Math.abs(nextScale - prevScale) > 0.01) {
      const ratio = nextScale / prevScale;
      const target = this.controls.target.clone();
      const nextPos = new THREE.Vector3()
        .subVectors(this.camera.position, target)
        .multiplyScalar(ratio)
        .add(target);
      this._tweenTo([nextPos.x, nextPos.y, nextPos.z], [target.x, target.y, target.z], 420);
    }
    this.requestRender(6);
  }

  setBottomCardObstruction(bottomPx = 0) {
    const nextPx = Math.max(0, Number(bottomPx) || 0);
    this._bottomCardObstructionPx = nextPx;
    this._viewOffsetTargetY = nextPx * 0.45;
    this.requestRender(8);
  }

  _computeInitialDpr() {
    const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (this._gpuTier === 'low') return Math.min(raw, 1.25);
    if (this._formFactor === 'phone') return Math.min(raw, 1.65);
    return Math.min(raw, 2);
  }

  setDeviceProfile(profile = {}) {
    this._isTouchDevice = Boolean(profile.isTouch);
    this._formFactor = profile.formFactor || 'desktop';
    this._gpuTier = profile.gpuTier || 'high';
    const nextDpr = this._computeInitialDpr();
    if (Math.abs(nextDpr - this._currentDpr) > 0.05) {
      this._currentDpr = nextDpr;
      this.renderer?.setPixelRatio(this._currentDpr);
    }
    this.requestRender(4);
  }

  requestRender(frames = 4) {
    this._dirtyFrames = Math.max(this._dirtyFrames, frames);
    this._lastInteractionTs = performance.now();
  }

  setRenderSuspended(suspended) {
    const next = Boolean(suspended);
    if (this._renderSuspended === next) return;
    this._renderSuspended = next;
    if (!next) {
      this.clock.getDelta();
      this.requestRender(6);
    }
  }

  setMasteryHeatmap(enabled, masteryMap = null) {
    this._masteryHeatmapEnabled = Boolean(enabled);
    this._masteryMap = masteryMap instanceof Map ? masteryMap : null;
    this._refreshCrossHighlight();
  }

  _scaleCameraPos(posArr, targetArr, scale = 1.0) {
    if (!scale || Math.abs(scale - 1.0) < 1e-3) return posArr;
    const targetVec = new THREE.Vector3(...targetArr);
    const scaled = new THREE.Vector3(...posArr)
      .sub(targetVec)
      .multiplyScalar(scale)
      .add(targetVec);
    return [scaled.x, scaled.y, scaled.z];
  }

  setCameraPreset(presetKey, animate = true) {
    const normalized = presetKey === 'lateral' ? 'left' : presetKey;
    const preset = CAMERA_PRESETS[normalized] || CAMERA_PRESETS.anterolateral;
    const posArr = this._scaleCameraPos(preset.pos, preset.target, this._guidedZoomScale);
    if (animate) {
      this._tweenTo(posArr, preset.target, 620);
    } else {
      this.cameraTween = null;
      this.camera.position.set(...posArr);
      this.controls.target.set(...preset.target);
      this.controls.update();
    }
  }

  _tweenTo(posArr, targetArr, durationMs = 600) {
    if (prefersReducedMotion()) {
      this.cameraTween = null;
      this.camera.position.set(...posArr);
      this.controls.target.set(...targetArr);
      this.controls.update();
      this.requestRender(6);
      return;
    }
    this.cameraTween = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...posArr),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...targetArr),
      elapsed: 0,
      duration: durationMs / 1000,
    };
    this.requestRender(6);
  }

  getAccessibleSceneItems() {
    const centroidsMap =
      this.allCentroids && Object.keys(this.allCentroids).length > 0
        ? this.allCentroids
        : this.centroids;
    const items = [];
    const seenStruct = new Set();

    const addMeshItem = (mesh) => {
      if (!mesh || !mesh.visible) return;
      const ud = mesh.userData || {};
      if (!ud.id) return;
      if (ud.kind === 'structure' || ud.kind === 'tract') {
        if (seenStruct.has(ud.id)) return;
        seenStruct.add(ud.id);
        const entry = centroidsMap?.[ud.id];
        items.push({
          kind: ud.kind,
          id: ud.id,
          name: ud.name || entry?.name || ud.id,
          hemisphere: ud.hemisphere || null,
          topography: describeRasTopography(entry, this.hemiFilter !== 'both' ? this.hemiFilter : null),
          object: mesh,
        });
      }
    };

    if (this.layers.structures) {
      for (const m of this.structureMeshes) addMeshItem(m);
      for (const m of this.basesMeshes) addMeshItem(m);
      for (const entry of this.fiberTractRenderer?.tractEntries || []) {
        if (entry?.lineObj?.visible) addMeshItem(entry.lineObj);
      }
    }

    if (this.layers.pathways && this.pathwayRenderer?.tubeMeshes?.length) {
      const seenPw = new Set();
      for (const tube of this.pathwayRenderer.tubeMeshes) {
        if (!tube.visible) continue;
        const idx = tube.userData?.pathwayIndex;
        if (typeof idx !== 'number' || seenPw.has(idx)) continue;
        seenPw.add(idx);
        const pw = this.activeSubmodule?.pathways?.[idx];
        items.push({
          kind: 'pathway',
          pathwayIndex: idx,
          name: pw?.name || tube.userData?.name || `Via ${idx + 1}`,
          topography: 'via de conexão neural',
          object: tube,
        });
      }
    }

    return items;
  }

  _notifySceneItemsChange() {
    if (typeof this.onSceneItemsChange !== 'function') return;
    const items = this.getAccessibleSceneItems();
    const selUd = this.selectedObject?.userData;
    const selKey = selUd
      ? selUd.kind === 'pathway'
        ? `pw:${selUd.pathwayIndex}`
        : `${selUd.kind}:${selUd.id}`
      : '';
    const key = `${items.map((it) => (it.kind === 'pathway' ? `pw:${it.pathwayIndex}` : it.id)).join(',')}|${selKey}|${this.labelOverlay?.studyState?.active ? 's' : 'n'}`;
    if (key === this._lastSceneItemsKey) return;
    this._lastSceneItemsKey = key;
    this.onSceneItemsChange(items);
  }

  orbitByKeyboard(dAzimuthRad = 0, dPolarRad = 0) {
    this.cameraTween = null;
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    spherical.theta += dAzimuthRad;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi + dPolarRad, 0.12, Math.PI - 0.12);
    offset.setFromSpherical(spherical);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.requestRender(4);
  }

  panByKeyboard(dx = 0, dy = 0) {
    this.cameraTween = null;
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0).multiplyScalar(dx);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1).multiplyScalar(dy);
    const delta = right.add(up);
    this.camera.position.add(delta);
    this.controls.target.add(delta);
    this.controls.update();
    this.requestRender(4);
  }

  zoomByKeyboard(factor = 1.0) {
    this.cameraTween = null;
    const offset = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const nextLen = THREE.MathUtils.clamp(
      offset.length() * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    offset.setLength(nextLen);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
    this.requestRender(4);
  }

  cycleKeyboardCandidate(step = 1) {
    const items = this.getAccessibleSceneItems();
    if (items.length === 0) {
      this._keyboardCandidateIndex = -1;
      this._keyboardCandidateObject = null;
      this.onA11yAnnounce?.('Nenhuma estrutura visível nesta camada.');
      return null;
    }

    const total = items.length;
    if (this._keyboardCandidateIndex < 0 || this._keyboardCandidateIndex >= total) {
      this._keyboardCandidateIndex = step >= 0 ? 0 : total - 1;
    } else {
      this._keyboardCandidateIndex = (this._keyboardCandidateIndex + step + total) % total;
    }

    const item = items[this._keyboardCandidateIndex];
    this._keyboardCandidateObject = item.object;

    if (this.labelOverlay.studyState.active) {
      // Sem spoiler: destaca visualmente o candidato sem ativar rótulo textual nem revelar nome
      this.externalFocus =
        item.kind === 'pathway'
          ? { kind: 'pathway', pathwayIndex: item.pathwayIndex }
          : { kind: item.kind, id: item.id };
      this._refreshCrossHighlight();
      this.requestRender(4);
      const isMystery = this.labelOverlay.studyState.hideAllLabels || !this.labelOverlay.studyState.revealedName;
      if (isMystery) {
        this.onA11yAnnounce?.(
          `Alvo ${this._keyboardCandidateIndex + 1} de ${total} — ${item.topography}. Pressione Enter para escolher.`
        );
      } else {
        this.onA11yAnnounce?.(
          `${this._keyboardCandidateIndex + 1} de ${total}: ${item.name} (${item.topography}).`
        );
      }
      return item;
    }

    if (item.kind === 'pathway') {
      this.setExternalFocus({ kind: 'pathway', pathwayIndex: item.pathwayIndex });
      this.onA11yAnnounce?.(
        `Via ${this._keyboardCandidateIndex + 1} de ${total}: ${item.name}. Pressione Enter para inspecionar.`
      );
    } else {
      this.setExternalFocus({ kind: item.kind, id: item.id });
      this.onA11yAnnounce?.(
        `Estrutura ${this._keyboardCandidateIndex + 1} de ${total}: ${item.name} (${item.topography}). Pressione Enter para inspecionar ou D para dissecar.`
      );
    }
    return item;
  }

  activateKeyboardCandidate() {
    if (this._keyboardCandidateObject && this._keyboardCandidateObject.visible) {
      if (this.directDissectMode) {
        this._dissectObject(this._keyboardCandidateObject);
        return;
      }
      this._commitSelectedObject(this._keyboardCandidateObject);
      return;
    }
    const items = this.getAccessibleSceneItems();
    if (items.length > 0) {
      this._keyboardCandidateIndex = 0;
      this._keyboardCandidateObject = items[0].object;
      this._commitSelectedObject(items[0].object);
    }
  }

  _getCandidateMeshesForId(sid) {
    const structList = this.meshesById.get(sid) || [];
    const tractList = this.fiberTractRenderer?.meshesById?.get(sid) || [];
    return [...structList, ...tractList];
  }

  focusStructureById(sid, { hemi = null, select = true, animate = true } = {}) {
    const allForSid = this._getCandidateMeshesForId(sid);
    const candidates = allForSid.filter((m) => m.visible);
    const allCandidates = candidates.length > 0 ? candidates : allForSid;
    const preferredHemi = hemi || (this.hemiFilter !== 'both' ? this.hemiFilter : 'right');
    const targetMesh =
      allCandidates.find((m) => m.userData.hemisphere === preferredHemi) || allCandidates[0];
    if (!targetMesh) return;

    if (select) {
      this.selectedObject = targetMesh;
      this.onSelect?.(targetMesh.userData);
      this._refreshCrossHighlight();
    }

    const centroidsMap = this.allCentroids && Object.keys(this.allCentroids).length > 0
      ? this.allCentroids
      : this.centroids;
    if (animate && centroidsMap[sid]) {
      const entry = centroidsMap[sid];
      const anchor =
        preferredHemi === 'left'
          ? entry.left
          : preferredHemi === 'right'
          ? entry.right
          : entry.center || entry.right;
      if (anchor) {
        this.brainRootGroup.updateMatrixWorld(true);
        const worldTarget = new THREE.Vector3(anchor.x, anchor.y, anchor.z).applyMatrix4(
          this.brainRootGroup.matrixWorld
        );
        const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
        if (dir.lengthSq() < 1e-4) dir.set(-1, 0.4, -1);
        dir.normalize();
        const zoomDist = (SMALL_FOCUS_IDS.has(sid) ? 102 : 155) * this._guidedZoomScale;
        const nextPos = new THREE.Vector3().addVectors(worldTarget, dir.multiplyScalar(zoomDist));
        this._tweenTo([nextPos.x, nextPos.y, nextPos.z], [worldTarget.x, worldTarget.y, worldTarget.z], 600);
      }
    }
  }

  selectStructureById(sid, hemi = null) {
    this.focusStructureById(sid, { hemi, select: true, animate: true });
  }

  focusStructuresGroup(structureIds = [], { animate = true } = {}) {
    const centroidsMap = this.allCentroids && Object.keys(this.allCentroids).length > 0
      ? this.allCentroids
      : this.centroids;
    const validIds = Array.from(new Set(structureIds || [])).filter((sid) => centroidsMap[sid]);
    if (validIds.length === 0) {
      if (this.activeSubmodule) {
        this._frameSubmoduleGently();
      }
      return;
    }
    if (validIds.length === 1) {
      this.focusStructureById(validIds[0], { select: false, animate });
      return;
    }

    const preferredHemi = this.hemiFilter !== 'both' ? this.hemiFilter : 'right';
    this.brainRootGroup.updateMatrixWorld(true);
    const pts = [];
    for (const sid of validIds) {
      const entry = centroidsMap[sid];
      const anchor =
        preferredHemi === 'left'
          ? entry.left
          : preferredHemi === 'right'
          ? entry.right
          : entry.center || entry.right;
      if (anchor) {
        pts.push(new THREE.Vector3(anchor.x, anchor.y, anchor.z).applyMatrix4(this.brainRootGroup.matrixWorld));
      }
    }
    if (pts.length === 0) return;

    const centerWorld = pts
      .reduce((acc, p) => acc.add(p), new THREE.Vector3())
      .divideScalar(pts.length);
    let maxRadius = 0;
    for (const p of pts) {
      maxRadius = Math.max(maxRadius, p.distanceTo(centerWorld));
    }

    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    if (dir.lengthSq() < 1e-4) dir.set(-0.85, 0.35, -0.85);
    dir.normalize();

    const dist = THREE.MathUtils.clamp(maxRadius * 2.8 + 108, 128, 225) * this._guidedZoomScale;
    const nextPos = new THREE.Vector3().addVectors(centerWorld, dir.multiplyScalar(dist));
    const targetArr = [centerWorld.x, centerWorld.y, centerWorld.z];
    const posArr = [nextPos.x, nextPos.y, nextPos.z];

    if (animate) {
      this._tweenTo(posArr, targetArr, 650);
    } else {
      this.cameraTween = null;
      this.camera.position.set(...posArr);
      this.controls.target.set(...targetArr);
      this.controls.update();
    }
  }

  selectPathwayByIndex(pathwayIndex) {
    const match =
      this.pathwayRenderer.tubeMeshes.find(
        (m) => m.userData.pathwayIndex === pathwayIndex && m.visible
      ) || this.pathwayRenderer.tubeMeshes.find((m) => m.userData.pathwayIndex === pathwayIndex);
    if (!match) return;
    this.selectedObject = match;
    this.onSelect?.(match.userData);
    this._refreshCrossHighlight();
    this.requestRender(6);
  }

  clearSelection() {
    this.selectedObject = null;
    this._refreshCrossHighlight();
    this.requestRender(6);
  }

  _getSelectedPathwayNodeSet() {
    if (this.selectedObject?.userData?.kind !== 'pathway') return null;
    const pw = this.activeSubmodule?.pathways?.[this.selectedObject.userData.pathwayIndex];
    const nodes = this.selectedObject.userData.nodes || pw?.nodes || [];
    return nodes.length > 0 ? new Set(nodes) : null;
  }

  setExternalFocus(focusSpec) {
    this.externalFocus = focusSpec;
    this._refreshCrossHighlight();
    this.requestRender(6);
  }

  flyToCameraSpec(cameraSpec, animate = true) {
    if (!cameraSpec) return;
    if (typeof cameraSpec === 'string') {
      this.setCameraPreset(cameraSpec, animate);
      return;
    }
    if (Array.isArray(cameraSpec.pos) && Array.isArray(cameraSpec.target)) {
      const posArr = this._scaleCameraPos(cameraSpec.pos, cameraSpec.target, this._guidedZoomScale);
      if (animate) {
        this._tweenTo(posArr, cameraSpec.target, 680);
      } else {
        this.cameraTween = null;
        this.camera.position.set(...posArr);
        this.controls.target.set(...cameraSpec.target);
        this.controls.update();
      }
    }
  }

  setGuidedStepFocus({ structureIds = [], pathwayNames = [], cameraPreset = null, animateCamera = true } = {}) {
    const baseIds = new Set(this.activeSubmodule?.structures || []);
    for (const sid of structureIds) baseIds.add(sid);
    this.activeStructureIds = baseIds;
    this._applyVisibility();

    const pathwayIndices = new Set();
    if (this.activeSubmodule?.pathways && Array.isArray(pathwayNames)) {
      this.activeSubmodule.pathways.forEach((pw, idx) => {
        if (pathwayNames.includes(pw.name)) {
          pathwayIndices.add(idx);
        }
      });
    }

    this.guidedFocus = {
      structureIds: new Set(structureIds),
      pathwayIndices,
    };
    this.selectedObject = null;
    this.pulsingStructureId = null;
    this._refreshCrossHighlight();

    if (cameraPreset) {
      this.flyToCameraSpec(cameraPreset, animateCamera);
    }
  }

  clearGuidedStepFocus() {
    this.guidedFocus = null;
    if (this.activeSubmodule) {
      this.activeStructureIds = new Set(this.activeSubmodule.structures || []);
      this._applyVisibility();
    }
    this._refreshCrossHighlight();
    this.requestRender(6);
  }

  setStudyTarget(
    sid,
    {
      revealed = false,
      pulse = false,
      animateCamera = false,
      anatomicalName = null,
      hideAllLabels = false,
      selectMesh = true,
    } = {}
  ) {
    this.studyBlindHover = Boolean(hideAllLabels);
    if (this.studyBlindHover && this.hoveredObject) {
      this.hoveredObject = null;
      this.renderer.domElement.style.cursor = 'grab';
      this.onHover?.(null);
    }

    if (!sid) {
      this.pulsingStructureId = null;
      this.selectedObject = null;
      this.studyTargetSelected = false;
      this.labelOverlay.setStudyState({ active: true, targetId: null, revealedName: null, hideAllLabels });
      this._refreshCrossHighlight();
      return;
    }

    const allForSid = this._getCandidateMeshesForId(sid);
    const candidates = allForSid.filter((m) => m.visible);
    const allCandidates = candidates.length > 0 ? candidates : allForSid;
    const preferredHemi = this.hemiFilter !== 'both' ? this.hemiFilter : 'right';
    const targetMesh = allCandidates.find((m) => m.userData.hemisphere === preferredHemi) || allCandidates[0];

    this.studyTargetSelected = Boolean(selectMesh);
    this.selectedObject = selectMesh ? targetMesh || null : null;
    this.pulsingStructureId = pulse ? sid : null;
    this._pulseElapsed = 0;

    this.labelOverlay.setStudyState({
      active: true,
      targetId: sid,
      revealedName: revealed ? anatomicalName || targetMesh?.userData?.name || sid : null,
      hideAllLabels,
    });
    this._refreshCrossHighlight();

    if (animateCamera) {
      this.focusStructureById(sid, { select: false, animate: true });
    }
  }

  setStudyMaskActive(active, { hideAllLabels = false } = {}) {
    this.studyBlindHover = Boolean(active && hideAllLabels);
    this.studyTargetSelected = false;
    if (!active) {
      this.pulsingStructureId = null;
      this.selectedObject = null;
      this.labelOverlay.setStudyState({ active: false, hideAllLabels: false });
      this._refreshCrossHighlight();
      return;
    }

    this.guidedFocus = null;
    this.activeIntervention = null;
    this.isComparingBasal = false;
    this._alertMap.clear();
    this._rebuildAlertHalos();
    this.labelOverlay.setInterventionAlerts(null);
    this.selectedObject = null;
    this.hoveredObject = null;
    this.externalFocus = null;
    this.pulsingStructureId = null;
    this.renderer.domElement.style.cursor = 'grab';
    this.onHover?.(null);
    this.labelOverlay.setStudyState({ active: true, targetId: null, revealedName: null, hideAllLabels });
    this._refreshCrossHighlight();
    this.requestRender(6);
  }

  _isMeshHemiVisible(mesh) {
    if (this.hemiFilter === 'both') return true;
    return mesh.userData.hemisphere === this.hemiFilter;
  }

  _applyVisibility() {
    const isolatedPwNodes = this._getSelectedPathwayNodeSet();
    const isMultiBases = Boolean(this.basesConfig.active && this.basesConfig.hasSubmodes);
    const submode = this.basesConfig.submode;
    const multiActiveSet = this._getActiveMultiSubmodeIds();

    const effectiveScopeSet = isMultiBases ? multiActiveSet : this.activeStructureIds;
    const activeTractIds = new Set();
    for (const sid of effectiveScopeSet) {
      if (String(sid).startsWith('hcp_')) {
        activeTractIds.add(sid);
      }
    }
    const isTractSubmode = isMultiBases && submode === 'conectividade_hcp1065';
    const showFiberTracts = this.basesConfig.active && (isTractSubmode || activeTractIds.size > 0);

    for (const mesh of this.cortexMeshes) {
      mesh.visible =
        this.layers.cortex &&
        !(isMultiBases && (submode === 'macroscopia' || submode === 'giros_ft')) &&
        this._isMeshHemiVisible(mesh);
    }

    for (const mesh of this.brainstemRefMeshes) {
      mesh.visible =
        !isolatedPwNodes &&
        !(isMultiBases && submode === 'macroscopia') &&
        (this.layers.cortex || this.layers.structures) &&
        this._isMeshHemiVisible(mesh);
    }

    for (const mesh of this.structureMeshes) {
      const sid = mesh.userData.id;
      let inScope = false;
      if (isMultiBases) {
        inScope = isolatedPwNodes
          ? isolatedPwNodes.has(sid) && multiActiveSet.has(sid)
          : multiActiveSet.has(sid);
      } else {
        inScope = isolatedPwNodes ? isolatedPwNodes.has(sid) : this.activeStructureIds.has(sid);
      }
      mesh.visible =
        this.layers.structures &&
        inScope &&
        this._isMeshHemiVisible(mesh) &&
        !this._isMeshDissected(mesh);
    }

    for (const mesh of this.basesMeshes) {
      const sid = mesh.userData.id;
      let inScope = false;
      if (isMultiBases) {
        inScope = isolatedPwNodes
          ? isolatedPwNodes.has(sid) && multiActiveSet.has(sid)
          : multiActiveSet.has(sid);
      } else if (this.basesConfig.active) {
        inScope = isolatedPwNodes ? isolatedPwNodes.has(sid) : this.activeStructureIds.has(sid);
      }
      mesh.visible =
        this.layers.structures &&
        inScope &&
        this._isMeshHemiVisible(mesh) &&
        !this._isMeshDissected(mesh);
    }

    this.fiberTractRenderer.setState({
      visible: this.layers.structures && showFiberTracts,
      hemiFilter: this.hemiFilter,
      allowedIds: isTractSubmode && activeTractIds.size === 0 ? null : activeTractIds,
      dissectedKeys: this._dissectedKeys,
    });

    this.pathwayRenderer.setDissectedKeys(this._dissectedKeys);

    const hasActivePathways = Boolean(
      this.activeSubmodule &&
        Array.isArray(this.activeSubmodule.pathways) &&
        this.activeSubmodule.pathways.length > 0
    );
    this.pathwayRenderer.setVisible(this.layers.pathways && hasActivePathways);
    this._notifySceneItemsChange();
  }

  _getDissectKeyForObject(obj) {
    const ud = obj?.userData;
    if (!ud) return null;
    if (ud.kind === 'pathway') {
      return `pathway:${ud.pathwayIndex}:${ud.hemisphere || 'bilateral'}`;
    }
    if (ud.kind === 'tract') {
      return `tract:${ud.id}:${ud.hemisphere || 'commissural'}`;
    }
    if (ud.kind === 'structure' && ud.id) {
      return `struct:${ud.id}:${ud.hemisphere || 'bilateral'}`;
    }
    return null;
  }

  _isMeshDissected(mesh) {
    const key = this._getDissectKeyForObject(mesh);
    return key ? this._dissectedKeys.has(key) : false;
  }

  _emitDissectState({ cutPerformed = false, lastLabel = null, lastKind = null } = {}) {
    this.onDissectStateChange?.({
      dissectedCount: this._dissectedKeys.size,
      canUndo: this._dissectUndoStack.length > 0,
      canRedo: this._dissectRedoStack.length > 0,
      directMode: this.directDissectMode,
      toolsRevealed: this._dissectToolsRevealed || this._dissectedKeys.size > 0 || this.directDissectMode,
      cutPerformed,
      lastLabel,
      lastKind,
    });
  }

  hasVisibleUndissectedMesh(sid) {
    if (!sid) return false;
    const candidates = this._getCandidateMeshesForId(sid);
    return candidates.some(
      (m) => this._isMeshHemiVisible(m) && !this._isMeshDissected(m)
    );
  }

  _dissectObject(obj) {
    const key = this._getDissectKeyForObject(obj);
    if (!key || this._dissectedKeys.has(key)) return false;
    const ud = obj.userData || {};
    const hemiTag =
      ud.hemisphere === 'left' ? ' (Esq.)' : ud.hemisphere === 'right' ? ' (Dir.)' : '';
    const label = `${ud.name || ud.id || 'Item'}${hemiTag}`;
    const isStudy = Boolean(this.labelOverlay.studyState.active);

    this._dissectedKeys.add(key);
    this._dissectUndoStack.push({ key, label });
    this._dissectRedoStack.length = 0;
    this._dissectToolsRevealed = true;

    const clearedSelection =
      this.selectedObject === obj || this._getDissectKeyForObject(this.selectedObject) === key;
    if (this.hoveredObject === obj) this.hoveredObject = null;

    if (clearedSelection) {
      if (isStudy && ud.id) {
        const remaining = this._getCandidateMeshesForId(ud.id).find(
          (m) => m !== obj && this._isMeshHemiVisible(m) && !this._isMeshDissected(m)
        );
        this.selectedObject = remaining || null;
      } else {
        this.selectedObject = null;
      }
    }

    this._refreshCrossHighlight();
    if (clearedSelection && !isStudy) {
      this.onSelect?.(null);
    }
    this.onHover?.(null);
    this.requestRender(6);
    this._emitDissectState({ cutPerformed: true, lastLabel: label, lastKind: ud.kind || 'structure' });
    return true;
  }

  triggerDissectButton() {
    if (this.labelOverlay.studyState.active) {
      this.directDissectMode = !this.directDissectMode;
      this._dissectToolsRevealed = true;
      this.renderer.domElement.style.cursor = this.directDissectMode ? 'crosshair' : 'grab';
      this._emitDissectState({ cutPerformed: false });
      return;
    }

    if (this.selectedObject && this.selectedObject.visible) {
      this._dissectObject(this.selectedObject);
      return;
    }

    this.directDissectMode = !this.directDissectMode;
    this._dissectToolsRevealed = true;
    this.renderer.domElement.style.cursor = this.directDissectMode ? 'crosshair' : 'grab';
    this._emitDissectState({ cutPerformed: false });
  }

  undoDissection() {
    if (this._dissectUndoStack.length === 0) return;
    const entry = this._dissectUndoStack.pop();
    this._dissectedKeys.delete(entry.key);
    this._dissectRedoStack.push(entry);
    this._refreshCrossHighlight();
    this.requestRender(6);
    this._emitDissectState({ cutPerformed: false, lastLabel: entry.label });
  }

  redoDissection() {
    if (this._dissectRedoStack.length === 0) return;
    const entry = this._dissectRedoStack.pop();
    this._dissectedKeys.add(entry.key);
    this._dissectUndoStack.push(entry);
    if (this._getDissectKeyForObject(this.selectedObject) === entry.key) {
      this.selectedObject = null;
      this.onSelect?.(null);
    }
    this._refreshCrossHighlight();
    this.requestRender(6);
    this._emitDissectState({ cutPerformed: true, lastLabel: entry.label });
  }

  resetDissection({ silent = false } = {}) {
    const hadAny =
      this._dissectedKeys.size > 0 ||
      this._dissectUndoStack.length > 0 ||
      this._dissectRedoStack.length > 0 ||
      this.directDissectMode ||
      this._dissectToolsRevealed;
    this._dissectedKeys.clear();
    this._dissectUndoStack.length = 0;
    this._dissectRedoStack.length = 0;
    this.directDissectMode = false;
    this._dissectToolsRevealed = false;
    if (this.renderer?.domElement) {
      this.renderer.domElement.style.cursor = this.hoveredObject ? 'pointer' : 'grab';
    }
    if (hadAny) {
      this._refreshCrossHighlight();
      this.requestRender(4);
      if (!silent) {
        this._emitDissectState({ cutPerformed: false });
      }
    }
  }

  _computeHighlightSets() {
    const activeTarget = this.externalFocus || this.hoveredObject?.userData || this.selectedObject?.userData || null;
    if (!activeTarget) {
      if (this.guidedFocus) {
        return {
          active: true,
          structureIds: this.guidedFocus.structureIds,
          pathwayIndices: this.guidedFocus.pathwayIndices,
        };
      }
      return { active: false, structureIds: null, pathwayIndices: null };
    }

    const structureIds = new Set();
    const pathwayIndices = new Set();

    if (activeTarget.kind === 'structure' || activeTarget.kind === 'tract') {
      const sid = activeTarget.id;
      structureIds.add(sid);
      if (this.activeSubmodule?.pathways) {
        this.activeSubmodule.pathways.forEach((pw, idx) => {
          if (Array.isArray(pw.nodes) && pw.nodes.includes(sid)) {
            pathwayIndices.add(idx);
          }
        });
      }
    } else if (activeTarget.kind === 'pathway') {
      pathwayIndices.add(activeTarget.pathwayIndex);
      const pw = this.activeSubmodule?.pathways?.[activeTarget.pathwayIndex];
      const nodes = activeTarget.nodes || pw?.nodes || [];
      for (const nid of nodes) {
        structureIds.add(nid);
      }
    }

    return { active: true, structureIds, pathwayIndices };
  }

  _refreshCrossHighlight() {
    this._applyVisibility();

    const isolatedPwNodes = this._getSelectedPathwayNodeSet();
    const { active, structureIds, pathwayIndices } = this._computeHighlightSets();
    const selData = this.selectedObject?.userData;
    const hovData = this.hoveredObject?.userData;
    const hasActiveDrug = Boolean(
      this.activeIntervention && !this.isComparingBasal && !this.labelOverlay.studyState.active
    );
    const drugTargetIds = hasActiveDrug
      ? new Set([
          ...(this.activeIntervention.primaryTargets || []),
          ...(this.activeIntervention.adverseAlerts || []).map((a) => a.structureId),
        ])
      : null;

    const useHeatmap =
      this._masteryHeatmapEnabled &&
      !this.labelOverlay.studyState.active &&
      !hasActiveDrug;

    for (const mesh of this.structureMeshes) {
      const sid = mesh.userData.id;
      setMaterialMasteryColor(
        mesh.material,
        useHeatmap ? this._masteryMap?.get(sid) || 'unstudied' : null
      );
      const isSelectedMesh =
        this.selectedObject === mesh ||
        (selData?.kind === 'structure' && selData.id === sid && !this.selectedObject);
      const isHoveredMesh = this.hoveredObject === mesh;

      if (isolatedPwNodes) {
        if (isolatedPwNodes.has(sid)) {
          mesh.renderOrder = 0;
          setMaterialVisualState(mesh.material, 'opaque_focus');
        } else {
          mesh.renderOrder = FROSTED_CORTICAL_IDS.has(sid) ? 0.5 : 0;
          setMaterialVisualState(mesh.material, 'default');
        }
        applyMaterialAlertPulse(mesh.material, null);
        continue;
      }

      mesh.renderOrder = FROSTED_CORTICAL_IDS.has(sid) ? 0.5 : 0;
      if (isSelectedMesh) {
        setMaterialVisualState(mesh.material, 'selected');
      } else if (
        isHoveredMesh ||
        (this.externalFocus?.kind === 'structure' && this.externalFocus.id === sid)
      ) {
        setMaterialVisualState(mesh.material, 'hovered');
      } else if (active && structureIds.has(sid)) {
        setMaterialVisualState(mesh.material, 'hovered');
      } else if (active) {
        setMaterialVisualState(mesh.material, 'ghost');
      } else if (hasActiveDrug && drugTargetIds.has(sid)) {
        setMaterialVisualState(mesh.material, 'target');
      } else {
        setMaterialVisualState(mesh.material, 'default');
      }
      applyMaterialAlertPulse(mesh.material, null);
    }

    for (const mesh of this.basesMeshes) {
      const sid = mesh.userData.id;
      setMaterialMasteryColor(
        mesh.material,
        useHeatmap ? this._masteryMap?.get(sid) || 'unstudied' : null
      );
      if (!mesh.visible) continue;

      if (isolatedPwNodes) {
        if (isolatedPwNodes.has(sid)) {
          if (sid === 'r2_cingulate_full') {
            mesh.renderOrder = 0.5;
            setMaterialVisualState(mesh.material, 'hovered');
          } else {
            mesh.renderOrder = 0;
            setMaterialVisualState(mesh.material, 'opaque_focus');
          }
        } else {
          mesh.renderOrder = FROSTED_CORTICAL_IDS.has(sid) ? 0.5 : 0;
          setMaterialVisualState(mesh.material, 'default');
        }
        continue;
      }

      mesh.renderOrder = FROSTED_CORTICAL_IDS.has(sid) ? 0.5 : 0;
      const isSelectedMesh =
        this.selectedObject === mesh || (selData?.id === sid && selData?.kind === 'structure');
      const isHoveredMesh = this.hoveredObject === mesh;
      if (isSelectedMesh) {
        setMaterialVisualState(mesh.material, 'selected');
      } else if (
        isHoveredMesh ||
        (this.externalFocus?.kind === 'structure' && this.externalFocus.id === sid)
      ) {
        setMaterialVisualState(mesh.material, 'hovered');
      } else if (active && structureIds.has(sid)) {
        setMaterialVisualState(mesh.material, 'hovered');
      } else if (active) {
        setMaterialVisualState(mesh.material, 'ghost');
      } else {
        setMaterialVisualState(mesh.material, 'default');
      }
    }

    const tractHoveredId =
      this.externalFocus?.kind === 'structure' || this.externalFocus?.kind === 'tract'
        ? this.externalFocus.id
        : hovData?.kind === 'structure' || hovData?.kind === 'tract'
        ? hovData.id
        : null;
    const tractSelectedId =
      selData?.kind === 'structure' || selData?.kind === 'tract' ? selData.id : null;
    const activeStudyTargetId =
      this.labelOverlay.studyState.active && this.studyTargetSelected
        ? this.labelOverlay.studyState.targetId
        : null;

    this.fiberTractRenderer.applyHighlight({
      selectedId: tractSelectedId,
      hoveredId: tractHoveredId,
      highlightedIds: active ? structureIds : null,
      studyTargetId: activeStudyTargetId,
    });

    const selectedPwIdx = selData?.kind === 'pathway' ? selData.pathwayIndex : null;
    const hoveredPwIdx =
      this.externalFocus?.kind === 'pathway'
        ? this.externalFocus.pathwayIndex
        : hovData?.kind === 'pathway'
        ? hovData.pathwayIndex
        : null;

    this.pathwayRenderer.applyCrossHighlight(
      active ? pathwayIndices : null,
      selectedPwIdx,
      hoveredPwIdx
    );
    this.requestRender(4);
  }

  _getPickables() {
    const pickables = [];
    if (this.layers.structures) {
      for (const m of this.structureMeshes) {
        if (m.visible) pickables.push(m);
      }
      for (const m of this.basesMeshes) {
        if (m.visible) pickables.push(m);
      }
      pickables.push(...this.fiberTractRenderer.getPickables());
    }
    pickables.push(...this.pathwayRenderer.getPickables());
    return pickables;
  }

  _raycastAt(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this._getPickables(), false);
    if (hits.length === 0) return null;
    return hits[0].object;
  }

  _pickTouchCandidatesAt(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return [];
    const pickables = this._getPickables();
    if (pickables.length === 0) return [];

    const offsets = [[0, 0, 0]];
    for (const r of [8, 16]) {
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        offsets.push([Math.cos(ang) * r, Math.sin(ang) * r, r]);
      }
    }

    const byKey = new Map();
    for (const [dx, dy, radiusPx] of offsets) {
      const px = clientX + dx;
      const py = clientY + dy;
      this.pointer.x = ((px - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((py - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(pickables, false);
      for (let hIdx = 0; hIdx < Math.min(hits.length, 3); hIdx++) {
        const hit = hits[hIdx];
        const ud = hit.object?.userData;
        if (!ud) continue;
        const key =
          ud.kind === 'pathway' ? `pathway:${ud.pathwayIndex}` : `${ud.kind}:${ud.id}`;
        const isSmall = ud.kind !== 'pathway' && SMALL_FOCUS_IDS.has(ud.id);
        const isCenterHit = radiusPx === 0 && hIdx === 0;
        const score =
          radiusPx * 2.2 +
          hIdx * 10 +
          hit.distance * 0.04 -
          (isSmall ? 11 : 0) -
          (isCenterHit ? 14 : 0) +
          (ud.kind === 'pathway' ? 6 : 0);

        const prev = byKey.get(key);
        if (!prev || score < prev.score) {
          byKey.set(key, {
            object: hit.object,
            userData: ud,
            score,
            radiusPx,
            isCenterHit,
            colorHex:
              ud.kind === 'pathway'
                ? this.chaptersData?.pathwayPalette?.[ud.type] || '#38bdf8'
                : `#${(STRUCTURE_COLORS[ud.id] ?? 0x38bdf8).toString(16).padStart(6, '0')}`,
          });
        }
      }
    }

    return Array.from(byKey.values()).sort((a, b) => a.score - b.score);
  }

  _commitSelectedObject(hit) {
    if (hit) {
      this.selectedObject = hit;
      this._refreshCrossHighlight();
      this.onSelect?.(hit.userData);
      if (
        this.selectedObject === hit &&
        (hit.userData.kind === 'structure' || hit.userData.kind === 'tract') &&
        SMALL_FOCUS_IDS.has(hit.userData.id)
      ) {
        this.focusStructureById(hit.userData.id, {
          hemi: hit.userData.hemisphere,
          select: false,
          animate: true,
        });
      }
    } else {
      this.selectedObject = null;
      this._refreshCrossHighlight();
      this.onSelect?.(null);
    }
  }

  selectTouchCandidate(userData) {
    if (!userData) return;
    if (userData.kind === 'pathway') {
      this.selectPathwayByIndex(userData.pathwayIndex);
      return;
    }
    const meshes = this._getCandidateMeshesForId(userData.id);
    const match =
      meshes.find((m) => m.visible && m.userData.hemisphere === userData.hemisphere) ||
      meshes.find((m) => m.visible) ||
      meshes[0];
    if (match) {
      this._commitSelectedObject(match);
    }
  }

  _setHoveredObject(obj) {
    if (this.studyBlindHover) obj = null;
    if (this.hoveredObject === obj) return;
    this.hoveredObject = obj;
    this.renderer.domElement.style.cursor = this.directDissectMode
      ? 'crosshair'
      : obj
      ? 'pointer'
      : 'grab';
    this._refreshCrossHighlight();
    this.onHover?.(obj ? obj.userData : null);
  }

  _bindEvents() {
    const dom = this.renderer.domElement;

    this._onPointerDown = (e) => {
      this._activePointers.add(e.pointerId);
      if (this._activePointers.size > 1) {
        this._gestureHadMultiTouch = true;
      }
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.requestRender(4);
    };

    this._onPointerMove = (e) => {
      if (e.pointerType === 'touch') {
        this.requestRender(2);
        return;
      }
      const hit = this._raycastAt(e.clientX, e.clientY);
      this._setHoveredObject(hit);
    };

    this._onPointerLeave = () => {
      this._setHoveredObject(null);
    };

    this._onPointerCancel = (e) => {
      this._activePointers.delete(e.pointerId);
      if (this._activePointers.size === 0) {
        this._gestureHadMultiTouch = false;
      }
    };

    this._onPointerUp = (e) => {
      this._activePointers.delete(e.pointerId);
      const hadMulti = this._gestureHadMultiTouch;
      if (this._activePointers.size === 0) {
        this._gestureHadMultiTouch = false;
      }
      if (hadMulti) return;

      const isTouch = e.pointerType === 'touch';
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved > (isTouch ? 14 : 5)) return;

      if (!isTouch) {
        const hit = this._raycastAt(e.clientX, e.clientY);
        if (this.directDissectMode) {
          if (hit) this._dissectObject(hit);
          return;
        }
        this._commitSelectedObject(hit);
        return;
      }

      const candidates = this._pickTouchCandidatesAt(e.clientX, e.clientY);
      if (candidates.length === 0) {
        if (this.directDissectMode) return;
        this._commitSelectedObject(null);
        return;
      }

      if (this.directDissectMode) {
        this._dissectObject(candidates[0].object);
        return;
      }

      // Sem Spoiler: nunca abrir lista de desambiguação; escolhe apenas o melhor alvo
      if (this.labelOverlay.studyState.active) {
        this._commitSelectedObject(candidates[0].object);
        return;
      }

      const structCandidates = candidates.filter((c) => c.userData.kind !== 'pathway');
      const closeDistinct = (structCandidates.length > 0 ? structCandidates : candidates).filter(
        (c) => c.radiusPx <= 12
      );
      const hasSmallNucleus = closeDistinct.some(
        (c) => c.userData.kind !== 'pathway' && SMALL_FOCUS_IDS.has(c.userData.id)
      );
      const topIsCenter = Boolean(candidates[0].isCenterHit);

      if (
        this.onDisambiguateTap &&
        closeDistinct.length >= 2 &&
        (hasSmallNucleus || !topIsCenter)
      ) {
        this.onDisambiguateTap({
          clientX: e.clientX,
          clientY: e.clientY,
          candidates: closeDistinct.slice(0, 3),
        });
        return;
      }

      this._commitSelectedObject(candidates[0].object);
    };

    this._onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      this.camera.aspect = w / h;
      this._syncCameraViewOffset();
      this.renderer.setSize(w, h);
      this.requestRender(4);
    };

    this._onVisibilityChange = () => {
      if (!document.hidden) {
        this.clock.getDelta();
        this.requestRender(6);
      }
    };

    this._onCanvasKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const stepAng = 0.14;
      const panStep = 12;
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          if (e.shiftKey) this.panByKeyboard(-panStep, 0);
          else this.orbitByKeyboard(stepAng, 0);
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (e.shiftKey) this.panByKeyboard(panStep, 0);
          else this.orbitByKeyboard(-stepAng, 0);
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (e.shiftKey) this.panByKeyboard(0, panStep);
          else this.orbitByKeyboard(0, -stepAng);
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (e.shiftKey) this.panByKeyboard(0, -panStep);
          else this.orbitByKeyboard(0, stepAng);
          break;
        case '+':
        case '=':
          e.preventDefault();
          this.zoomByKeyboard(0.86);
          break;
        case '-':
        case '_':
          e.preventDefault();
          this.zoomByKeyboard(1.16);
          break;
        case '0':
        case 'Home':
          e.preventDefault();
          this.setCameraPreset('anterolateral', true);
          this.onA11yAnnounce?.('Câmera reposicionada para a vista 3/4 anterolateral.');
          break;
        case '[':
        case 'PageUp':
          e.preventDefault();
          this.cycleKeyboardCandidate(-1);
          break;
        case ']':
        case 'PageDown':
          e.preventDefault();
          this.cycleKeyboardCandidate(1);
          break;
        case 'Enter':
        case ' ':
          e.preventDefault();
          this.activateKeyboardCandidate();
          break;
        case 'd':
        case 'D':
          e.preventDefault();
          if (
            !this.selectedObject &&
            this._keyboardCandidateObject &&
            this._keyboardCandidateObject.visible &&
            !this.labelOverlay.studyState.active
          ) {
            this._dissectObject(this._keyboardCandidateObject);
          } else {
            this.triggerDissectButton();
          }
          break;
        case 'z':
        case 'Z':
          e.preventDefault();
          this.undoDissection();
          break;
        case 'Escape':
          if (this.externalFocus || this.selectedObject || this.directDissectMode) {
            e.preventDefault();
            this._keyboardCandidateObject = null;
            this.externalFocus = null;
            if (this.directDissectMode) {
              this.directDissectMode = false;
              this._emitDissectState({ cutPerformed: false });
            }
            if (!this.labelOverlay.studyState.active) {
              this.selectedObject = null;
              this.onSelect?.(null);
            }
            this._refreshCrossHighlight();
            this.onA11yAnnounce?.('Seleção 3D limpa.');
          }
          break;
        default:
          break;
      }
    };

    this._resizeObserver = new ResizeObserver(() => this._onResize());
    this._resizeObserver.observe(this.container);

    dom.addEventListener('pointerdown', this._onPointerDown);
    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerleave', this._onPointerLeave);
    dom.addEventListener('pointercancel', this._onPointerCancel);
    dom.addEventListener('pointerup', this._onPointerUp);
    dom.addEventListener('keydown', this._onCanvasKeyDown);
    window.addEventListener('resize', this._onResize);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  captureHighResSnapshot(targetW = 1600, targetH = 900) {
    const dom = this.renderer.domElement;
    const prevW = this.container.clientWidth || dom.clientWidth || 1280;
    const prevH = this.container.clientHeight || dom.clientHeight || 720;
    const prevDpr = this.renderer.getPixelRatio();
    const prevAspect = this.camera.aspect;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = targetW;
    outCanvas.height = targetH;
    const outCtx = outCanvas.getContext('2d');

    try {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(targetW, targetH, false);
      this.camera.aspect = targetW / targetH;
      if (this._viewOffsetCurrentY > 0.25) {
        const scaledOffset = (this._viewOffsetCurrentY / Math.max(1, prevH)) * targetH;
        this.camera.setViewOffset(targetW, targetH, 0, Math.min(scaledOffset, targetH * 0.34), targetW, targetH);
      } else {
        this.camera.clearViewOffset();
      }
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
      outCtx.drawImage(dom, 0, 0, targetW, targetH);
    } finally {
      this.renderer.setPixelRatio(prevDpr);
      this.renderer.setSize(prevW, prevH, false);
      this.camera.aspect = prevAspect;
      this._syncCameraViewOffset();
      this.renderer.render(this.scene, this.camera);
      this.requestRender(3);
    }

    return {
      canvas: outCanvas,
      srcWidth: prevW,
      srcHeight: prevH,
      labels: this.labelOverlay?.lastProjectedItems || [],
    };
  }

  _animate = () => {
    this._rafId = requestAnimationFrame(this._animate);
    if (this._renderSuspended || document.hidden) {
      return;
    }

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const now = performance.now();

    const offsetDiff = this._viewOffsetTargetY - this._viewOffsetCurrentY;
    const hasViewOffsetAnim = Math.abs(offsetDiff) > 0.25;
    if (hasViewOffsetAnim) {
      const alpha = 1 - Math.exp(-dt * 12);
      this._viewOffsetCurrentY += offsetDiff * alpha;
      this._syncCameraViewOffset();
    } else if (this._viewOffsetCurrentY !== this._viewOffsetTargetY) {
      this._viewOffsetCurrentY = this._viewOffsetTargetY;
      this._syncCameraViewOffset();
    }

    if (this.customRenderHook) {
      this.customRenderHook(dt);
      return;
    }

    const isolatedPwNodes = this._getSelectedPathwayNodeSet();
    const hasAlertAnimation = Boolean(
      this.activeIntervention &&
        !this.isComparingBasal &&
        !this.labelOverlay.studyState.active &&
        this._alertMap.size > 0 &&
        this.layers.structures
    );
    const hasMovingPathways = Boolean(
      this.layers.pathways &&
        this.pathwayRenderer.group.visible &&
        this.pathwayRenderer.particles.length > 0
    );
    const hasActiveAnimation = Boolean(
      this.cameraTween ||
        hasAlertAnimation ||
        this.pulsingStructureId ||
        hasViewOffsetAnim
    );

    if (!hasActiveAnimation && !hasMovingPathways && this._dirtyFrames <= 0) {
      return;
    }

    if (
      !hasActiveAnimation &&
      hasMovingPathways &&
      this._dirtyFrames <= 0 &&
      (this._isTouchDevice || this._gpuTier === 'low') &&
      now - this._lastInteractionTs > 10000
    ) {
      if (now - this._lastParticleRenderTs < 42) {
        return;
      }
      this._lastParticleRenderTs = now;
    }

    if (this._dirtyFrames > 0) {
      this._dirtyFrames -= 1;
    }

    if (this._fpsSampleFrames < 45 && (this._dirtyFrames > 0 || hasActiveAnimation)) {
      this._fpsSampleFrames += 1;
      this._fpsSampleTotalMs += dt * 1000;
      if (this._fpsSampleFrames === 45) {
        const avgMs = this._fpsSampleTotalMs / 45;
        if (avgMs > 30 && this._currentDpr > 1.0) {
          this._currentDpr = Math.max(1.0, Number((this._currentDpr - 0.25).toFixed(2)));
          this.renderer.setPixelRatio(this._currentDpr);
        }
      }
    }

    if (this.cameraTween) {
      this.cameraTween.elapsed += dt;
      const rawT = Math.min(1, this.cameraTween.elapsed / this.cameraTween.duration);
      const t = easeInOutCubic(rawT);
      this.camera.position.lerpVectors(this.cameraTween.startPos, this.cameraTween.endPos, t);
      this.controls.target.lerpVectors(this.cameraTween.startTarget, this.cameraTween.endTarget, t);
      if (rawT >= 1) {
        this.cameraTween = null;
      }
    }

    this.pathwayRenderer.update(dt);
    this.alertHalosGroup.visible = hasAlertAnimation;

    if (hasAlertAnimation) {
      const reduced = prefersReducedMotion();
      this._alertPulseElapsed += dt;
      const pulse01 = reduced ? 0.72 : 0.5 + 0.5 * Math.sin(this._alertPulseElapsed * 4.8);
      for (const mesh of this.structureMeshes) {
        if (!mesh.visible) continue;
        const alertInfo = this._alertMap.get(mesh.userData.id);
        if (alertInfo) {
          applyMaterialAlertPulse(mesh.material, alertInfo.severity, pulse01);
        }
      }
      for (const item of this._alertSprites) {
        item.sprite.visible = !isolatedPwNodes || isolatedPwNodes.has(item.sid);
        const s = item.baseScale * (reduced ? 1.0 : 0.9 + 0.24 * pulse01);
        item.sprite.scale.set(s, s, 1);
        item.sprite.material.opacity = reduced ? 0.68 : 0.42 + 0.44 * pulse01;
      }
    }

    if (this.pulsingStructureId) {
      const reduced = prefersReducedMotion();
      this._pulseElapsed += dt;
      const pulseIntensity = reduced
        ? 0.78
        : 0.42 + 0.55 * (0.5 + 0.5 * Math.sin(this._pulseElapsed * 5.2));
      for (const mesh of this.structureMeshes) {
        if (mesh.userData.id === this.pulsingStructureId && mesh.visible && 'emissiveIntensity' in mesh.material) {
          mesh.material.emissiveIntensity = pulseIntensity;
        }
      }
      for (const mesh of this.basesMeshes) {
        if (mesh.userData.id === this.pulsingStructureId && mesh.visible && 'emissiveIntensity' in mesh.material) {
          mesh.material.emissiveIntensity = pulseIntensity;
        }
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    const { structureIds } = this._computeHighlightSets();
    const selKind = this.selectedObject?.userData?.kind;
    const selectedId =
      selKind === 'structure' || selKind === 'tract' ? this.selectedObject.userData.id : null;
    const hovKind = this.hoveredObject?.userData?.kind;
    const hoveredId =
      this.externalFocus?.kind === 'structure' || this.externalFocus?.kind === 'tract'
        ? this.externalFocus.id
        : hovKind === 'structure' || hovKind === 'tract'
        ? this.hoveredObject.userData.id
        : null;

    let activeLabelIds = isolatedPwNodes || this.activeStructureIds;
    if (this.basesConfig.active && this.basesConfig.hasSubmodes) {
      activeLabelIds = isolatedPwNodes || this._getActiveMultiSubmodeIds();
    }

    let mriClipTest = null;
    if (this._mriOverlayClip) {
      const { plane, sliceMm, flip } = this._mriOverlayClip;
      mriClipTest = (ras) => {
        const coord = plane === 'axial' ? ras.z : plane === 'coronal' ? ras.y : ras.x;
        return flip ? coord >= sliceMm - 0.5 : coord <= sliceMm + 0.5;
      };
    }

    let visibleHemisBySid = null;
    if (this._dissectedKeys.size > 0) {
      visibleHemisBySid = new Map();
      const registerMesh = (sid, hemi) => {
        if (!sid) return;
        let rec = visibleHemisBySid.get(sid);
        if (!rec) {
          rec = { left: false, right: false, bilateral: false };
          visibleHemisBySid.set(sid, rec);
        }
        if (hemi === 'left') rec.left = true;
        else if (hemi === 'right') rec.right = true;
        else rec.bilateral = true;
      };
      for (const m of this.structureMeshes) {
        if (m.visible) registerMesh(m.userData.id, m.userData.hemisphere);
      }
      for (const m of this.basesMeshes) {
        if (m.visible) registerMesh(m.userData.id, m.userData.hemisphere);
      }
      for (const entry of this.fiberTractRenderer.tractEntries) {
        if (entry.lineObj.visible) registerMesh(entry.bundleId, entry.hemisphere);
      }
    }

    const selUd = this.selectedObject?.userData;
    const selectedHemisphere =
      (selUd?.kind === 'structure' || selUd?.kind === 'tract') &&
      (selUd.hemisphere === 'left' || selUd.hemisphere === 'right')
        ? selUd.hemisphere
        : null;
    const hovUd = this.hoveredObject?.userData;
    const hoveredHemisphere =
      (hovUd?.kind === 'structure' || hovUd?.kind === 'tract') &&
      (hovUd.hemisphere === 'left' || hovUd.hemisphere === 'right')
        ? hovUd.hemisphere
        : null;

    this.labelOverlay.update({
      camera: this.camera,
      brainRootGroup: this.brainRootGroup,
      activeStructureIds: activeLabelIds,
      structuresVisible: this.layers.structures,
      hemiFilter: this.hemiFilter,
      selectedId,
      hoveredId,
      selectedHemisphere,
      hoveredHemisphere,
      highlightedIds: structureIds,
      mriClipTest,
      bottomObstructionPx: this._bottomCardObstructionPx,
      visibleHemisBySid,
    });
  };

  dispose() {
    cancelAnimationFrame(this._rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this._onPointerDown);
    dom.removeEventListener('pointermove', this._onPointerMove);
    dom.removeEventListener('pointerleave', this._onPointerLeave);
    dom.removeEventListener('pointercancel', this._onPointerCancel);
    dom.removeEventListener('pointerup', this._onPointerUp);
    dom.removeEventListener('keydown', this._onCanvasKeyDown);
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    this.controls.removeEventListener('start', this._onControlsStart);
    this.controls.removeEventListener('change', this._onControlsChange);
    this._resizeObserver?.disconnect();
    this._clearAlertHalos();
    this._alertHaloTexture?.dispose();
    this.pathwayRenderer?.clear();
    this.fiberTractRenderer?.dispose();
    this.mriSlice3D?.dispose();

    const disposedGeos = new Set();
    const disposedMats = new Set();
    this.brainRootGroup?.traverse((obj) => {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        obj.geometry.dispose();
        disposedGeos.add(obj.geometry);
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (mat && !disposedMats.has(mat)) {
            mat.dispose();
            disposedMats.add(mat);
          }
        }
      }
    });
    this.cortexMaterial?.dispose();
    this.brainstemRefMaterial?.dispose();
    this.scene?.environment?.dispose();
    this.labelOverlay?.clear();
    this.labelOverlay?.root?.remove();
    dom?.remove();

    this.controls.dispose();
    this.renderer.dispose();
  }
}
