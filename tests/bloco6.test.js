"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { criarAmbiente, carregar } = require("./_dom.js");

const raiz = path.join(__dirname, "..");

function ler(relativo) {
  return fs.readFileSync(path.join(raiz, relativo), "utf8");
}

function normalizarTexto(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function instalarBase(ambiente, app) {
  const ZELA = ambiente.win.ZELA = ambiente.win.ZELA || {};
  ZELA.app = app || "publico";
  ZELA.ocorrencias = {};
  ZELA.ocorrenciasTodas = {};
  ZELA.categorias = {
    iluminacao: { nome: "Iluminação", icone: "lightbulb" },
    agua: { nome: "Água", icone: "droplet" },
    drenagem: { nome: "Drenagem", icone: "water" },
    vias: { nome: "Vias", icone: "road" },
    residuos: { nome: "Resíduos", icone: "trash" }
  };
  ZELA.CHAVES_CATEGORIA = {
    iluminacao: "iluminacao",
    agua: "agua",
    drenagem: "drenagem",
    vias: "vias",
    residuos: "residuos",
    administracao: "administracao",
    "administracao municipal": "administracao"
  };
  ZELA.ICONES_CATEGORIA = {
    iluminacao: "lightbulb",
    agua: "droplet",
    drenagem: "water",
    vias: "road",
    residuos: "trash",
    administracao: "building"
  };
  ZELA.estados = {
    reportada: { nome: "Recebida", classe: "reportada", icone: "flag" },
    resolucao: { nome: "Em acompanhamento", classe: "resolucao", icone: "wrench" },
    resolvida: { nome: "Resolvida", classe: "resolvida", icone: "circle-check" },
    cancelada: { nome: "Recusada", classe: "cancelada", icone: "ban" }
  };
  ZELA.ESTADO_API_PARA_UI = {
    PENDING: "reportada",
    IN_PROGRESS: "resolucao",
    RESOLVED: "resolvida",
    REJECTED: "cancelada"
  };
  ZELA.ESTADO_UI_PARA_API = {
    reportada: "PENDING",
    resolucao: "IN_PROGRESS",
    resolvida: "RESOLVED",
    cancelada: "REJECTED"
  };
  const parametros = () => {
    const hash = (ambiente.win.location.hash || "").replace(/^#\/?/, "");
    const partes = hash.split("?");
    const params = {};
    if (partes[1]) {
      partes[1].split("&").forEach((par) => {
        const p = par.split("=");
        if (p[0]) params[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || "");
      });
    }
    const segmentos = (partes[0] || "").split("/").filter(Boolean);
    const area = segmentos.length > 1 ? segmentos.shift() : "";
    return { area, rota: segmentos.join("/"), params };
  };
  ZELA.util = {
    normalizarTexto,
    sprite: () => "../assets/fa/icones.svg#",
    hrefRota(rota, params) {
      const prefixo = ZELA.app && ZELA.app !== "publico" ? ZELA.app + "/" : "";
      let destino = "#/" + prefixo + (rota || "");
      if (params && params.id) destino += "?id=" + encodeURIComponent(params.id);
      return destino;
    },
    chaveCategoria(categoria) {
      const nome = normalizarTexto(categoria && categoria.name);
      return ZELA.CHAVES_CATEGORIA[nome] || ("cat-" + (categoria && categoria.id));
    },
    formatarDataOcorrencia(valor, comHora) {
      if (!valor) return "—";
      const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(valor));
      if (!m) return String(valor);
      return m[3] + "/" + m[2] + "/" + m[1] + (comHora && m[4] ? " " + m[4] + ":" + m[5] : "");
    },
    resolverUrlImagem(url) { return url ? String(url) : ""; },
    carregarImagemAutenticada() {},
    parametros,
    hrefRotaBase: null
  };
  return ZELA;
}

function pedidoControlado(ambiente) {
  const diferido = ambiente.jQuery.Deferred();
  const jq = {
    done: diferido.done,
    fail: diferido.fail,
    always: diferido.always,
    abort() {}
  };
  return {
    jq,
    resolver(dados) { diferido.resolve(dados); },
    rejeitar(xhr) { diferido.reject(xhr); }
  };
}

function apiOcorrencia(extra) {
  return Object.assign({
    occurrenceId: "OC-1",
    title: "Lâmpada apagada",
    description: "Rua sem luz",
    status: "PENDING",
    categoryId: 1,
    categoryName: "Iluminação",
    street: "Av. Julius Nyerere",
    neighborhoodId: 10,
    neighborhoodName: "Polana",
    administrativePostId: 20,
    administrativePostName: "Posto Central",
    districtId: 30,
    districtName: "Distrito Municipal 1",
    districtType: "MUNICIPAL_DISTRICT",
    provinceId: 40,
    provinceName: "Maputo",
    latitude: -25.966,
    longitude: 32.58,
    registrationDate: "2026-12-01T08:00:00",
    lastUpdateDate: "2026-12-02T09:30:00",
    urls: [],
    derivationId: 1,
    derivationName: "Derivação Centro",
    derivationActive: true,
    responsibleEntityId: null
  }, extra || {});
}

function prepararDados(app, opcoes) {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, app || "publico");
  ZELA.sessao = {
    activa: () => true,
    utilizador: () => ({ derivationId: 1, derivationName: "Derivação Centro" }),
    temPermissao: () => true,
    temAlgumaPermissao: () => true,
    utilizadorId: () => 99
  };
  if (opcoes && opcoes.contexto) ZELA.contexto = opcoes.contexto;
  ambiente.win.ZelaAPI = {
    mensagemErro: (xhr) => (xhr && xhr.mensagem) || "Erro da API",
    ocorrenciasPublicas: () => pedidoControlado(ambiente).jq,
    minhasOcorrencias: () => pedidoControlado(ambiente).jq,
    listarOcorrencias: () => pedidoControlado(ambiente).jq,
    obterOcorrencia: () => pedidoControlado(ambiente).jq,
    obterOcorrenciaPublica: () => pedidoControlado(ambiente).jq,
    historico: () => pedidoControlado(ambiente).jq,
    historicoPublico: () => pedidoControlado(ambiente).jq,
    atribuicoes: () => pedidoControlado(ambiente).jq,
    entidadesElegiveis: () => pedidoControlado(ambiente).jq,
    categorias: () => pedidoControlado(ambiente).jq
  };
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  carregar(ambiente, "assets/js/ocorrencias/dados.js");
  return ambiente;
}

function criarApiControlada(ambiente, metodos) {
  const chamadas = {};
  const controlos = {};
  const api = {
    mensagemErro: (xhr) => (xhr && xhr.mensagem) || "Erro da API"
  };
  Object.keys(metodos).forEach((nome) => {
    api[nome] = function (...args) {
      chamadas[nome] = chamadas[nome] || [];
      chamadas[nome].push(args);
      const controlo = metodos[nome](...args);
      if (controlo && controlo._fila) {
        controlos[nome] = controlos[nome] || [];
        controlos[nome].push(controlo);
      } else {
        controlos[nome] = controlos[nome] || [];
        controlos[nome].push(controlo);
      }
      return controlo.jq || controlo;
    };
  });
  ambiente.win.ZelaAPI = api;
  return { api, chamadas, controlos };
}

function controloSimples(ambiente) {
  const diferido = ambiente.jQuery.Deferred();
  return {
    jq: {
      done: diferido.done,
      fail: diferido.fail,
      always: diferido.always,
      abort() {}
    },
    resolver(dados) { diferido.resolve(dados); },
    rejeitar(xhr) { diferido.reject(xhr); }
  };
}

test("dados normaliza a lista pública, deduplica pedidos e distingue estados de leitura", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const api = criarApiControlada(ambiente, {
    ocorrenciasPublicas: () => controloSimples(ambiente)
  });
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  carregar(ambiente, "assets/js/ocorrencias/dados.js");
  const dados = ZELA.dadosOcorrencias;

  assert.equal(dados.estadoListaPublica(), null);
  dados.carregar("mapa");
  dados.carregar("mapa");
  assert.equal(api.chamadas.ocorrenciasPublicas.length, 1);
  assert.equal(dados.estadoListaPublica(), null, "em curso não é sucesso");

  api.controlos.ocorrenciasPublicas[0].resolver([apiOcorrencia()]);
  const estado = dados.estadoListaPublica();
  assert.equal(estado.situacao, "sucesso");
  assert.equal(ZELA.ocorrencias["OC-1"].titulo, "Lâmpada apagada");
  assert.equal(ZELA.ocorrencias["OC-1"].estado, "reportada");
  assert.equal(ZELA.ocorrencias["OC-1"].categoria, "iluminacao");
  assert.equal(dados.ordenadas().length, 1);
});

