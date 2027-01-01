"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function criarDiferido() {
  let estado = "pendente";
  let valor;
  const concluidos = [];
  const falhados = [];
  const sempre = [];

  const diferido = {
    resolve(resultado) {
      if (estado !== "pendente") return diferido;
      estado = "resolvido";
      valor = resultado;
      concluidos.slice().forEach((callback) => callback(valor));
      sempre.slice().forEach((callback) => callback(valor));
      return diferido;
    },
    reject(erro) {
      if (estado !== "pendente") return diferido;
      estado = "rejeitado";
      valor = erro;
      falhados.slice().forEach((callback) => callback(valor));
      sempre.slice().forEach((callback) => callback(valor));
      return diferido;
    },
    done(callback) {
      if (estado === "resolvido") callback(valor);
      else if (estado === "pendente") concluidos.push(callback);
      return diferido;
    },
    fail(callback) {
      if (estado === "rejeitado") callback(valor);
      else if (estado === "pendente") falhados.push(callback);
      return diferido;
    },
    always(callback) {
      if (estado !== "pendente") callback(valor);
      else sempre.push(callback);
      return diferido;
    },
    promise() {
      return {
        done: diferido.done,
        fail: diferido.fail,
        always: diferido.always
      };
    }
  };
  return diferido;
}

function criarElemento(nome) {
  const dados = {};
  const atributos = {};
  const propriedades = {};
  let conteudoHtml = "";
  let conteudoTexto = "";
  const elemento = {
    nome,
    focado: false,
    length: 1,
    data(chave, valor) {
      if (valor === undefined) return dados[chave];
      dados[chave] = valor;
      return elemento;
    },
    attr(nomeAtributo, valor) {
      if (valor === undefined) return atributos[nomeAtributo];
      atributos[nomeAtributo] = valor;
      return elemento;
    },
    prop(nomePropriedade, valor) {
      if (valor === undefined) return propriedades[nomePropriedade];
      propriedades[nomePropriedade] = valor;
      return elemento;
    },
    html(valor) {
      if (valor === undefined) return conteudoHtml;
      conteudoHtml = valor;
      return elemento;
    },
    text(valor) {
      if (valor === undefined) return conteudoTexto;
      conteudoTexto = valor;
      return elemento;
    },
    toggleClass() {
      return elemento;
    },
    each() {
      return elemento;
    },
    find() {
      return selecaoVazia;
    },
    trigger(evento) {
      if (evento === "focus") elemento.focado = true;
      return elemento;
    }
  };
  return elemento;
}

const selecaoVazia = {
  length: 0,
  each() { return selecaoVazia; },
  find() { return selecaoVazia; },
  attr() { return selecaoVazia; },
  prop() { return selecaoVazia; },
  text() { return selecaoVazia; },
  html() { return selecaoVazia; },
  trigger() { return selecaoVazia; }
};

function criarPedidoAjax(registos) {
  let estado = "pendente";
  const feitos = [];
  const falhas = [];
  const sempre = [];
  const jq = {
    estado: () => estado,
    done(callback) {
      if (estado === "resolvido") callback(jq.html);
      else if (estado === "pendente") feitos.push(callback);
      return jq;
    },
    fail(callback) {
      if (estado === "rejeitado") callback(jq.xhr, jq.texto);
      else if (estado === "pendente") falhas.push(callback);
      return jq;
    },
    always(callback) {
      if (estado !== "pendente") callback(jq.html, "success", jq);
      else sempre.push(callback);
      return jq;
    },
    abort() {
      if (estado !== "pendente") return;
      jq.abortado = true;
      estado = "rejeitado";
      jq.xhr = { status: 0 };
      jq.texto = "abort";
      falhas.slice().forEach((callback) => callback(jq.xhr, jq.texto));
      sempre.slice().forEach((callback) => callback(jq.xhr, jq.texto, jq));
    }
  };
  const registo = {
    jq,
    opcoes: null,
    abortado: false,
    resolver(html) {
      if (estado !== "pendente") return false;
      estado = "resolvido";
      jq.html = html;
      feitos.slice().forEach((callback) => callback(html));
      sempre.slice().forEach((callback) => callback(html, "success", jq));
      return true;
    },
    falhar(xhr, texto, forcar) {
      if (!forcar && estado !== "pendente") return false;
      estado = "rejeitado";
      jq.xhr = xhr || { status: 500 };
      jq.texto = texto || "error";
      falhas.slice().forEach((callback) => callback(jq.xhr, jq.texto));
      sempre.slice().forEach((callback) => callback(jq.xhr, jq.texto, jq));
      return true;
    },
    resolverForcado(html) {
      jq.html = html;
      feitos.slice().forEach((callback) => callback(html));
      sempre.slice().forEach((callback) => callback(html, "success", jq));
    }
  };
  registos.requisicoes.push(registo);
  return registo;
}

