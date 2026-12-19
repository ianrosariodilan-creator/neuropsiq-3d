export function normalizeSearchText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const STRUCTURE_SYNONYMS = {
  stn: 'núcleo subtalâmico stn alça indireta',
  accumbens: 'núcleo accumbens nac estriado ventral recompensa craving',
  vta: 'área tegmentar ventral vta atv dopamina mesolímbica',
  snc: 'substância negra pars compacta snc nigroestriatal dopamina',
  snr: 'substância negra pars reticulada snr gpi freio talâmico',
  lc: 'locus coeruleus lc noradrenalina na pânico estresse',
  pag: 'substância cinzenta periaquedutal pag dor medo congelamento',
  dlpfc: 'córtex pré-frontal dorsolateral cpfdl controle executivo',
  vmpfc: 'córtex pré-frontal ventromedial cpfvm regulação emocional',
  ofc: 'córtex orbitofrontal cof valor decisão cstc',
  acc: 'córtex cingulado anterior cca erro conflito dor',
  amygdala: 'amígdala medo ansiedade alarme límbico',
  hippocampus: 'hipocampo memória papez eixo hpa',
  pituitary: 'hipófise prolactina tuberoinfundibular lactótrofos',
  hypothalamus: 'hipotálamo hpa crh eixo neuroendócrino',
};

export const GLOBAL_SEARCH_CATEGORIES = [
  { id: 'all', label: 'Tudo' },
  { id: 'structures', label: 'Estruturas' },
  { id: 'drugs', label: 'Psicofármacos' },
  { id: 'dsm', label: 'DSM-5-TR' },
  { id: 'bases', label: '5 Eixos' },
  { id: 'pathways', label: 'Vias Neurais' },
  { id: 'videos', label: 'Vídeos 3D' },
];

