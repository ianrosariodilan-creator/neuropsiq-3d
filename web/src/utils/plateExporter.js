function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function slugifyFilename(text) {
  return String(text || 'cena')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'cena';
}

export function exportAcademicPlatePng({
  viewer,
  isStudyActive = false,
  title = 'Atlas Neuroanatômico 3D',
  subtitle = '',
  focusLabel = '',
  pathwayLegend = [],
  isMriSplit = false,
  mriCanvas = null,
  mriMeta = null,
} = {}) {
  if (isStudyActive) {
    return {
      ok: false,
      reason: 'Exportação bloqueada durante o Estudo Ativo (Sem Spoiler).',
    };
  }
  if (!viewer?.captureHighResSnapshot) {
    return {
      ok: false,
      reason: 'Motor 3D indisponível para captura.',
    };
  }

  const W = 2048;
  const H = 1152;
  const HEADER_H = 72;
  const FOOTER_H = 84;
  const STAGE_Y = HEADER_H;
  const STAGE_H = H - HEADER_H - FOOTER_H; // 996px

  const hasMriPanel = Boolean(isMriSplit && mriCanvas && mriCanvas.width > 0 && mriCanvas.height > 0);
  const stage3dW = hasMriPanel ? 1260 : W;
  const stage3dH = STAGE_H;

  const snap = viewer.captureHighResSnapshot(stage3dW, stage3dH);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Canvas background
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.fillStyle = '#0b111e';
  ctx.fillRect(0, 0, W, HEADER_H);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, HEADER_H);
  ctx.lineTo(W, HEADER_H);
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('NEUROPSIQ 3D · MNI152 ICBM 2009c', 36, 24);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px "Space Grotesk", "Plus Jakarta Sans", sans-serif';
  const headline = [title, subtitle, focusLabel].filter(Boolean).join('  ·  ');
  ctx.fillText(headline, 36, 51, W - 72);

  // 3D Stage
  ctx.drawImage(snap.canvas, 0, STAGE_Y, stage3dW, stage3dH);

  // Projected 3D Labels & Leader Lines scaled cleanly to 2K
  if (Array.isArray(snap.labels) && snap.labels.length > 0 && snap.srcWidth > 0 && snap.srcHeight > 0) {
    const sx = stage3dW / snap.srcWidth;
    const sy = stage3dH / snap.srcHeight;

    ctx.save();
    for (const lbl of snap.labels) {
      const ax = lbl.ax * sx;
      const ay = STAGE_Y + lbl.ay * sy;
      const ex = lbl.elbowX * sx;
      const lx = lbl.lx * sx;
      const ly = STAGE_Y + lbl.ly * sy;

      ctx.strokeStyle = lbl.isFocused ? 'rgba(56, 189, 248, 0.96)' : 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = lbl.isFocused ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ex, ly);
      ctx.lineTo(lx, ly);
      ctx.stroke();

      ctx.fillStyle = lbl.isFocused ? '#38bdf8' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(ax, ay, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      const padX = 14;
      const pillH = 30;
      const tw = ctx.measureText(lbl.text).width;
      const pillW = tw + padX * 2;
      const pillX = lbl.alignRight ? lx - pillW : lx;
      const pillY = ly - pillH / 2;

      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 15);
      ctx.fillStyle = lbl.isSelected
        ? 'rgba(15, 23, 42, 0.96)'
        : lbl.isFocused
        ? 'rgba(14, 165, 233, 0.28)'
        : 'rgba(7, 11, 20, 0.9)';
      ctx.fill();
      ctx.strokeStyle = lbl.isSelected
        ? '#fde047'
        : lbl.isFocused
        ? '#38bdf8'
        : 'rgba(148, 163, 184, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl.text, pillX + padX, ly + 0.5);
    }
    ctx.restore();
  }

  // Pathway Legend Strip inside 3D stage (bottom-left)
  if (Array.isArray(pathwayLegend) && pathwayLegend.length > 0) {
    const visibleLegend = pathwayLegend.slice(0, 6);
    ctx.save();
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    const boxW = Math.min(stage3dW - 56, 620);
    const lineH = 26;
    const boxH = 24 + visibleLegend.length * lineH;
    const boxX = 28;
    const boxY = STAGE_Y + stage3dH - boxH - 24;

    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 12);
    ctx.fillStyle = 'rgba(7, 11, 20, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    visibleLegend.forEach((pw, idx) => {
      const cy = boxY + 24 + idx * lineH;
      ctx.fillStyle = pw.color || '#38bdf8';
      ctx.beginPath();
      ctx.arc(boxX + 18, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const label = pw.badge ? `${pw.name} (${pw.badge})` : pw.name;
      ctx.fillText(label, boxX + 34, cy, boxW - 48);
    });
    ctx.restore();
  }

  // Split MRI Panel (Right side)
  if (hasMriPanel) {
    const mriX = stage3dW;
    const mriW = W - stage3dW;
    ctx.fillStyle = '#050811';
    ctx.fillRect(mriX, STAGE_Y, mriW, STAGE_H);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mriX, STAGE_Y);
    ctx.lineTo(mriX, STAGE_Y + STAGE_H);
    ctx.stroke();

    const modLabel =
      mriMeta?.modality === 'postmortem'
        ? mriMeta?.plane === 'axial'
          ? 'Post-Mortem (IA)'
          : 'Post-Mortem (Py)'
        : mriMeta?.modality === 't2'
          ? 'RM T2'
          : 'RM T1';
    const planeLabel =
      mriMeta?.plane === 'coronal' ? 'Coronal' : mriMeta?.plane === 'sagittal' ? 'Sagital' : 'Axial';
    const axisChar = mriMeta?.plane === 'coronal' ? 'Y' : mriMeta?.plane === 'sagittal' ? 'X' : 'Z';
    const mm = Number(mriMeta?.sliceMm || 0);
    const sign = mm > 0 ? '+' : '';

    ctx.fillStyle = '#7dd3fc';
    ctx.font = '700 20px "Space Grotesk", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${modLabel} · ${planeLabel} · ${axisChar} = ${sign}${mm} mm`, mriX + 28, STAGE_Y + 34);

    const pad = 54;
    const availW = mriW - pad * 2;
    const availH = STAGE_H - 150;
    const aspect = mriCanvas.width / mriCanvas.height;
    let drawW = availW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }
    const imgX = mriX + (mriW - drawW) / 2;
    const imgY = STAGE_Y + 70 + (availH - drawH) / 2;
    ctx.drawImage(mriCanvas, imgX, imgY, drawW, drawH);

    // Radiological orientation markers
    const markers =
      mriMeta?.plane === 'sagittal'
        ? { top: 'S', bottom: 'I', left: 'A', right: 'P' }
        : mriMeta?.plane === 'coronal'
        ? { top: 'S', bottom: 'I', left: 'D', right: 'E' }
        : { top: 'A', bottom: 'P', left: 'D', right: 'E' };

    ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(markers.top, imgX + drawW / 2, imgY - 18);
    ctx.fillText(markers.bottom, imgX + drawW / 2, imgY + drawH + 20);
    ctx.fillText(markers.left, imgX - 20, imgY + drawH / 2);
    ctx.fillText(markers.right, imgX + drawW + 20, imgY + drawH / 2);

    ctx.fillStyle = '#fde68a';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      'Atlas anatômico normal (MNI152) — nenhuma imagem fecha diagnóstico',
      mriX + mriW / 2,
      STAGE_Y + STAGE_H - 26,
      mriW - 40
    );
  }

  // Footer with official authorship & legal notice
  const footerY = H - FOOTER_H;
  ctx.fillStyle = '#0b111e';
  ctx.fillRect(0, footerY, W, FOOTER_H);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, footerY);
  ctx.lineTo(W, footerY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    '© 2026 Ian Dilan Soares do Rosário. Todos os direitos reservados. · Orientação: Prof. MSc. Thiago Rodrigues',
    36,
    footerY + 28
  );
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    'Espaço MNI152 ICBM 2009c · Finalidade exclusivamente educacional (Lei nº 9.610/1998) · ianrosariodilan@gmail.com',
    36,
    footerY + 56
  );

  const filename = `neuropsiq-3d-${slugifyFilename(subtitle || title)}-2k.png`;
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  return { ok: true, filename, width: W, height: H, dataUrl };
}
