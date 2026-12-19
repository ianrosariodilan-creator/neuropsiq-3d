import { resolvePathwayFocusedKnowledge } from './pathwayKnowledge.js';

export const PATHWAY_TYPE_LABELS = {
  dopamine: 'Via Dopaminérgica',
  serotonin: 'Via Serotoninérgica',
  noradrenaline: 'Via Noradrenérgica',
  glutamate_excitatory: 'Via Glutamatérgica (Excitatória)',
  gaba_inhibitory: 'Via GABAérgica / Controle Inibitório',
  hpa_endocrine: 'Eixo Neuroendócrino (HHA / Prolactina)',
};

export const ACTIVITY_META = {
  hyper: { badge: '↑ Hiperativa', short: '↑ Hiper', cssClass: 'act-hyper' },
  hypo: { badge: '↓ Hipoativa', short: '↓ Hipo', cssClass: 'act-hypo' },
  normal: { badge: '• Basal', short: '• Basal', cssClass: 'act-normal' },
};

export const STRUCTURE_KNOWLEDGE = {
  dlpfc: {
    system: 'Córtex Pré-Frontal Executivo',
    summary:
      'Regula funções executivas, memória de trabalho, flexibilidade cognitiva e controle atencional top-down sobre circuitos límbicos e estriatais.',
    clinical:
      'Hipoatividade no DLPFC associa-se a ruminação, prejuízo cognitivo na depressão maior, sintomas negativos/cognitivos da esquizofrenia e perda de controle inibitório na adicção.',
  },
  vmpfc: {
    system: 'Córtex Pré-Frontal Ventromedial (vmPFC)',
    summary:
      'Território pré-frontal medial e ventral associado à integração visceroemocional, avaliação de valor subjetivo, extinção do medo, tomada de decisão afetiva e regulação comportamental via freio top-down sobre a amígdala.',
    clinical:
      'Hipofunção do vmPFC compromete o freio frontolímbico no TAG, participa da ruminação/rede de modo padrão (DMN) no TDM e TAB, prejudica a extinção de gatilhos no TUS e explica perda de empatia afetiva e reatividade impulsiva em transtornos disruptivos e da personalidade.',
    methodologicalNote:
      'Na literatura neurofuncional, o termo vmPFC frequentemente engloba áreas orbitofrontais mediais/giro reto, porções pré-frontais ventromediais adjacentes e trechos rostrais/subgenuais do córtex cingulado anterior (ACC). Neste atlas, adotou-se uma parcelização anatômico-funcional: o vmPFC é definido operacionalmente pela região Medial Orbitofrontal do CerebrA (integração emocional, decisão e regulação límbica), enquanto o OFC lateral (Lateral Orbitofrontal) é mantido separado (avaliação de resultados, atualização de expectativas e consequências das escolhas). O ACC permanece como estrutura integralmente independente e inalterada, evitando dupla contagem ou divisões arbitrárias de voxels sem fronteira citoarquitetônica confiável na grade de 1 mm e permitindo estudar suas relações funcionais com o vmPFC de forma clara.',
  },
  ofc: {
    system: 'Córtex Orbitofrontal Lateral (OFC)',
    summary:
      'Região da superfície orbital lateral/anterior voltada à avaliação de resultados (reward vs. non-reward/punição), atualização dinâmica de expectativas (aprendizagem reversa) e processamento das consequências das escolhas.',
    clinical:
      'Hipermetabolismo do OFC dispara a alça direta CSTC no TOC (detecção aberrante de erro e rigidez cognitiva); déficit GABA-A orbitofrontal lateral participa da catatonia; e sua hipofunção ou alteração de conectividade sustenta impulsividade e insensibilidade a mudanças de contingência no TUS, TAB, TC e TP Antissocial.',
  },
  acc: {
    system: 'Córtex Cingulado Anterior',
    summary:
      'Monitora conflito cognitivo, detecção de erros, saliência afetiva e dor emocional, conectando áreas pré-frontais ao sistema límbico (incluindo a porção subgenual / Área 25).',
    clinical:
      'Hiperatividade do CCA rostral/dorsal participa do monitoramento obsessivo no TOC, hipervigilância ansiosa no TAG e desregulação afetiva no TDM, TAB e Borderline.',
  },
  motor_sma: {
    system: 'Córtex Motor e Área Motora Suplementar',
    summary:
      'Planeja, inicia e sequencia atos motores voluntários em alça direta com putâmen, globo pálido e tálamo.',
    clinical:
      'Na catatonia, o bloqueio funcional da alça motora suplementar por déficit GABA-A produz estupor, mutismo, flexibilidade cérea ou agitação motora estereotipada.',
  },
  insula: {
    system: 'Córtex Insular',
    summary:
      'Processa interocepção visceral, consciência corporal, nojo, empatia e leitura autonômica de ameaça ou fissura.',
    clinical:
      'Hiper-reatividade insular amplifica sintomas somáticos no TAG e craving no TUS; hipo-reatividade anterior relaciona-se a traços frios-insensíveis no Transtorno de Conduta.',
  },
  hippocampus: {
    system: 'Sistema Límbico / Memória Contextual',
    summary:
      'Consolida memória episódica e contextualização espaço-temporal de segurança/ameaça, além de exercer retroalimentação negativa sobre o eixo HHA.',
    clinical:
      'Hipercortisolemia crônica reduz neurogênese e BDNF hipocampais no TDM e Borderline; interneurônios parvalbumina hipocampais contribuem para hiperdopaminergia subcortical na esquizofrenia.',
  },
  amygdala: {
    system: 'Sistema Límbico / Detecção de Ameaça',
    summary:
      'Núcleo central para detecção rápida de ameaça, condicionamento de medo, saliência emocional e resposta autonômica/endócrina ao estresse.',
    clinical:
      'Hiper-reatividade amigdaliana por falha de controle pré-frontal caracteriza TAG, TDM, Borderline e agressividade impulsiva (TEI/TOD); hipo-reatividade caracteriza traços frios-insensíveis.',
  },
  thalamus: {
    system: 'Relé Tálamo-Cortical',
    summary:
      'Filtra e retransmite fluxos motores, límbicos e associativos dos núcleos da base de volta ao córtex frontal.',
    clinical:
      'Desinibição talâmica na alça CSTC sustenta pensamentos intrusivos e compulsões no TOC; alterações de filtro tálamo-cortical participam da esquizofrenia e catatonia.',
  },
  caudate: {
    system: 'Estriado Dorsal Associativo',
    summary:
      'Recebe aferências pré-frontais e participa de planejamento cognitivo, troca de regras e consolidação de hábitos.',
    clinical:
      'Nó central da alça da preocupação (TAG) e da hiperatividade da via direta no TOC; bloqueio D2 estriatal dorsal por antipsicóticos típicos causa sintomas extrapiramidais.',
  },
  putamen: {
    system: 'Estriado Dorsal Motor',
    summary:
      'Integra projeções motoras e pré-motoras para execução automática de hábitos e controle postural/motor.',
    clinical:
      'Envolvido na migração do uso voluntário para hábito compulsivo no TUS, na alça motora da catatonia e no parkinsonismo medicamentoso por antagonismo D2 nigroestriatal.',
  },
  accumbens: {
    system: 'Estriado Ventral (Recompensa)',
    summary:
      'Principal alvo da via dopaminérgica mesolímbica (VTA → NAc), codificando saliência motivacional, prazer antecipatório e erro de predição de recompensa.',
    clinical:
      'Hipofunção gera anedonia no TDM; hiperestimulação aguda medeia intoxicação no TUS; hiperatividade dopaminérgica D2 contribui para sintomas positivos na esquizofrenia.',
  },
  gpe: {
    system: 'Globo Pálido Externo (Via Indireta)',
    summary:
      'Estação inibitória GABAérgica da via indireta estriato-pálido-subtalâmica, modulando o freio sobre programas motores e cognitivos.',
    clinical:
      'Hipoatividade funcional da via indireta (estriado → GPe → STN → GPi) reduz o freio inibitório no TOC e altera o tônus motor na catatonia.',
  },
  gpi: {
    system: 'Globo Pálido Interno (Saída dos Núcleos da Base)',
    summary:
      'Principal núcleo de saída inibitória tônica para o tálamo; sua inibição pela via direta libera o tálamo para ativar o córtex.',
    clinical:
      'No TOC, a via direta hiperativa inibe excessivamente o GPi, desinibindo o tálamo; na catatonia, o desbalanço GABAérgico trava a saída pálido-talâmica.',
  },
  vep: {
    system: 'Pálido Ventral (Saída Límbica)',
    summary:
      'Retransmite sinais hedônicos e motivacionais do núcleo accumbens para o tálamo mediodorsal e tronco, convertendo recompensa em ação.',
    clinical:
      'Acopla o déficit mesolímbico na anedonia depressiva e sustenta a busca motivada por drogas no ciclo da adicção.',
  },
  stn: {
    system: 'Núcleo Subtalâmico',
    summary:
      'Único núcleo glutamatérgico intrínseco dos núcleos da base; fornece sinal excitatório rápido de parada (“freio global”) sobre GPi/SNr.',
    clinical:
      'Componente crítico da via indireta hipoativa no TOC e da modulação motora na catatonia; alvo clássico de neuromodulação em TOC refratário grave.',
  },
  snc: {
    system: 'Substância Negra pars compacta (A9)',
    summary:
      'Origem da via dopaminérgica nigroestriatal para caudado e putâmen, modulando iniciação motora e plasticidade de hábitos.',
    clinical:
      'O bloqueio >75–80% dos receptores D2 nos alvos da SNc por antipsicóticos de 1ª geração desencadeia distonia, acatisia, parkinsonismo e discinesia tardia.',
  },
  snr: {
    system: 'Substância Negra pars reticulata',
    summary:
      'Núcleo de saída GABAérgica paralelo ao GPi, controlando tálamo e colículo superior em alças oculomotoras e associativas.',
    clinical:
      'Integra o circuito de saída da alça CSTC no TOC, influenciando a liberação de comportamentos repetitivos.',
  },
  vta: {
    system: 'Área Tegmentar Ventral (A10)',
    summary:
      'Origem das vias dopaminérgicas mesolímbica (para NAc) e mesocortical (para DLPFC/COF), regulando motivação, recompensa e cognição executiva.',
    clinical:
      'Na esquizofrenia, coexistem hiperatividade mesolímbica (delírios/alucinações) e hipoatividade mesocortical (sintomas negativos), moduladas por hipofunção NMDA cortical.',
  },
  exa: {
    system: 'Amígdala Estendida (BNST / SLEA)',
    summary:
      'Integra núcleos da estria terminal e substância inominada, mediando ansiedade sustentada, disforia e resposta ao estresse de abstinência.',
    clinical:
      'Recrutada por CRH e noradrenalina do Locus Coeruleus na fase de abstinência/afeto negativo do TUS, além de hipervigilância no TAG, TEI/TOD e Borderline.',
  },
  hypothalamus: {
    system: 'Controle Autonômico e Neuroendócrino',
    summary:
      'Núcleo paraventricular secreta CRH para o eixo HHA; núcleo arqueado libera dopamina tuberoinfundibular que inibe a secreção de prolactina.',
    clinical:
      'Hiperativação do eixo HHA eleva cortisol no TDM e Borderline; bloqueio D2 na via tuberoinfundibular por antipsicóticos causa hiperprolactinemia e galactorreia.',
  },
  pituitary: {
    system: 'Hipófise (Glândula Pituitária)',
    summary:
      'Adeno-hipófise responde ao CRH secretando ACTH (estresse/cortisol) e aos lactótrofos sob freio dopaminérgico TIDA.',
    clinical:
      'Alvo final da hiperatividade do eixo HHA na depressão melancólica/trauma e sítio da elevação de prolactina induzida por antipsicóticos bloqueadores D2.',
  },
  mammillary: {
    system: 'Corpos Mamilares / Circuito de Papez',
    summary:
      'Núcleos hipotalâmicos posteriores que recebem aferências do hipocampo via fórnix e projetam-se aos núcleos anteriores do tálamo pelo fascículo mamilo-talâmico.',
    clinical:
      'Estação essencial da memória episódica no circuito de Papez; vulneráveis à deficiência de tiamina (síndrome de Wernicke-Korsakoff no transtorno grave por uso de álcool).',
  },
  raphe: {
    system: 'Núcleos da Rafe (Serotonina 5-HT)',
    summary:
      'Principal fonte de projeções serotoninérgicas para córtex pré-frontal, amígdala, hipocampo e estriado, modulando humor, ansiedade e controle de impulsos.',
    clinical:
      'Alvo central de ISRS/IRSN e agonistas parciais 5-HT1A no TDM, TAG, TOC (doses mais altas) e controle da agressividade impulsiva.',
  },
  lc: {
    system: 'Locus Coeruleus (Noradrenalina NA)',
    summary:
      'Principal núcleo noradrenérgico do tronco encefálico, governando alerta, resposta simpática de luta/fuga e saliência ao estresse.',
    clinical:
      'Hiperatividade dispara sintomas autonômicos na ansiedade e abstinência de opioides/álcool (tratável com clonidina/guanfacina/IRSN); hipofunção contribui para fadiga e apatia no TDM.',
  },
  pag: {
    system: 'Substância Cinzenta Periaquedutal',
    summary:
      'Efetor mesencefálico de respostas defensivas primitivas, congelamento, dor e agressividade reativa comandado pela amígdala.',
    clinical:
      'Ativação excessiva do circuito amígdala → PAG explica ataques de pânico, explosões reativas e resposta de ameaça desproporcional no TEI e TOD.',
  },
  lateral_ventricles: {
    system: 'Sistema Ventricular / Marcos Estruturais (Telencéfalo)',
    summary:
      'Cavidades ventriculares bilaterais em formato de C (cornos frontal, temporal e occipital, corpo e átrio) nos hemisférios cerebrais, margeando caudado, tálamo e hipocampo.',
    clinical:
      'O alargamento ex-vacuo dos ventrículos laterais é um dos achados estruturais mais replicados pelo consórcio ENIGMA na esquizofrenia e em transtornos graves do humor.',
  },
  third_ventricle: {
    system: 'Sistema Ventricular / Diencéfalo Mediano',
    summary:
      'Cavidade mediana estreita situada entre os tálamos direito e esquerdo e acima do hipotálamo.',
    clinical:
      'Marco neurorradiológico central em cortes axiais e coronais MNI152; seu alargamento acompanha redução volumétrica diencefálica e periventricular em psicoses crônicas.',
  },
  fourth_ventricle: {
    system: 'Sistema Ventricular / Fossa Posterior e Aqueduto',
    summary:
      'Cavidade romboide entre ponte/bulbo anteriormente e cerebelo posteriormente, contínua rostralmente com o aqueduto cerebral circundado pela PAG.',
    clinical:
      'Relação topográfica direta com núcleos monoaminérgicos do assoalho romboide (como o locus coeruleus) e da substância cinzenta periaquedutal.',
  },
  r2_lobe_frontal: {
    system: 'Macroscopia Cortical — Lobo Frontal',
    summary: 'Maior lobo telencefálico anterior ao sulco central, integrando territórios executivos, pré-motores, motores e límbico-orbitais.',
    clinical: 'Disfunções frontoestriatais e frontolímbicas constituem a espinha dorsal fisiopatológica de transtornos afetivos, ansiosos, psicóticos e do controle de impulsos.',
  },
  r2_gyrus_precentral: {
    system: 'Córtex Motor Primário (Giro Pré-Central)',
    summary: ' Faixa cortical imediatamente anterior ao sulco central responsável pela execução somatotópica voluntária.',
    clinical: 'Integra-se à área motora suplementar e aos núcleos da base nas alterações psicomotoras da catatonia e dos sintomas extrapiramidais.',
  },
  r2_gyrus_postcentral: {
    system: 'Córtex Somatossensorial Primário (Giro Pós-Central)',
    summary: 'Marco parietal anterior imediatamente posterior ao sulco central dedicado à somatossensibilidade discriminativa.',
    clinical: 'Referência anatômica fundamental em RM para delimitação do sulco central e localização do córtex motor/pré-frontal.',
  },
  r2_lobe_temporal: {
    system: 'Macroscopia Cortical — Lobo Temporal',
    summary: 'Lobo inferior ao sulco lateral que abriga córtices auditivos lateralmente e estruturas arquicorticais límbicas (hipocampo e amígdala) medialmente.',
    clinical: 'Alterações frontotemporais destacam-se na esquizofrenia (alucinações auditivas), transtornos do humor e transtornos da personalidade.',
  },
  r2_mesencefalo: {
    system: 'Tronco Encefálico — Mesencéfalo',
    summary: 'Divisão rostral do tronco encefálico contendo pedúnculos cerebrais, aqueduto cerebral, PAG, VTA e substância negra.',
    clinical: 'Berço dos sistemas dopaminérgicos mesolímbico, mesocortical e nigroestriatal e das respostas defensivas periaquedutais.',
  },
  r2_ponte: {
    system: 'Tronco Encefálico — Ponte',
    summary: 'Segmento intermediário do tronco encefálico que abriga o locus coeruleus (noradrenalina) e núcleos da rafe pontinos.',
    clinical: 'Origem das projeções noradrenérgicas ascendentes moduladoras da hipervigilância ansiosa, alerta e abstinência.',
  },
  r2_bulbo: {
    system: 'Tronco Encefálico — Bulbo',
    summary: 'Porção caudal do tronco encefálico responsável por centros autonômicos cardiorrespiratórios vitais e núcleos caudais da rafe.',
    clinical: 'Efetor autonômico final nas crises de pânico, hiperativação simpática e depressão respiratória na intoxicação aguda por opioides/sedativos.',
  },
  r2_cerebelo: {
    system: 'Fossa Posterior — Cerebelo',
    summary: ' Coordena temporização motora, predição sensoriomotora e modulação cognitivo-afetiva via alças cerebelo-tálamo-corticais.',
    clinical: 'Dismetria do pensamento e alterações cerebelares aparecem na esquizofrenia, intoxicação alcoólica aguda e ataxia por toxicidade de lítio.',
  },
  r2_cingulate_full: {
    system: 'Lobo Límbico — Giro do Cíngulo Completo',
    summary: 'Arco cortical medial contornando o corpo caloso desde a região subgenual/anterior até o istmo retrosplenial.',
    clinical: 'Elo cortical contínuo do circuito de Papez, integrando regulação afetiva anterior (ACC) e rede de modo padrão posterior (PCC).',
  },
  r2_parahippocampal: {
    system: 'Lobo Temporal Medial — Giro Para-Hipocampal',
    summary: 'Giro temporal ventromedial que conduz aferências neocorticais multimodais ao córtex entorrinal e à formação hipocampal.',
    clinical: 'Fechamento temporal do anel de Papez; redução cortical para-hipocampal é achado consistente em fases precoces da esquizofrenia.',
  },
  r3_sfg: {
    system: 'Lobo Frontal — Giro Frontal Superior (SFG)',
    summary: 'Ocupa o terço superior e medial da convexidade frontal, participando de monitoramento executivo e autorreferencial.',
    clinical: 'Integra redes frontoparietais e pré-frontais dorsomediais alteradas na apatia, depressão e sintomas negativos.',
  },
  r3_mfg: {
    system: 'Lobo Frontal — Giro Frontal Médio (MFG / DLPFC)',
    summary: 'Corresponde ao território anatômico principal do córtex pré-frontal dorsolateral (áreas 9 e 46 de Brodmann).',
    clinical: 'Hipofunção do MFG/DLPFC sustenta disfunção executiva, déficit de memória de trabalho e perda de regulação cognitiva top-down.',
  },
  r3_ifg: {
    system: 'Lobo Frontal — Giro Frontal Inferior (IFG / VLPFC)',
    summary: 'Subdividido nas partes opercular, triangular e orbital; governa controle inibitório motor/cognitivo (freio inferior direito) e linguagem expressiva (Broca à esquerda).',
    clinical: 'Hipofunção do IFG/VLPFC associa-se a impulsividade motora e afetiva no TAB, TDAH, transtornos disruptivos e TP Borderline.',
  },
  r3_ofc_gyri: {
    system: 'Face Basal Frontal — Giros Orbitais',
    summary: 'Conjunto de giros na superfície orbitária frontal em contato íntimo com o sistema límbico via fascículo uncinado.',
    clinical: ' Essencial para avaliação de contingências recompensa/punição; hiperativo na alça CSTC do TOC e hipofuncional na desinibição comportamental.',
  },
  r3_stg: {
    system: 'Lobo Temporal — Giro Temporal Superior (STG)',
    summary: 'Giro temporal lateral imediatamente abaixo da fissura silviana, englobando córtex auditivo associativo e área de Wernicke.',
    clinical: 'Redução volumétrica e hiperativação aberrante do STG esquerdo correlacionam-se fortemente com alucinações auditivas verbais na esquizofrenia.',
  },
  r3_heschl: {
    system: 'Córtex Auditivo Primário — Giro Transverso de Heschl (TTG)',
    summary: 'Oculto no plano supratemporal dentro do sulco lateral (áreas 41/42), constitui a entrada cortical auditiva primária (A1).',
    clinical: 'Ativação endógena do giro de Heschl na ausência de estímulo acústico externo é documentada em fMRI durante alucinações auditivas.',
  },
  r3_mtg: {
    system: 'Lobo Temporal — Giro Temporal Médio (MTG)',
    summary: 'Participa do processamento semântico, integração multimodal da linguagem e cognição social.',
    clinical: 'Alterações de conectividade no MTG contribuem para desorganização formal do pensamento e atribuição aberrante de significado.',
  },
  r3_itg_fusiform: {
    system: 'Lobo Temporal Ventral — Giros Temporal Inferior e Fusiforme',
    summary: 'Via ventral de reconhecimento visual complexo e percepção de expressões faciais emocionais.',
    clinical: 'Processamento alterado de faces emocionais em giros fusiforme/amígdala ocorre na esquizofrenia, fobia social e TP Borderline.',
  },
  r3_flv: {
    system: 'Sistema Ventricular — Corno Frontal do Ventrículo Lateral (FLV)',
    summary: 'Porção anterior ao forame interventricular, delimitada lateralmente pela cabeça do núcleo caudado e medialmente pelo septo pelúcido/joelho caloso.',
    clinical: 'Marco clássico em cortes axiais de RM; exibe alargamento ex-vacuo na ventriculomegalia associada à esquizofrenia.',
  },
  r3_lv_body: {
    system: 'Sistema Ventricular — Corpo do Ventrículo Lateral',
    summary: 'Segmento central parietal do ventrículo lateral situado acima do tálamo e do corpo do núcleo caudado.',
    clinical: 'Referência seccional constante nos estudos morfométricos ENIGMA em psicoses e transtornos afetivos crônicos.',
  },
  r3_olv_atrium: {
    system: 'Sistema Ventricular — Átrio e Corno Occipital (OLV)',
    summary: 'Confluência posterior (trígono ventricular) entre corpo, corno temporal e prolongamento occipital.',
    clinical: 'Exibe assimetria fisiológica frequente e dilatação proporcional nos quadros de redução parenquimatosa difusa.',
  },
  r3_tlv: {
    system: 'Sistema Ventricular — Corno Temporal do Ventrículo Lateral (TLV)',
    summary: 'Prolongamento ventrolateral no lobo temporal cujo assoalho/parede medial é formado diretamente pelo hipocampo e parede superior pela amígdala/cauda do caudado.',
    clinical: 'O alargamento do corno temporal é marcador neurorradiológico sensível de redução volumétrica hipocampal e amigdaliana.',
  },
  r4_ifg_orbitalis: {
    system: 'Córtex Pré-Frontal Ventrolateral — IFG Parte Orbital (IFGOr)',
    summary: 'Transição fronto-orbital lateral que integra inibição comportamental contextual e regulação cognitiva de respostas emocionais.',
    clinical: 'Nó crítico na regulação da impulsividade afetiva, reavaliação emocional e controle de agressividade reativa.',
  },
  r4_temporal_pole: {
    system: 'Região Paralímbica — Polo Temporal (TmP)',
    summary: 'Extremidade anterior do lobo temporal conectada diretamente ao OFC/vmPFC pelo fascículo uncinado e à amígdala.',
    clinical: 'Integra memórias autobiográficas a conceitos sociais e afetivos; envolvido na instabilidade interpessoal e desinibição frontotemporal.',
  },
  r4_entorhinal: {
    system: 'Lobo Temporal Medial — Córtex Entorrinal (Ent)',
    summary: 'Principal porta de entrada e saída sináptica (via perfurante) entre o neocórtex associativo e o hipocampo.',
    clinical: 'Alterações citoarquitetônicas entorrinais comprometem contextualização mnêmica em psicoses, estresse traumático e declínio neurocognitivo.',
  },
  r4_parahippocampal_gyrus: {
    system: 'Lobo Temporal Medial — Giro Para-Hipocampal',
    summary: 'Envolve medialmente a formação hipocampal, processando cenas espaciais e contexto ambiental de segurança vs. ameaça.',
    clinical: 'Falha na contextualização hipocampo-parahipocampal favorece generalização do medo na ansiedade e reatividade ao trauma.',
  },
  r5_cc_genu: {
    system: 'Comissura Inter-Hemisférica — Joelho do Corpo Caloso (gcc)',
    summary: 'Curvatura anterior do corpo caloso cujas fibras (fórceps menor) interconectam os córtices pré-frontais e cingulados anteriores bilaterais.',
    clinical: 'Marco anatômico imediato do giro do cíngulo anterior (ACC) e subgenual; redução de anisotropia fracionada (FA) é descrita no TAB, TDM e TPB.',
  },
  r5_pcc_precuneus: {
    system: 'Rede de Modo Padrão (DMN) — Cíngulo Posterior e Pré-Cúneo',
    summary: 'Hub metabólico posterior central da Default Mode Network (DMN), mediando pensamento autorreferencial e memória autobiográfica.',
    clinical: 'Hiperconectividade e falha de desativação da DMN sustentam ruminação depressiva no TDM e difusão de identidade no TP Borderline.',
  },
  hcp_cc_genu: {
    system: 'Tractografia HCP1065 — Fórceps Menor / Joelho do Corpo Caloso',
    summary: 'Feixe comissural inter-hemisférico (predomínio vermelho L-R em DTI-RGB) conectando os córtices pré-frontais mediais e orbitofrontais.',
    clinical: 'Redução de integridade microestrutural documentada em transtorno bipolar, depressão maior, esquizofrenia e TP Borderline.',
  },
  hcp_cingulum: {
    system: 'Tractografia HCP1065 — Feixe do Cíngulo',
    summary: 'Principal feixe associativo longitudinal límbico (predomínio verde A-P em DTI-RGB) unindo ACC/vmPFC ao PCC e ao giro para-hipocampal/hipocampo.',
    clinical: 'Espinha dorsal de substância branca do circuito de Papez e da DMN; alterações de FA associam-se a desregulação afetiva, TOC e depressão.',
  },
  hcp_uf: {
    system: 'Tractografia HCP1065 — Fascículo Uncinado',
    summary: 'Feixe associativo em gancho conectando diretamente vmPFC/OFC ao polo temporal e à amígdala.',
    clinical: 'Via estrutural crítica do freio pré-frontal sobre a amígdala; FA reduzida é replicada em TAG, TP Borderline, TEI e psicopatia/TP Antissocial.',
  },
  hcp_atr: {
    system: 'Tractografia HCP1065 — Radiação Talâmica Anterior',
    summary: 'Feixe de projeção (braço anterior da cápsula interna, azul/verde em DTI-RGB) interligando núcleos talâmicos mediodorsal/anterior ao córtex pré-frontal.',
    clinical: 'Componente essencial das alças CSTC e tálamo-pré-frontais implicadas no TOC, esquizofrenia, catatonia e transtorno bipolar.',
  },
  hcp_fornix: {
    system: 'Tractografia HCP1065 — Fórnix',
    summary: 'Feixe arqueado de saída da formação hipocampal em direção aos corpos mamilares, hipotálamo e núcleo accumbens/septo.',
    clinical: 'Conector central entre memória contextual hipocampal, circuito de Papez e retroalimentação negativa sobre o eixo neuroendócrino HHA.',
  },
  cortex_glass: {
    system: 'Referência Anatômica Cortical',
    summary: 'Envelope pial externo em vidro translúcido (CerebrA MNI152 2009c) para localização espacial.',
    clinical: 'Use o slider de opacidade e os planos de corte para expor núcleos subcorticais profundos.',
  },
  brainstem_ref: {
    system: 'Referência Anatômica do Tronco',
    summary: 'Contorno translúcido de mesencéfalo, ponte e bulbo situando VTA, SNc/SNr, Rafe, LC e PAG.',
    clinical: 'Permite visualizar os núcleos monoaminérgicos profundos em sua topografia real.',
  },
};