export function buildGlobalSearchIndex({
  centroids = {},
  chaptersData = null,
  neuroBases = null,
  pharmacology = null,
  guidedStudy = null,
  videosManifest = null,
} = {}) {
  const items = [];

  // Map DSM submodules back to chapters + pharmacology aliases
  const dsmSubById = new Map();
  for (const ch of chaptersData?.chapters || chaptersData?.problems || []) {
    const chExtra = normalizeSearchText(`${ch.title || ''} ${ch.shortTitle || ''}`);
    items.push({
      id: `dsm_ch_${ch.id}`,
      category: 'dsm',
      categoryLabel: 'Cap. DSM-5-TR',
      title: ch.title || ch.id,
      subtitle: `${(ch.submodules || []).length} submódulo(s) clínicos`,
      keywords: normalizeSearchText(`${ch.id} ${ch.title} ${ch.subtitle || ''} ${chExtra}`),
      payload: {
        kind: 'dsm_submodule',
        chapterId: ch.id,
        submoduleId: ch.submodules?.[0]?.id || 'free',
      },
      priority: 3,
    });

    for (const sub of ch.submodules || []) {
      dsmSubById.set(sub.id, { chapter: ch, submodule: sub });
      const gs = guidedStudy?.submodules?.[sub.id];
      const extraTerms = [
        sub.id === 'catatonia' ? 'catatonia vs delirium' : '',
        sub.id === 'tc' ? 'perfil lpe cu reativo impulsivo' : '',
        gs?.quickSummary || '',
      ].join(' ');
      items.push({
        id: `dsm_sub_${sub.id}`,
        category: 'dsm',
        categoryLabel: 'DSM-5-TR',
        title: sub.label,
        subtitle: ch.title,
        keywords: normalizeSearchText(`${sub.id} ${sub.label} ${ch.title} ${extraTerms}`),
        payload: {
          kind: 'dsm_submodule',
          chapterId: ch.id,
          submoduleId: sub.id,
        },
        priority: 4,
      });

      // Pathways in DSM submodules
      (sub.pathways || []).forEach((pw, idx) => {
        const pwDesc = `${pw.name} ${pw.typeLabel || ''} ${pw.role || ''} ${(pw.nodes || []).join(' ')}`;
        items.push({
          id: `pw_dsm_${sub.id}_${idx}`,
          category: 'pathways',
          categoryLabel: 'Via Neural · DSM',
          title: pw.name,
          subtitle: `${sub.label} · ${pw.typeLabel || pw.type || ''}`,
          keywords: normalizeSearchText(pwDesc),
          payload: {
            kind: 'pathway',
            mode: 'dsm',
            chapterId: ch.id,
            submoduleId: sub.id,
            pathwayIndex: idx,
            pathwayName: pw.name,
          },
          priority: 2,
        });
      });
    }
  }

  // Bases Neuroanatômicas (5 Eixos + Subcamadas + Vias)
  const basesSubByPharmaId = new Map();
  for (const ax of neuroBases?.axes || neuroBases?.roteiros || []) {
    for (const sub of ax.submodules || []) {
      if (sub.pharmacologySubmoduleId && !basesSubByPharmaId.has(sub.pharmacologySubmoduleId)) {
        basesSubByPharmaId.set(sub.pharmacologySubmoduleId, { axis: ax, submodule: sub });
      }
      const submodeNames = (sub.submodes || []).map((sm) => sm.label).join(' · ');
      items.push({
        id: `bases_sub_${sub.id}`,
        category: 'bases',
        categoryLabel: 'Bases · 5 Eixos',
        title: sub.label,
        subtitle: `${ax.shortTitle || ax.title}${submodeNames ? ` · ${submodeNames}` : ''}`,
        keywords: normalizeSearchText(`${sub.id} ${sub.label} ${ax.title} ${submodeNames}`),
        payload: {
          kind: 'bases_submodule',
          axisId: ax.id,
          submoduleId: sub.id,
          mlayer: sub.submodes?.[0]?.id || null,
        },
        priority: 4,
      });

      for (const sm of sub.submodes || []) {
        items.push({
          id: `bases_layer_${sub.id}_${sm.id}`,
          category: 'bases',
          categoryLabel: 'Camada · 5 Eixos',
          title: sm.label,
          subtitle: `${sub.label} (${ax.shortTitle || ax.title})`,
          keywords: normalizeSearchText(`${sm.id} ${sm.label} ${sub.label} ${ax.title}`),
          payload: {
            kind: 'bases_submodule',
            axisId: ax.id,
            submoduleId: sub.id,
            mlayer: sm.id,
          },
          priority: 3,
        });
      }

      const layerPwGroups = [
        [null, sub.pathways],
        ['papez', sub.papezPathways],
        ['circuito_cpf_amigdala', sub.cpfAmygdalaPathways],
        ['vias_5ht_da', sub.monoamineR4Pathways],
        ['eixo_hpa', sub.hpaPathways],
        ['alcas_cstc', sub.cstcPathways],
      ];
      for (const [layerId, pwList] of layerPwGroups) {
        (pwList || []).forEach((pw, idx) => {
          items.push({
            id: `pw_bases_${sub.id}_${layerId || 'base'}_${idx}`,
            category: 'pathways',
            categoryLabel: 'Via Neural · Eixos',
            title: pw.name,
            subtitle: `${sub.label} · ${pw.typeLabel || pw.type || ''}`,
            keywords: normalizeSearchText(`${pw.name} ${pw.typeLabel || ''} ${pw.role || ''} ${sub.label}`),
            payload: {
              kind: 'pathway',
              mode: 'bases',
              axisId: ax.id,
              submoduleId: sub.id,
              mlayer: layerId,
              pathwayIndex: idx,
              pathwayName: pw.name,
            },
            priority: 2,
          });
        });
      }
    }
  }

  // Psicofármacos (32 intervenções)
  for (const [pharmaSubId, entry] of Object.entries(pharmacology?.submodules || {})) {
    const dsmCtx = dsmSubById.get(pharmaSubId);
    const basesCtx = basesSubByPharmaId.get(pharmaSubId);
    const targetLabel = dsmCtx?.submodule?.label || basesCtx?.submodule?.label || pharmaSubId;

    for (const drug of entry.interventions || []) {
      const adverseText = (drug.adverseAlerts || [])
        .map((a) => `${a.title || ''} ${a.detail || ''}`)
        .join(' ');
      const pwText = (drug.pathwayEffects || [])
        .map((p) => `${p.pathwayName || ''} ${p.effectLabel || ''}`)
        .join(' ');
      items.push({
        id: `drug_${pharmaSubId}_${drug.id}`,
        category: 'drugs',
        categoryLabel: 'Psicofármaco',
        title: drug.name,
        subtitle: `${targetLabel} · ${drug.classLabel || ''}`,
        keywords: normalizeSearchText(
          `${drug.id} ${drug.name} ${drug.classLabel || ''} ${drug.neurotransmittersModulated || ''} ${drug.targetReceptors || ''} ${drug.mechanism || ''} ${drug.clinicalFunctionInDisorder || ''} ${adverseText} ${pwText} ${targetLabel}`
        ),
        payload: {
          kind: 'drug',
          pharmaSubId,
          drugId: drug.id,
          dsmChapterId: dsmCtx?.chapter?.id || null,
          dsmSubmoduleId: dsmCtx?.submodule?.id || null,
          basesAxisId: basesCtx?.axis?.id || null,
          basesSubmoduleId: basesCtx?.submodule?.id || null,
        },
        priority: 5,
      });
    }
  }

  // Estruturas & Tratos
  for (const entry of Object.values(centroids || {})) {
    if (!entry || entry.id === 'cortex_glass' || entry.id === 'brainstem_ref') continue;
    const syn = STRUCTURE_SYNONYMS[entry.id] || '';
    items.push({
      id: `struct_${entry.id}`,
      category: 'structures',
      categoryLabel: entry.atlas === 'HCP1065' ? 'Trato HCP1065' : 'Estrutura 3D',
      title: entry.name,
      subtitle: `${entry.atlas || 'MNI152 2009c'}`,
      keywords: normalizeSearchText(`${entry.id} ${entry.name} ${entry.atlas || ''} ${syn}`),
      payload: {
        kind: 'structure',
        structureId: entry.id,
      },
      priority: 4,
    });
  }

  // Vídeos 3D
  const episodes = Array.isArray(videosManifest?.episodes)
    ? videosManifest.episodes
    : Array.isArray(videosManifest)
    ? videosManifest
    : [];
  for (const ep of episodes) {
    items.push({
      id: `video_${ep.id}`,
      category: 'videos',
      categoryLabel: 'Vídeo 3D',
      title: ep.shortTitle || ep.title,
      subtitle: ep.chapterLabel || `Capítulo ${ep.chapterNumber || ''}`,
      keywords: normalizeSearchText(`${ep.id} ${ep.title} ${ep.shortTitle || ''} ${ep.chapterLabel || ''}`),
      payload: {
        kind: 'video',
        videoId: ep.id,
      },
      priority: 3,
    });
  }

  // Tutorial & Guia Rápido
  items.push({
    id: 'action_welcome_tutorial',
    category: 'bases',
    categoryLabel: 'Guia Rápido',
    title: 'Tutorial Rápido — Como Usar o NeuroPsiq 3D',
    subtitle: 'Reabrir apresentação inicial e tour pelos comandos básicos do Atlas',
    keywords: normalizeSearchText(
      'tutorial ajuda guia rapido tour como usar inicio comandos basico apresentacao'
    ),
    payload: {
      kind: 'open_tutorial',
    },
    priority: 4,
  });

  // Sons da Interface
  items.push({
    id: 'action_toggle_sound',
    category: 'bases',
    categoryLabel: 'Áudio · Interface',
    title: 'Sons da Interface — Ativar ou Silenciar Feedback Sonoro',
    subtitle: 'Alternar cliques táteis, catraca da RM e sons de estudo',
    keywords: normalizeSearchText(
      'sons da interface ativar silenciar som audio mudo volume efeitos sonoros feedback tatil'
    ),
    payload: {
      kind: 'toggle_sound',
    },
    priority: 3,
  });

  return { items };
}