test("dados ignora respostas antigas depois de invalidar a lista", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const api = criarApiControlada(ambiente, {
    ocorrenciasPublicas: () => controloSimples(ambiente)
  });
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  carregar(ambiente, "assets/js/ocorrencias/dados.js");
  const dados = ZELA.dadosOcorrencias;

  dados.carregar("mapa");
  dados.invalidarDadosAfectados("OC-1");
  dados.carregar("mapa");
  assert.equal(api.chamadas.ocorrenciasPublicas.length, 2);

  const antigo = api.controlos.ocorrenciasPublicas[0];
  const recente = api.controlos.ocorrenciasPublicas[1];
  recente.resolver([apiOcorrencia({ occurrenceId: "OC-2", title: "Nova" })]);
  antigo.resolver([apiOcorrencia({ occurrenceId: "OC-ANTIGA", title: "Antiga" })]);

  assert.equal(ZELA.ocorrencias["OC-ANTIGA"], undefined);
  assert.ok(ZELA.ocorrencias["OC-2"]);
  assert.equal(dados.estadoListaPublica().situacao, "sucesso");
});

test("dados registra falha de leitura sem confundir com vazio e recupera no retry", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const api = criarApiControlada(ambiente, {
    ocorrenciasPublicas: () => controloSimples(ambiente)
  });
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  carregar(ambiente, "assets/js/ocorrencias/dados.js");
  const dados = ZELA.dadosOcorrencias;

  dados.carregar("mapa");
  api.controlos.ocorrenciasPublicas[0].rejeitar({ status: 503, mensagem: "Indisponível" });
  assert.equal(dados.estadoListaPublica().situacao, "falha");
  assert.equal(dados.estadoListaPublica().erro.status, 503);
  assert.deepEqual(Object.keys(ZELA.ocorrencias), []);

  dados.invalidarDadosAfectados();
  dados.carregar("mapa");
  api.controlos.ocorrenciasPublicas[1].resolver([]);
  assert.equal(dados.estadoListaPublica().situacao, "sucesso");
  assert.deepEqual(dados.estadoListaPublica().dados, []);
  assert.equal(dados.vazioPorEscopo(), false);
});

test("dados invalida listas, detalhe, histórico, atribuições e elegíveis afectados", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "entidade");
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  const invalidados = [];
  ZELA.pedidos.invalidar = (chave) => invalidados.push(chave);
  carregar(ambiente, "assets/js/ocorrencias/dados.js");

  ZELA.dadosOcorrencias.invalidarDadosAfectados("OC-9");
  assert.deepEqual(invalidados, [
    "publico:lista",
    "cidadao:minhas",
    "interna:lista",
    "publico:detalhe:OC-9",
    "publico:historico:OC-9",
    "interna:detalhe:OC-9",
    "interna:historico:OC-9",
    "interna:atribuicoes:OC-9",
    "interna:elegiveis:OC-9",
    "ocorrencia:verificar:OC-9"
  ]);
});

test("vazio por âmbito só é afirmado em entidade/admin com escopo activo e dados fora do âmbito", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "entidade");
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  carregar(ambiente, "assets/js/ocorrencias/dados.js");
  const dados = ZELA.dadosOcorrencias;

  ZELA.ocorrenciasTodas = { A: { id: "A" } };
  ZELA.ocorrencias = {};
  ZELA.filtroEscopoEntidade = {};
  assert.equal(dados.vazioPorEscopo(), false, "sem escopo não é vazio por âmbito");

  ZELA.filtroEscopoEntidade = { derivacaoId: 2 };
  assert.equal(dados.vazioPorEscopo(), true);
  ZELA.ocorrencias = { B: { id: "B" } };
  assert.equal(dados.vazioPorEscopo(), false, "há ocorrências no âmbito");

  ZELA.app = "publico";
  ZELA.filtroEscopoEntidade = { derivacaoId: 2 };
  ZELA.ocorrencias = {};
  assert.equal(dados.vazioPorEscopo(), false, "público não tem escopo de entidade");
});

test("preparar distribuição escolhe pendente dentro do âmbito, actualiza URL e carrega detalhe", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "entidade");
  ZELA.sessao = {
    activa: () => true,
    utilizador: () => ({ derivationId: 1, derivationName: "Derivação Centro" }),
    temPermissao: () => true,
    temAlgumaPermissao: () => true
  };
  const substituidos = [];
  ZELA.contexto = {
    valorCampo: (chave) => (chave === "escopo-select" ? "2" : null),
    substituirUrl: (url) => substituidos.push(url)
  };
  const api = criarApiControlada(ambiente, {
    listarOcorrencias: () => controloSimples(ambiente),
    obterOcorrencia: () => controloSimples(ambiente),
    historico: () => controloSimples(ambiente)
  });
  api.api.sessaoActiva = () => true;
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  carregar(ambiente, "assets/js/ocorrencias/dados.js");
  const dados = ZELA.dadosOcorrencias;
  const params = {};
  const contexto = { activo: () => true };

  let resolvido = false;
  dados.preparar("distribuicao", params, contexto).done(() => { resolvido = true; });
  api.controlos.listarOcorrencias[0].resolver([
    apiOcorrencia({
      occurrenceId: "OC-FORA",
      derivationId: 3,
      derivationName: "Derivação Norte",
      registrationDate: "2026-11-01T08:00:00"
    }),
    apiOcorrencia({
      occurrenceId: "OC-DENTRO",
      derivationId: 2,
      derivationName: "Derivação Centro",
      registrationDate: "2026-12-05T08:00:00"
    })
  ]);
  assert.equal(params.id, "OC-DENTRO");
  assert.equal(api.chamadas.obterOcorrencia.length, 1);
  assert.equal(api.chamadas.obterOcorrencia[0][0], "OC-DENTRO");
  assert.equal(substituidos[0], "#/entidade/distribuicao?id=OC-DENTRO");

  api.controlos.obterOcorrencia[0].resolver(apiOcorrencia({
    occurrenceId: "OC-DENTRO",
    derivationId: 2,
    derivationName: "Derivação Centro"
  }));
  assert.equal(resolvido, true);
  assert.ok(ZELA.ocorrencias["OC-DENTRO"]);
  assert.equal(api.chamadas.historico.length, 1);
  api.controlos.historico[0].resolver([]);
  assert.equal(ZELA.ocorrencias["OC-DENTRO"].historicoCarregado, true);
});

test("categorias usa o catálogo normalizado, deduplica, mantém cache e recupera de falha", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "entidade");
  const api = criarApiControlada(ambiente, {
    categorias: () => controloSimples(ambiente)
  });
  let aplicacoes = 0;
  let filaAplicacoes = 0;
  let eventos = 0;
  ZELA.filtrosMapa = { aplicar: () => { aplicacoes += 1; } };
  ZELA.fila = { aplicarFiltro: () => { filaAplicacoes += 1; } };
  ambiente.jQuery(ambiente.documento).on("zela:categorias", () => { eventos += 1; });
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  carregar(ambiente, "assets/js/nucleo/categorias.js");
  const categoriasApi = ZELA.categoriasApi;

  assert.equal(categoriasApi.estado(), null);
  let primeiro = null;
  categoriasApi.carregar().done((resultado) => { primeiro = resultado; });
  categoriasApi.carregar().done(() => {});
  assert.equal(api.chamadas.categorias.length, 1, "leituras em curso são deduplicadas");

  api.controlos.categorias[0].rejeitar({ status: 503, mensagem: "Indisponível" });
  assert.equal(primeiro.situacao, "falha");
  assert.equal(categoriasApi.estado().situacao, "falha");
  assert.equal(categoriasApi.lista().length, 0);

  categoriasApi.carregar().done(() => {});
  assert.equal(api.chamadas.categorias.length, 2, "retry após falha volta a pedir");
  api.controlos.categorias[1].resolver([
    { id: 1, name: "Iluminação" },
    { id: 2, name: "Água" }
  ]);

  assert.equal(categoriasApi.estado().situacao, "sucesso");
  assert.deepEqual(categoriasApi.lista().map((c) => c.name), ["Iluminação", "Água"]);
  assert.equal(ZELA.categorias.iluminacao.nome, "Iluminação");
  assert.equal(aplicacoes, 1);
  assert.equal(filaAplicacoes, 1);
  assert.equal(eventos, 1);

  let cache = null;
  categoriasApi.garantir().done((resultado) => { cache = resultado; });
  assert.equal(cache.situacao, "sucesso");
  assert.equal(api.chamadas.categorias.length, 2, "catálogo em cache não repete pedido");

  categoriasApi.carregar({ forcar: true }).done(() => {});
  assert.equal(api.chamadas.categorias.length, 3, "forçar renova o catálogo");
  api.controlos.categorias[2].resolver([{ id: 1, name: "Iluminação" }]);
});

