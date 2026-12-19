import * as THREE from 'three';
import { resolveAsset } from '../utils/assets.js';

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load MRI image: ${url}`));
    img.src = url;
  });
}

/**
 * Lazy-loading cached asset loader for standard MNI152 2009b/c 0.5 mm T1w / T2w
 * MRI sprite sheets, segmentation masks (`seg_${plane}.png` and `seg_bases_${plane}.png`),
 * and Three.js textures. Uses `resolveAsset(...)` (`import.meta.env.BASE_URL`) exclusively.
 */
class MriDataLoader {
  constructor() {
    this.metaPromise = null;
    this.meta = null;
    this.sheetPromises = new Map();
    this.textures = new Map();
    this.segPixels = new Map();
  }

  async getMeta() {
    if (this.meta) return this.meta;
    if (!this.metaPromise) {
      this.metaPromise = fetch(resolveAsset('mri/mri_meta.json')).then((resp) => {
        if (!resp.ok) throw new Error(`Failed to load mri_meta.json (${resp.status})`);
        return resp.json();
      });
    }
    this.meta = await this.metaPromise;
    return this.meta;
  }

  getPageAndLocalIndex(planeMeta, sliceIndex) {
    const perSheet = planeMeta?.tiles_per_sheet || planeMeta?.slices_mm?.length || 1;
    const safeIdx = Math.max(0, sliceIndex);
    return {
      pageIndex: Math.floor(safeIdx / perSheet),
      localIndex: safeIdx % perSheet,
    };
  }

  async getSheetImage(modality, plane, pageIndex = 0) {
    const meta = await this.getMeta();
    const planeMeta = meta.planes?.[plane];
    if (!planeMeta) throw new Error(`Unknown MRI plane: ${plane}`);

    let entry = planeMeta.files?.[modality];
    if (!entry && modality === 'seg_bases') {
      entry = `seg_bases_${plane}.png`;
    } else if (!entry && modality === 'seg') {
      entry = `seg_${plane}.png`;
    }
    if (!entry) throw new Error(`Unknown MRI modality "${modality}" for plane "${plane}"`);

    const isPaged = Array.isArray(entry);
    const resolvedPage = isPaged ? pageIndex : 0;
    const filename = isPaged ? entry[resolvedPage] : entry;
    if (!filename) {
      throw new Error(`Missing MRI page ${resolvedPage} for "${modality}" on "${plane}"`);
    }

    const key = `${modality}:${plane}:${resolvedPage}`;
    if (!this.sheetPromises.has(key)) {
      this.sheetPromises.set(key, loadImage(resolveAsset(`mri/${filename}`)));
    }
    return this.sheetPromises.get(key);
  }

  async getTexture(modality, plane, pageIndex = 0) {
    const key = `${modality}:${plane}:${pageIndex}`;
    if (this.textures.has(key)) return this.textures.get(key);

    const img = await this.getSheetImage(modality, plane, pageIndex);
    const tex = new THREE.Texture(img);
    tex.flipY = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;

    this.textures.set(key, tex);
    return tex;
  }

  async getSegmentationData(plane, sheetKey = 'seg') {
    const cacheKey = `${sheetKey}:${plane}`;
    if (this.segPixels.has(cacheKey)) return this.segPixels.get(cacheKey);
    const meta = await this.getMeta();
    const files = meta.planes?.[plane]?.files || {};

    let img = null;
    if (sheetKey === 'seg_bases') {
      try {
        img = await this.getSheetImage('seg_bases', plane);
      } catch {
        // Fallback cleanly to seg_${plane}.png if seg_bases_${plane}.png is absent
        return this.getSegmentationData(plane, 'seg');
      }
    } else {
      if (!files[sheetKey] && sheetKey !== 'seg') return null;
      img = await this.getSheetImage(sheetKey, plane);
    }

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const result = {
      width: canvas.width,
      height: canvas.height,
      data: imageData.data,
    };
    this.segPixels.set(cacheKey, result);
    return result;
  }

  async getSegmentationSheets(plane) {
    const [seg, seg_bases] = await Promise.all([
      this.getSegmentationData(plane, 'seg').catch(() => null),
      this.getSegmentationData(plane, 'seg_bases').catch(() => null),
    ]);
    return { seg, seg_bases: seg_bases || seg };
  }

  disposeTextures() {
    for (const tex of this.textures.values()) {
      tex.dispose();
    }
    this.textures.clear();
  }
}

export const mriDataLoader = new MriDataLoader();