export function queryGlobalSearchIndex(indexObj, rawQuery, { category = 'all', limit = 24 } = {}) {
  const allItems = indexObj?.items || [];
  const filteredByCat =
    category && category !== 'all'
      ? allItems.filter((item) => item.category === category)
      : allItems;

  const q = normalizeSearchText(rawQuery);
  if (!q) {
    // Quick-access suggestions when query is empty
    const defaults = [];
    const seen = new Set();
    const order = ['drugs', 'dsm', 'bases', 'structures', 'videos', 'pathways'];
    for (const cat of order) {
      for (const item of filteredByCat) {
        if (item.category !== cat || seen.has(item.id)) continue;
        seen.add(item.id);
        defaults.push(item);
        if (defaults.filter((x) => x.category === cat).length >= 3) break;
      }
    }
    return defaults.slice(0, limit);
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const item of filteredByCat) {
    const titleNorm = normalizeSearchText(item.title);
    const key = item.keywords;
    let allMatch = true;
    for (const tok of tokens) {
      if (!key.includes(tok)) {
        allMatch = false;
        break;
      }
    }
    if (!allMatch) continue;

    let score = item.priority || 1;
    if (titleNorm === q) score += 40;
    else if (titleNorm.startsWith(q)) score += 24;
    else if (titleNorm.includes(q)) score += 14;
    if (tokens.every((t) => titleNorm.includes(t))) score += 8;

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title, 'pt-BR'));
  return scored.slice(0, limit).map((s) => s.item);
}