test("categorias expõe falha normalizada quando falta a API sem lançar erro", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const errosRegistados = [];
  ambiente.win.console = {
    error(erro) { errosRegistados.push(erro); },
    log() {}
  };
  carregar(ambiente, "assets/js/nucleo/pedidos.js");
  carregar(ambiente, "assets/js/nucleo/categorias.js");

  let resultado = null;
  ZELA.categoriasApi.carregar().done((res) => { resultado = res; });
  assert.equal(resultado.situacao, "falha");
  assert.equal(resultado.erro.classificacao, "programacao");
  assert.equal(resultado.erro.status, 0);
  assert.equal(errosRegistados.length, 1, "o erro de programação é registado");
});

test("detalhe público e histórico distinguem carregamento, falha, vazio e sucesso", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const app = ambiente.dom.documento._raiz[0];
  const detalhe = ambiente.dom.criarNo("div", { "data-detalhe": "", "data-detalhe-id": "OC-1" }, app);
  ambiente.dom.criarNo("span", { "data-campo": "protocolo" }, detalhe);
  const historico = ambiente.dom.criarNo("div", { "data-historico": "" }, detalhe);
  ZELA.sessao = { activa: () => false, temPermissao: () => false, utilizador: () => null };
  let estadoDetalhe = null;
  let estadoHistorico = null;
  ZELA.dadosOcorrencias = {
    estadoDetalhePublico: () => estadoDetalhe,
    estadoHistoricoPublico: () => estadoHistorico,
    estadoLista: () => null,
    vazioPorEscopo: () => false
  };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/ocorrencias/detalhe.js");
  const $ = ambiente.jQuery;
  const detalheApi = ZELA.detalhe;

  detalheApi.preencher("ocorrencia", { id: "OC-1" });
  assert.equal($(detalhe).prop("hidden"), true);
  assert.ok($("[data-vazio-detalhe]").length);
  assert.equal($("[data-vazio-detalhe]").attr("data-estado-leitura"), "carregando");

  estadoDetalhe = {
    situacao: "falha",
    erro: { classificacao: "tempo", status: 0, mensagem: "Tempo esgotado" }
  };
  detalheApi.preencher("ocorrencia", { id: "OC-1" });
  assert.equal($("[data-vazio-detalhe]").attr("data-estado-leitura"), "erro");
  assert.ok($("[data-vazio-detalhe] [data-recarregar]").length);
  assert.ok($("[data-vazio-detalhe]").text().includes("demorou demasiado"));

  estadoDetalhe = { situacao: "falha", erro: { classificacao: "nao-encontrado", status: 404 } };
  detalheApi.preencher("ocorrencia", { id: "OC-1" });
  assert.ok($("[data-vazio-detalhe]").text().includes("Ocorrência não encontrada"));

  estadoDetalhe = { situacao: "sucesso", dados: { occurrenceId: "OC-1" } };
  ZELA.ocorrencias = {
    "OC-1": {
      id: "OC-1",
      titulo: "Lâmpada apagada",
      descricao: "Rua sem luz",
      rua: "Av. Julius Nyerere",
      bairro: "Polana",
      categoria: "iluminacao",
      categoriaNome: "Iluminação",
      estado: "reportada",
      estadoNome: "Recebida",
      data: "01/12/2026",
      actualizacao: "02/12/2026 09:30",
      entidade: "",
      derivacao: "",
      lat: -25.966,
      lng: 32.58,
      fotografias: [],
      historico: [],
      historicoCarregado: false
    }
  };
  estadoHistorico = null;
  detalheApi.preencher("ocorrencia", { id: "OC-1" });
  assert.equal($(detalhe).prop("hidden"), false);
  assert.equal($("[data-vazio-detalhe]").length, 0);
  assert.equal($("[data-campo='protocolo']").text(), "OC-1");
  assert.equal($(historico).text().includes("A carregar histórico"), true);

  estadoHistorico = { situacao: "falha", erro: { classificacao: "http", status: 500, mensagem: "Sem histórico" } };
  detalheApi.preencher("ocorrencia", { id: "OC-1" });
  assert.ok($(historico).find("[data-estado-leitura='erro']").length);

  estadoHistorico = { situacao: "sucesso", dados: [] };
  ZELA.ocorrencias["OC-1"].historico = [];
  ZELA.ocorrencias["OC-1"].historicoCarregado = true;
  detalheApi.preencher("ocorrencia", { id: "OC-1" });
  assert.ok($(historico).text().includes("Sem alterações de estado registadas"));

  ZELA.ocorrencias["OC-1"].historico = [
    { estado: "reportada", estadoNome: "Recebida", data: "01/12/2026 08:00", nota: "", autor: "" },
    { estado: "resolucao", estadoNome: "Em acompanhamento", data: "02/12/2026 09:30", nota: "", autor: "" }
  ];
  detalheApi.preencher("ocorrencia", { id: "OC-1" });
  assert.equal($(historico).attr("data-classificacao"), "sucesso");
  assert.ok($(historico).text().includes("Recebida"));
  assert.ok($(historico).text().includes("Em acompanhamento"));
});

test("detalhe da distribuição mantém a grelha visível e usa estado .distribuicao-vazio", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "entidade");
  const app = ambiente.dom.documento._raiz[0];
  const detalhe = ambiente.dom.criarNo("div", {
    "data-detalhe": "",
    "data-pagina-distribuicao": "",
    "data-detalhe-id": "OC-1"
  }, app);
  const ficha = ambiente.dom.criarNo("div", { class: "distribuicao-ficha" }, detalhe);
  const acoes = ambiente.dom.criarNo("div", { class: "distribuicao-acoes" }, detalhe);
  ZELA.sessao = { activa: () => true, temPermissao: () => true, utilizador: () => ({}) };
  ZELA.dadosOcorrencias = {
    estadoLista: () => null,
    estadoDetalhe: () => ({ situacao: "falha", erro: { classificacao: "servidor", status: 503 } }),
    estadoHistorico: () => null,
    estadoDetalhePublico: () => null,
    estadoHistoricoPublico: () => null,
    vazioPorEscopo: () => false
  };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/ocorrencias/detalhe.js");
  const $ = ambiente.jQuery;

  ZELA.detalhe.preencher("distribuicao", { id: "OC-1" });
  const $vazio = $("[data-vazio-detalhe]");
  assert.equal($vazio.length, 1);
  assert.ok($vazio.hasClass("distribuicao-vazio"));
  assert.equal($vazio.attr("data-estado-leitura"), "erro");
  assert.equal($(detalhe).prop("hidden"), false, "a grelha permanece visível");
  assert.equal($(ficha).prop("hidden"), true);
  assert.equal($(acoes).prop("hidden"), true);
  assert.equal(ficha.parent, detalhe);
});

test("detalhe sem id distingue lista em carregamento, falha, vazio e vazio por âmbito", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "entidade");
  const app = ambiente.dom.documento._raiz[0];
  ambiente.dom.criarNo("div", { "data-detalhe": "" }, app);
  let lista = null;
  let escopo = false;
  ZELA.sessao = { activa: () => true, temPermissao: () => true, utilizador: () => ({}) };
  ZELA.dadosOcorrencias = {
    estadoLista: () => lista,
    vazioPorEscopo: () => escopo
  };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/ocorrencias/detalhe.js");
  const $ = ambiente.jQuery;

  ZELA.detalhe.mostrarVazio("detalhe", {});
  assert.equal($("[data-vazio-detalhe]").attr("data-estado-leitura"), "carregando");

  lista = { situacao: "falha", erro: { classificacao: "http", status: 500 } };
  ZELA.detalhe.mostrarVazio("detalhe", {});
  assert.equal($("[data-vazio-detalhe]").attr("data-estado-leitura"), "erro");

  lista = { situacao: "sucesso", dados: [] };
  escopo = false;
  ZELA.detalhe.mostrarVazio("detalhe", {});
  assert.ok($("[data-vazio-detalhe]").text().includes("Sem ocorrências na fila"));

  escopo = true;
  ZELA.detalhe.mostrarVazio("detalhe", {});
  const $vazio = $("[data-vazio-detalhe]");
  assert.ok($vazio.text().includes("Sem ocorrências neste âmbito"));
  assert.ok($vazio.find("[data-limpar-escopo]").length);

  lista = { situacao: "sucesso", dados: [] };
  escopo = false;
  ZELA.detalhe.mostrarVazio("distribuicao", {});
  assert.ok($("[data-vazio-detalhe]").text().includes("Seleccione uma ocorrência"));
});