export const SUBMODULE_KNOWLEDGE = {
  tag: {
    pathophysiology:
      'No Transtorno de Ansiedade Generalizada (TAG), há falha do freio inibitório ventromedial (COF/CPFvm) sobre a amígdala (com extensão funcional à amígdala estendida/BNST detalhada nos eixos neuroanatômicos) e hiperativação da alça CSTC da preocupação (DLPFC → Caudado → Tálamo → DLPFC), somada à sensibilização noradrenérgica (LC), ativação do eixo HPA e modulação serotoninérgica alterada (Rafe).',
    clinical:
      'Primeira linha farmacológica: ISRS e IRSN (modulam Rafe/5-HT e LC/NA restaurando o tônus pré-frontal), além de pregabalina (canais de cálcio pré-sinápticos α2δ reduzindo glutamato límbico) e buspirona (5-HT1A).',
  },
  toc: {
    pathophysiology:
      'O TOC decorre de desequilíbrio nas alças córtico-estriato-tálamo-corticais (CSTC): hiperatividade da via direta excitatória (COF/CCA → Caudado → inibição do GPi → desinibição do Tálamo → COF) sem contraposição suficiente da via indireta inibitória (Caudado → GPe → STN → GPi).',
    clinical:
      'Tratamento farmacológico exige ISRS em doses plenas/altas (ou clomipramina) por 8–12 semanas para dessensibilizar alças orbitofronto-estriatais; antipsicóticos atípicos em baixa dose podem potencializar casos refratários.',
  },
  tdm: {
    pathophysiology:
      'O Transtorno Depressivo Maior envolve hipofunção monoaminérgica (serotonina da Rafe e noradrenalina do LC), redução da via mesolímbica de recompensa (VTA → NAc → Pálido Ventral, explicando anedonia), hiperatividade amigdaliana/subgenual (Área 25) e hiperativação do eixo HHA (Hipotálamo → Hipófise → Cortisol, reduzindo BDNF no hipocampo).',
    clinical:
      'ISRS, IRSN, bupropiona (dopamina/noradrenalina para anedonia/fadiga), mirtazapina e vortioxetina restauram a neuroplasticidade sináptica; cetamina/escetamina atuam rapidamente na via glutamatérgica (NMDA/AMPA/BDNF).',
  },
  tab: {
    pathophysiology:
      'No Transtorno Afetivo Bipolar (TAB), coexiste desconexão frontolímbica (CPFvm/CCA ↔ Amígdala) com oscilações fásicas na sinalização dopaminérgica e energética (VTA → NAc → Caudado) e ritmos circadianos/hipotalâmicos.',
    clinical:
      'Estabilizadores do humor (lítio, valproato, lamotrigina) e antipsicóticos atípicos (quetiapina, lurasidona, aripiprazol, olanzapina) modulam vias intracelulares (GSK-3β/inositol) e tônus D2/5-HT2A; evitar monoterapia antidepressiva na mania/misto.',
  },
  recompensa_craving: {
    pathophysiology:
      'O ciclo da adicção (TUS) evolui em 3 estágios: (1) Intoxicação por picos rápidos de dopamina mesolímbica (VTA → NAc → VeP); (2) Abstinência/Estresse com recrutamento de noradrenalina (LC) e CRH na amígdala estendida (EXA/Amígdala); (3) Preocupação/Craving com espiral do hábito via VTA/SNc para o estriado dorsal (Caudado/Putâmen), disparo glutamatérgico por gatilhos (Hipocampo/Amígdala/Ínsula/COF → NAc) e perda do freio executivo pré-frontal (↓ CPF → interneurônios GABA).',
    clinical:
      'Abordagens incluem naltrexona (reduz reforço opioide/álcool no NAc), acamprosato (atenua hiperexcitabilidade glutamatérgica pós-abstinência), bupropiona/vareniclina e metadona/buprenorfina em TUS por opioides.',
  },
  esquizofrenia: {
    pathophysiology:
      'Modelo integrativo das 4 vias dopaminérgicas + hipofunção de receptores NMDA em interneurônios corticais/hipocampais: (1) Mesolímbica hiperativa → sintomas positivos; (2) Mesocortical hipoativa → sintomas negativos/cognitivos; (3) Nigroestriatal preservada até bloqueio D2 → SEP; (4) Tuberoinfundibular sob bloqueio D2 → hiperprolactinemia.',
    clinical:
      'Antipsicóticos bloqueiam receptores D2 na via mesolímbica; atípicos (antagonismo 5-HT2A/D2 ou agonismo parcial D2 como aripiprazol) reduzem SEP nigroestriatais e hiperprolactinemia tuberoinfundibular; clozapina é padrão-ouro na esquizofrenia resistente.',
  },
  catatonia: {
    pathophysiology:
      'Na Catatonia, há redução severa da inibição GABA-A orbitofrontal/motora e disfunção do circuito motor frontal-subcortical (SMA/COF/CCA → Putâmen/Caudado → GPi/GPe/STN → Tálamo → SMA), gerando travamento da iniciação motora e alterações autonômicas.',
    clinical:
      'Resposta dramática e diagnóstica aos benzodiazepínicos (lorazepam — moduladores alostéricos positivos GABA-A) e à Eletroconvulsoterapia (ECT) em casos graves ou catatonia maligna; diferenciar imediatamente de Delirium e evitar antipsicóticos típicos de alta potência no quadro agudo pelo risco de Síndrome Neuroléptica Maligna.',
  },
  tei_tod: {
    pathophysiology:
      'No TEI e TOD com agressividade impulsiva/reativa, a falha de controle top-down do COF/CPFvm sobre a amígdala permite disparo exagerado do circuito de ameaça (Amígdala → Hipotálamo → PAG) com baixa modulação serotoninérgica da Rafe.',
    clinical:
      'Psicoterapia cognitivo-comportamental e treino parental são base; ISRS podem reduzir irritabilidade e reatividade impulsiva no TEI ao potencializar o tônus 5-HT pré-frontal.',
  },
  tc: {
    pathophysiology:
      'O Transtorno de Conduta (TC) abrange dois perfis neurocircuitários distintos: (1) subtipo Com Emoções Pró-Sociais Limitadas (LPE / traços callous-unemotional, agressão instrumental), marcado por hipo-reatividade da amígdala e ínsula anterior ao sofrimento/medo alheio e processamento atípico de punição/recompensa (COF/CPFvm ↔ NAc); e (2) subtipo reativo/impulsivo (sem LPE ou comórbido com TEI/TOD), com hiper-reatividade da saída efetora de ameaça (Amígdala → PAG).',
    clinical:
      'Intervenções psicossociais precoces e estruturadas focadas em reforço positivo são centrais; farmacoterapia restringe-se a comorbidades (ex.: TDAH ou agressividade severa refratária).',
  },
  borderline: {
    pathophysiology:
      'No Transtorno da Personalidade Borderline (TPB), o eixo mais replicado combina hiperativação da amígdala (diante de rejeição social) com falha regulatória top-down de DLPFC, ACC e vmPFC/OFC, somada a redução hipocampal, alteração da DMN (mPFC–PCC) e hiperativação do eixo HHA/NR3C1.',
    clinical:
      'Psicoterapias estruturadas (DBT, MBT, TFP, GPM) são a 1ª linha; não há fármaco aprovado especificamente para o núcleo do TPB e recomenda-se evitar polifarmácia e benzodiazepínicos crônicos.',
  },
  outros_tp: {
    pathophysiology:
      'Mecanismos neurofisiológicos compartilhados entre os Transtornos da Personalidade (Clusters A, B e C) envolvem quatro macro-sistemas (frontolímbico, monoaminas 5-HT/NA, recompensa/processamento social e eixo HHA), operando em direções distintas conforme o diagnóstico.',
    clinical:
      'Diferenciar os 9 TPs por núcleo clínico, diferencial com TPB e evolução dimensional DSM-5-TR (AMPD) / CID-11. Psicoterapia estruturada é central e farmacoterapia direciona-se a comorbidades confirmadas.',
  },
};

