# NeuroPsiq 3D

**Atlas Neuroanatômico 3D Interativo, RM MNI152 (0,5 mm) e Circuitos Clínicos DSM-5-TR**

O **NeuroPsiq 3D** é uma aplicação web interativa em Three.js / WebGL dedicada ao ensino e estudo integrado de neuroanatomia estereotáxica, neuroimagem estrutural (RM T1/T2 MNI152 0,5 mm) e neurobiologia dos transtornos mentais segundo o **DSM-5-TR**.

## Arquitetura & Módulos Principais

- **Alinhamento Estereotáxico Unificado (MNI152 ICBM 2009c Nonlinear Asymmetric):** todas as malhas 3D, fatias de RM T1 / T2 (0,5 mm) e tractografia de substância branca compartilham a mesma grade milimétrica RAS (`-Math.PI / 2` no eixo X do grupo raiz no Three.js).
- **Renderização "Córtex em Vidro" (Glass Cortex):** casca cortical com shader Fresnel (`transparent: true`, `depthWrite: false`, `renderOrder = 1`), núcleos internos opacos (`MeshStandardMaterial`, `renderOrder = 0`, mapeamento ACES) e planos de corte aplicáveis exclusivamente à casca cortical (exceto quando o corte sincronizado com RM está ativo).
- **Três Modos Integrados na Barra Superior:**
  1. **Bases Neuroanatômicas (5 Eixos):** exploração estrutural progressiva em 5 eixos (CPF & Giros Frontotemporais; Sistema Límbico & Circuito de Papez; Núcleos da Base & Alças CSTC; Tronco Monoaminérgico & Eixo HPA; Conectividade HCP1065 DTI-RGB & Marcos Ventriculares), com prática seccional e flashcards em fatias axiais RM T1 MNI152.
  2. **Capítulos Clínicos DSM-5-TR (8 Capítulos / 11 Submódulos):** circuitos cortico-estriado-tálamo-corticais e corticolímbicos para TAG, TOC, TDM, TAB, TUS (com comparador de 6 substâncias), Esquizofrenia, Catatonia (com nota diferencial **Catatonia vs. Delirium**), TOD/TEI, Transtorno de Conduta, TP Borderline e Demais TP (Clusters A, B e C), incluindo **Simulador de Psicofármacos** inline e **Avaliações DSM-5-TR & Circuitos**.
  3. **Vídeos 3D Interativos:** episódios narrados sincronizados ao motor 3D com pausa livre para inspeção de núcleos e tratos.
- **Estudo Ativo ("Sem Spoiler"):** oculta rótulos 3D, tooltips, busca rápida, legendas (`••••••••`), dicas 2D na RM, simulador farmacológico e notas diferenciais durante a autoavaliação, com persistência sincronizada não-destrutiva no Firebase (`{ merge: true }`).

## Fontes de Dados Abertas e Licenças

Todos os dados anatômicos e de neuroimagem embarcam exclusivamente fontes científicas de licença aberta:

| Fonte / Atlas | Referência | Licença |
| :--- | :--- | :--- |
| **CerebrA** | Manera, A. L. et al. (2020), *Scientific Data* | **CC0 1.0** (Domínio Público) |
| **CIT168 Reinforcement Learning Atlas v1.1.0** | Pauli, W. M., Nili, A. N., & Tyszka, J. M. (2018), *Scientific Data* | **CC BY 4.0** |
| **MNI-ICBM152 2009b/c Nonlinear Templates** | Fonov, V. et al. (2009/2011), *NeuroImage* (T1w/T2w 0,5 mm & 1,0 mm) | **Domínio Público / Open Academic Template** |
| **Harvard Ascending Arousal Network (AAN) v2.0** | Edlow, B. L. et al. (2012/2024) | **CC0 1.0** |
| **HCP1065 Population-Averaged Tractography** | Yeh, F.-C. et al. (2018), *NeuroImage* | **Open Data** |

## Desenvolvimento Local & Build

Pré-requisitos: Node.js 18+ (em Windows PowerShell 5.1, utilize `npm.cmd`).

```powershell
cd web
npm.cmd install
npm.cmd run dev
```

Para gerar o bundle de produção (compatível com GitHub Pages via `base: './'` e `import.meta.env.BASE_URL`, com decodificador Draco local em `web/public/draco/`):

```powershell
cd web
npm.cmd run build
npm.cmd run preview
```

### Variáveis de Ambiente (Opcional — Firebase Auth / Firestore)

Crie `web/.env` com as chaves públicas do projeto Firebase (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`). Sem `web/.env`, o modo de demonstração local fica disponível com usuário `demo` e senha `neuropsiq2026`.

## Autoria, Direitos Autorais e Licenciamento Institucional

- **© 2026 Ian Dilan Soares do Rosário.** Todos os direitos reservados.
- **Orientação acadêmica:** Prof. MSc. Thiago Rodrigues.
- **Proteção legal:** programa de computador e obra intelectual protegidos pela **Lei nº 9.610/1998** (Lei de Direitos Autorais) e pela **Lei nº 9.609/1998** (Lei do Software).
- **Licenciamento institucional e contato:** `ianrosariodilan@gmail.com`.
- Consulte o arquivo [LICENSE](LICENSE) e a página pública de Termos de Uso ([web/public/termos.html](web/public/termos.html)).