test("detalhe não injecta acções de gestão quando existe estado vazio", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "entidade");
  const app = ambiente.dom.documento._raiz[0];
  const detalhe = ambiente.dom.criarNo("div", { "data-detalhe": "", "data-detalhe-id": "OC-1" }, app);
  ambiente.dom.criarNo("div", { class: "detalhe-entidade__principal" }, detalhe);
  ZELA.sessao = { activa: () => true, temPermissao: () => true, utilizador: () => ({}) };
  ZELA.dadosOcorrencias = { estadoLista: () => null, vazioPorEscopo: () => false };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/ocorrencias/detalhe.js");
  const $ = ambiente.jQuery;

  ZELA.detalhe.mostrarVazio("detalhe", {});
  ZELA.detalhe.injetarAcoes();
  assert.equal($("[data-editar-ocorrencia]").length, 0);
  assert.equal($("[data-remover-ocorrencia]").length, 0);
});

test("lista do mapa distingue carregamento, erro, vazio real, vazio por âmbito e sucesso", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const app = ambiente.dom.documento._raiz[0];
  const lista = ambiente.dom.criarNo("div", { class: "mapa-pagina__lista" }, app);
  const contagem = ambiente.dom.criarNo("p", { "data-contagem-mapa": "" }, app);
  let estadoLista = null;
  let itens = [];
  let escopo = false;
  let filtrosAplicados = 0;
  ZELA.dadosOcorrencias = {
    estadoLista: () => estadoLista,
    estadoListaPublica: () => estadoLista,
    estadoListaMinhas: () => estadoLista,
    ordenadas: () => itens,
    vazioPorEscopo: () => escopo
  };
  ZELA.filtrosMapa = { aplicar: () => { filtrosAplicados += 1; } };
  ZELA.fila = { aplicarFiltro() {} };
  ZELA.sessao = { activa: () => false, temPermissao: () => false, utilizador: () => null };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/ocorrencias/lista.js");
  const $ = ambiente.jQuery;
  const api = ZELA.listaOcorrencias;

  api.renderizarListaMapa("mapa");
  assert.equal($(lista).attr("data-estado-lista"), "carregando");
  assert.equal($(lista).attr("aria-busy"), "true");
  assert.ok($(lista).text().includes("A carregar ocorrências"));
  assert.equal($(contagem).text(), "A carregar…");
  assert.equal(filtrosAplicados, 0);

  estadoLista = { situacao: "falha", erro: { classificacao: "tempo", status: 0, mensagem: "Tempo esgotado" } };
  api.renderizarListaMapa("mapa");
  assert.equal($(lista).attr("data-estado-lista"), "erro");
  assert.equal($(lista).attr("aria-busy"), undefined);
  assert.ok($(lista).find("[data-estado-leitura='erro']").length);
  assert.ok($(lista).find("[data-recarregar]").length);
  assert.ok($(lista).text().includes("demorou demasiado"));
  assert.equal($(contagem).text(), "Indisponível");

  estadoLista = { situacao: "sucesso", dados: [] };
  itens = [];
  escopo = false;
  api.renderizarListaMapa("mapa");
  assert.equal($(lista).attr("data-estado-lista"), "vazio");
  assert.ok($(lista).text().includes("Sem ocorrências para mostrar"));
  assert.equal($(lista).find("[data-limpar-escopo]").length, 0);
  assert.equal($(contagem).text(), "0 ocorrências");

  escopo = true;
  api.renderizarListaMapa("mapa");
  assert.equal($(lista).attr("data-estado-lista"), "vazio-escopo");
  assert.ok($(lista).text().includes("Sem ocorrências neste âmbito"));
  assert.ok($(lista).find("[data-limpar-escopo]").length);

  escopo = false;
  itens = [
    {
      id: "OC-1", titulo: "Lâmpada", descricao: "Sem luz", rua: "Rua A", bairro: "Polana",
      categoria: "iluminacao", categoriaNome: "Iluminação", estado: "reportada",
      estadoNome: "Recebida", data: "01/12/2026", actualizacao: "02/12/2026",
      lat: -25.9, lng: 32.5, fotografias: []
    },
    {
      id: "OC-2", titulo: "Fuga de água", descricao: "Rua molhada", rua: "Rua B", bairro: "Central",
      categoria: "agua", categoriaNome: "Água", estado: "resolucao",
      estadoNome: "Em acompanhamento", data: "02/12/2026", actualizacao: "03/12/2026",
      lat: -25.95, lng: 32.58, fotografias: []
    }
  ];
  api.renderizarListaMapa("mapa");
  assert.equal($(lista).attr("data-estado-lista"), "sucesso");
  assert.equal($(lista).find("[data-ocorrencia-item]").length, 2);
  assert.equal($(contagem).text(), "2 ocorrências");
  assert.equal(filtrosAplicados, 1);
  assert.equal($(lista).find("[data-ocorrencia-item]").first().attr("data-protocolo"), "OC-1");
  assert.equal(
    $(lista).find("[data-ocorrencia-item]").first().find("[data-ocorrencia]").attr("href"),
    "#/ocorrencia?id=OC-1"
  );
});

