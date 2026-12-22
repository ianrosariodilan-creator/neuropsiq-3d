/**
 * Conjunto único de ícones SVG lineares (stroke-width 1.6px) para substituir
 * emojis heterogêneos na interface do NeuroPsiq 3D.
 */

function svgIcon(inner, { size = 14, className = '' } = {}) {
  const cls = className ? ` class="ui-icon ${className}"` : ' class="ui-icon"';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

export const iconPlay = (opts) =>
  svgIcon('<polygon points="6 4 20 12 6 20 6 4" />', opts);

export const iconPause = (opts) =>
  svgIcon('<rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" />', opts);

export const iconSkipBack = (opts) =>
  svgIcon('<polygon points="19 20 9 12 19 4 19 20" /><line x1="5" y1="19" x2="5" y2="5" />', opts);

export const iconSkipFwd = (opts) =>
  svgIcon('<polygon points="5 4 15 12 5 20 5 4" /><line x1="19" y1="5" x2="19" y2="19" />', opts);

export const iconChecklist = (opts) =>
  svgIcon('<path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />', opts);

export const iconAlert = (opts) =>
  svgIcon('<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />', opts);

export const iconRotateCcw = (opts) =>
  svgIcon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><polyline points="3 3 3 8 8 8" />', opts);

export const iconArrowLeft = (opts) =>
  svgIcon('<line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />', opts);

export const iconArrowRight = (opts) =>
  svgIcon('<line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />', opts);

export const iconClose = (opts) =>
  svgIcon('<line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />', opts);

export const iconEyeOff = (opts) =>
  svgIcon('<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><line x1="1" y1="1" x2="23" y2="23" />', opts);

export const iconLink = (opts) =>
  svgIcon('<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />', opts);

export const iconCheck = (opts) =>
  svgIcon('<polyline points="20 6 9 17 4 12" />', opts);

export const iconChevronLeft = (opts) =>
  svgIcon('<polyline points="15 18 9 12 15 6" />', opts);

export const iconChevronRight = (opts) =>
  svgIcon('<polyline points="9 18 15 12 9 6" />', opts);

export const iconLayers = (opts) =>
  svgIcon('<polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" />', opts);

export const iconCrosshair = (opts) =>
  svgIcon('<circle cx="12" cy="12" r="10" /><line x1="22" y1="12" x2="18" y2="12" /><line x1="6" y1="12" x2="2" y2="12" /><line x1="12" y1="6" x2="12" y2="2" /><line x1="12" y1="22" x2="12" y2="18" />', opts);

/**
 * Mira limpa composta exclusivamente por 4 barras (2 horizontais + 2 verticais),
 * com vão central aberto e sem círculo/ponto.
 */
export const iconTargetReticle = ({ size = 18, className = '' } = {}) => {
  const cls = className ? ` class="ui-icon ${className}"` : ' class="ui-icon"';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="8.2" /><line x1="12" y1="15.8" x2="12" y2="22" /><line x1="2" y1="12" x2="8.2" y2="12" /><line x1="15.8" y1="12" x2="22" y2="12" /></svg>`;
};

export const iconFlag = (opts) =>
  svgIcon('<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" />', opts);

export const iconShuffle = (opts) =>
  svgIcon('<polyline points="16 3 21 3 21 8" /><line x1="4" y1="20" x2="21" y2="3" /><polyline points="21 16 21 21 16 21" /><line x1="15" y1="15" x2="21" y2="21" /><line x1="4" y1="4" x2="9" y2="9" />', opts);

export const iconActivity = (opts) =>
  svgIcon('<polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />', opts);

export const iconSearch = (opts) =>
  svgIcon('<circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />', opts);

export const iconQrCode = (opts) =>
  svgIcon(
    '<rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3z" /><path d="M17 17h4v4h-4z" /><path d="M14 20h1" /><path d="M20 14h1" />',
    opts
  );

export const iconImage = (opts) =>
  svgIcon(
    '<rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />',
    opts
  );

export const iconDownload = (opts) =>
  svgIcon(
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />',
    opts
  );

export const iconCalendarCheck = (opts) =>
  svgIcon(
    '<rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /><polyline points="9 16 11 18 15 14" />',
    opts
  );

export const iconBrainGrid = (opts) =>
  svgIcon(
    '<circle cx="12" cy="12" r="9" /><path d="M12 3v18" /><path d="M3 12h18" /><circle cx="8.5" cy="8.5" r="1.2" /><circle cx="15.5" cy="15.5" r="1.2" />',
    opts
  );

export const iconMenu = (opts) =>
  svgIcon(
    '<line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />',
    opts
  );

export const iconChevronUp = (opts) =>
  svgIcon('<polyline points="18 15 12 9 6 15" />', opts);

export const iconChevronDown = (opts) =>
  svgIcon('<polyline points="6 9 12 15 18 9" />', opts);

export const iconCompass = (opts) =>
  svgIcon(
    '<circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />',
    opts
  );

export const iconHelpCircle = (opts) =>
  svgIcon(
    '<circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />',
    opts
  );

export const iconBookOpen = (opts) =>
  svgIcon(
    '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />',
    opts
  );

export const iconVolumeOn = (opts) =>
  svgIcon(
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" />',
    opts
  );

export const iconVolumeOff = (opts) =>
  svgIcon(
    '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />',
    opts
  );

export const iconKeyboard = (opts) =>
  svgIcon(
    '<rect x="2" y="4" width="20" height="16" rx="2" /><line x1="6" y1="8" x2="6.01" y2="8" /><line x1="10" y1="8" x2="10.01" y2="8" /><line x1="14" y1="8" x2="14.01" y2="8" /><line x1="18" y1="8" x2="18.01" y2="8" /><line x1="6" y1="12" x2="6.01" y2="12" /><line x1="10" y1="12" x2="10.01" y2="12" /><line x1="14" y1="12" x2="14.01" y2="12" /><line x1="18" y1="12" x2="18.01" y2="12" /><line x1="7" y1="16" x2="17" y2="16" />',
    opts
  );

export const iconFileText = (opts) =>
  svgIcon(
    '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /><line x1="8" y1="9" x2="10" y2="9" />',
    opts
  );

export const iconScissors = (opts) =>
  svgIcon(
    '<circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><line x1="20" y1="4" x2="8.12" y2="15.88" /><line x1="14.47" y1="14.48" x2="20" y2="20" /><line x1="8.12" y1="8.12" x2="12" y2="12" />',
    opts
  );

/**
 * Ícone fiel de bisturi cirúrgico inclinado (~28°) com parede vertical de corte
 * (`clipPath` em x=22.6) e linha vertical da incisão: ao cortar, a ponta avança
 * para a direita atravessando x=22.6 (desaparecendo como se entrasse na pele) e
 * desce rasgando verticalmente enquanto a linha do corte é desenhada.
 */
export const iconScalpelDissect = ({ size = 22, className = '', centered = false } = {}) => {
  const scalpelBodyPaths = `
    <path d="M 1.9 17.6 C 0.9 17.1 0.8 15.8 1.8 15.1 L 12.9 9.1 L 13.9 10.9 L 2.9 17.2 C 2.5 17.5 2.2 17.7 1.9 17.6 Z" />
    <path d="M 3.3 14.3 L 4.3 16.3" />
    <path d="M 4.4 13.7 L 5.4 15.7" />
    <path d="M 6.0 14.1 L 11.7 11.0" />
    <path d="M 7.9 11.8 L 9.6 13.4" />
    <path d="M 9.4 11.0 L 11.1 12.6" />
    <path d="M 13.3 9.3 L 15.0 8.3 L 15.8 9.6 L 13.9 10.6" />
    <path d="M 14.3 8.8 L 15.0 10.0" />
    <path d="M 15.0 8.3 L 22.0 4.9 C 22.4 6.4 21.1 8.4 18.8 9.3 L 16.9 9.8 L 15.8 9.6" />
    <path d="M 17.6 7.7 L 18.2 8.9" />
    <path d="M 19.6 6.6 L 20.3 8.1" />
  `;
  if (centered) {
    const cls = className ? ` class="ui-icon ${className}"` : ' class="ui-icon"';
    return `<svg${cls} width="${size}" height="${size}" viewBox="-0.5 -0.8 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="scalpel-body">${scalpelBodyPaths}</g></svg>`;
  }
  const cls = className
    ? ` class="ui-icon scalpel-icon-svg ${className}"`
    : ' class="ui-icon scalpel-icon-svg"';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 28 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <defs>
      <clipPath id="scalpel-skin-wall" clipPathUnits="userSpaceOnUse">
        <rect x="-6" y="-6" width="28.6" height="36" />
      </clipPath>
    </defs>
    <g class="scalpel-skin-clip" clip-path="url(#scalpel-skin-wall)">
      <g class="scalpel-body">${scalpelBodyPaths}</g>
    </g>
    <line class="scalpel-cut-line" x1="22.6" y1="3.4" x2="22.6" y2="20.0" />
  </svg>`;
};