export function getStructureInspectionData(userData, submodule) {
  const base = STRUCTURE_KNOWLEDGE[userData.id] || {
    system: 'Sistema Neuroanatômico',
    summary: 'Estrutura neuroanatômica mapeada no espaço estereotáxico MNI152 ICBM 2009c.',
    clinical: 'Selecione um eixo neuroanatômico ou capítulo DSM-5-TR para visualizar a correlação clínica específica.',
  };

  const knowledgeKey = submodule?.pharmacologySubmoduleId || submodule?.id;
  const subKnowledge = knowledgeKey ? SUBMODULE_KNOWLEDGE[knowledgeKey] : null;
  const participatingPathways =
    submodule && Array.isArray(submodule.pathways)
      ? submodule.pathways.filter((pw) => Array.isArray(pw.nodes) && pw.nodes.includes(userData.id))
      : [];

  return {
    title: userData.name,
    subtitle: base.system,
    atlas: userData.atlas,
    hemisphere:
      userData.hemisphere === 'left'
        ? 'Hemisfério Esquerdo (X < 0)'
        : userData.hemisphere === 'right'
        ? 'Hemisfério Direito (X > 0)'
        : 'Mediana / Bilateral',
    summary: base.summary,
    clinical: base.clinical,
    methodologicalNote: base.methodologicalNote || null,
    submoduleContext: subKnowledge
      ? {
          label: submodule.label,
          pathophysiology: subKnowledge.pathophysiology,
          clinical: subKnowledge.clinical,
        }
      : null,
    participatingPathways,
  };
}