test("lista do cidadão e fila da entidade distinguem os mesmos estados de leitura", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "cidadao");
  const app = ambiente.dom.documento._raiz[0];
  const minhas = ambiente.dom.criarNo("div", { class: "ocorrencias-cidadao" }, app);
  const contagemCidadao = ambiente.dom.criarNo("span", { "data-cidadao-contagem-mapa": "" }, app);
  const resumo = ambiente.dom.criarNo("div", { class: "cidadao-resumo" }, app);
  for (let i = 0; i < 4; i += 1) {
    const bloco = ambiente.dom.criarNo("div", {}, resumo);
    ambiente.dom.criarNo("strong", {}, bloco);
  }
  const corpoFila = ambiente.dom.criarNo("tbody", {}, ambiente.dom.criarNo("table", {}, app));
  const cartaoFila = ambiente.dom.criarNo("div", { class: "fila-cartao" }, app);
  corpoFila.parent.parent = cartaoFila;
  cartaoFila.children.push(corpoFila.parent);
  corpoFila.parent.parent = cartaoFila;
  const contagemFila = ambiente.dom.criarNo("p", { "data-contagem-fila": "" }, app);
  const escopoNota = ambiente.dom.criarNo("span", { class: "escopo__nota" }, app);
  let estadoLista = null;
  let itens = [];
  let escopo = false;
  let filaAplicada = 0;
  ZELA.dadosOcorrencias = {
    estadoLista: () => estadoLista,
    estadoListaPublica: () => estadoLista,
    estadoListaMinhas: () => estadoLista,
    ordenadas: () => itens,
    vazioPorEscopo: () => escopo
  };
  ZELA.filtrosMapa = { aplicar() {} };
  ZELA.fila = { aplicarFiltro: () => { filaAplicada += 1; } };
  ZELA.sessao = { activa: () => true, temPermissao: () => false, temAlgumaPermissao: () => false, utilizador: () => ({}) };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/ocorrencias/lista.js");
  const $ = ambiente.jQuery;
  const api = ZELA.listaOcorrencias;

  api.renderizarMinhas("inicio");
  assert.equal($(minhas).attr("data-estado-lista"), "carregando");
  assert.equal($(contagemCidadao).text(), "A carregar…");
  assert.equal($(resumo).find("strong").first().text(), "—");

  estadoLista = { situacao: "falha", erro: { classificacao: "ligacao", status: 0, mensagem: "Sem ligação" } };
  api.renderizarMinhas("inicio");
  assert.equal($(minhas).attr("data-estado-lista"), "erro");
  assert.equal($(contagemCidadao).text(), "Indisponível");
  assert.ok($(minhas).text().includes("Sem ligação"));

  estadoLista = { situacao: "sucesso", dados: [] };
  itens = [];
  api.renderizarMinhas("inicio");
  assert.equal($(minhas).attr("data-estado-lista"), "vazio");
  assert.ok($(minhas).text().includes("Ainda não registou ocorrências"));
  assert.ok($(minhas).find("[data-abrir='dialogo-reportar']").length);

  itens = [
    { id: "OC-1", titulo: "Lâmpada", estado: "reportada", estadoNome: "Recebida", categoria: "iluminacao",
      categoriaNome: "Iluminação", rua: "Rua A", bairro: "Polana", data: "01/12/2026",
      actualizacao: "02/12/2026", descricao: "x", lat: -25.9, lng: 32.5, entidade: "", fotografias: [] },
    { id: "OC-2", titulo: "Água", estado: "resolucao", estadoNome: "Em acompanhamento", categoria: "agua",
      categoriaNome: "Água", rua: "Rua B", bairro: "Central", data: "02/12/2026",
      actualizacao: "03/12/2026", descricao: "y", lat: -25.95, lng: 32.58, entidade: "EMÁ", fotografias: [] },
    { id: "OC-3", titulo: "Via", estado: "resolvida", estadoNome: "Resolvida", categoria: "vias",
      categoriaNome: "Vias", rua: "Rua C", bairro: "Alto", data: "03/12/2026",
      actualizacao: "04/12/2026", descricao: "z", lat: -25.96, lng: 32.59, entidade: "", fotografias: [] }
  ];
  api.renderizarMinhas("inicio");
  assert.equal($(minhas).attr("data-estado-lista"), "sucesso");
  assert.equal($(minhas).find("[data-cidadao-item]").length, 3);
  assert.equal($(resumo).find("strong").eq(0).text(), "3");
  assert.equal($(resumo).find("strong").eq(1).text(), "1");
  assert.equal($(resumo).find("strong").eq(2).text(), "1");
  assert.equal($(resumo).find("strong").eq(3).text(), "1");

  ZELA.app = "entidade";
  estadoLista = null;
  api.renderizarFila("fila");
  assert.equal($(corpoFila).attr("data-estado-lista"), "carregando");
  assert.equal($(corpoFila).attr("aria-busy"), "true");
  assert.equal($(contagemFila).text(), "A carregar…");
  assert.equal($(escopoNota).text(), "A carregar…");

  estadoLista = { situacao: "falha", erro: { classificacao: "servidor", status: 503, mensagem: "Indisponível" } };
  api.renderizarFila("fila");
  assert.equal($(corpoFila).attr("data-estado-lista"), "erro");
  assert.equal($(contagemFila).text(), "Indisponível");
  assert.equal($(escopoNota).text(), "Indisponível");
  assert.ok($(corpoFila).text().includes("Indisponível"));

  estadoLista = { situacao: "sucesso", dados: [] };
  itens = [];
  escopo = true;
  api.renderizarFila("fila");
  assert.equal($(corpoFila).attr("data-estado-lista"), "vazio-escopo");
  assert.ok($(corpoFila).text().includes("Sem ocorrências neste âmbito"));
  assert.ok($(corpoFila).find("[data-limpar-escopo]").length);
  assert.equal($(contagemFila).text(), "0 ocorrências");

  escopo = false;
  itens = [
    { id: "OC-1", titulo: "Lâmpada", estado: "reportada", estadoNome: "Recebida", categoria: "iluminacao",
      rua: "Rua A", bairro: "Polana", diasAberto: 3, entidade: "", derivacao: "", fotografias: [] }
  ];
  const filaAntes = filaAplicada;
  api.renderizarFila("fila");
  assert.equal($(corpoFila).attr("data-estado-lista"), "sucesso");
  assert.equal($(corpoFila).find("[data-linha-fila]").length, 1);
  assert.equal($(contagemFila).text(), "1 ocorrência");
  assert.equal(filaAplicada, filaAntes + 1);
});

test("renderizarCarregamento mostra estados de leitura antes dos dados chegarem", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const app = ambiente.dom.documento._raiz[0];
  ambiente.dom.criarNo("div", { class: "mapa-pagina__lista" }, app);
  let carregamentosMapa = 0;
  ZELA.dadosOcorrencias = {
    estadoLista: () => null,
    estadoListaPublica: () => null,
    estadoListaMinhas: () => null,
    ordenadas: () => [],
    vazioPorEscopo: () => false
  };
  ZELA.filtrosMapa = { aplicar() {} };
  ZELA.fila = { aplicarFiltro() {} };
  ZELA.mapas = { mostrarCarregamento: () => { carregamentosMapa += 1; } };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/ocorrencias/lista.js");
  ZELA.listaOcorrencias.renderizarCarregamento("mapa", {});
  assert.equal(carregamentosMapa, 1);
  assert.equal(ambiente.jQuery(".mapa-pagina__lista").attr("data-estado-lista"), "carregando");
});

test("painel da entidade distingue estados em indicadores, gráficos e séries", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "entidade");
  const app = ambiente.dom.documento._raiz[0];
  const estadoContainer = ambiente.dom.criarNo("div", { "data-estado-entidade": "" }, app);
  ["aberto", "resolucao", "resolvidas", "canceladas", "total"].forEach((chave) => {
    ambiente.dom.criarNo("span", { ["data-kpi-" + chave]: "" }, app);
  });
  const meta = ambiente.dom.criarNo("span", { "data-kpi-aberto-meta": "" }, app);
  const fita = ambiente.dom.criarNo("span", { "data-fita-derivacoes": "" }, app);
  const contagem = ambiente.dom.criarNo("span", { "data-contagem-entidade": "" }, app);
  const graficos = {};
  ["entidade-estados", "entidade-derivacoes", "entidade-categorias", "entidade-bairros", "entidade-semanal"].forEach((nome) => {
    const wrapper = ambiente.dom.criarNo("div", { class: "grafico" }, app);
    graficos[nome] = ambiente.dom.criarNo("canvas", { "data-grafico": nome }, wrapper);
  });
  let estadoLista = null;
  let itens = [];
  let escopo = false;
  ZELA.dadosOcorrencias = {
    estadoLista: () => estadoLista,
    ordenadas: () => itens,
    vazioPorEscopo: () => escopo
  };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/entidade/painel.js");
  const $ = ambiente.jQuery;

  ZELA.entidadePainel.preparar("painel");
  assert.equal($(estadoContainer).attr("data-estado"), "carregando");
  assert.equal($(estadoContainer).prop("hidden"), false);
  assert.ok($(estadoContainer).find("[data-estado-leitura='carregando']").length);
  assert.equal($(meta).text(), "A carregar…");
  assert.equal($(fita).text(), "A carregar…");
  assert.equal($(contagem).text(), "A carregar…");
  assert.equal($("[data-kpi-aberto]").text(), "—");
  Object.keys(graficos).forEach((nome) => {
    assert.equal($(graficos[nome]).prop("hidden"), true, `${nome} escondido durante carga`);
    assert.equal($(graficos[nome]).parent().find("[data-estado-grafico]").length, 1);
  });

  estadoLista = { situacao: "falha", erro: { classificacao: "tempo", status: 0, mensagem: "Tempo esgotado" } };
  ZELA.entidadePainel.preparar("painel");
  assert.equal($(estadoContainer).attr("data-estado"), "erro");
  assert.ok($(estadoContainer).find("[data-recarregar]").length);
  assert.ok($(estadoContainer).text().includes("demorou demasiado"));
  assert.equal($(meta).text(), "Indisponível");
  assert.ok($(graficos["entidade-estados"]).parent().find("[data-estado-grafico] [data-recarregar]").length);

  estadoLista = { situacao: "sucesso", dados: [] };
  itens = [];
  escopo = false;
  ZELA.entidadePainel.preparar("painel");
  assert.equal($(estadoContainer).attr("data-estado"), "vazio");
  assert.ok($(estadoContainer).text().includes("Ainda não existem ocorrências"));
  assert.equal($(meta).text(), "Sem ocorrências registadas");
  assert.equal($(fita).text(), "0 derivações · 0 ocorrências");
  assert.equal($(contagem).text(), "0");

  escopo = true;
  ZELA.entidadePainel.preparar("painel");
  assert.equal($(estadoContainer).attr("data-estado"), "vazio");
  assert.ok($(estadoContainer).text().includes("Sem ocorrências neste âmbito"));
  assert.ok($(estadoContainer).find("[data-limpar-escopo]").length);
  assert.equal($(meta).text(), "Sem ocorrências no âmbito");

  escopo = false;
  const agora = Date.now();
  itens = [
    {
      id: "OC-1", status: "PENDING", estado: "reportada", derivacao: "Derivação A",
      categoriaNome: "Iluminação", bairro: "Polana", registoMs: agora - 86400000,
      actualizacaoMs: agora - 43200000
    },
    {
      id: "OC-2", status: "IN_PROGRESS", estado: "resolucao", derivacao: "Derivação A",
      categoriaNome: "Iluminação", bairro: "Polana", registoMs: agora - 2 * 86400000,
      actualizacaoMs: agora - 3600000
    },
    {
      id: "OC-3", status: "RESOLVED", estado: "resolvida", derivacao: "Derivação B",
      categoriaNome: "Água", bairro: "Central", registoMs: agora - 3 * 86400000,
      actualizacaoMs: agora - 3600000
    }
  ];
  estadoLista = { situacao: "sucesso", dados: itens };
  ZELA.entidadePainel.preparar("painel");
  assert.equal($(estadoContainer).prop("hidden"), true);
  assert.equal($(estadoContainer).attr("data-estado"), undefined);
  assert.equal($("[data-kpi-aberto]").text(), "2");
  assert.equal($("[data-kpi-aberto-meta]").text(), "1 recebidas · 1 em acompanhamento");
  assert.equal($("[data-kpi-resolucao]").text(), "1");
  assert.equal($("[data-kpi-resolvidas]").text(), "1");
  assert.equal($("[data-kpi-canceladas]").text(), "0");
  assert.equal($("[data-kpi-total]").text(), "3");
  assert.equal($(fita).text(), "2 derivações · 3 ocorrências");
  assert.equal($(contagem).text(), "3");
  Object.keys(graficos).forEach((nome) => {
    assert.equal($(graficos[nome]).prop("hidden"), false, `${nome} visível com dados`);
    assert.equal($(graficos[nome]).parent().find("[data-estado-grafico]").length, 0);
  });
  assert.deepEqual(JSON.parse($(graficos["entidade-estados"]).attr("data-valores")), [1, 1, 1, 0]);
  assert.ok($(graficos["entidade-derivacoes"]).attr("data-labels").includes("Derivação A"));
  assert.ok($(graficos["entidade-semanal"]).attr("data-recebidas"));
});