function criarAmbiente() {
  const app = criarElemento("#app");
  const barra = criarElemento("#barra-carregamento");
  const tituloPagina = criarElemento("[data-titulo-pagina]");
  const eventos = [];
  const documentoFalso = criarElemento("document");
  documentoFalso.trigger = function (evento, args) {
    eventos.push({ evento, args: args || [] });
    if (evento === "focus") app.focado = true;
    return documentoFalso;
  };

  const seletores = {
    "#app": app,
    "#barra-carregamento": barra,
    "[data-titulo-pagina]": tituloPagina,
    "[data-nav]": selecaoVazia
  };

  function jQuery(seletor) {
    if (seletor === documentoFalso || seletor === contexto.document) {
      return documentoFalso;
    }
    if (typeof seletor === "string") return seletores[seletor] || selecaoVazia;
    return selecaoVazia;
  }

  const estado = {
    requisicoes: [],
    invalidacoes: 0,
    preparacoes: [],
    renderizacoes: [],
    scrolls: [],
    redireccoes: [],
    toasts: [],
    app,
    barra,
    tituloPagina,
    eventos,
    seletores
  };

  jQuery.ajax = function (opcoes) {
    const registo = criarPedidoAjax(estado);
    registo.opcoes = opcoes;
    return registo.jq;
  };

  estado.preparar = function (rota, params, contextoNavegacao) {
    const diferido = criarDiferido();
    estado.preparacoes.push({ rota, params, contexto: contextoNavegacao, diferido });
    return diferido.promise();
  };

  const contexto = {
    window: null,
    document: documentoFalso,
    jQuery,
    location: {
      hash: "",
      pathname: "/app/index.html",
      search: "",
      replace(url) {
        estado.redireccoes.push(url);
      }
    },
    history: {
      replaceState(_estado, _titulo, url) {
        contexto.location.hash = String(url).includes("#") ? String(url).slice(String(url).indexOf("#")) : "";
      }
    },
    scrollTo(x, y) {
      estado.scrolls.push([x, y]);
    },
    ZELA: {
      app: "publico",
      base: "/",
      inicial: "inicio",
      shell: false,
      corpo: criarElemento("body"),
      util: {
        limparResposta: (html) => html,
        sprite: () => "/assets/img/sprite.svg#",
        parametros: () => ({ area: "", rota: "inicio", params: {} }),
        hrefRota: (rota, params) => "#/" + rota + (params && params.id ? "?id=" + params.id : "")
      },
      detalhe: { preencher() {} },
      reporte: { preencherProtocolo() {} },
      categoriasApi: { preencherSelects() {} },
      sessao: {
        utilizador: () => null,
        preencher() {}
      },
      ui: {
        toast(mensagem, tipo) {
          estado.toasts.push({ mensagem, tipo });
        }
      },
      areas: {
        podeAceder: () => true,
        destinoInicial: () => ({ area: "cidadao", rota: "inicio" }),
        areaInicial: () => "cidadao",
        aplicarShell() {}
      },
      pedidos: {
        invalidar() {
          estado.invalidacoes += 1;
        }
      },
      dadosOcorrencias: {
        preparar(rota, params, contextoNavegacao) {
          return estado.preparar(rota, params, contextoNavegacao);
        }
      },
      listaOcorrencias: {
        renderizarPagina(rota, params) {
          estado.renderizacoes.push({ rota, params });
        }
      }
    }
  };
  contexto.window = contexto;

  const ficheiro = path.join(__dirname, "..", "assets", "js", "nucleo", "router.js");
  vm.runInNewContext(fs.readFileSync(ficheiro, "utf8"), contexto);

  return { contexto, estado, router: contexto.ZELA.router };
}

