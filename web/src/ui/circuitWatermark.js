/**
 * Moldura vetorial de trilhas de circuito (45°) em neon azul sutil para telas
 * sem renderização 3D (Login, Carregamento, Questões, Prática Seccional e Termos).
 *
 * O grupo `<g class="circuit-logo-slot" data-logo-slot="filled">` na base central
 * permanece preenchido por trilhas simétricas contínuas até a inserção da logo futura.
 */

export function renderCircuitWatermarkHtml({ variant = 'full' } = {}) {
  return `
    <div class="circuit-watermark-layer circuit-variant-${variant}" aria-hidden="true">
      <svg
        class="circuit-watermark-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="cw-vignette" cx="50%" cy="50%" r="54%">
            <stop offset="0%" stop-color="#070b14" stop-opacity="0.96" />
            <stop offset="68%" stop-color="#070b14" stop-opacity="0.35" />
            <stop offset="100%" stop-color="#070b14" stop-opacity="0" />
          </radialGradient>
          <filter id="cw-neon-glow" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="1.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <!-- Trilhas periféricas (45° PCB / rede neural) -->
        <g class="circuit-traces" filter="url(#cw-neon-glow)">
          <!-- CANTO SUPERIOR ESQUERDO -->
          <path d="M 0 38 L 96 38 L 132 74 L 248 74" />
          <path d="M 0 54 L 88 54 L 124 90 L 234 90" />
          <path d="M 0 70 L 80 70 L 116 106 L 218 106" />
          <path d="M 52 0 L 52 24 L 82 54" />
          <path d="M 142 0 L 142 36 L 172 66 L 172 126" />
          <path d="M 160 0 L 160 28 L 190 58 L 280 58" />
          <path d="M 0 132 L 46 132 L 82 168 L 82 280" />
          <path d="M 0 148 L 38 148 L 70 180 L 70 296" />
          <path d="M 0 198 L 34 198 L 58 222 L 58 340 L 24 374" />

          <!-- BORDA SUPERIOR CENTRAL -->
          <path d="M 330 0 L 330 34 L 360 64 L 420 64" />
          <path d="M 348 0 L 348 26 L 374 52 L 444 52" />
          <path d="M 480 0 L 480 42 L 516 78 L 592 78" />
          <path d="M 650 0 L 650 28 L 678 56 L 762 56 L 790 28 L 790 0" />
          <path d="M 702 0 L 702 36 L 738 36 L 738 0" />
          <path d="M 848 0 L 848 42 L 812 78 L 748 78" />
          <path d="M 960 0 L 960 26 L 934 52 L 872 52" />
          <path d="M 978 0 L 978 34 L 948 64 L 892 64" />

          <!-- CANTO SUPERIOR DIREITO -->
          <path d="M 1440 38 L 1344 38 L 1308 74 L 1192 74" />
          <path d="M 1440 54 L 1352 54 L 1316 90 L 1206 90" />
          <path d="M 1440 70 L 1360 70 L 1324 106 L 1222 106" />
          <path d="M 1298 0 L 1298 36 L 1268 66 L 1268 126" />
          <path d="M 1280 0 L 1280 28 L 1250 58 L 1160 58" />
          <path d="M 1440 132 L 1394 132 L 1358 168 L 1358 280" />
          <path d="M 1440 148 L 1402 148 L 1370 180 L 1370 296" />
          <path d="M 1440 198 L 1406 198 L 1382 222 L 1382 340 L 1416 374" />

          <!-- LATERAL ESQUERDA (MEIO E INFERIOR) -->
          <path d="M 0 318 L 32 318 L 62 348 L 62 478 L 28 512 L 28 588" />
          <path d="M 0 334 L 24 334 L 48 358 L 48 470 L 14 504 L 14 606" />
          <path d="M 0 432 L 34 432 L 88 486 L 88 564" />
          <path d="M 0 548 L 42 548 L 76 582 L 76 690" />
          <path d="M 0 564 L 34 564 L 62 592 L 62 708" />
          <path d="M 0 648 L 48 648 L 92 692 L 92 780 L 58 814" />
          <path d="M 0 742 L 42 742 L 76 776 L 76 838 L 114 876 L 268 876" />
          <path d="M 0 758 L 34 758 L 62 786 L 62 846 L 102 886 L 254 886" />

          <!-- LATERAL DIREITA (MEIO E INFERIOR) -->
          <path d="M 1440 318 L 1408 318 L 1378 348 L 1378 478 L 1412 512 L 1412 588" />
          <path d="M 1440 334 L 1416 334 L 1392 358 L 1392 470 L 1426 504 L 1426 606" />
          <path d="M 1440 432 L 1406 432 L 1352 486 L 1352 564" />
          <path d="M 1440 548 L 1398 548 L 1364 582 L 1364 690" />
          <path d="M 1440 564 L 1406 564 L 1378 592 L 1378 708" />
          <path d="M 1440 648 L 1392 648 L 1348 692 L 1348 780 L 1382 814" />
          <path d="M 1440 742 L 1398 742 L 1364 776 L 1364 838 L 1326 876 L 1172 876" />
          <path d="M 1440 758 L 1406 758 L 1378 786 L 1378 846 L 1338 886 L 1186 886" />

          <!-- CONVERGÊNCIAS INFERIORES ESQUERDA & DIREITA -->
          <path d="M 0 826 L 44 826 L 86 868 L 410 868" />
          <path d="M 0 842 L 36 842 L 72 878 L 392 878" />
          <path d="M 1440 826 L 1396 826 L 1354 868 L 1030 868" />
          <path d="M 1440 842 L 1404 842 L 1368 878 L 1048 878" />
          <path d="M 184 900 L 184 852 L 222 814 L 318 814" />
          <path d="M 202 900 L 202 860 L 234 828 L 336 828" />
          <path d="M 1256 900 L 1256 852 L 1218 814 L 1122 814" />
          <path d="M 1238 900 L 1238 860 L 1206 828 L 1104 828" />

          <!-- SLOT MODULAR INFERIOR (PREENCHIDO CONTINUAMENTE PARA FUTURA LOGO) -->
          <g class="circuit-logo-slot" data-logo-slot="filled">
            <path d="M 410 868 L 456 868 L 478 846 L 604 846 L 626 868 L 814 868 L 836 846 L 962 846 L 984 868 L 1030 868" />
            <path d="M 392 878 L 448 878 L 474 854 L 586 854 L 610 878 L 830 878 L 854 854 L 966 854 L 992 878 L 1048 878" />
            <path d="M 508 900 L 508 874 L 534 848 L 598 848" />
            <path d="M 932 900 L 932 874 L 906 848 L 842 848" />
            <path d="M 642 846 L 672 820 L 768 820 L 798 846" />
            <path d="M 684 868 L 702 850 L 738 850 L 756 868" />
            <path d="M 720 820 L 720 796" />
            <path d="M 720 878 L 720 900" />
          </g>
        </g>

        <!-- Nós & Pads Circulares (Vazados e Preenchidos) -->
        <g class="circuit-nodes">
          <!-- Superior Esquerdo -->
          <circle class="node-hollow" cx="248" cy="74" r="3.6" />
          <circle class="node-solid" cx="234" cy="90" r="3.2" />
          <circle class="node-hollow" cx="218" cy="106" r="3.6" />
          <circle class="node-solid" cx="172" cy="126" r="3.2" />
          <circle class="node-hollow" cx="280" cy="58" r="3.4" />
          <circle class="node-solid" cx="82" cy="280" r="3.2" />
          <circle class="node-hollow" cx="70" cy="296" r="3.4" />
          <circle class="node-solid" cx="24" cy="374" r="3.2" />

          <!-- Superior Centro -->
          <circle class="node-hollow" cx="420" cy="64" r="3.4" />
          <circle class="node-solid" cx="444" cy="52" r="3.2" />
          <circle class="node-hollow" cx="592" cy="78" r="3.6" />
          <circle class="node-solid" cx="678" cy="56" r="3.2" />
          <circle class="node-solid" cx="762" cy="56" r="3.2" />
          <circle class="node-hollow" cx="748" cy="78" r="3.6" />
          <circle class="node-solid" cx="872" cy="52" r="3.2" />
          <circle class="node-hollow" cx="892" cy="64" r="3.4" />

          <!-- Superior Direito -->
          <circle class="node-hollow" cx="1192" cy="74" r="3.6" />
          <circle class="node-solid" cx="1206" cy="90" r="3.2" />
          <circle class="node-hollow" cx="1222" cy="106" r="3.6" />
          <circle class="node-solid" cx="1268" cy="126" r="3.2" />
          <circle class="node-hollow" cx="1160" cy="58" r="3.4" />
          <circle class="node-solid" cx="1358" cy="280" r="3.2" />
          <circle class="node-hollow" cx="1370" cy="296" r="3.4" />
          <circle class="node-solid" cx="1416" cy="374" r="3.2" />

          <!-- Laterais -->
          <circle class="node-hollow" cx="28" cy="588" r="3.2" />
          <circle class="node-solid" cx="14" cy="606" r="3" />
          <circle class="node-hollow" cx="88" cy="564" r="3.6" />
          <circle class="node-solid" cx="76" cy="690" r="3.2" />
          <circle class="node-hollow" cx="62" cy="708" r="3.2" />
          <circle class="node-solid" cx="58" cy="814" r="3.2" />

          <circle class="node-hollow" cx="1412" cy="588" r="3.2" />
          <circle class="node-solid" cx="1426" cy="606" r="3" />
          <circle class="node-hollow" cx="1352" cy="564" r="3.6" />
          <circle class="node-solid" cx="1364" cy="690" r="3.2" />
          <circle class="node-hollow" cx="1378" cy="708" r="3.2" />
          <circle class="node-solid" cx="1382" cy="814" r="3.2" />

          <!-- Inferior & Slot Central Preenchido -->
          <circle class="node-hollow" cx="268" cy="876" r="3.4" />
          <circle class="node-solid" cx="254" cy="886" r="3" />
          <circle class="node-hollow" cx="318" cy="814" r="3.4" />
          <circle class="node-solid" cx="336" cy="828" r="3.2" />
          <circle class="node-hollow" cx="1172" cy="876" r="3.4" />
          <circle class="node-solid" cx="1186" cy="886" r="3" />
          <circle class="node-hollow" cx="1122" cy="814" r="3.4" />
          <circle class="node-solid" cx="1104" cy="828" r="3.2" />

          <g class="circuit-logo-slot-nodes" data-logo-slot="filled">
            <circle class="node-hollow" cx="410" cy="868" r="3.4" />
            <circle class="node-solid" cx="478" cy="846" r="3.2" />
            <circle class="node-hollow" cx="598" cy="848" r="3.4" />
            <circle class="node-solid" cx="672" cy="820" r="3.2" />
            <circle class="node-hollow" cx="720" cy="796" r="4" />
            <circle class="node-solid" cx="720" cy="850" r="3.2" />
            <circle class="node-solid" cx="768" cy="820" r="3.2" />
            <circle class="node-hollow" cx="842" cy="848" r="3.4" />
            <circle class="node-solid" cx="962" cy="846" r="3.2" />
            <circle class="node-hollow" cx="1030" cy="868" r="3.4" />
          </g>
        </g>

        <!-- Vinheta central para manter leitura limpa atrás dos cards -->
        <rect x="0" y="0" width="1440" height="900" fill="url(#cw-vignette)" />
      </svg>
    </div>
  `;
}