test("indicadores públicos distinguem carga, erro, vazio e dados disponíveis", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const app = ambiente.dom.documento._raiz[0];
  const faixaEstado = ambiente.dom.criarNo("div", { "data-estado-faixa": "" }, app);
  const resumoEstado = ambiente.dom.criarNo("div", { "data-estado-resumo": "" }, app);
  ["registadas", "resolvidas", "tempo", "bairros"].forEach((chave) => {
    ambiente.dom.criarNo("span", { ["data-faixa-" + chave]: "" }, app);
  });
  ["registadas", "resolvidas", "aberto"].forEach((chave) => {
    ambiente.dom.criarNo("span", { ["data-resumo-" + chave]: "" }, app);
  });
  const categorias = ambiente.dom.criarNo("ul", { "data-resumo-categorias": "" }, app);
  const bairros = ambiente.dom.criarNo("ul", { "data-resumo-bairros": "" }, app);
  const entidades = ambiente.dom.criarNo("div", { "data-entidades-publicas": "" }, app);
  let estadoLista = null;
  let itens = [];
  ZELA.dadosOcorrencias = {
    estadoListaPublica: () => estadoLista,
    estadoLista: () => estadoLista,
    ordenadas: () => itens
  };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/publico/agregados.js");
  const $ = ambiente.jQuery;

  ZELA.publicoAgregados.preparar("inicio");
  assert.equal($(faixaEstado).attr("data-estado"), "carregando");
  assert.ok($(faixaEstado).find("[data-estado-leitura='carregando']").length);
  assert.equal($("[data-faixa-registadas]").text(), "—");
  assert.ok($(categorias).text().includes("A carregar…"));
  assert.equal($(entidades).find("[data-estado-leitura='carregando']").length, 1);

  estadoLista = { situacao: "falha", erro: { classificacao: "servidor", status: 503, mensagem: "Indisponível" } };
  ZELA.publicoAgregados.preparar("inicio");
  assert.equal($(faixaEstado).attr("data-estado"), "erro");
  assert.ok($(faixaEstado).find("[data-recarregar]").length);
  assert.equal($(resumoEstado).attr("data-estado"), "erro");
  assert.ok($(categorias).text().includes("Dados indisponíveis"));
  assert.ok($(entidades).text().includes("Não foi possível carregar as entidades"));

  estadoLista = { situacao: "sucesso", dados: [] };
  itens = [];
  ZELA.publicoAgregados.preparar("inicio");
  assert.equal($(faixaEstado).prop("hidden"), true);
  assert.equal($(resumoEstado).attr("data-estado"), "vazio");
  assert.ok($(resumoEstado).text().includes("Ainda não existem ocorrências registadas"));
  assert.equal($("[data-faixa-registadas]").text(), "0");
  assert.ok($(categorias).text().includes("Sem ocorrências registadas"));
  assert.ok($(entidades).text().includes("Sem entidades atribuídas"));

  const agora = Date.now();
  itens = [
    {
      id: "OC-1", status: "PENDING", estado: "reportada", categoria: "iluminacao",
      categoriaNome: "Iluminação", bairro: "Polana", entidade: "EMÁ",
      registoMs: agora - 86400000, actualizacaoMs: agora - 43200000,
      data: "01/12/2026", actualizacao: "02/12/2026"
    },
    {
      id: "OC-2", status: "RESOLVED", estado: "resolvida", categoria: "agua",
      categoriaNome: "Água", bairro: "Central", entidade: "EMÁ",
      registoMs: agora - 10 * 86400000, actualizacaoMs: agora - 86400000,
      data: "20/11/2026", actualizacao: "30/11/2026"
    }
  ];
  estadoLista = { situacao: "sucesso", dados: itens };
  ZELA.publicoAgregados.preparar("inicio");
  assert.equal($(faixaEstado).prop("hidden"), true);
  assert.equal($(resumoEstado).prop("hidden"), true);
  assert.equal($("[data-faixa-registadas]").text(), "2");
  assert.equal($("[data-faixa-resolvidas]").text(), "1");
  assert.equal($("[data-faixa-tempo]").text(), "9 dias");
  assert.equal($("[data-faixa-bairros]").text(), "2");
  assert.equal($("[data-resumo-registadas]").text(), "2");
  assert.equal($("[data-resumo-resolvidas]").text(), "1");
  assert.equal($("[data-resumo-aberto]").text(), "1");
  assert.ok($(bairros).text().includes("Polana"));
  assert.ok($(entidades).text().includes("EMÁ"));
});

