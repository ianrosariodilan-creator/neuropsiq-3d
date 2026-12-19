/**
 * Conhecimento neuroanatômico, fisiopatológico e clínico-farmacológico
 * EXCLUSIVO de cada via neural (DSM-5-TR e Bases Neuroanatômicas — 5 Eixos).
 *
 * Cada entrada fornece exatamente 3 blocos focados na via selecionada:
 *  - generalFunction: Função fisiológica normal (origem → destino, NT, papel).
 *  - pathophysiology: Alteração específica desta via no transtorno/eixo atual.
 *  - clinicalCorrelation: Manifestação clínica e racional farmacológico desta via.
 */

const EXACT_PATHWAY_KNOWLEDGE = {
  // =========================================================================
  // CAP. 2 — ESQUIZOFRENIA & CATATONIA (DSM-5-TR)
  // =========================================================================
  'esquizofrenia::Mesolímbica (↑ Positivos)': {
    generalFunction:
      'Projeção dopaminérgica da área tegmentar ventral (VTA, A10) para o núcleo accumbens (estriado ventral). Em condições fisiológicas, sinaliza saliência motivacional, prazer antecipatório e reforço de estímulos relevantes ao ambiente.',
    pathophysiology:
      'Na esquizofrenia, há hiperatividade dopaminérgica fásica e excesso de liberação sináptica sobre receptores D2 no estriado límbico/associativo, gerando atribuição aberrante de saliência a estímulos internos ou neutros.',
    clinicalCorrelation:
      'Sustenta os sintomas positivos (delírios, alucinações e desorganização do pensamento). É o principal alvo terapêutico do antagonismo ou agonismo parcial D2 dos antipsicóticos (janela ótima de ocupação PET ~60–75%).',
  },
  'esquizofrenia::Mesocortical (↓ Negativos/Cognitivos)': {
    generalFunction:
      'Projeção dopaminérgica da VTA para os córtices pré-frontais dorsolateral (DLPFC) e ventromedial (CPFvm). Modula memória de trabalho, atenção sustentada, fluência verbal, iniciativa e modulação afetiva.',
    pathophysiology:
      'Na esquizofrenia, esta via opera em hipofunção dopaminérgica crônica (principalmente via receptores D1 corticais), agravada pela desregulação excitatória/inibitória pré-frontal secundária à hipofunção NMDA.',
    clinicalCorrelation:
      'Associa-se a sintomas negativos (avolição, embotamento afetivo, alogia) e déficits cognitivos. Antipsicóticos típicos de alta potência podem piorá-la (negativos secundários); atípicos (antagonismo 5-HT2A) e agonistas parciais D2 tendem a preservá-la.',
  },
  'esquizofrenia::Nigroestriatal (SEP / Típicos)': {
    generalFunction:
      'Via dopaminérgica da substância negra pars compacta (SNc, A9) para o estriado dorsal (caudado e putâmen). Regula a iniciação fluida dos movimentos, o tônus postural e a automatização de hábitos motores.',
    pathophysiology:
      'Encontra-se estruturalmente preservada no estado basal da esquizofrenia não tratada, mas torna-se vulnerável ao bloqueio farmacológico excessivo de receptores D2 no estriado dorsal.',
    clinicalCorrelation:
      'Ocupação D2 >78–80% nesta via desencadeia sintomas extrapiramidais (distonia aguda, acatisia, parkinsonismo medicamentoso) e, cronicamente, discinesia tardia. Antagonistas 5-HT2A/D2 reduzem parcialmente esse bloqueio.',
  },
  'esquizofrenia::Tuberoinfundibular (Freio Dopaminérgico D2)': {
    generalFunction:
      'Projeção dopaminérgica curta do núcleo arqueado do hipotálamo (eminência mediana) para a adeno-hipófise. Exerce freio inibitório tônico contínuo via receptores D2 sobre a secreção de prolactina pelos lactótrofos.',
    pathophysiology:
      'Permanece íntegra no quadro basal da esquizofrenia; sua alteração decorre quase exclusivamente da interrupção medicamentosa do tônus dopaminérgico D2 sobre a hipófise anterior.',
    clinicalCorrelation:
      'Antipsicóticos com alta afinidade D2 e pouca dissociação (ex.: haloperidol, risperidona) desativam este freio, elevando a prolactina. Aripiprazol (agonista parcial D2), quetiapina e clozapina costumam poupar esta via.',
  },
  'esquizofrenia::Ativação Hipotálamo → Hipófise (↑ Produção de Prolactina)': {
    generalFunction:
      'Eixo neuroendócrino hipotalâmico-hipofisário que regula a síntese e liberação de prolactina pela adeno-hipófise, normalmente contido pelo freio dopaminérgico tônico D2 vindo da via tuberoinfundibular.',
    pathophysiology:
      'Quando o fármaco bloqueia os receptores D2 dos lactótrofos hipofisários, o freio tônico desaparece e o eixo dispara a produção e secreção excessiva de prolactina (hiperprolactinemia secundária).',
    clinicalCorrelation:
      'Manifesta-se com galactorreia, amenorreia/oligomenorreia, ginecomastia, disfunção sexual e, cronicamente, risco de osteopenia. Manejo inclui redução de dose, troca por poupador de prolactina ou adição cautelosa de aripiprazol.',
  },
  'esquizofrenia::Hipofunção NMDA Córtico-Tronco': {
    generalFunction:
      'Projeções glutamatérgicas descendentes do DLPFC e hipocampo sobre interneurônios GABAérgicos (parvalbumina) que modulam a atividade dos núcleos dopaminérgicos do tronco encefálico (VTA).',
    pathophysiology:
      'A hipofunção de receptores NMDA nos interneurônios inibitórios reduz o tônus GABAérgico pré-frontal, gerando ruído oscilatório cortical e desinibição secundária da dopamina subcortical.',
    clinicalCorrelation:
      'Integra sintomas cognitivos/negativos precoces à vulnerabilidade psicótica e explica por que antagonistas NMDA (ex.: cetamina em modelo farmacológico) reproduzem ambos os domínios sintomáticos. É alvo emergente de moduladores muscarínicos e glicinérgicos.',
  },
  'catatonia::Alça Motora (Déficit GABA-A)': {
    generalFunction:
      'Alça córtico-estriato-pálido-tálamo-cortical motora suplementar (COF/CCA/SMA → putâmen/caudado → GPi/GPe/STN → tálamo → SMA), responsável por iniciar, sustentar e frear atos motores voluntários com modulação inibitória GABA-A.',
    pathophysiology:
      'Na catatonia, ocorre redução acentuada da sinalização inibitória GABA-A orbitofrontal e pré-motora, travando a transição entre planejamento e execução motora (além de desequilíbrio glutamatérgico e dopaminérgico associado).',
    clinicalCorrelation:
      'Gera estupor, mutismo, flexibilidade cérea, negativismo, estereotipias ou agitação catatônica. Responde rapidamente a lorazepam (modulador alostérico positivo GABA-A) e ECT; evitar antipsicóticos típicos potentes na fase aguda pelo risco de síndrome neuroléptica maligna.',
  },

  // =========================================================================
  // CAP. 3 — TRANSTORNO AFETIVO BIPOLAR (TAB)
  // =========================================================================
  'tab::Desconexão Frontolímbica': {
    generalFunction:
      'Circuito bidirecional entre CPFvm/CCA e amígdala que permite avaliação cognitiva do contexto emocional e freio top-down sobre respostas afetivas e autonômicas intensas.',
    pathophysiology:
      'No TAB, há perda da modulação inibitória pré-frontal sobre a amígdala tanto em mania quanto em depressão bipolar, acentuando labilidade afetiva, irritabilidade e hiper-reatividade emocional.',
    clinicalCorrelation:
      'Correlaciona-se com instabilidade de humor e respostas emocionais desproporcionais. Lítio e valproato restauram gradualmente a plasticidade e a conectividade funcional frontolímbica.',
  },
  'tab::Circuito de Recompensa / Energia': {
    generalFunction:
      'Via dopaminérgica e motivacional (VTA → núcleo accumbens → caudado/pálido ventral) que calibra vigor psicomotor, busca de metas, energia e prazer antecipatório em sincronia com o ciclo sono-vigília.',
    pathophysiology:
      'Oscila fásica e patologicamente no TAB: hiperativação dopaminérgica e de sensibilidade à recompensa na mania/hipomania e retração acentuada do drive motivacional na depressão bipolar.',
    clinicalCorrelation:
      'Explica grandiosidade, impulsividade, redução da necessidade de sono e aceleração na mania (e anergia/anedonia na depressão). Antipsicóticos atípicos e estabilizadores amortecem esses picos; monoterapia antidepressiva eleva o risco de virada maníaca.',
  },

  // =========================================================================
  // CAP. 4 — TRANSTORNO DEPRESSIVO MAIOR (TDM)
  // =========================================================================
  'tdm::Via Serotoninérgica (↓)': {
    generalFunction:
      'Projeções serotoninérgicas dos núcleos da rafe para córtex pré-frontal (DLPFC/CPFvm), cíngulo anterior, hipocampo e amígdala. Regulam estabilidade afetiva, saciedade, sono, tolerância ao estresse e plasticidade sináptica.',
    pathophysiology:
      'No TDM, há hipofunção ou dessensibilização adaptativa das projeções serotoninérgicas, contribuindo para humor deprimido sustentado, ruminação, vulnerabilidade ansiosa e perda de neuroplasticidade (BDNF).',
    clinicalCorrelation:
      'Alvo primário de ISRS, IRSN, mirtazapina e vortioxetina, que elevam a disponibilidade sináptica de 5-HT e desencadeiam remodelamento trófico (efeito clínico pleno em 2–6 semanas).',
  },
  'tdm::Via Noradrenérgica (↓)': {
    generalFunction:
      'Projeção do locus coeruleus para córtex pré-frontal, amígdala e hipocampo. Modula vigilância, energia física, velocidade psicomotora, atenção executiva e percepção central de dor.',
    pathophysiology:
      'Sua redução no TDM compromete o tônus atencional e energético, associando-se à apatia, fadiga persistente, lentificação cognitiva e amplificação de queixas somáticas dolorosas.',
    clinicalCorrelation:
      'Justifica o uso de IRSN (venlafaxina, duloxetina, desvenlafaxina) e bupropiona/mirtazapina quando predominam anergia, fadiga, lentificação ou dor crônica comórbida.',
  },
  'tdm::Via Mesolímbica (↓ Anedonia)': {
    generalFunction:
      'Projeção dopaminérgica da VTA ao núcleo accumbens (e saída ao pálido ventral), essencial para o prazer antecipatório, motivação intrínseca e engajamento em atividades gratificantes.',
    pathophysiology:
      'No episódio depressivo maior, a sinalização dopaminérgica mesolímbica encontra-se reduzida (frequentemente inibida por estresse crônico e citocinas inflamatórias), atenuando a resposta à recompensa.',
    clinicalCorrelation:
      'Traduz-se diretamente em anedonia, perda de interesse e avolição. Bupropiona (inibidor de recaptação de DA/NA) e estimulantes/moduladores dopaminérgicos adjuvantes têm maior racional nesse perfil.',
  },
  'tdm::Eixo HHA (↑ Cortisol / ↓ BDNF)': {
    generalFunction:
      'Cascata hipotálamo (CRH) → adeno-hipófise (ACTH) → córtex adrenal (cortisol), normalmente freada por retroalimentação negativa via receptores de glicocorticoides (GR) no hipocampo e no CPFvm.',
    pathophysiology:
      'No TDM grave ou crônico, há resistência dos receptores GR e hiperativação sustentada do eixo HHA, elevando o cortisol basal e reduzindo a expressão de BDNF no hipocampo e pré-frontal.',
    clinicalCorrelation:
      'Explica insônia terminal, perda de apetite, prejuízo mnêmico e risco cardiovascular/metabólico em depressão melancólica ou resistente. Antidepressivos eficazes e escetamina intranasal favorecem a restauração de BDNF e neuroplasticidade.',
  },

  // =========================================================================
  // CAP. 5 — TRANSTORNO DE ANSIEDADE GENERALIZADA (TAG)
  // =========================================================================
  'tag::Freio Frontolímbico (↓)': {
    generalFunction:
      'Inibição descendente do CPFvm e córtex orbitofrontal sobre a amígdala, permitindo extinguir alarmes falsos e recalibrar o grau de ameaça diante de estímulos incertos.',
    pathophysiology:
      'No TAG, o acoplamento funcional inibitório CPFvm/COF ⊣ amígdala está enfraquecido, mantendo o núcleo amigdaliano em estado de disparo facilitado frente a incertezas cotidianas.',
    clinicalCorrelation:
      'Causa dificuldade persistente em "desligar" o estado de alerta mesmo com crítica preservada. Psicoterapia cognitivo-comportamental (reavaliação cognitiva) e ISRS/IRSN reforçam esse freio cortical.',
  },
  'tag::Alça da Preocupação': {
    generalFunction:
      'Alça córtico-estriato-tálamo-cortical associativa (DLPFC → caudado → tálamo → DLPFC) dedicada ao planejamento prospectivo, simulação de cenários e resolução executiva de problemas.',
    pathophysiology:
      'No TAG, essa alça entra em reverberação hiperativa e improdutiva, transformando antecipação adaptativa em cadeia repetitiva de pensamentos catastróficos.',
    clinicalCorrelation:
      'Manifesta-se como preocupação excessiva, difusa e difícil de controlar, acompanhada de fadiga mental e dificuldade de concentração. ISRS, IRSN e pregabalina atenuam essa hiper-excitabilidade.',
  },
  'tag::Projeção Serotoninérgica': {
    generalFunction:
      'Inervação serotoninérgica dos núcleos da rafe para amígdala, córtex pré-frontal e estriado, estabilizando o limiar de resposta à ameaça e modulando a ruminação ansiosa.',
    pathophysiology:
      'Desregulação do tônus 5-HT (e subsensibilidade 5-HT1A pré-sináptica) facilita tanto a hiper-reatividade amigdaliana quanto a persistência da preocupação antecipatória.',
    clinicalCorrelation:
      'Fundamenta o uso de ISRS e IRSN como 1ª linha no TAG, além da buspirona (agonista parcial 5-HT1A) como ansiolítico não sedativo e sem potencial de dependência.',
  },
  'tag::Projeção Noradrenérgica': {
    generalFunction:
      'Eixo do locus coeruleus para amígdala, hipotálamo e córtex pré-frontal, calibrando atenção vigilante e preparação autonômica simpática em situações de alerta.',
    pathophysiology:
      'Hiper-reatividade noradrenérgica crônica mantém o sistema nervoso autônomo sensibilizado, baixando o limiar para sintomas somáticos de ansiedade.',
    clinicalCorrelation:
      'Origina tensão muscular, taquicardia, sudorese, tremores e hipervigilância. IRSN (após adaptação), pregabalina e, em sintomas periféricos pontuais, betabloqueadores reduzem essa sinalização.',
  },
  'tag::Eixo HPA (CRF + AVP → Cortisol ↑)': {
    generalFunction:
      'Resposta neuroendócrina coordenada pelo núcleo paraventricular do hipotálamo (CRF/AVP) → hipófise (ACTH) → adrenal (cortisol), mobilizando energia diante de estressores reais.',
    pathophysiology:
      'No TAG, o estresse antecipatório contínuo mantém ativação crônica de CRF e cortisol em nível moderado-elevado, sobrecarregando circuitos límbicos e do sono.',
    clinicalCorrelation:
      'Associa-se a inquietação, insônia de manutenção, fadiga diurna e sintomas gastrointestinais/autonômicos persistentes. A normalização do tônus límbico por ISRS/IRSN e TCC atenua a secreção de CRF.',
  },

  // =========================================================================
  // CAP. 6 — TRANSTORNO OBSESSIVO-COMPULSIVO (TOC)
  // =========================================================================
  'toc::CSTC — Via Direta (Hiperativa)': {
    generalFunction:
      'Alça excitatória/desinibitória (COF/CCA → caudado [D1] ⊣ GPi/SNr ⊣ tálamo → COF/CCA) que seleciona, amplifica e autoriza planos motores e cognitivos relevantes.',
    pathophysiology:
      'No TOC, a via direta encontra-se cronicamente hiperativa, reduzindo a inibição do GPi sobre o tálamo e mantendo um sinal persistente de "erro/incompletude" reverberando para o córtex orbitofrontal.',
    clinicalCorrelation:
      'Produz obsessões intrusivas e urgência irresistível de executar compulsões para aliviar a angústia. ISRS em doses altas (8–12 semanas) e clomipramina reduzem gradualmente o hipermetabolismo orbitofronto-estriatal.',
  },
  'toc::CSTC — Via Indireta (Hipoativa)': {
    generalFunction:
      'Alça inibitória (caudado [D2] ⊣ GPe ⊣ STN → GPi/SNr ⊣ tálamo) que funciona como freio comportamental, encerrando rotinas cognitivas ou motoras já concluídas.',
    pathophysiology:
      'No TOC, a via indireta é relativamente hipoativa frente à via direta exacerbada, impedindo o "ponto final" neural após comportamentos de checagem, limpeza ou simetria.',
    clinicalCorrelation:
      'Explica a rigidez cognitiva e a repetição compulsiva mesmo sabendo que a tarefa já foi concluída. Exposição com prevenção de resposta (EPR) treina esse freio; em casos refratários graves, o STN é alvo de neuromodulação.',
  },
  'toc::Modulação Serotoninérgica': {
    generalFunction:
      'Projeções dos núcleos da rafe para córtex orbitofrontal e cíngulo anterior que calibram flexibilidade cognitiva, sensibilidade à punição e limiar de alarme de erro.',
    pathophysiology:
      'O déficit funcional de modulação 5-HT facilita a hiperexcitação do COF/CCA sobre o estriado, sustentando rigidez atencional voltada a dúvidas obsessivas.',
    clinicalCorrelation:
      'Por isso o TOC responde preferencialmente a inibidores potentes da recaptação de serotonina (ISRS em doses plenas/altas ou clomipramina), diferenciando-se de quadros que respondem apenas a noradrenalina.',
  },
  'toc::Modulação Serotoninérgica Estriatal (Rafe → Caudado)': {
    generalFunction:
      'Inervação serotoninérgica direta dos núcleos da rafe sobre os neurônios espinhosos médios e interneurônios do núcleo caudado, ajustando o ganho sináptico das alças CSTC.',
    pathophysiology:
      'A menor modulação 5-HT no caudado favorece a dominância da via direta sobre a indireta, consolidando a transição de dúvidas em rituais compulsivos repetitivos.',
    clinicalCorrelation:
      'Justifica a necessidade de doses mais elevadas e latência mais longa (8–12 semanas) de ISRS/clomipramina para dessensibilizar os circuitos estriatais e reduzir o tempo gasto em compulsões.',
  },

  // =========================================================================
  // CAP. 15 — TEI, TOD E TRANSTORNO DE CONDUTA
  // =========================================================================
  'tei_tod::Falha de Controle Top-Down': {
    generalFunction:
      'Freio executivo do córtex pré-frontal (COF/CPFvm/DLPFC) sobre o estriado e a amígdala, permitindo adiar reações impulsivas, avaliar consequências e regular frustração.',
    pathophysiology:
      'No TEI e no TOD com agressividade impulsiva, a sinalização inibitória pré-frontal é insuficiente diante de gatilhos interpessoais ou percepção de provocação.',
    clinicalCorrelation:
      'Origina explosões verbais/físicas desproporcionais e baixa tolerância à frustração. Treino de habilidades cognitivo-comportamentais e, no TEI persistente, ISRS auxiliam no reforço do freio pré-frontal.',
  },
  'tei_tod::Circuito de Ameaça (↑)': {
    generalFunction:
      'Eixo defensivo rápido (amígdala → hipotálamo → substância cinzenta periaquedutal [PAG]), responsável por reações imediatas de luta ou fuga diante de perigo real.',
    pathophysiology:
      'Opera com limiar rebaixado e hiper-reatividade diante de estímulos sociais ambíguos (viés de atribuição hostil), disparando escalada autonômica abrupta.',
    clinicalCorrelation:
      'Manifesta-se por raiva explosiva súbita, agitação e ativação simpática intensa. A intervenção precoce com desescalonamento ambiental e estratégias de autorregulação interrompe a cascata amigdaliana-PAG.',
  },
  'tei_tod::Regulação Afetiva (CPFvm/CCA ↔ Amígdala/Ínsula)': {
    generalFunction:
      'Rede córtico-límbico-insular que integra sinalização visceral (ínsula), monitoramento de conflito (CCA), valoração afetiva (CPFvm) e resposta emocional (amígdala).',
    pathophysiology:
      'A perda de sincronia nessa rede amplifica o desconforto visceral da frustração e dificulta a reavaliação emocional antes da descarga comportamental.',
    clinicalCorrelation:
      'Correlaciona-se com irritabilidade crônica, hostilidade reativa e arrependimento posterior após o episódio explosivo no TEI.',
  },
  'tei_tod::Modulação Serotoninérgica (↓)': {
    generalFunction:
      'Projeções serotoninérgicas da rafe para CPFvm, COF e amígdala que modulam contenção de impulsos, limiar de raiva e agressividade reativa.',
    pathophysiology:
      'Baixa disponibilidade funcional de 5-HT pré-frontal (especialmente em receptores 5-HT1A/5-HT2A) reduz a capacidade de inibir respostas agressivas frente à frustração.',
    clinicalCorrelation:
      'É o marcador neuroquímico clássico da agressividade impulsiva e sustenta o uso adjuvante de ISRS no TEI moderado/grave quando há falha da psicoterapia isolada.',
  },
  'tc::Hipo-reatividade Empatia/Medo — Perfil LPE/CU (↓)': {
    generalFunction:
      'Acoplamento entre amígdala e ínsula anterior voltado ao reconhecimento de medo/sofrimento no outro, empatia afetiva e aprendizagem aversiva moral.',
    pathophysiology:
      'No subtipo Com Emoções Pró-Sociais Limitadas (LPE / traços callous-unemotional), há hipo-reatividade amigdaliana e insular diante de expressões faciais de medo ou dor alheia.',
    clinicalCorrelation:
      'Explica frieza emocional, ausência de culpa e agressão instrumental/planejada. Responde mal à punição isolada, exigindo intervenções psicossociais precoces e altamente estruturadas com reforço positivo consistente.',
  },
  'tc::Processamento Recompensa/Punição': {
    generalFunction:
      'Alça córtico-estriatal ventral (COF/CPFvm ↔ núcleo accumbens) que atualiza expectativas de ganho e perda (aprendizagem reversa) a partir das consequências das ações.',
    pathophysiology:
      'No Transtorno de Conduta, ocorre falha na atualização do valor de punições iminentes em paralelo à busca elevada por recompensa imediata.',
    clinicalCorrelation:
      'Favorece reincidência em transgressões de regras apesar de sanções prévias. Programas baseados em contingências claras e recompensas pró-sociais imediatas são mais eficazes.',
  },
  'tc::Saída Efetora Reativa/Impulsiva (Amígdala → PAG) (↑)': {
    generalFunction:
      'Via descendente direta da amígdala (via hipotálamo) para a substância cinzenta periaquedutal (PAG), executando comportamento defensivo ou agressivo agudo.',
    pathophysiology:
      'No subtipo reativo/impulsivo (sem LPE ou comórbido com TOD/TEI), esta saída efetora dispara excessivamente sob frustração ou ameaça percebida.',
    clinicalCorrelation:
      'Associa-se a agressões reativas a quente e escaladas emocionais rápidas; diferenciar do subtipo LPE/CU (predominantemente instrumental) é crucial para o plano terapêutico.',
  },

  // =========================================================================
  // CAP. 16 — TRANSTORNOS POR USO DE SUBSTÂNCIAS (TUS / RECOMPENSA & CRAVING)
  // =========================================================================
  'recompensa_craving::1. Mesolímbica (Intoxicação / DA)': {
    generalFunction:
      'Via VTA → núcleo accumbens → pálido ventral que codifica prazer, saliência motivacional e aprendizado de recompensa (erro positivo de predição).',
    pathophysiology:
      'Substâncias de abuso produzem picos suprafisiológicos rápidos de dopamina no NAc, sequestrando a plasticidade sináptica e reforçando de forma desproporcional o comportamento de busca.',
    clinicalCorrelation:
      'Domina o estágio 1 (compulsão/intoxicação). Naltrexona bloqueia receptores opioides μ e atenua o reforço dopaminérgico indireto no álcool e opioides.',
  },
  'recompensa_craving::2. Estresse / Abstinência': {
    generalFunction:
      'Rede locus coeruleus → amígdala estendida (BNST/EXA) e amígdala basolateral, responsável por alerta e resposta de estresse frente a ameaças ou privações.',
    pathophysiology:
      'Na retirada da substância, a queda dopaminérgica coexiste com disparo de CRH e noradrenalina na amígdala estendida (antirrecompensa), gerando disforia intensa.',
    clinicalCorrelation:
      'Sustenta o estágio 2 (abstinência/afeto negativo), empurrando à recaída por reforço negativo ("usar para parar de sofrer"). Clonidina/lofexidina, benzodiazepínicos (álcool) e agonistas opioides estabilizam esta fase.',
  },
  'recompensa_craving::3. Espiral do Hábito — Recrutamento Dopaminérgico Dorsal (NAc ⊣ VTA/SNc → Caudado/Putâmen)': {
    generalFunction:
      'Alça em espiral do estriado ventral (accumbens) para núcleos dopaminérgicos (VTA/SNc) e estriado dorsal (caudado/putâmen), convertendo ações dirigidas a metas em hábitos automatizados.',
    pathophysiology:
      'Com o uso repetido, o controle comportamental migra do NAc para o estriado dorsal, tornando o consumo um hábito rígido resistente mesmo à desvalorização ou dano evidente.',
    clinicalCorrelation:
      'Explica a perda de controle e a persistência do uso apesar de consequências graves. Prevenção de recaída com quebra de rotinas e recondicionamento de hábitos atua diretamente sobre este eixo.',
  },
  'recompensa_craving::4. Disparo Glutamatérgico por Gatilhos / Craving (↑ Glutamato → NAc)': {
    generalFunction:
      'Aferências glutamatérgicas do hipocampo (contexto), amígdala (emoção), ínsula (interocepção) e COF (valor) para o núcleo accumbens, reativando memórias associadas a recompensas.',
    pathophysiology:
      'Pistas ambientais ou emocionais ligadas à droga disparam liberação abrupta de glutamato no NAc sensibilizado, provocando urgência intensa de consumo mesmo após longos períodos sem uso.',
    clinicalCorrelation:
      'Gera o craving agudo diante de gatilhos (lugares, cheiros, estresse). Acamprosato modula a hiperexcitabilidade glutamatérgica pós-abstinência no álcool; manejo ambiental e TCC reduzem a reatividade a pistas.',
  },
  'recompensa_craving::5. Hipofrontalidade Executiva — Perda do Freio Top-Down (↓ CPF → Interneurônios GABA)': {
    generalFunction:
      'Projeções executivas do córtex pré-frontal sobre interneurônios GABAérgicos estriatais e límbicos, exercendo veto consciente sobre impulsos de curto prazo.',
    pathophysiology:
      'No TUS crônico, a hipofunção pré-frontal reduz o freio inibitório GABAérgico, deixando o craving glutamatérgico e os hábitos estriatais dorsais sem oposição executiva.',
    clinicalCorrelation:
      'Traduz a dificuldade de sustentar abstinência frente a estresse ou privação de sono. Entrevista motivacional, TCC e recuperação prolongada do sono/função executiva restauram gradualmente este controle.',
  },

  // =========================================================================
  // CAP. 18 — TRANSTORNOS DA PERSONALIDADE (BORDERLINE & CLUSTERS A/B/C)
  // =========================================================================
  'borderline::Controle Top-Down DLPFC/ACC ⊣ Amígdala (↓)': {
    generalFunction:
      'Eixo regulatório entre DLPFC/ACC e amígdala encarregado de reavaliar emoções intensas, inibir impulsos autodestrutivos e sustentar mentalização sob estresse.',
    pathophysiology:
      'No TPB, observa-se hipo-recrutamento pré-frontal e falha do acoplamento inibitório sobre a amígdala durante situações de rejeição interpessoal ou ameaça de abandono.',
    clinicalCorrelation:
      'Gera desregulação emocional rápida, impulsividade e dificuldade de acalmar-se após frustrações. Psicoterapias estruturadas (DBT, MBT, TFP, GPM) fortalecem ativamente este controle cortical.',
  },
  'borderline::Desconexão Frontolímbica (↑ Reatividade)': {
    generalFunction:
      'Comunicação recíproca entre CPFvm/COF e sistema límbico responsável por modular intensidade afetiva, tolerância à frustração e leitura estável de intenções alheias.',
    pathophysiology:
      'A desconexão funcional frontolímbica amplifica o pico de reatividade amigdaliana e prolonga o tempo de retorno ao basal emocional (hipersensibilidade e lento resfriamento).',
    clinicalCorrelation:
      'Manifesta-se por tempestades afetivas, sentimentos de vazio e medo intenso de abandono. Não há fármaco aprovado especificamente para o núcleo do TPB; evitar polifarmácia e benzodiazepínicos crônicos.',
  },
  'borderline::Eixo HHA / Trauma Precoce': {
    generalFunction:
      'Eixo hipotálamo-hipófise-adrenal calibrado pela retroalimentação negativa hipocampal (GR/NR3C1), adaptando a resposta hormonal ao estresse psicológico.',
    pathophysiology:
      'História frequente de adversidade precoce associa-se a alterações epigenéticas em NR3C1, redução volumétrica hipocampal e desregulação crônica do cortisol basal e reativo.',
    clinicalCorrelation:
      'Explica hipervigilância interpessoal, reatividade fisiológica intensa ao estresse e sintomas dissociativos transitórios sob pressão emocional aguda.',
  },
  'borderline::Modulação Monoaminérgica e Impulsividade': {
    generalFunction:
      'Modulação ascendente serotoninérgica (rafe) e noradrenérgica (LC) sobre córtices frontais e amígdala, contendo impulsividade, irritabilidade e respostas de luta/fuga.',
    pathophysiology:
      'Redução da modulação 5-HT pré-frontal combinada à labilidade noradrenérgica diminui o limiar para atos impulsivos e raiva intensa.',
    clinicalCorrelation:
      'Relaciona-se a comportamentos de risco e impulsividade reativa. Farmacoterapia (ex.: ISRS ou estabilizadores pontuais) é reservada estritamente para comorbidades confirmadas ou crises específicas.',
  },
  'outros_tp::Controle Frontolímbico e Regulação Emocional': {
    generalFunction:
      'Eixo CPF/CCA ↔ amígdala/ínsula que equilibra contenção emocional, flexibilidade interpessoal e avaliação proporcional de risco ou crítica social.',
    pathophysiology:
      'Opera em direções distintas entre os 9 TPs: hipercontrole rígido no Obsessivo-Compulsivo e Evitativo (Cluster C) versus hiporregulação impulsiva nos TPs do Cluster B.',
    clinicalCorrelation:
      'Orienta a formulação psicoterápica estruturada conforme o cluster e a avaliação dimensional DSM-5-TR (AMPD) / CID-11.',
  },
  'outros_tp::Projeção Serotoninérgica da Rafe (5-HT)': {
    generalFunction:
      'Sistema serotoninérgico ascendente que modula contenção comportamental, tolerância à incerteza, limiar de desconforto social e flexibilidade de crenças.',
    pathophysiology:
      'Desequilíbrios 5-HT participam tanto da rigidez/esquiva ansiosa (Cluster C) quanto do rebaixamento do freio sobre agressividade e impulsividade (Cluster B).',
    clinicalCorrelation:
      'ISRS podem auxiliar comorbidades ansiosas ou depressivas secundárias, sem substituir o trabalho psicoterápico sobre padrões persistentes de personalidade.',
  },
  'outros_tp::Projeção Noradrenérgica do Locus Coeruleus (NA)': {
    generalFunction:
      'Projeção responsável pela calibração de alerta, vigilância ambiental e reatividade autonômica frente à avaliação social ou potencial rejeição.',
    pathophysiology:
      'Hiper-reatividade noradrenérgica participa da hipervigilância desconfiada (Paranoide/Esquizotípico) e da ansiedade antecipatória social (Evitativo).',
    clinicalCorrelation:
      'Relaciona-se à tensão crônica, reatividade defensiva e evitação de exposição interpessoal.',
  },
  'outros_tp::Recompensa e Processamento Social': {
    generalFunction:
      'Rede mesolímbico-cortical (VTA → NAc ↔ CPFvm/OFC) que atribui valor hedônico às relações interpessoais, aprovação social e empatia.',
    pathophysiology:
      'Mostra-se atenuada no Esquizoide/Esquizotípico (baixo valor hedônico social), distorcida na busca de admiração/atenção (Narcisista/Histriônico) e insensível à punição/sofrimento no Antissocial.',
    clinicalCorrelation:
      'Ajuda a diferenciar retração por desinteresse social genuíno (Esquizoide) de evitação por medo de rejeição (Evitativo).',
  },
  'outros_tp::Eixo HHA e Resposta ao Estresse': {
    generalFunction:
      'Eixo neuroendócrino hipotalâmico-hipofisário que regula a resposta fisiológica sustentada ao estresse crônico e à ameaça interpessoal.',
    pathophysiology:
      'Desregulação do cortisol participa da hiper-reatividade emocional nos Clusters B e C e da vulnerabilidade psicótica transitória sob estresse no Cluster A.',
    clinicalCorrelation:
      'Estratégias de regulação somática, estabilidade de rotina e psicoterapia reduzem o impacto de picos de estresse sobre o funcionamento interpessoal.',
  },

  // =========================================================================
  // BASES NEUROANATÔMICAS — 5 EIXOS (CIRCUITOS ESTRUTURAIS E CLÍNICOS)
  // =========================================================================
  'nb1_tag::Via da Resposta ao Medo (Amígdala → Hipotálamo / PAG / LC)': {
    generalFunction:
      'Saída efetora rápida do núcleo central da amígdala para hipotálamo (simpático/HHA), PAG (congelamento/luta-fuga) e locus coeruleus (descarga noradrenérgica).',
    pathophysiology:
      'Na ansiedade patológica e no pânico, dispara de forma desproporcional ou espontânea sem perigo objetivo correspondente.',
    clinicalCorrelation:
      'Gera taquicardia, sudorese, dispneia, tremor e sensação iminente de catástrofe. ISRS reduzem gradualmente a sensibilidade do núcleo central da amígdala.',
  },
  'nb1_tag::Ansiedade Antecipatória Sustentada (Amígdala → BNST → Hipotálamo)': {
    generalFunction:
      'Projeção para o núcleo do leito da estria terminal (BNST / amígdala estendida), mediando vigilância prolongada diante de ameaças incertas, distantes ou imprevisíveis.',
    pathophysiology:
      'Diferentemente do medo fásico agudo, a hiperativação sustentada da BNST mantém tensão contínua e antecipação catastrófica mesmo sem gatilho imediato.',
    clinicalCorrelation:
      'É o substrato anatômico central que distingue a ansiedade generalizada persistente de uma reação breve de medo agudo.',
  },
  'nb2_anatomia::1. Fórnix (Hipocampo → Corpos Mamilares)': {
    generalFunction:
      'Principal trato de saída eferente do hipocampo (em forma de arco sob o corpo caloso), conduzindo informações de memória episódica e contexto espacial até os corpos mamilares e septo/accumbens.',
    pathophysiology:
      'Lesões ou atrofia do fórnix (ex.: deficiência grave de tiamina, TCE ou neurodegeneração) interrompem a consolidação da memória recente e o feedback ao eixo HHA.',
    clinicalCorrelation:
      'Associa-se a amnésia anterógrada e desorientação temporal; serve como marco cirúrgico e radiológico clássico no plano sagital e axial.',
  },
  'nb2_anatomia::2. Trato Mamilotalâmico (Mamilares → Tálamo Ant.)': {
    generalFunction:
      'Feixe compacto que conecta os corpos mamilares do hipotálamo aos núcleos anteriores do tálamo (trato de Vicq d’Azyr), sendo a 2ª etapa do circuito de Papez.',
    pathophysiology:
      'Vulnerável a necrose hemorrágica na encefalopatia de Wernicke / síndrome de Korsakoff (déficit de vitamina B1).',
    clinicalCorrelation:
      'Seu comprometimento produz amnésia anterógrada severa com confabulação característica; prevenção requer reposição precoce de tiamina antes de glicose em pacientes de risco.',
  },
  'nb2_anatomia::3. Radiação Talâmica / Cápsula Int. (Tálamo → Cíngulo)': {
    generalFunction:
      'Projeções tálamo-corticais que ascendem pela cápsula interna levando sinais dos núcleos anteriores do tálamo ao giro do cíngulo, integrando memória e colorido afetivo.',
    pathophysiology:
      'Alterações de integridade microestrutural nessas fibras (DTI) correlacionam-se com lentificação do processamento e disfunção afetivo-mnêmica.',
    clinicalCorrelation:
      'Conecta estruturas subcorticais profundas à superfície cortical medial, completando a ascensão límbica do circuito de Papez.',
  },
  'nb2_anatomia::4. Feixe do Cíngulo (Cíngulo → Para-hipocampal)': {
    generalFunction:
      'Longo feixe associativo longitudinal que acompanha o giro do cíngulo dorsal e posterior até o giro para-hipocampal, unindo atenção, emoção e rede de modo padrão (DMN).',
    pathophysiology:
      'Redução de anisotropia fracionada (FA) no cíngulo é achado recorrente em transtornos depressivos, bipolares e esquizofrenia.',
    clinicalCorrelation:
      'Alvo histórico de neuromodulação em quadros altamente refratários e marcador de integração entre afeto, autoconsciência e memória.',
  },
  'nb2_anatomia::5. Via Perforante (Entorrinal → Hipocampo)': {
    generalFunction:
      'Principal porta de entrada cortical para o hipocampo, levando informações multimodais do córtex entorrinal ao giro denteado e setor CA1/CA3.',
    pathophysiology:
      'É uma das primeiras vias afetadas no estresse crônico intenso (hipercortisolemia) e nas fases iniciais da doença de Alzheimer.',
    clinicalCorrelation:
      'Explica a perda precoce de consolidação de novas memórias episódicas frente a alterações degenerativas ou endócrinas severas.',
  },
  'nb2_anatomia::1. Freio Top-Down via Fascículo Uncinado (CPFvm/OFC/IFGOr → Amígdala)': {
    generalFunction:
      'Feixe associativo em gancho que conecta diretamente regiões orbitofrontais e ventromediais à amígdala e polo temporal, executando regulação emocional descendente.',
    pathophysiology:
      'Menor integridade ou conectividade no fascículo uncinado reduz a eficácia do freio cortical sobre o medo, ruminação e reatividade afetiva.',
    clinicalCorrelation:
      'Implicado transversalmente em TAG, TDM, TAB e TPB como substrato estrutural da dificuldade de regulação emocional.',
  },
  'nb2_anatomia::2. Alça Executiva e de Conflito (DLPFC → Cíngulo Anterior → CPFvm)': {
    generalFunction:
      'Eixo pré-frontal que detecta conflitos (CCA), recruta controle executivo (DLPFC) e recalibra valor subjetivo (CPFvm) para orientar decisões flexíveis.',
    pathophysiology:
      'Desacoplamento ou hipofunção deste eixo sustenta ruminação rígida, dificuldade de reavaliação cognitiva e indecisão depressiva.',
    clinicalCorrelation:
      'Base neurobiológica de estratégias psicoterápicas cognitivas (reestruturação) e alvo indireto de estimulação magnética transcraniana (EMTr) no DLPFC.',
  },
  'nb2_anatomia::3. Arco da Estria Terminal — st (Amígdala → Contorno Dorsal do Tálamo → BNST/Hipotálamo)': {
    generalFunction:
      'Via arqueada que contorna a superfície dorsal do tálamo conectando a amígdala ao núcleo do leito da estria terminal (BNST) e ao hipotálamo anterior.',
    pathophysiology:
      'Coordena respostas prolongadas de estresse, hipervigilância e disforia antecipatória (como na abstinência ou ansiedade sustentada).',
    clinicalCorrelation:
      'Anatomicamente acompanha a curvatura dorsal do tálamo e caudado; crucial na diferenciação entre ansiedade sustentada (BNST) e medo fásico.',
  },
  'nb2_anatomia::4. Via Efetora Defensiva Descendente (Amígdala → Hipotálamo → PAG)': {
    generalFunction:
      'Via motora/autonômica descendente que converte detecção amigdaliana de ameaça em ativação simpática, secreção hormonal e respostas defensivas rápidas (PAG).',
    pathophysiology:
      'Hiper-excitabilidade desta saída desencadeia reações autonômicas intensas de pânico ou explosões reativas.',
    clinicalCorrelation:
      'Explica a expressão corporal aguda do medo e da raiva antes mesmo da deliberação cortical consciente.',
  },
  'nb2_adiccao::3. Migração para Hábito (Estriado Dorsal)': {
    generalFunction:
      'Transição funcional do núcleo accumbens (estriado ventral) para caudado e putâmen (estriado dorsal), automatizando sequências comportamentais aprendidas.',
    pathophysiology:
      'No TUS crônico, consolida o uso compulsivo como hábito rígido guiado por pistas contextuais e desvinculado do prazer subjetivo inicial.',
    clinicalCorrelation:
      'Explica por que recaídas ocorrem mesmo quando o paciente relata "não sentir mais prazer" com a substância.',
  },
  'nb2_adiccao::4. Gatilhos e Hipofrontalidade (Craving)': {
    generalFunction:
      'Balanço entre aferências glutamatérgicas evocadoras de memória de recompensa e veto inibitório executivo do córtex pré-frontal.',
    pathophysiology:
      'Pistas ambientais disparam glutamato sobre o accumbens ao mesmo tempo em que o controle top-down pré-frontal encontra-se atenuado.',
    clinicalCorrelation:
      'Sustenta o craving intenso e a dificuldade de interromper a busca em situações de estresse ou exposição a gatilhos.',
  },
  'nb2_adiccao::5. Via Mesocortical (Controle Executivo ↓)': {
    generalFunction:
      'Projeção dopaminérgica da VTA para o córtex pré-frontal, necessária para flexibilidade decisória, atenção e sustentação de metas de longo prazo.',
    pathophysiology:
      'Cronicamente atenuada no TUS, prejudica a valoração de recompensas futuras saudáveis frente à urgência imediata.',
    clinicalCorrelation:
      'Contribui para impulsividade decisória e vulnerabilidade à recaída durante o tratamento ambulatorial.',
  },
  'nb3_anatomia::1. Via Direta (Córtex / SMA → Estriado [D1] ⊣ GPi/SNr ⊣ Tálamo → Córtex — Liberação)': {
    generalFunction:
      'Alça pró-cinética e facilitadora: estimulação cortical ativa neurônios estriatais D1 (GABAérgicos) que inibem GPi/SNr, desinibindo o tálamo para liberar o programa motor ou cognitivo.',
    pathophysiology:
      'Hiperatividade relativa causa liberação excessiva (compulsões no TOC, estereotipias, hipercinesias); hipoatividade causa bradicinesia/travamento motor.',
    clinicalCorrelation:
      'Receptores D1 são excitatórios (Gs) e facilitam diretamente a iniciação da ação; modulada em Parkinson, TOC e esquizofrenia.',
  },
  'nb3_anatomia::2. Via Indireta (Estriado [D2] ⊣ GPe ⊣ STN → GPi/SNr ⊣ Tálamo — Freio Inibitório)': {
    generalFunction:
      'Alça inibitória (dupla inibição + excitação subtalâmica): neurônios estriatais D2 inibem o GPe, liberando o STN glutamatérgico para excitar GPi/SNr e frear o tálamo.',
    pathophysiology:
      'Seu enfraquecimento impede o encerramento de programas indesejados (TOC); seu excesso (ex.: bloqueio D2) aumenta o freio motor gerando parkinsonismo medicamentoso.',
    clinicalCorrelation:
      'Receptores D2 são inibitórios (Gi) — por isso a dopamina normalmente facilita o movimento ao soltar o freio da via indireta.',
  },
  'nb3_anatomia::3. Via Hiperdireta Executiva (SMA / CPF → STN → GPi/SNr — Parada Rápida)': {
    generalFunction:
      'Atalho glutamatérgico direto do córtex frontal/SMA para o núcleo subtalâmico (STN), pulando o estriado para emitir parada global imediata sobre GPi/SNr e tálamo.',
    pathophysiology:
      'Disfunção altera o tempo de resposta inibitória ("pausa antes de agir"), implicada em impulsividade motora/cognitiva e travamento em conflito.',
    clinicalCorrelation:
      'Explica a capacidade humana de cancelar abruptamente um movimento já iniciado e o papel estratégico do STN na estimulação cerebral profunda (DBS).',
  },
  'nb3_anatomia::4. Alça Límbica Ventral (ACC / OFC → Accumbens → Pálido Ventral → Tálamo → ACC)': {
    generalFunction:
      'Alça CSTC afetivo-motivacional dedicada à avaliação de valor, prazer antecipatório, recompensa e flexibilidade emocional.',
    pathophysiology:
      'Participa da anedonia (TDM), fissura/adicção (TUS), obsessões afetivas (TOC) e sintomas positivos/motivacionais (esquizofrenia).',
    clinicalCorrelation:
      'Demonstra que os núcleos da base não são apenas motores: sua porção ventral organiza emoção, hábito e tomada de decisão.',
  },
  'nb3_esquizofrenia::Tuberoinfundibular (Prolactina)': {
    generalFunction:
      'Projeção dopaminérgica do hipotálamo para a hipófise anterior que inibe tonicamente a secreção de prolactina via receptores D2.',
    pathophysiology:
      'Intacta no estado basal, sendo perturbada principalmente quando antipsicóticos bloqueiam D2 nos lactótrofos hipofisários.',
    clinicalCorrelation:
      'Sua inibição medicamentosa produz hiperprolactinemia (galactorreia, amenorreia, ginecomastia e disfunção sexual).',
  },
  'nb3_esquizofrenia::Via Tálamo-Cortical Pré-Frontal (↓ Filtro/Cognição)': {
    generalFunction:
      'Conexões recíprocas entre o tálamo mediodorsal e o córtex pré-frontal responsáveis por filtrar estímulos irrelevantes (gating sensorial) e sustentar cognição executiva.',
    pathophysiology:
      'Na esquizofrenia, a redução do filtro tálamo-frontal facilita sobrecarga sensorial e desorganização cognitiva.',
    clinicalCorrelation:
      'Correlaciona-se com prejuízo atencional, de memória de trabalho e lentificação do processamento observados na neuroimagem e neuropsicologia.',
  },
  'nb3_esquizofrenia::Via Tálamo-Temporal Auditiva (↑ Alucinações — STG/Heschl)': {
    generalFunction:
      'Projeção sensorial do corpo geniculado medial/tálamo para o giro temporal superior (STG / giro de Heschl), processando atributos acústicos e fala externa.',
    pathophysiology:
      'Hiperatividade e desconexão com áreas frontais monitoras da fala interna (descarga corolária) levam o cérebro a interpretar pensamentos próprios como vozes externas.',
    clinicalCorrelation:
      'É o correlato neuroanatômico direto das alucinações auditivas verbais típicas da esquizofrenia.',
  },
  'nb4_anatomia::1. Via Serotoninérgica Pré-Frontal (Rafe → CPFvm / OFC / ACC — Freio 5-HT)': {
    generalFunction:
      'Inervação 5-HT dos núcleos da rafe para os córtices pré-frontais mediais e orbitais, modulando regulação emocional, reflexão pré-ação e contenção de impulsos.',
    pathophysiology:
      'A atenuação desse freio facilita impulsividade, ruminação ansiosa/depressiva e agressividade reativa.',
    clinicalCorrelation:
      'Alvo terapêutico central de ISRS/IRSN em transtornos de humor, ansiedade, TOC e controle de impulsos.',
  },
  'nb4_anatomia::2. Via Serotoninérgica Límbico-Periaquedutal (Rafe → Amígdala / PAG — Contenção Reativa)': {
    generalFunction:
      'Modulação serotoninérgica sobre a amígdala e substância cinzenta periaquedutal, elevando o limiar de disparo de medo agudo e agressividade defensiva.',
    pathophysiology:
      'Déficit funcional favorece respostas abruptas de pânico, irritabilidade intensa e agressividade explosiva.',
    clinicalCorrelation:
      'Explica o efeito antipânico e anti-impulsivo de longo prazo dos fármacos serotoninérgicos.',
  },
  'nb4_anatomia::3. Via Dopaminérgica Mesocortical (VTA → DLPFC / CPFvm — Controle Executivo)': {
    generalFunction:
      'Projeção DA da VTA ao córtex pré-frontal, ajustando memória de trabalho, atenção sustentada e flexibilidade cognitiva.',
    pathophysiology:
      'Sua hipofunção contribui para sintomas negativos/cognitivos (esquizofrenia), disfunção executiva e fadiga motivacional (TDM/TUS).',
    clinicalCorrelation:
      'Sinalização dopaminérgica cortical segue uma curva em "U invertido": tanto déficit quanto excesso comprometem o desempenho executivo.',
  },
  'nb4_anatomia::4. Via Dopaminérgica Mesolímbica (VTA → Accumbens / Amígdala — Recompensa e Frustração)': {
    generalFunction:
      'Circuito da VTA ao estriado ventral e amígdala que atribui saliência motivacional, expectativa de recompensa e resposta à frustração.',
    pathophysiology:
      'Hiperativa nos sintomas positivos da esquizofrenia e intoxicação aguda; hipoativa na anedonia depressiva e abstinência.',
    clinicalCorrelation:
      'Alvo direto de antipsicóticos (D2), estabilizadores e abordagens voltadas ao sistema de recompensa.',
  },
  'nb4_anatomia::5. Via Dopaminérgica Nigroestriatal (SNc → Putâmen — Tônus Motor / SEP)': {
    generalFunction:
      'Projeção da substância negra pars compacta para o putâmen e caudado, mantendo fluidez motora, equilíbrio postural e modulação da alça motora.',
    pathophysiology:
      'Intacta na maioria dos transtornos psiquiátricos primários, sendo classicamente afetada por bloqueio D2 medicamentoso ou neurodegeneração (Parkinson).',
    clinicalCorrelation:
      'Monitorar rigorosamente sinais extrapiramidais (rigidez, acatisia, tremor, distonia) ao prescrever antipsicóticos.',
  },
  'nb4_anatomia::6. Projeção Noradrenérgica Ascendente (Locus Coeruleus → Amígdala / DLPFC — Alerta NA)': {
    generalFunction:
      'Sistema de alerta global do tronco cerebral para o córtex e sistema límbico, calibrando foco atencional sob novidade e ativação autonômica sob estresse.',
    pathophysiology:
      'Hiperatividade produz ansiedade somática e insônia; hipoatividade contribui para anergia, sonolência e desatenção.',
    clinicalCorrelation:
      'Modulada por IRSN, bupropiona, mirtazapina e antagonistas α1/β (em sintomas específicos de estresse e alerta).',
  },
  'nb4_anatomia::1. Ativação Límbica de Estresse (Amígdala / BNST → Hipotálamo [3ºV])': {
    generalFunction:
      'Comunica ao núcleo paraventricular do hipotálamo a detecção de ameaça emocional ou estresse sustentado (BNST), disparando a resposta endócrina.',
    pathophysiology:
      'Hiper-reatividade límbica aciona cronicamente o hipotálamo mesmo na ausência de estresse físico agudo.',
    clinicalCorrelation:
      'Conecta diretamente experiências subjetivas de medo ou trauma à fisiologia hormonal sistêmica.',
  },
  'nb4_anatomia::2. Cascata Neuroendócrina (Hipotálamo [CRH] → Hipófise [ACTH → Cortisol])': {
    generalFunction:
      'Via portal hipotálamo-hipofisária onde CRH/AVP estimulam liberação de ACTH e, perifericamente, secreção adrenal de cortisol.',
    pathophysiology:
      'Sustentação prolongada leva a hipercortisolemia funcional (TDM melancólico, TAG severo) ou hiporresponsividade adaptativa em traumas crônicos.',
    clinicalCorrelation:
      'Repercute sobre sono, metabolismo, imunidade, apetite e vulnerabilidade cardiovascular em transtornos mentais graves.',
  },
  'nb4_anatomia::3. Alça de Feedback Negativo (Hipocampo / CPFvm [GR] ⊣ Hipotálamo)': {
    generalFunction:
      'Receptores de glicocorticoides (GR) no hipocampo e CPFvm detectam cortisol circulante e desligam a secreção hipotalâmica de CRH após o estressor.',
    pathophysiology:
      'Excesso crônico de cortisol reduz sensibilidade GR e plasticidade hipocampal, perpetuando um ciclo vicioso de hiperativação.',
    clinicalCorrelation:
      'Mostra por que o controle efetivo do episódio depressivo/traumático é importante para preservar integridade estrutural e cognitiva.',
  },
  'nb4_disruptivos::Desregulação Dopaminérgica Executiva/Frustração (VTA → CPF/Accumbens)': {
    generalFunction:
      'Sinaliza valor esperado e esforço cognitivo, mantendo flexibilidade quando uma recompensa esperada é frustrada.',
    pathophysiology:
      'Falha na predição de recompensa e no tônus DA executivo amplifica a reatividade colérica diante de frustrações menores.',
    clinicalCorrelation:
      'Importante investigar comorbidade com TDAH, que frequentemente agrava a impulsividade e a intolerância à frustração.',
  },
  'nb4_conduta::Hipo-reatividade Empatia/Medo': {
    generalFunction:
      'Conexão amígdala ↔ ínsula anterior voltada à ressonância afetiva diante do sofrimento ou medo alheio.',
    pathophysiology:
      'No perfil com emoções pró-sociais limitadas (LPE), há resposta neural diminuída ao sofrimento de terceiros.',
    clinicalCorrelation:
      'Relaciona-se a menor empatia afetiva e risco aumentado de agressão instrumental se não houver intervenção precoce.',
  },
  'nb4_conduta::Saída Efetora (Amígdala → PAG)': {
    generalFunction:
      'Via descendente executiva de respostas defensivas/agressivas diante de ameaça ou frustração intensa.',
    pathophysiology:
      'Hiper-reativa nos quadros de agressividade impulsiva/reativa sob falha do freio pré-frontal.',
    clinicalCorrelation:
      'Fundamental diferenciar agressão reativa (alta ativação autonômica) de instrumental/planejada para escolher o tratamento adequado.',
  },
  'nb4_conduta::Déficit Modulador Serotoninérgico (Rafe → CPFvm/OFC)': {
    generalFunction:
      'Tônus 5-HT pré-frontal que suporta inibição comportamental e adaptação social flexível.',
    pathophysiology:
      'Sua queda favorece respostas impulsivas e menor modulação emocional diante de conflitos.',
    clinicalCorrelation:
      'Em comorbidades graves ou explosões reativas refratárias, pode guiar manejo farmacológico adjunto.',
  },
  'nb5_borderline::Alteração da Rede DMN (Autoimagem / Ruminação — CPFvm ↔ PCC)': {
    generalFunction:
      'A Rede de Modo Padrão (DMN, ancorada entre CPFvm e córtex cingulado posterior [PCC]) sustenta autorreferência, narrativa biográfica e sentido contínuo de identidade.',
    pathophysiology:
      'No TPB, mostra hiperativação/desacoplamento autorreferencial durante repouso ou estresse interpessoal, alimentando ruminação negativa e instabilidade de identidade.',
    clinicalCorrelation:
      'Relaciona-se à sensação crônica de vazio e autoimagem flutuante; psicoterapias baseadas em mentalização (MBT) e atenção plena (DBT) modulam essa rede.',
  },
  'nb5_clusters::Sistemas Monoaminérgicos (5-HT / NA)': {
    generalFunction:
      'Eixos ascendentes da rafe (5-HT) e do locus coeruleus (NA) que regulam limiar de ansiedade, alerta, impulsividade e flexibilidade comportamental.',
    pathophysiology:
      'Variações direcionais desses sistemas modulam traços de evitação/rigidez (Cluster C), labilidade/impulsividade (Cluster B) e hipervigilância (Cluster A).',
    clinicalCorrelation:
      'Medicamentos monoaminérgicos tratam sintomas-alvo e comorbidades confirmadas, em conjunto com psicoterapia estruturada.',
  },
};

