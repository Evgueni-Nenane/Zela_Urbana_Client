/* Zela Urbana · dados de referência
   Valores fechados a 09/12/2026. A aplicação não tem back-end: estes dados
   alimentam os detalhes e os gráficos, e os fragmentos HTML repetem os
   mesmos números para leitura directa. */
window.ZELA = {
  referencia: "09/12/2026",
  totais: {
    ocorrencias: 1284,
    resolvidas: 812,
    emAberto: 436,
    tempoMedio: "4,2 dias",
    bairros: 11,
  },
  estados: {
    reportada: { nome: "Reportada", classe: "reportada", icone: "flag" },
    analise: { nome: "Em análise", classe: "analise", icone: "magnifying-glass" },
    resolucao: { nome: "Em resolução", classe: "resolucao", icone: "wrench" },
    resolvida: { nome: "Resolvida", classe: "resolvida", icone: "circle-check" },
    cancelada: { nome: "Cancelada", classe: "cancelada", icone: "ban" },
    fora: { nome: "Fora do prazo", classe: "fora", icone: "triangle-exclamation" }
  },
  categorias: {
    iluminacao: { nome: "Iluminação", icone: "lightbulb" },
    agua: { nome: "Água", icone: "droplet" },
    drenagem: { nome: "Drenagem", icone: "water" },
    vias: { nome: "Vias", icone: "road" },
    residuos: { nome: "Resíduos", icone: "trash" }
  },
  ocorrencias: {
    "MPT-2026-000127": {
      id: "MPT-2026-000127",
      titulo: "Poste apagado há três noites",
      categoria: "iluminacao",
      rua: "Av. Eduardo Mondlane",
      bairro: "Polana Cimento",
      estado: "reportada",
      data: "09/12/2026",
      actualizacao: "09/12/2026",
      descricao: "O poste em frente ao número 318 está apagado desde a noite de domingo. A rua fica sem iluminação num troço de cerca de 80 metros.",
      lat: -25.9662,
      lng: 32.5981,
      entidade: "EDM",
      derivacao: "Infulene",
      prazo: "14/12/2026",
      diasAberto: 0,
      publico: true,
      historico: [
        { estado: "reportada", data: "09/12/2026 08:42", nota: "Ocorrência registada pelo cidadão." },
        { estado: "analise", data: "09/12/2026 10:15", nota: "Recebida pela EDM para triagem." }
      ]
    },
    "MPT-2026-000126": {
      id: "MPT-2026-000126",
      titulo: "Vala entupida junto ao mercado",
      categoria: "drenagem",
      rua: "Av. 24 de Julho",
      bairro: "Chamanculo",
      estado: "analise",
      data: "08/12/2026",
      actualizacao: "09/12/2026",
      descricao: "A vala de drenagem está entupida com resíduos e a água acumula junto à entrada do mercado. O problema agrava-se quando chove.",
      lat: -25.9458,
      lng: 32.5731,
      entidade: "Conselho Municipal",
      derivacao: "Unidade Norte",
      prazo: "12/12/2026",
      diasAberto: 1,
      publico: true,
      historico: [
        { estado: "reportada", data: "08/12/2026 14:20", nota: "Ocorrência registada." },
        { estado: "analise", data: "09/12/2026 09:05", nota: "Encaminhada para a Unidade Norte." }
      ]
    },
    "MPT-2026-000124": {
      id: "MPT-2026-000124",
      titulo: "Fuga de água na via, junto ao nº 214",
      categoria: "agua",
      rua: "Av. 24 de Julho",
      bairro: "Malhangalene",
      estado: "resolucao",
      data: "07/12/2026",
      actualizacao: "09/12/2026",
      descricao: "Fuga de água na berma da estrada. A equipa já isolou a conduta e está a reparar a ligação.",
      lat: -25.9584,
      lng: 32.5726,
      entidade: "FIPAG",
      derivacao: "Zona Centro",
      prazo: "10/12/2026",
      diasAberto: 2,
      publico: true,
      historico: [
        { estado: "reportada", data: "07/12/2026 11:30", nota: "Ocorrência registada." },
        { estado: "analise", data: "08/12/2026 08:20", nota: "Equipa técnica no local." },
        { estado: "resolucao", data: "09/12/2026 07:55", nota: "Reparação em curso." }
      ]
    },
    "MPT-2026-000121": {
      id: "MPT-2026-000121",
      titulo: "Contentores por recolher desde segunda-feira",
      categoria: "residuos",
      rua: "Rua da Mafalala",
      bairro: "Mafalala",
      estado: "reportada",
      data: "05/12/2026",
      actualizacao: "05/12/2026",
      descricao: "Três contentores estão cheios e o lixo acumula-se na berma. A última recolha foi na segunda-feira.",
      lat: -25.9551,
      lng: 32.5624,
      entidade: "Conselho Municipal",
      derivacao: "Unidade Norte",
      prazo: "08/12/2026",
      diasAberto: 4,
      publico: true,
      historico: [
        { estado: "reportada", data: "05/12/2026 17:10", nota: "Ocorrência registada." }
      ]
    },
    "MPT-2026-000118": {
      id: "MPT-2026-000118",
      titulo: "Buraco na faixa de rodagem",
      categoria: "vias",
      rua: "Av. Julius Nyerere",
      bairro: "Alto-Maé",
      estado: "analise",
      data: "04/12/2026",
      actualizacao: "08/12/2026",
      descricao: "Buraco com cerca de um metro na faixa da direita. Os carros desviam para a faixa contrária.",
      lat: -25.9721,
      lng: 32.5922,
      entidade: "Conselho Municipal",
      derivacao: "Unidade Sul",
      prazo: "11/12/2026",
      diasAberto: 5,
      publico: true,
      historico: [
        { estado: "reportada", data: "04/12/2026 09:40", nota: "Ocorrência registada." },
        { estado: "analise", data: "08/12/2026 15:12", nota: "Sinalização provisória colocada." }
      ]
    },
    "MPT-2026-000113": {
      id: "MPT-2026-000113",
      titulo: "Candeeiro intermitente no cruzamento",
      categoria: "iluminacao",
      rua: "Av. Samora Machel",
      bairro: "Maxaquene",
      estado: "resolvida",
      data: "02/12/2026",
      actualizacao: "06/12/2026",
      descricao: "O candeeiro piscava durante toda a noite. A lâmpada foi substituída e o circuito testado.",
      lat: -25.9487,
      lng: 32.5905,
      entidade: "EDM",
      derivacao: "KaMavota",
      prazo: "07/12/2026",
      diasAberto: 0,
      publico: true,
      historico: [
        { estado: "reportada", data: "02/12/2026 19:05", nota: "Ocorrência registada." },
        { estado: "analise", data: "03/12/2026 08:15", nota: "Equipa programada." },
        { estado: "resolucao", data: "04/12/2026 10:30", nota: "Substituição da lâmpada." },
        { estado: "resolvida", data: "06/12/2026 16:40", nota: "Circuito testado e ocorrência encerrada." }
      ]
    },
    "MPT-2026-000104": {
      id: "MPT-2026-000104",
      titulo: "Contentores por recolher",
      categoria: "residuos",
      rua: "Rua da Mafalala",
      bairro: "Mafalala",
      estado: "cancelada",
      data: "24/11/2026",
      actualizacao: "26/11/2026",
      descricao: "Ocorrência cancelada após verificação no local: os contentores já tinham sido recolhidos.",
      lat: -25.9548,
      lng: 32.5617,
      entidade: "Conselho Municipal",
      derivacao: "Unidade Norte",
      prazo: "28/11/2026",
      diasAberto: 0,
      publico: true,
      historico: [
        { estado: "reportada", data: "24/11/2026 08:10", nota: "Ocorrência registada." },
        { estado: "cancelada", data: "26/11/2026 11:45", nota: "Verificação no local; situação já resolvida." }
      ]
    },
    "MPT-2026-000098": {
      id: "MPT-2026-000098",
      titulo: "Poste caído na Av. Julius Nyerere",
      categoria: "iluminacao",
      rua: "Av. Julius Nyerere",
      bairro: "Alto-Maé",
      estado: "resolucao",
      data: "01/12/2026",
      actualizacao: "09/12/2026",
      descricao: "Poste de iluminação caído na berma, com risco para peões. A equipa está no local a remover a estrutura.",
      lat: -25.9708,
      lng: 32.5901,
      entidade: "EDM",
      derivacao: "Infulene",
      prazo: "05/12/2026",
      diasAberto: 4,
      publico: false,
      historico: [
        { estado: "reportada", data: "01/12/2026 07:30", nota: "Ocorrência registada." },
        { estado: "analise", data: "02/12/2026 09:10", nota: "Equipa de emergência mobilizada." },
        { estado: "resolucao", data: "05/12/2026 14:00", nota: "Poste removido; reposição em curso." }
      ]
    },
    "MPT-2026-000106": {
      id: "MPT-2026-000106",
      titulo: "Cabo eléctrico solto no quarteirão",
      categoria: "iluminacao",
      rua: "Rua da Beira",
      bairro: "Chamanculo",
      estado: "analise",
      data: "02/12/2026",
      actualizacao: "09/12/2026",
      descricao: "Cabo de baixa tensão solto junto ao muro do quarteirão. A zona foi isolada.",
      lat: -25.9465,
      lng: 32.5748,
      entidade: "EDM",
      derivacao: "KaMavota",
      prazo: "07/12/2026",
      diasAberto: 2,
      publico: true,
      historico: [
        { estado: "reportada", data: "02/12/2026 10:20", nota: "Ocorrência registada." },
        { estado: "analise", data: "09/12/2026 08:40", nota: "Aguarda equipa de rede." }
      ]
    },
    "MPT-2026-000109": {
      id: "MPT-2026-000109",
      titulo: "Candeeiro apagado na Rua da Beira",
      categoria: "iluminacao",
      rua: "Rua da Beira",
      bairro: "Malhangalene",
      estado: "reportada",
      data: "03/12/2026",
      actualizacao: "08/12/2026",
      descricao: "Dois candeeiros apagados no mesmo troço. A rua fica escura a partir das 18 horas.",
      lat: -25.9577,
      lng: 32.5719,
      entidade: "EDM",
      derivacao: "Infulene",
      prazo: "08/12/2026",
      diasAberto: 1,
      publico: false,
      historico: [
        { estado: "reportada", data: "03/12/2026 18:15", nota: "Ocorrência registada." }
      ]
    },
    "MPT-2026-000115": {
      id: "MPT-2026-000115",
      titulo: "Poste inclinado junto à escola",
      categoria: "iluminacao",
      rua: "Av. Eduardo Mondlane",
      bairro: "Polana Cimento",
      estado: "resolucao",
      data: "05/12/2026",
      actualizacao: "09/12/2026",
      descricao: "Poste inclinado após colisão. A estrutura está escorada e a substituição foi agendada.",
      lat: -25.9651,
      lng: 32.5966,
      entidade: "EDM",
      derivacao: "KaMavota",
      prazo: "09/12/2026",
      diasAberto: 0,
      publico: false,
      historico: [
        { estado: "reportada", data: "05/12/2026 08:05", nota: "Ocorrência registada." },
        { estado: "analise", data: "06/12/2026 10:30", nota: "Vistoria técnica." },
        { estado: "resolucao", data: "08/12/2026 15:20", nota: "Poste escorado; substituição agendada." }
      ]
    },
    "MPT-2026-000122": {
      id: "MPT-2026-000122",
      titulo: "Iluminação intermitente no cruzamento",
      categoria: "iluminacao",
      rua: "Av. Samora Machel",
      bairro: "Maxaquene",
      estado: "analise",
      data: "06/12/2026",
      actualizacao: "09/12/2026",
      descricao: "A iluminação do cruzamento liga e desliga. O problema parece estar no quadro de comando.",
      lat: -25.9492,
      lng: 32.5898,
      entidade: "EDM",
      derivacao: "KaMavota",
      prazo: "09/12/2026",
      diasAberto: 0,
      publico: true,
      historico: [
        { estado: "reportada", data: "06/12/2026 20:40", nota: "Ocorrência registada." },
        { estado: "analise", data: "09/12/2026 07:50", nota: "Diagnóstico do quadro em curso." }
      ]
    },
    "MPT-2026-000125": {
      id: "MPT-2026-000125",
      titulo: "Lâmpada fundida na Av. 24 de Julho",
      categoria: "iluminacao",
      rua: "Av. 24 de Julho",
      bairro: "Baixa",
      estado: "reportada",
      data: "08/12/2026",
      actualizacao: "09/12/2026",
      descricao: "Lâmpada fundida no poste junto à paragem. A zona tem pouca visibilidade à noite.",
      lat: -25.9715,
      lng: 32.5752,
      entidade: "EDM",
      derivacao: "Infulene",
      prazo: "09/12/2026",
      diasAberto: 0,
      publico: true,
      historico: [
        { estado: "reportada", data: "08/12/2026 21:10", nota: "Ocorrência registada." }
      ]
    }
  }
};