test("transparência pública distingue carga, erro, vazio e dados dos gráficos", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const app = ambiente.dom.documento._raiz[0];
  const estadoContainer = ambiente.dom.criarNo("div", { "data-estado-transparencia": "" }, app);
  ["registadas", "resolvidas", "taxa", "aberto"].forEach((chave) => {
    ambiente.dom.criarNo("span", { ["data-transp-" + chave]: "" }, app);
  });
  const barras = ambiente.dom.criarNo("div", { "data-transp-barras-estado": "" }, app);
  for (let i = 0; i < 4; i += 1) ambiente.dom.criarNo("span", {}, barras);
  ["PENDING", "IN_PROGRESS", "RESOLVED", "REJECTED"].forEach((status) => {
    ambiente.dom.criarNo("span", { "data-transp-estado": status, "data-transp-rotulo": status }, app);
  });
  const mensalCorpo = ambiente.dom.criarNo("tbody", { "data-transp-mensal-corpo": "" }, app);
  ambiente.dom.criarNo("span", { "data-transp-mensal-total-reg": "" }, app);
  ambiente.dom.criarNo("span", { "data-transp-mensal-total-res": "" }, app);
  const entidades = ambiente.dom.criarNo("div", { "data-transp-entidades": "" }, app);
  const tempos = ambiente.dom.criarNo("div", { "data-transp-tempo-bairros": "" }, app);
  const wrapperMensal = ambiente.dom.criarNo("div", { class: "grafico" }, app);
  const graficoMensal = ambiente.dom.criarNo("canvas", { "data-grafico": "mensal" }, wrapperMensal);
  const wrapperBairros = ambiente.dom.criarNo("div", { class: "grafico" }, app);
  const graficoBairros = ambiente.dom.criarNo("canvas", { "data-grafico": "bairros" }, wrapperBairros);
  let estadoLista = null;
  let itens = [];
  ZELA.dadosOcorrencias = {
    estadoListaPublica: () => estadoLista,
    estadoLista: () => estadoLista,
    ordenadas: () => itens
  };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/publico/agregados.js");
  const $ = ambiente.jQuery;

  ZELA.publicoAgregados.preparar("transparencia");
  assert.equal($(estadoContainer).attr("data-estado"), "carregando");
  assert.equal($(barras).prop("hidden"), true);
  assert.ok($(mensalCorpo).text().includes("A carregar dados mensais"));
  assert.equal($(graficoMensal).prop("hidden"), true);
  assert.equal($(wrapperMensal).find("[data-estado-grafico='']").length, 1);
  assert.equal($(entidades).text().includes("A carregar…"), true);
  assert.equal($(tempos).find("[data-estado-leitura='carregando']").length, 1);

  estadoLista = { situacao: "falha", erro: { classificacao: "servidor", status: 503, mensagem: "Indisponível" } };
  ZELA.publicoAgregados.preparar("transparencia");
  assert.equal($(estadoContainer).attr("data-estado"), "erro");
  assert.ok($(estadoContainer).find("[data-recarregar]").length);
  assert.ok($(mensalCorpo).text().includes("Não foi possível carregar os dados mensais"));
  assert.equal($(graficoMensal).prop("hidden"), true);
  assert.equal($(wrapperMensal).find("[data-estado-grafico=''][data-estado-leitura='erro']").length, 1);
  assert.ok($(tempos).text().includes("Indisponível"));
  assert.ok($(entidades).text().includes("Dados indisponíveis"));

  estadoLista = { situacao: "sucesso", dados: [] };
  itens = [];
  ZELA.publicoAgregados.preparar("transparencia");
  assert.equal($(estadoContainer).attr("data-estado"), "vazio");
  assert.ok($(estadoContainer).text().includes("Ainda não existem ocorrências registadas"));
  assert.equal($(barras).prop("hidden"), true);
  assert.equal($(graficoMensal).prop("hidden"), true);
  assert.equal($(wrapperMensal).find("[data-estado-grafico=''][data-estado-leitura='vazio']").length, 1);
  assert.ok($(mensalCorpo).text().includes("Sem ocorrências registadas no período"));
  assert.equal($(graficoMensal).attr("data-labels"), undefined);
  assert.ok($(tempos).text().includes("Sem dados de tempo de resposta"));

  const agora = new Date();
  const registo = new Date(agora.getFullYear(), agora.getMonth(), 5, 9, 0, 0).toISOString();
  const resolucao = new Date(agora.getFullYear(), agora.getMonth(), 10, 9, 0, 0).toISOString();
  itens = [
    {
      id: "OC-1", status: "RESOLVED", estado: "resolvida", categoria: "agua",
      categoriaNome: "Água", bairro: "Polana", entidade: "EMÁ",
      registoMs: new Date(registo).getTime(), actualizacaoMs: new Date(resolucao).getTime()
    },
    {
      id: "OC-2", status: "PENDING", estado: "reportada", categoria: "vias",
      categoriaNome: "Vias", bairro: "Central", entidade: "EMÁ",
      registoMs: new Date(registo).getTime(), actualizacaoMs: new Date(registo).getTime()
    }
  ];
  estadoLista = { situacao: "sucesso", dados: itens };
  ZELA.publicoAgregados.preparar("transparencia");
  assert.equal($(estadoContainer).prop("hidden"), true);
  assert.equal($("[data-transp-registadas]").text(), "2");
  assert.equal($("[data-transp-resolvidas]").text(), "1");
  assert.equal($("[data-transp-taxa]").text(), "50%");
  assert.equal($("[data-transp-aberto]").text(), "1");
  assert.equal($(barras).prop("hidden"), false);
  assert.equal($(barras).find("span").eq(0).css("width"), "50%");
  assert.equal($(barras).find("span").eq(2).css("width"), "50%");
  assert.equal($(graficoMensal).prop("hidden"), false);
  assert.ok($(graficoMensal).attr("data-labels"));
  assert.ok($(graficoBairros).attr("data-valores"));
  assert.equal($(graficoBairros).prop("hidden"), false);
  assert.ok($(entidades).text().includes("EMÁ"));
  assert.ok($(tempos).find(".barra").length >= 1);
});

test("filtros do mapa e da fila só actuam com dados prontos e distinguem vazio por filtros", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "publico");
  const app = ambiente.dom.documento._raiz[0];
  const mapaPagina = ambiente.dom.criarNo("div", { "data-mapa-pagina": "", "data-vista": "mapa" }, app);
  const seletorCategoria = ambiente.dom.criarNo("select", { "data-filtro-categoria": "" }, mapaPagina);
  const seletorEstado = ambiente.dom.criarNo("select", { "data-filtro-estado": "" }, mapaPagina);
  const lista = ambiente.dom.criarNo("div", { class: "mapa-pagina__lista" }, app);
  const itemAgua = ambiente.dom.criarNo("article", {
    "data-ocorrencia-item": "", "data-categoria": "agua", "data-estado": "reportada"
  }, lista);
  const itemIluminacao = ambiente.dom.criarNo("article", {
    "data-ocorrencia-item": "", "data-categoria": "iluminacao", "data-estado": "resolucao"
  }, lista);
  const contagem = ambiente.dom.criarNo("span", { "data-contagem-mapa": "" }, app);
  let estadoLista = { situacao: "sucesso", dados: [] };
  let capituras = 0;
  ZELA.dadosOcorrencias = {
    estadoListaPublica: () => estadoLista,
    estadoLista: () => estadoLista
  };
  ZELA.contexto = { capturar() { capituras += 1; } };
  carregar(ambiente, "assets/js/ocorrencias/filtros.js");
  const $ = ambiente.jQuery;

  $(seletorCategoria).val("agua");
  $(seletorEstado).val("reportada");
  ZELA.filtrosMapa.aplicar();
  assert.equal($(itemAgua).prop("hidden"), false);
  assert.equal($(itemIluminacao).prop("hidden"), true);
  assert.equal($(contagem).text(), "1 ocorrência");
  assert.equal($(lista).find("[data-vazio-filtros]").length, 0);

  $(seletorCategoria).val("vias");
  ZELA.filtrosMapa.aplicar();
  assert.equal($(itemAgua).prop("hidden"), true);
  assert.equal($(contagem).text(), "0 ocorrências");
  const $vazio = $(lista).find("[data-vazio-filtros]");
  assert.equal($vazio.length, 1);
  assert.ok($vazio.text().includes("Sem ocorrências com estes filtros"));
  assert.ok($vazio.find("[data-limpar-filtros='mapa']").length);

  estadoLista = null;
  $(seletorCategoria).val("agua");
  ZELA.filtrosMapa.aplicar();
  assert.equal($(contagem).text(), "0 ocorrências", "sem dados prontos não recalcula contagens");

  estadoLista = { situacao: "sucesso", dados: [] };
  ZELA.filtrosMapa.limpar();
  assert.equal($(seletorCategoria).val(), "todas");
  assert.equal($(seletorEstado).val(), "todos");
  assert.equal($(itemAgua).prop("hidden"), false);
  assert.equal($(itemIluminacao).prop("hidden"), false);
  assert.equal($(contagem).text(), "2 ocorrências");
  assert.equal($(lista).find("[data-vazio-filtros]").length, 0);
  assert.equal(capituras, 1);

  ZELA.app = "entidade";
  const filaCartao = ambiente.dom.criarNo("div", { class: "fila-cartao" }, app);
  const tbody = ambiente.dom.criarNo("tbody", {}, ambiente.dom.criarNo("table", {}, filaCartao));
  const linhaAgua = ambiente.dom.criarNo("tr", {
    "data-linha-fila": "", "data-categoria": "agua", "data-estado": "reportada"
  }, tbody);
  const linhaVia = ambiente.dom.criarNo("tr", {
    "data-linha-fila": "", "data-categoria": "vias", "data-estado": "resolucao"
  }, tbody);
  const filtroCategoriaFila = ambiente.dom.criarNo("select", { "data-filtro-fila": "categoria" }, app);
  const filtroEstadoFila = ambiente.dom.criarNo("select", { "data-filtro-fila": "estado" }, app);
  const contagemFila = ambiente.dom.criarNo("span", { "data-contagem-fila": "" }, app);
  let capiturasAntes = capituras;
  carregar(ambiente, "assets/js/entidade/fila.js");

  $(filtroCategoriaFila).val("agua");
  $(filtroEstadoFila).val("todos");
  ZELA.fila.aplicarFiltro();
  assert.equal($(linhaAgua).prop("hidden"), false);
  assert.equal($(linhaVia).prop("hidden"), true);
  assert.equal($(contagemFila).text(), "1 ocorrência");

  $(filtroCategoriaFila).val("vias");
  ZELA.fila.aplicarFiltro();
  assert.equal($(linhaVia).prop("hidden"), false);
  assert.equal($(linhaAgua).prop("hidden"), true);
  $(filtroEstadoFila).val("reportada");
  ZELA.fila.aplicarFiltro();
  assert.equal($(contagemFila).text(), "0 ocorrências");
  assert.equal($(tbody).find("[data-linha-vazia-filtro]").length, 1);
  assert.ok($(tbody).find("[data-limpar-filtros='fila']").length);

  estadoLista = { situacao: "falha", erro: { classificacao: "http", status: 500 } };
  ZELA.fila.aplicarFiltro();
  assert.equal($(tbody).find("[data-linha-vazia-filtro]").length, 0, "falha não mostra vazio por filtros");

  estadoLista = { situacao: "sucesso", dados: [] };
  ZELA.fila.limpar();
  assert.equal($(filtroCategoriaFila).val(), "todas");
  assert.equal($(filtroEstadoFila).val(), "todos");
  assert.ok(capituras > capiturasAntes);
});