export function getPathwayInspectionData(
  userData,
  submodule,
  centroids,
  { interventions = [], activeIntervention = null, isComparingBasal = false } = {}
) {
  const knowledgeKey = submodule?.pharmacologySubmoduleId || submodule?.id;
  const subKnowledge = knowledgeKey ? SUBMODULE_KNOWLEDGE[knowledgeKey] : null;
  const matchedPw =
    typeof userData.pathwayIndex === 'number'
      ? submodule?.pathways?.[userData.pathwayIndex] || null
      : (submodule?.pathways || []).find((p) => p.name === userData.name) || null;
  const pathwayName = matchedPw?.name || userData.name;
  const basalActivity = matchedPw?.activity || userData.basalActivity || 'normal';
  const basalMeta = ACTIVITY_META[basalActivity] || ACTIVITY_META.normal;
  const typeLabel =
    matchedPw?.typeLabel ||
    userData.typeLabel ||
    PATHWAY_TYPE_LABELS[userData.pathwayType] ||
    userData.pathwayType;
  const nodeLabels = (userData.nodes || []).map((id) => ({
    id,
    name: submodule?.structureNameOverrides?.[id] || centroids?.[id]?.name || id,
  }));

  const focusedKnowledge = resolvePathwayFocusedKnowledge({
    submoduleId: submodule?.id || null,
    pharmaSubmoduleId: submodule?.pharmacologySubmoduleId || null,
    submoduleLabel: submodule?.label || '',
    pathwayName,
    pathwayType: userData.pathwayType || matchedPw?.type || 'dopamine',
    nodeLabels: nodeLabels.map((n) => n.name),
    effectLabel: !isComparingBasal ? userData.effectLabel || null : null,
  });

  const actingDrugs = [];
  if (Array.isArray(interventions) && interventions.length > 0) {
    for (const drug of interventions) {
      const pe = (drug.pathwayEffects || []).find((item) => item.pathwayName === pathwayName);
      if (!pe) continue;
      const newMeta = ACTIVITY_META[pe.newActivity || 'normal'] || ACTIVITY_META.normal;
      actingDrugs.push({
        id: drug.id,
        name: drug.name,
        statusType: drug.statusType,
        classLabel: drug.classLabel || '',
        basalShort: basalMeta.short,
        newShort: pe.newActivity === 'normal' ? 'Normal' : newMeta.short,
        newCssClass: newMeta.cssClass,
        effectLabel: pe.effectLabel || '',
        isActive: Boolean(activeIntervention && activeIntervention.id === drug.id && !isComparingBasal),
      });
    }
    actingDrugs.sort((a, b) => Number(b.isActive) - Number(a.isActive));
  }

  return {
    title: pathwayName,
    subtitle: typeLabel,
    activity: userData.activity || 'normal',
    activityMeta: ACTIVITY_META[userData.activity || 'normal'] || ACTIVITY_META.normal,
    colorHex: userData.colorHex,
    hemisphere:
      userData.hemisphere === 'left'
        ? 'Projeção Esquerda'
        : userData.hemisphere === 'right'
        ? 'Projeção Direita'
        : 'Projeção Mediana / Bilateral',
    nodes: nodeLabels,
    focusedKnowledge,
    actingDrugs,
    submoduleContext: subKnowledge
      ? {
          label: submodule.label,
          pathophysiology: subKnowledge.pathophysiology,
          clinical: subKnowledge.clinical,
        }
      : null,
  };
}
