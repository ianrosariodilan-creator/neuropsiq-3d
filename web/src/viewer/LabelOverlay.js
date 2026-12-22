import * as THREE from 'three';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MIDLINE_STRUCTURES = new Set([
  'raphe',
  'pag',
  'pituitary',
  'acc',
  'vmpfc',
  'third_ventricle',
  'fourth_ventricle',
  'r2_mesencefalo',
  'r2_ponte',
  'r2_bulbo',
  'r5_cc_genu',
  'hcp_cc_genu',
]);

/**
 * 2D screen-space label manager with automatic vertical decluttering (collision avoidance)
 * and crisp SVG leader lines pointing to each structure's exact 3D RAS centroid.
 */
export class LabelOverlay {
  constructor(container) {
    this.container = container;
    this.mode = 'hover'; // 'hidden' | 'hover' | 'all'
    this.studyState = { active: false, targetId: null, revealedName: null, hideAllLabels: false };
    this.interventionAlerts = new Map();
    this.items = new Map();

    this.root = document.createElement('div');
    this.root.className = 'label-overlay-root';
    this.root.setAttribute('aria-hidden', 'true');

    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('class', 'label-leaders-svg');

    this.badgesLayer = document.createElement('div');
    this.badgesLayer.className = 'label-badges-layer';

    this.root.appendChild(this.svg);
    this.root.appendChild(this.badgesLayer);
    this.container.appendChild(this.root);

    this._tmpVec = new THREE.Vector3();
    this.lastProjectedItems = [];
    this._lastAnchorHemiBySid = new Map();
    this._lastColSideBySid = new Map();
  }

  setMode(mode) {
    if (mode !== 'hidden' && mode !== 'hover' && mode !== 'all') return;
    this.mode = mode;
  }

  setStudyState({ active, targetId = null, revealedName = null, hideAllLabels = false } = {}) {
    this.studyState = {
      active: Boolean(active),
      targetId: targetId || null,
      revealedName: revealedName || null,
      hideAllLabels: Boolean(hideAllLabels),
    };
    if (!this.studyState.active) {
      for (const item of this.items.values()) {
        item.badgeEl.textContent = item.name;
        item.badgeEl.classList.remove('is-mystery');
      }
    }
  }

  setInterventionAlerts(alertsMapOrNull) {
    this.interventionAlerts = alertsMapOrNull ? new Map(alertsMapOrNull) : new Map();
    if (this.interventionAlerts.size === 0) {
      for (const item of this.items.values()) {
        item.badgeEl.classList.remove('is-alert-warning', 'is-alert-danger');
        item.lineEl.classList.remove('is-alert-warning', 'is-alert-danger');
        item.dotEl.classList.remove('is-alert-warning', 'is-alert-danger');
        if (!this.studyState.active) {
          item.badgeEl.textContent = item.name;
        }
      }
    }
  }

  registerCentroids(centroids) {
    this.clear();
    for (const [sid, entry] of Object.entries(centroids || {})) {
      if (sid === 'cortex_glass' || sid === 'brainstem_ref') continue;

      const badgeEl = document.createElement('div');
      badgeEl.className = 'brain-label-badge';
      badgeEl.textContent = entry.name;
      badgeEl.style.display = 'none';

      const lineEl = document.createElementNS(SVG_NS, 'polyline');
      lineEl.setAttribute('class', 'leader-line');
      lineEl.style.display = 'none';

      const dotEl = document.createElementNS(SVG_NS, 'circle');
      dotEl.setAttribute('class', 'leader-dot');
      dotEl.setAttribute('r', '2.6');
      dotEl.style.display = 'none';

      this.badgesLayer.appendChild(badgeEl);
      this.svg.appendChild(lineEl);
      this.svg.appendChild(dotEl);

      this.items.set(sid, { sid, name: entry.name, entry, badgeEl, lineEl, dotEl });
    }
  }

  clear() {
    this.badgesLayer.innerHTML = '';
    this.svg.innerHTML = '';
    this.items.clear();
    this._lastAnchorHemiBySid.clear();
    this._lastColSideBySid.clear();
  }