test("nova navegação aborta o fragmento anterior e ignora os seus callbacks", () => {
  const { estado, router } = criarAmbiente();

  router.carregar("inicio", {});
  assert.equal(estado.requisicoes.length, 1);
  assert.equal(estado.invalidacoes, 1);
  assert.equal(estado.barra.prop("hidden"), false);
  assert.equal(estado.app.attr("aria-busy"), "true");

  router.carregar("mapa", {});
  assert.equal(estado.requisicoes.length, 2);
  assert.equal(estado.requisicoes[0].jq.abortado, true);
  assert.equal(estado.invalidacoes, 2);
  assert.equal(estado.barra.prop("hidden"), false, "o abortar anterior não pode esconder a barra da carga actual");
  assert.equal(estado.app.attr("aria-busy"), "true");

  const segunda = estado.requisicoes[1];
  assert.equal(segunda.resolver("<section>mapa</section>"), true);
  assert.equal(estado.app.html(), "<section>mapa</section>");
  assert.equal(estado.app.data("carregado"), true);
  assert.equal(estado.tituloPagina.text(), "Mapa público");
  assert.equal(estado.preparacoes.length, 1);
  assert.equal(estado.preparacoes[0].rota, "mapa");
  assert.equal(estado.preparacoes[0].contexto.activo(), true);
  const eventosPagina = estado.eventos.filter((item) => item.evento === "app:pagina");
  assert.equal(eventosPagina.length, 0, "app:pagina só depois de preparar os dados");
  assert.equal(estado.eventos[0].evento, "app:antes-pagina");
  assert.equal(estado.eventos[0].args[0].rota, "mapa");

  estado.preparacoes[0].diferido.resolve(null);
  assert.equal(estado.renderizacoes.length, 1);
  assert.equal(estado.renderizacoes[0].rota, "mapa");
  const paginasDepois = estado.eventos.filter((item) => item.evento === "app:pagina");
  assert.equal(paginasDepois.length, 1);
  assert.equal(paginasDepois[0].evento, "app:pagina");
  assert.equal(paginasDepois[0].args[0].rota, "mapa");
  assert.equal(estado.app.focado, true);
  assert.deepEqual(estado.scrolls, [[0, 0]]);
});

test("resposta atrasada de fragmento antigo não substitui a rota actual", () => {
  const { estado, router } = criarAmbiente();

  router.carregar("inicio", {});
  const primeira = estado.requisicoes[0];
  router.carregar("mapa", {});
  const segunda = estado.requisicoes[1];

  primeira.resolverForcado("<section>html antigo</section>");
  assert.notEqual(estado.app.html(), "<section>html antigo</section>");
  assert.equal(estado.preparacoes.length, 0);

  segunda.resolver("<section>mapa actual</section>");
  primeira.resolverForcado("<section>html antigo tardio</section>");
  assert.equal(estado.app.html(), "<section>mapa actual</section>");
  assert.equal(estado.preparacoes.length, 1);
  assert.equal(estado.preparacoes[0].rota, "mapa");
});

test("falha de um fragmento antigo não mostra erro nem esconde a carga actual", () => {
  const { estado, router } = criarAmbiente();

  router.carregar("inicio", {});
  const primeira = estado.requisicoes[0];
  router.carregar("mapa", {});
  const segunda = estado.requisicoes[1];

  primeira.falhar({ status: 500 }, "error", true);
  assert.equal(estado.app.html().includes("Esta página não abriu"), false);
  assert.equal(estado.barra.prop("hidden"), false);
  assert.equal(estado.app.attr("aria-busy"), "true");

  segunda.falhar({ status: 500 }, "error");
  assert.equal(estado.app.html().includes("Esta página não abriu"), true);
  assert.equal(estado.barra.prop("hidden"), true);
  assert.equal(estado.app.attr("aria-busy"), "false");
  const limpezas = estado.eventos.filter((item) => item.evento === "app:antes-pagina");
  assert.equal(limpezas.length, 1);
  assert.equal(limpezas[0].args[0].falha, true);
  assert.equal(estado.eventos.filter((item) => item.evento === "app:pagina").length, 0);
});

test("preparação da rota anterior não renderiza depois de uma nova navegação", () => {
  const { estado, router } = criarAmbiente();

  router.carregar("inicio", {});
  estado.requisicoes[0].resolver("<section>inicio</section>");
  const preparacaoInicio = estado.preparacoes[0];
  assert.equal(preparacaoInicio.rota, "inicio");

  router.carregar("mapa", {});
  assert.equal(preparacaoInicio.contexto.activo(), false, "a rota anterior deixa de estar activa");
  assert.equal(estado.invalidacoes, 2);

  estado.requisicoes[1].resolver("<section>mapa</section>");
  const preparacaoMapa = estado.preparacoes[1];

  preparacaoInicio.diferido.resolve(null);
  assert.equal(estado.renderizacoes.length, 0, "dados antigos não podem renderizar a rota nova");
  assert.equal(estado.eventos.filter((item) => item.evento === "app:pagina").length, 0);

  preparacaoMapa.diferido.resolve(null);
  assert.equal(estado.renderizacoes.length, 1);
  assert.equal(estado.renderizacoes[0].rota, "mapa");
  const paginas = estado.eventos.filter((item) => item.evento === "app:pagina");
  assert.equal(paginas.length, 1);
  assert.equal(paginas[0].args[0].rota, "mapa");
});