function normalizeKey(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const BY_PATHWAY_NAME = new Map();
for (const [compoundKey, data] of Object.entries(EXACT_PATHWAY_KNOWLEDGE)) {
  const pwName = compoundKey.split('::').slice(1).join('::');
  const norm = normalizeKey(pwName);
  if (norm && !BY_PATHWAY_NAME.has(norm)) {
    BY_PATHWAY_NAME.set(norm, data);
  }
}

const TYPE_FALLBACK = {
  dopamine: {
    generalFunction:
      'Via dopaminérgica que calibra saliência motivacional, recompensa, função executiva e coordenação motora conforme os núcleos conectados.',
    pathophysiology:
      'Alterações no tônus fásico ou tônico de dopamina entre os nós desta projeção desregulam motivação, cognição ou controle motor.',
    clinicalCorrelation:
      'Modulada por antipsicóticos (D2), agonistas parciais e fármacos dopaminérgicos/estabilizadores conforme o domínio clínico predominante.',
  },
  serotonin: {
    generalFunction:
      'Projeção serotoninérgica originada nos núcleos da rafe que regula humor, limiar de ansiedade, flexibilidade cognitiva e contenção de impulsos.',
    pathophysiology:
      'Déficit funcional ou desregulação dos receptores 5-HT pré-frontais e límbicos contribui para instabilidade afetiva, ansiedade ou rigidez comportamental.',
    clinicalCorrelation:
      'Principal alvo de ISRS, IRSN, clomipramina, buspirona e antipsicóticos atípicos com ação antagonista 5-HT2A.',
  },
  noradrenaline: {
    generalFunction:
      'Projeção noradrenérgica originada no locus coeruleus responsável por alerta, vigilância, energia, atenção executiva e resposta autonômica simpática.',
    pathophysiology:
      'Hiper-reatividade amplifica ansiedade somática e hipervigilância; hipofunção contribui para fadiga, apatia e lentificação cognitiva.',
    clinicalCorrelation:
      'Modulada por IRSN, bupropiona, mirtazapina e moduladores adrenérgicos conforme o perfil de sintomas.',
  },
  glutamate_excitatory: {
    generalFunction:
      'Via glutamatérgica excitatória essencial para plasticidade sináptica, aprendizagem associativa, saliência e transmissão rápida entre córtex e núcleos subcorticais.',
    pathophysiology:
      'Tanto hipofunção NMDA quanto hiperexcitabilidade glutamatérgica desregulam a sincronia das redes cortico-límbicas e estriatais.',
    clinicalCorrelation:
      'Implicada em craving, rigidez cognitiva e resistência terapêutica; alvo de moduladores como escetamina intranasal, acamprosato e lamotrigina.',
  },
  gaba_inhibitory: {
    generalFunction:
      'Via GABAérgica inibitória que atua como freio fisiológico para estabilizar oscilações neurais e conter excitação motora ou emocional excessiva.',
    pathophysiology:
      'Perda do tônus inibitório GABAérgico favorece travamento motor, hiperexcitação límbica ou redução da contenção comportamental.',
    clinicalCorrelation:
      'Alvo de benzodiazepínicos (moduladores alostéricos positivos GABA-A) em quadros agudos específicos como catatonia.',
  },
  hpa_endocrine: {
    generalFunction:
      'Eixo neuroendócrino hipotalâmico-hipofisário que integra sinais límbicos e modula secreção hormonal (cortisol ou prolactina) com retroalimentação negativa.',
    pathophysiology:
      'Ativação sustentada por estresse ou perda do freio dopaminérgico tônico gera desequilíbrio hormonal com repercussões sistêmicas e centrais.',
    clinicalCorrelation:
      'Avaliado clinicamente por sintomas neuroendócrinos, padrão de sono, resposta ao estresse e monitorização laboratorial dirigida quando indicada.',
  },
};

export function resolvePathwayFocusedKnowledge({
  submoduleId = null,
  pharmaSubmoduleId = null,
  submoduleLabel = '',
  pathwayName = '',
  pathwayType = 'dopamine',
  nodeLabels = [],
  effectLabel = null,
} = {}) {
  const candidates = [
    submoduleId ? `${submoduleId}::${pathwayName}` : null,
    pharmaSubmoduleId ? `${pharmaSubmoduleId}::${pathwayName}` : null,
  ].filter(Boolean);

  let found = null;
  for (const key of candidates) {
    if (EXACT_PATHWAY_KNOWLEDGE[key]) {
      found = EXACT_PATHWAY_KNOWLEDGE[key];
      break;
    }
  }

  if (!found) {
    found = BY_PATHWAY_NAME.get(normalizeKey(pathwayName)) || null;
  }

  if (!found) {
    const base = TYPE_FALLBACK[pathwayType] || TYPE_FALLBACK.dopamine;
    const traj = nodeLabels.length > 0 ? nodeLabels.join(' → ') : 'os núcleos conectados';
    found = {
      generalFunction: `${base.generalFunction} Trajeto desta projeção: ${traj}.`,
      pathophysiology: base.pathophysiology,
      clinicalCorrelation: base.clinicalCorrelation,
    };
  }

  const contextHeading = submoduleLabel
    ? `Fisiopatologia nesta Via — ${submoduleLabel}`
    : 'Fisiopatologia nesta Via';

  const clinicalCorrelation = effectLabel
    ? `${found.clinicalCorrelation} Efeito do fármaco ativo nesta via: ${effectLabel}.`
    : found.clinicalCorrelation;

  return {
    generalFunction: found.generalFunction,
    pathophysiology: found.pathophysiology,
    clinicalCorrelation,
    contextHeading,
  };
}