  _resolveAnchorRas(sid, entry, hemiFilter, cameraPos, balancedIndex, visibleHemis = null, lockedHemi = null) {
    if (hemiFilter === 'left') return entry.left || entry.center;
    if (hemiFilter === 'right') return entry.right || entry.center;
    if (visibleHemis) {
      const hasL = Boolean(visibleHemis.left);
      const hasR = Boolean(visibleHemis.right);
      const hasB = Boolean(visibleHemis.bilateral);
      if (hasL && !hasR && !hasB) return entry.left || entry.center;
      if (hasR && !hasL && !hasB) return entry.right || entry.center;
    }
    if (lockedHemi === 'left' && (!visibleHemis || visibleHemis.left)) {
      this._lastAnchorHemiBySid.set(sid, 'left');
      return entry.left || entry.center;
    }
    if (lockedHemi === 'right' && (!visibleHemis || visibleHemis.right)) {
      this._lastAnchorHemiBySid.set(sid, 'right');
      return entry.right || entry.center;
    }
    if (MIDLINE_STRUCTURES.has(sid)) return entry.center || entry.right || entry.left;

    const absX = Math.abs(cameraPos.x);
    const defaultSide = balancedIndex % 2 === 0 ? 'left' : 'right';
    let chosenHemi;
    if (cameraPos.x <= -78) {
      chosenHemi = 'left';
    } else if (cameraPos.x >= 78) {
      chosenHemi = 'right';
    } else if (absX <= 52) {
      chosenHemi = defaultSide;
    } else {
      chosenHemi = this._lastAnchorHemiBySid.get(sid) || (cameraPos.x < 0 ? 'left' : 'right');
    }
    this._lastAnchorHemiBySid.set(sid, chosenHemi);
    return entry[chosenHemi] || entry.center;
  }

  _relaxColumn(list, minY, maxY, minGap) {
    if (list.length === 0) return;
    list.sort((a, b) => a.ly - b.ly);

    list[0].ly = Math.max(minY, list[0].ly);
    for (let i = 1; i < list.length; i++) {
      list[i].ly = Math.max(list[i].ly, list[i - 1].ly + minGap);
    }

    const last = list.length - 1;
    list[last].ly = Math.min(maxY, list[last].ly);
    for (let i = last - 1; i >= 0; i--) {
      list[i].ly = Math.min(list[i].ly, list[i + 1].ly - minGap);
    }

    if (list[0].ly < minY) {
      list[0].ly = minY;
      for (let i = 1; i < list.length; i++) {
        list[i].ly = Math.max(list[i].ly, list[i - 1].ly + Math.max(18, minGap - 3));
      }
    }
  }