test("mapa mostra estado de carregamento nos mapas, contagens e painel do cidadão", () => {
  const ambiente = criarAmbiente();
  const ZELA = instalarBase(ambiente, "cidadao");
  const app = ambiente.dom.documento._raiz[0];
  const mapaPublico = ambiente.dom.criarNo("div", { "data-mapa-publico": "" }, app);
  const mapaCidadao = ambiente.dom.criarNo("div", { "data-mapa-cidadao": "" }, app);
  const mapaEntidade = ambiente.dom.criarNo("div", { "data-mapa-entidade": "" }, app);
  const contagemCidadao = ambiente.dom.criarNo("span", { "data-cidadao-contagem-mapa": "" }, app);
  const contagemEntidade = ambiente.dom.criarNo("span", { "data-mapa-entidade-contagem": "" }, app);
  const painel = ambiente.dom.criarNo("aside", { "data-painel-cidadao": "" }, app);
  const leitura = ambiente.dom.criarNo("div", { "data-painel-leitura": "", hidden: "" }, painel);
  const conteudo = ambiente.dom.criarNo("div", { "data-painel-conteudo": "" }, painel);
  const vazio = ambiente.dom.criarNo("div", { "data-painel-vazio": "", hidden: "" }, painel);
  ZELA.dadosOcorrencias = { ocorrencias: {} };
  carregar(ambiente, "assets/js/nucleo/ui.js");
  carregar(ambiente, "assets/js/mapa.js");
  const $ = ambiente.jQuery;

  ZELA.mapas.mostrarCarregamento();
  [mapaPublico, mapaCidadao, mapaEntidade].forEach((mapa) => {
    assert.ok($(mapa).hasClass("mapa--estado"));
    assert.equal($(mapa).attr("data-estado-mapa"), "carregando");
    assert.equal($(mapa).attr("aria-busy"), "true");
    assert.ok($(mapa).find("[data-estado-leitura='carregando']").length);
  });
  assert.equal($(contagemCidadao).text(), "A carregar…");
  assert.equal($(contagemEntidade).text(), "A carregar…");
  assert.equal($(leitura).prop("hidden"), false);
  assert.ok($(leitura).find("[data-estado-leitura='carregando']").length);
  assert.equal($(conteudo).prop("hidden"), true);
  assert.equal($(vazio).prop("hidden"), true);
});

test("criação e edição invalidam dados afectados e recarregam a lista actual", () => {
  const reporte = ler("assets/js/ocorrencias/reporte.js");
  assert.ok(reporte.includes("function actualizarDadosAposCriacao"));
  assert.ok(reporte.includes("dados.invalidarDadosAfectados(protocolo)"));
  assert.ok(reporte.includes("dados.recarregarListaActual()"));
  const corpoActualizar = reporte.slice(
    reporte.indexOf("function actualizarDadosAposCriacao"),
    reporte.indexOf("function concluirSucessoTotal")
  );
  assert.ok(corpoActualizar.includes("invalidarDadosAfectados"));
  assert.ok(corpoActualizar.includes("recarregarListaActual"));
  assert.ok(corpoActualizar.includes("sincronizarPaginasAposCriacao"));
  const sucessoTotal = reporte.slice(
    reporte.indexOf("function concluirSucessoTotal"),
    reporte.indexOf("function mostrarSucessoParcial")
  );
  assert.ok(sucessoTotal.includes("actualizarDadosAposCriacao(protocolo)"));
  const sucessoParcial = reporte.slice(
    reporte.indexOf("function mostrarSucessoParcial"),
    reporte.indexOf("function enviarFotosOperacao")
  );
  assert.ok(sucessoParcial.includes("actualizarDadosAposCriacao(protocolo)"));
  const assegurar = reporte.slice(
    reporte.indexOf("function assegurarCategorias"),
    reporte.indexOf("function enviarCriacao")
  );
  assert.ok(assegurar.includes("ZELA.categoriasApi"));
  assert.ok(assegurar.includes(".garantir()"));
  assert.ok(!assegurar.includes(".fail("), "catálogo usa leitura normalizada");

  const acoes = ler("assets/js/ocorrencias/acoes.js");
  assert.ok(acoes.includes("function invalidarAfectados"));
  assert.ok(acoes.includes("dados.invalidarDadosAfectados(id)"));
  assert.ok(acoes.includes("dados.carregarAtribuicoes"));
  assert.ok(acoes.includes('"zela:atribuicoes"'));
  assert.ok(!acoes.includes("ZelaAPI.atribuicoes(id)"));
  const ocorrenciasInvalidacao = acoes.split("invalidarAfectados(id)").length - 1;
  assert.ok(ocorrenciasInvalidacao >= 5, "estado, edição, resposta, remoção e verificação invalidam");
});

test("categorias preserva filtros de distribuição no contexto e exclui-os do preenchimento genérico", () => {
  const categorias = ler("assets/js/nucleo/categorias.js");
  assert.ok(categorias.includes(':not([data-filtro-distribuicao])'));
  assert.ok(categorias.includes('"distribuicao-categoria"'));
  assert.ok(categorias.includes('"filtro-fila-categoria"'));
  assert.ok(categorias.includes("ZELA.contexto.valorCampo"));
  const distribuicao = ler("assets/js/entidade/distribuicao.js");
  assert.ok(distribuicao.includes('valorContexto("distribuicao-texto")'));
  assert.ok(distribuicao.includes('valorContexto("distribuicao-categoria")'));
  assert.ok(distribuicao.includes("guardarContexto()"));
  assert.ok(distribuicao.includes("invalidarDadosAfectados"));
});

test("router e lista preparam o estado de carregamento antes de renderizar a página", () => {
  const router = ler("assets/js/nucleo/router.js");
  assert.ok(router.includes("renderizarCarregamento"));
  assert.ok(router.indexOf("contexto.iniciarPagina") < router.indexOf("renderizarCarregamento"));
  assert.ok(router.indexOf("renderizarCarregamento") <
    router.indexOf("ZELA.dadosOcorrencias.preparar"));
  const lista = ler("assets/js/ocorrencias/lista.js");
  assert.ok(lista.includes("ZELA.mapas.mostrarCarregamento"));
  assert.ok(lista.includes("renderizarCarregamento: renderizarCarregamentoOcorrencias"));
  const pagina = ler("paginas/cidadao/minhas.html");
  assert.ok(pagina.includes("data-painel-leitura"));
  assert.ok(pagina.includes('data-estado-lista="carregando"'));
  for (const ficheiro of ["paginas/cidadao/mapa.html", "paginas/entidade/mapa.html"]) {
    const conteudo = ler(ficheiro);
    assert.ok(conteudo.includes('data-estado-mapa="carregando"'), ficheiro);
    assert.ok(conteudo.includes('aria-busy="true"'), ficheiro);
  }
  const fila = ler("paginas/entidade/fila.html");
  assert.ok(fila.includes('data-estado-lista="carregando"'));
  for (const ficheiro of ["paginas/entidade/painel.html", "paginas/entidade/painel-todas.html"]) {
    const conteudo = ler(ficheiro);
    assert.ok(conteudo.includes("data-estado-entidade"), ficheiro);
    assert.ok(conteudo.includes("A carregar indicadores"), ficheiro);
  }
  const distribuicao = ler("paginas/entidade/distribuicao.html");
  assert.ok(distribuicao.includes('data-estado-lista="carregando"'));
  assert.ok(distribuicao.includes("data-estado-elegiveis"));
});