test("redireccionamento para página autónoma cancela a carga pendente", () => {
  const { estado, router } = criarAmbiente();

  router.carregar("inicio", {});
  const primeira = estado.requisicoes[0];
  router.carregar("entrar", {});

  assert.equal(primeira.jq.abortado, true);
  assert.equal(estado.invalidacoes, 2, "a redirecção também invalida os pedidos em curso");
  assert.equal(estado.requisicoes.length, 1, "não deve iniciar fragmento para página autónoma");
  assert.deepEqual(estado.redireccoes, ["/entrar.html"]);
});

test("router integra o contexto pela ordem capturar, iniciar, preparar, render, scroll", () => {
  const { contexto, estado, router } = criarAmbiente();
  const ordem = [];
  const prepararBase = estado.preparar;
  estado.preparar = function (rota, params, contextoNavegacao) {
    ordem.push("preparar:" + rota);
    return prepararBase(rota, params, contextoNavegacao);
  };
  estado.renderizacoes = [];
  contexto.ZELA.listaOcorrencias.renderizarPagina = function (rota) {
    ordem.push("render:" + rota);
  };
  contexto.ZELA.contexto = {
    capturar() { ordem.push("capturar"); },
    iniciarPagina(rota, _params, opcoes) {
      ordem.push("iniciar:" + rota + (opcoes && opcoes.falha ? ":falha" : ""));
    },
    restaurarScroll(opcoes) {
      ordem.push("scroll:" + (opcoes && opcoes.rolar === false ? "nao" : "sim"));
    },
    substituirUrl() { return true; }
  };

  router.carregar("mapa", {});
  assert.deepEqual(ordem, ["capturar"], "captura antes de pedir o fragmento");
  estado.requisicoes[0].resolver("<section>mapa</section>");
  assert.deepEqual(ordem, ["capturar", "iniciar:mapa", "preparar:mapa"]);
  estado.preparacoes[0].diferido.resolve(null);
  assert.deepEqual(ordem, [
    "capturar",
    "iniciar:mapa",
    "preparar:mapa",
    "render:mapa",
    "scroll:sim"
  ]);
  assert.deepEqual(estado.scrolls, [], "com contexto não usa o scroll directo");
});

test("router assinala falha de fragmento ao contexto sem restaurar scroll", () => {
  const { contexto, estado, router } = criarAmbiente();
  const ordem = [];
  contexto.ZELA.contexto = {
    capturar() { ordem.push("capturar"); },
    iniciarPagina(rota, _params, opcoes) {
      ordem.push("iniciar:" + rota + (opcoes && opcoes.falha ? ":falha" : ""));
    },
    restaurarScroll() { ordem.push("scroll"); },
    substituirUrl() { return true; }
  };

  router.carregar("mapa", {});
  estado.requisicoes[0].falhar({ status: 500 }, "error");
  assert.deepEqual(ordem, ["capturar", "iniciar:mapa:falha"]);
});

test("marcarNavegacao actualiza o menu sem alterar o layout da página anterior", () => {
  const { contexto, router } = criarAmbiente();
  const classes = [];
  contexto.ZELA.corpo = {
    toggleClass(nome, activo) { classes.push([nome, activo]); }
  };

  router.marcarNavegacao("mapa");
  assert.deepEqual(classes, [], "a marcação do menu não pode alternar a classe de layout");

  router.definirPagina("mapa");
  assert.deepEqual(classes, [["rota-mapa", true]]);

  router.definirPagina("inicio");
  assert.deepEqual(classes, [["rota-mapa", true], ["rota-mapa", false]]);
});

test("recarregar mantém a rota e os parâmetros sem rolar a página", () => {
  const { contexto, estado, router } = criarAmbiente();
  contexto.ZELA.util.parametros = () => ({
    area: "",
    rota: "ocorrencia",
    params: { id: "MPT-2026-579602" }
  });

  router.recarregar();
  assert.equal(estado.requisicoes.length, 1);
  assert.equal(estado.requisicoes[0].opcoes.url, "/paginas/publico/detalhe.html");
  estado.requisicoes[0].resolver("<section>detalhe</section>");
  const preparacao = estado.preparacoes[0];
  assert.equal(preparacao.rota, "ocorrencia");
  assert.equal(preparacao.params.id, "MPT-2026-579602");
  preparacao.diferido.resolve(null);
  assert.equal(estado.scrolls.length, 0);
  assert.equal(estado.renderizacoes.length, 1);
  assert.equal(estado.eventos.filter((item) => item.evento === "app:pagina").length, 1);
});