  update({
    camera,
    brainRootGroup,
    activeStructureIds,
    structuresVisible,
    hemiFilter,
    selectedId,
    hoveredId,
    selectedHemisphere = null,
    hoveredHemisphere = null,
    highlightedIds,
    mriClipTest = null,
    bottomObstructionPx = 0,
    visibleHemisBySid = null,
  }) {
    const width = this.container.clientWidth || 1;
    const height = this.container.clientHeight || 1;
    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    if (!structuresVisible || (!this.studyState.active && this.mode === 'hidden')) {
      this.lastProjectedItems = [];
      for (const item of this.items.values()) {
        item.badgeEl.style.display = 'none';
        item.lineEl.style.display = 'none';
        item.dotEl.style.display = 'none';
      }
      return;
    }

    const visibleItems = [];
    let idxCounter = 0;

    for (const item of this.items.values()) {
      const { sid, entry } = item;
      const isActive = activeStructureIds.has(sid);
      const isFocused = sid === selectedId || sid === hoveredId || highlightedIds?.has(sid);
      const alertInfo = !this.studyState.active ? this.interventionAlerts.get(sid) || null : null;

      let show = false;
      if (this.studyState.active) {
        if (this.studyState.hideAllLabels) {
          show = Boolean(this.studyState.revealedName && this.studyState.targetId && sid === this.studyState.targetId);
          if (show) {
            item.badgeEl.textContent = this.studyState.revealedName;
            item.badgeEl.classList.remove('is-mystery');
          }
        } else {
          show = Boolean(this.studyState.targetId && sid === this.studyState.targetId);
          item.badgeEl.classList.remove('is-alert-warning', 'is-alert-danger');
          item.lineEl.classList.remove('is-alert-warning', 'is-alert-danger');
          item.dotEl.classList.remove('is-alert-warning', 'is-alert-danger');
          if (show) {
            const revealed = Boolean(this.studyState.revealedName);
            item.badgeEl.textContent = revealed ? this.studyState.revealedName : '???';
            item.badgeEl.classList.toggle('is-mystery', !revealed);
          }
        }
      } else {
        item.badgeEl.classList.remove('is-mystery');
        item.badgeEl.classList.toggle('is-alert-warning', alertInfo?.severity === 'warning');
        item.badgeEl.classList.toggle('is-alert-danger', alertInfo?.severity === 'danger');
        item.lineEl.classList.toggle('is-alert-warning', alertInfo?.severity === 'warning');
        item.lineEl.classList.toggle('is-alert-danger', alertInfo?.severity === 'danger');
        item.dotEl.classList.toggle('is-alert-warning', alertInfo?.severity === 'warning');
        item.dotEl.classList.toggle('is-alert-danger', alertInfo?.severity === 'danger');
        item.badgeEl.textContent = alertInfo ? `! ${item.name}` : item.name;

        if (this.mode === 'all') {
          show = isActive;
        } else if (this.mode === 'hover') {
          show = isActive && (isFocused || Boolean(alertInfo));
        }
      }

      const visibleHemis = visibleHemisBySid ? visibleHemisBySid.get(sid) || null : null;
      if (!this.studyState.active && visibleHemisBySid && show && !visibleHemis) {
        show = false;
      }

      if (!show) {
        this._lastColSideBySid.delete(sid);
        item.badgeEl.style.display = 'none';
        item.lineEl.style.display = 'none';
        item.dotEl.style.display = 'none';
        continue;
      }

      const lockedHemi =
        (sid === selectedId || (this.studyState.active && sid === this.studyState.targetId)) && selectedHemisphere
          ? selectedHemisphere
          : sid === hoveredId && hoveredHemisphere
          ? hoveredHemisphere
          : null;

      const anchorRas = this._resolveAnchorRas(
        sid,
        entry,
        hemiFilter,
        camera.position,
        idxCounter++,
        visibleHemis,
        lockedHemi
      );
      if (!anchorRas) {
        item.badgeEl.style.display = 'none';
        item.lineEl.style.display = 'none';
        item.dotEl.style.display = 'none';
        continue;
      }

      if (mriClipTest && !mriClipTest(anchorRas)) {
        item.badgeEl.style.display = 'none';
        item.lineEl.style.display = 'none';
        item.dotEl.style.display = 'none';
        continue;
      }

      this._tmpVec.set(anchorRas.x, anchorRas.y, anchorRas.z);
      this._tmpVec.applyMatrix4(brainRootGroup.matrixWorld);
      this._tmpVec.project(camera);

      if (this._tmpVec.z < -1 || this._tmpVec.z > 1) {
        item.badgeEl.style.display = 'none';
        item.lineEl.style.display = 'none';
        item.dotEl.style.display = 'none';
        continue;
      }

      const ax = (this._tmpVec.x * 0.5 + 0.5) * width;
      const ay = (-this._tmpVec.y * 0.5 + 0.5) * height;

      visibleItems.push({
        item,
        ax,
        ay,
        ly: ay,
        isFocused,
        isSelected: sid === selectedId,
        hasAlert: Boolean(alertInfo),
      });
    }

    const leftCol = [];
    const rightCol = [];
    const centerX = width * 0.5;
    const deadbandPx = Math.max(36, Math.min(88, width * 0.08));
    for (const rec of visibleItems) {
      const prevSide = this._lastColSideBySid.get(rec.item.sid) || null;
      let colSide;
      if (rec.ax < centerX - deadbandPx) {
        colSide = 'left';
      } else if (rec.ax > centerX + deadbandPx) {
        colSide = 'right';
      } else if (prevSide) {
        colSide = prevSide;
      } else {
        colSide = rec.ax < centerX ? 'left' : 'right';
      }
      this._lastColSideBySid.set(rec.item.sid, colSide);
      if (colSide === 'left') {
        leftCol.push(rec);
      } else {
        rightCol.push(rec);
      }
    }

    // Safe vertical margins: below #top-mode-bar / submode pills and above #overview-bottom-bar / pathway legend
    const minY = width < 520 ? 78 : 66;
    const maxY = Math.max(minY + 48, height - Math.max(64, bottomObstructionPx + 22));
    const minGap = width < 520 ? 28 : 25;

    // Smart density cap in 'all' mode to avoid label walls or overlapping columns in Split View
    const capColumn = (col) => {
      if (this.studyState.active || this.mode !== 'all') return col;
      const maxSlots = Math.max(4, Math.floor((maxY - minY) / minGap));
      if (col.length <= maxSlots) return col;
      const priority = [];
      const normal = [];
      for (const rec of col) {
        if (rec.isSelected || rec.isFocused || rec.hasAlert) priority.push(rec);
        else normal.push(rec);
      }
      normal.sort((a, b) => a.ay - b.ay);
      const keep = [...priority];
      const remaining = Math.max(0, maxSlots - keep.length);
      if (remaining > 0 && normal.length > 0) {
        const step = normal.length / remaining;
        const chosenIndices = new Set();
        for (let i = 0; i < remaining; i++) {
          const idx = Math.min(normal.length - 1, Math.floor(i * step));
          if (!chosenIndices.has(idx)) {
            chosenIndices.add(idx);
            keep.push(normal[idx]);
          }
        }
      }
      const keepSet = new Set(keep);
      for (const rec of col) {
        if (!keepSet.has(rec)) {
          rec.item.badgeEl.style.display = 'none';
          rec.item.lineEl.style.display = 'none';
          rec.item.dotEl.style.display = 'none';
        }
      }
      return keep;
    };

    const leftFinal = capColumn(leftCol);
    const rightFinal = capColumn(rightCol);

    this._relaxColumn(leftFinal, minY, maxY, minGap);
    this._relaxColumn(rightFinal, minY, maxY, minGap);

    const projectedSnapshots = [];
    const applyColumn = (col, side) => {
      for (const rec of col) {
        const { item, ax, ay, ly, isFocused, isSelected, hasAlert } = rec;
        item.badgeEl.style.display = 'block';
        const badgeW = item.badgeEl.offsetWidth || 160;
        const margin = 30;
        const minShift = hasAlert && MIDLINE_STRUCTURES.has(item.sid) ? 48 : 32;

        const lx =
          side === 'left'
            ? Math.max(badgeW + margin, Math.min(ax - minShift, width * 0.36))
            : Math.min(width - badgeW - margin, Math.max(ax + minShift, width * 0.64));

        const elbowX = side === 'left' ? lx + 12 : lx - 12;

        item.badgeEl.style.left = `${lx.toFixed(1)}px`;
        item.badgeEl.style.top = `${ly.toFixed(1)}px`;
        item.badgeEl.classList.toggle('align-right', side === 'left');
        item.badgeEl.classList.toggle('align-left', side === 'right');
        item.badgeEl.classList.toggle('is-focused', Boolean(isFocused));
        item.badgeEl.classList.toggle('is-selected', Boolean(isSelected));

        item.lineEl.style.display = 'block';
        item.lineEl.setAttribute(
          'points',
          `${ax.toFixed(1)},${ay.toFixed(1)} ${elbowX.toFixed(1)},${ly.toFixed(1)} ${lx.toFixed(1)},${ly.toFixed(1)}`
        );
        item.lineEl.classList.toggle('is-focused', Boolean(isFocused));

        item.dotEl.style.display = 'block';
        item.dotEl.setAttribute('cx', ax.toFixed(1));
        item.dotEl.setAttribute('cy', ay.toFixed(1));
        item.dotEl.classList.toggle('is-focused', Boolean(isFocused));

        projectedSnapshots.push({
          sid: item.sid,
          text: item.badgeEl.textContent || item.name,
          ax,
          ay,
          elbowX,
          lx,
          ly,
          alignRight: side === 'left',
          isFocused: Boolean(isFocused),
          isSelected: Boolean(isSelected),
          hasAlert: Boolean(hasAlert),
        });
      }
    };

    applyColumn(leftFinal, 'left');
    applyColumn(rightFinal, 'right');
    this.lastProjectedItems = projectedSnapshots;
  }
}
