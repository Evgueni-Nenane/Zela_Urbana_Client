"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const raiz = path.join(__dirname, "..");

function criarNo(tag, atributos, opcoes) {
  const no = {
    nodeType: 1,
    tagName: String(tag || "DIV").toUpperCase(),
    attrs: Object.assign({}, atributos || {}),
    value: opcoes && opcoes.value !== undefined ? String(opcoes.value) : "",
    scrollTop: opcoes && opcoes.scrollTop ? Number(opcoes.scrollTop) : 0,
    options: opcoes && opcoes.options ? opcoes.options.slice() : [],
    hasAttribute(nome) {
      return Object.prototype.hasOwnProperty.call(this.attrs, nome);
    },
    getAttribute(nome) {
      return this.hasAttribute(nome) ? String(this.attrs[nome]) : null;
    },
    setAttribute(nome, valor) {
      this.attrs[nome] = String(valor);
    }
  };
  return no;
}

function corresponde(no, seletor) {
  if (!no || no.nodeType !== 1) return false;
  const texto = String(seletor || "").trim();
  if (texto === "option") return no.tagName === "OPTION";
  const match = /^\[([^=\]]+)(?:=['"]?([^'"\]]+)['"]?)?\]$/.exec(texto);
  if (!match) return false;
  const nome = match[1];
  if (!no.hasAttribute(nome)) return false;
  if (match[2] === undefined) return true;
  return no.getAttribute(nome) === match[2];
}

function criarAmbienteContexto() {
  const documento = {
    nodeType: 9,
    nos: [],
    ouvintes: {},
    addEventListener() {},
    registar(no) {
      this.nos.push(no);
      return no;
    },
    limparDom() {
      this.nos = [];
    }
  };

  const win = {
    location: { pathname: "/app/index.html", search: "", hash: "#/mapa" },
    history: {
      state: null,
      scrollRestoration: "auto",
      replaceState(estado, _titulo, url) {
        this.state = estado === null || estado === undefined
          ? estado
          : JSON.parse(JSON.stringify(estado));
        urls.push(String(url));
        const texto = String(url || "");
        const indice = texto.indexOf("#");
        win.location.hash = indice === -1 ? "" : texto.slice(indice);
      }
    },
    sessionStorage: (() => {
      const dados = {};
      return {
        getItem(chave) {
          return Object.prototype.hasOwnProperty.call(dados, chave) ? dados[chave] : null;
        },
        setItem(chave, valor) {
          dados[chave] = String(valor);
        },
        removeItem(chave) {
          delete dados[chave];
        }
      };
    })(),
    scrollX: 0,
    scrollY: 0,
    pageXOffset: 0,
    pageYOffset: 0,
    scrollTo(x, y) {
      this.scrollX = x;
      this.scrollY = y;
      this.pageXOffset = x;
      this.pageYOffset = y;
    },
    setTimeout(fn) {
      fn();
      return 1;
    },
    clearTimeout() {},
    _ouvintes: {}
  };
  win.window = win;
  win.document = documento;
  const urls = [];

  function criarSelecao(itens) {
    const selecao = {
      length: itens.length,
      first() {
        return criarSelecao(itens.slice(0, 1));
      },
      each(fn) {
        itens.forEach((item, indice) => fn.call(item, indice, item));
        return selecao;
      },
      val(valor) {
        if (!arguments.length) return itens[0] ? itens[0].value : undefined;
        itens.forEach((item) => { item.value = String(valor); });
        return selecao;
      },
      attr(nome, valor) {
        if (valor === undefined) return itens[0] ? itens[0].getAttribute(nome) : undefined;
        itens.forEach((item) => item.setAttribute(nome, valor));
        return selecao;
      },
      data(nome) {
        return itens[0] ? itens[0].getAttribute("data-" + nome) : undefined;
      },
      is(seletor) {
        const item = itens[0];
        if (!item) return false;
        if (seletor === "select") return item.tagName === "SELECT";
        return corresponde(item, seletor);
      },
      find(seletor) {
        const item = itens[0];
        if (!item || seletor !== "option" || item.tagName !== "SELECT") return criarSelecao([]);
        return criarSelecao(item.options.map((valor) => criarNo("option", {}, { value: valor })));
      },
      filter(fn) {
        return criarSelecao(itens.filter((item, indice) => fn.call(item, indice, item)));
      },
      on(eventos, seletor, fn) {
        const alvo = itens[0];
        if (!alvo) return selecao;
        const funcao = typeof seletor === "function" ? seletor : fn;
        String(eventos).split(/\s+/).forEach((evento) => {
          alvo._ouvintes = alvo._ouvintes || {};
          if (!alvo._ouvintes[evento]) alvo._ouvintes[evento] = [];
          alvo._ouvintes[evento].push(funcao);
        });
        return selecao;
      },
      trigger(evento, args) {
        const alvo = itens[0];
        if (!alvo) return selecao;
        const lista = (alvo._ouvintes || {})[String(evento)] || [];
        lista.forEach((fn) => fn.apply(alvo, args || []));
        return selecao;
      }
    };
    return selecao;
  }

  function jQuery(alvo) {
    if (typeof alvo === "string") {
      return criarSelecao(documento.nos.filter((no) => corresponde(no, alvo)));
    }
    if (alvo && typeof alvo === "object") return criarSelecao([alvo]);
    return criarSelecao([]);
  }
  jQuery.map = function (lista, fn) {
    const resultado = [];
    (lista || []).forEach((item, indice) => {
      const valor = fn(item, indice);
      if (valor !== null && valor !== undefined) resultado.push(valor);
    });
    return resultado;
  };
  jQuery.each = function (lista, fn) {
    if (Array.isArray(lista)) lista.forEach((item, indice) => fn(indice, item));
    else Object.keys(lista || {}).forEach((chave) => fn(chave, lista[chave]));
    return lista;
  };
  jQuery.extend = function (alvo) {
    const destino = alvo || {};
    for (let i = 1; i < arguments.length; i += 1) {
      const fonte = arguments[i] || {};
      Object.keys(fonte).forEach((chave) => { destino[chave] = fonte[chave]; });
    }
    return destino;
  };

  const sandbox = {
    window: win,
    document: documento,
    jQuery,
    console
  };
  const ficheiro = path.join(raiz, "assets", "js", "nucleo", "contexto.js");
  vm.runInNewContext(fs.readFileSync(ficheiro, "utf8"), sandbox);

  function montarMapa() {
    documento.limparDom();
    const categoria = criarNo("select", { "data-filtro-categoria": "" }, {
      value: "todas",
      options: ["todas", "agua", "iluminacao"]
    });
    const estado = criarNo("select", { "data-filtro-estado": "" }, {
      value: "todos",
      options: ["todos", "reportada", "resolucao"]
    });
    const pagina = criarNo("div", { "data-mapa-pagina": "", "data-vista": "mapa" });
    const botaoMapa = criarNo("button", { "data-vista-botao": "mapa", "aria-pressed": "true" });
    const botaoLista = criarNo("button", { "data-vista-botao": "lista", "aria-pressed": "false" });
    const lista = criarNo("div", { "data-contexto-scroll": "mapa-lista" });
    [categoria, estado, pagina, botaoMapa, botaoLista, lista].forEach((no) => documento.registar(no));
    return {
      categoria: jQuery(categoria),
      estado: jQuery(estado),
      pagina: jQuery(pagina),
      botaoMapa: jQuery(botaoMapa),
      botaoLista: jQuery(botaoLista),
      lista
    };
  }

  function montarDetalhe() {
    documento.limparDom();
    const detalhe = criarNo("div", { "data-detalhe": "" });
    documento.registar(detalhe);
    return { detalhe };
  }

  return { win, documento, jQuery, urls, montarMapa, montarDetalhe };
}

test("contexto associa cada entrada do histórico a um identificador sem alterar o URL", () => {
  const ambiente = criarAmbienteContexto();
  const urlAntes = ambiente.win.location.pathname + ambiente.win.location.search + ambiente.win.location.hash;
  const id = ambiente.win.ZELA.contexto.entradaActual();
  assert.ok(id, "deve criar identificador para a entrada actual");
  const estado = ambiente.win.history.state;
  assert.equal(estado.__zelaContexto, id);
  assert.equal(
    ambiente.win.location.pathname + ambiente.win.location.search + ambiente.win.location.hash,
    urlAntes,
    "atribuir o contexto não pode mudar o URL"
  );
  assert.equal(ambiente.urls[ambiente.urls.length - 1], urlAntes);
  assert.equal(ambiente.win.history.scrollRestoration, "manual");
});

test("substituirUrl preserva o estado existente e a entrada de contexto", () => {
  const ambiente = criarAmbienteContexto();
  ambiente.win.history.state = { outroDado: { manter: true }, __zelaContexto: "ctx-existente" };
  const ok = ambiente.win.ZELA.contexto.substituirUrl("/app/index.html#/entidade/distribuicao?id=7");
  assert.equal(ok, true);
  assert.equal(ambiente.win.history.state.__zelaContexto, "ctx-existente");
  assert.deepEqual(ambiente.win.history.state.outroDado, { manter: true });
  assert.equal(ambiente.win.location.hash, "#/entidade/distribuicao?id=7");
});

test("filtros, vista e scroll ficam isolados por entrada e não passam para outra lista", () => {
  const ambiente = criarAmbienteContexto();
  const contexto = ambiente.win.ZELA.contexto;
  const mapa = ambiente.montarMapa();

  contexto.iniciarPagina("mapa", {});
  const idE1 = contexto.entradaActual();
  mapa.categoria.val("agua");
  mapa.estado.val("resolucao");
  mapa.pagina.attr("data-vista", "lista");
  mapa.lista.scrollTop = 180;
  ambiente.win.scrollY = 420;
  ambiente.win.pageYOffset = 420;
  contexto.capturar({ persistir: true });
  const estadoE1 = JSON.parse(JSON.stringify(ambiente.win.history.state));

  /* Nova entrada: o URL/hash muda antes do fragmento entrar, mas o contexto
     antigo tem de ser guardado na entrada antiga (entradaActiva). */
  ambiente.win.location.hash = "#/ocorrencia?id=1";
  ambiente.win.history.state = null;
  ambiente.jQuery(ambiente.documento).trigger("app:antes-pagina", [{ rota: "ocorrencia" }]);
  ambiente.montarDetalhe();
  contexto.iniciarPagina("ocorrencia", { id: "1" });
  const idE2 = contexto.entradaActual();
  assert.notEqual(idE2, idE1);
  assert.equal(ambiente.win.history.state.__zelaContexto, idE2);
  contexto.restaurarScroll({ rolar: true });
  assert.equal(ambiente.win.scrollY, 0, "entrada nova começa no topo");
  assert.equal(ambiente.win.scrollX, 0);

  /* Voltar à primeira entrada restaura exactamente os seus dados. */
  ambiente.win.location.hash = "#/mapa";
  ambiente.win.history.state = estadoE1;
  const mapaRegressado = ambiente.montarMapa();
  contexto.iniciarPagina("mapa", {});
  assert.equal(mapaRegressado.categoria.val(), "agua");
  assert.equal(mapaRegressado.estado.val(), "resolucao");
  assert.equal(mapaRegressado.pagina.attr("data-vista"), "lista");
  assert.equal(mapaRegressado.botaoLista.attr("aria-pressed"), "true");
  assert.equal(mapaRegressado.botaoMapa.attr("aria-pressed"), "false");
  mapaRegressado.lista.scrollTop = 0;
  contexto.restaurarScroll({ rolar: true });
  assert.equal(ambiente.win.scrollY, 420);
  assert.equal(mapaRegressado.lista.scrollTop, 180);

  /* Outra entrada com a mesma rota não herda os filtros da primeira. */
  ambiente.win.location.hash = "#/mapa";
  ambiente.win.history.state = null;
  const mapaNovo = ambiente.montarMapa();
  contexto.iniciarPagina("mapa", {});
  assert.notEqual(contexto.entradaActual(), idE1);
  assert.equal(mapaNovo.categoria.val(), "todas");
  assert.equal(mapaNovo.estado.val(), "todos");
  assert.equal(mapaNovo.pagina.attr("data-vista"), "mapa");
  ambiente.win.scrollY = 300;
  contexto.restaurarScroll({ rolar: true });
  assert.equal(ambiente.win.scrollY, 0);
});

test("rolar:false preserva a posição da janela mas repõe o scroll interno", () => {
  const ambiente = criarAmbienteContexto();
  const contexto = ambiente.win.ZELA.contexto;
  const mapa = ambiente.montarMapa();
  contexto.iniciarPagina("mapa", {});
  mapa.categoria.val("iluminacao");
  mapa.lista.scrollTop = 90;
  ambiente.win.scrollY = 250;
  contexto.capturar({ persistir: true });

  const mapa2 = ambiente.montarMapa();
  contexto.iniciarPagina("mapa", {});
  ambiente.win.scrollY = 999;
  contexto.restaurarScroll({ rolar: false });
  assert.equal(ambiente.win.scrollY, 999, "a janela não deve ser movida");
  assert.equal(mapa2.categoria.val(), "iluminacao");
  assert.equal(mapa2.lista.scrollTop, 90);
});

test("contexto sobrevive a recarga da mesma entrada através de sessionStorage", () => {
  const ambiente = criarAmbienteContexto();
  const contexto = ambiente.win.ZELA.contexto;
  const mapa = ambiente.montarMapa();
  contexto.iniciarPagina("mapa", {});
  mapa.categoria.val("agua");
  contexto.capturar({ persistir: true });
  const estado = JSON.parse(JSON.stringify(ambiente.win.history.state));

  /* Nova instância do módulo simula recarregar o documento com o mesmo
     history.state e a mesma sessionStorage do separador. */
  const recarregado = criarAmbienteContexto();
  recarregado.win.history.state = estado;
  recarregado.win.location.hash = "#/mapa";
  const sessao = ambiente.win.sessionStorage;
  recarregado.win.sessionStorage.getItem = sessao.getItem.bind(sessao);
  recarregado.win.sessionStorage.setItem = sessao.setItem.bind(sessao);
  vm.runInNewContext(
    fs.readFileSync(path.join(raiz, "assets", "js", "nucleo", "contexto.js"), "utf8"),
    {
      window: recarregado.win,
      document: recarregado.documento,
      jQuery: recarregado.jQuery,
      console
    }
  );
  const mapaRecarregado = recarregado.montarMapa();
  recarregado.win.ZELA.contexto.iniciarPagina("mapa", {});
  assert.equal(mapaRecarregado.categoria.val(), "agua");
});

test("os dois shells carregam contexto antes do router e os módulos preservam o contrato", () => {
  for (const ficheiro of ["index.html", "app/index.html"]) {
    const conteudo = fs.readFileSync(path.join(raiz, ficheiro), "utf8");
    const contexto = conteudo.indexOf("nucleo/contexto.js");
    const router = conteudo.indexOf("nucleo/router.js");
    assert.ok(contexto >= 0, `${ficheiro} deve carregar nucleo/contexto.js`);
    assert.ok(router >= 0, `${ficheiro} deve carregar nucleo/router.js`);
    assert.ok(contexto < router, `${ficheiro} deve carregar contexto.js antes de router.js`);
  }
  const router = fs.readFileSync(path.join(raiz, "assets", "js", "nucleo", "router.js"), "utf8");
  assert.ok(router.includes("function marcarNavegacao"));
  assert.ok(router.includes("ZELA.contexto.capturar"));
  assert.ok(router.includes("ZELA.contexto.iniciarPagina"));
  assert.ok(router.includes("ZELA.contexto.restaurarScroll"));
  const areas = fs.readFileSync(path.join(raiz, "assets", "js", "nucleo", "areas.js"), "utf8");
  assert.ok(areas.includes("marcarNavegacao"),
    "aplicarShell não pode alterar o layout da rota anterior antes da captura do contexto");
  const dados = fs.readFileSync(path.join(raiz, "assets", "js", "ocorrencias", "dados.js"), "utf8");
  assert.ok(dados.includes("ZELA.contexto.substituirUrl"));
  const distribuicao = fs.readFileSync(path.join(raiz, "assets", "js", "entidade", "distribuicao.js"), "utf8");
  assert.ok(distribuicao.includes("ZELA.contexto.valorCampo"));
  assert.ok(distribuicao.includes("ZELA.contexto.capturar"));
  assert.ok(!distribuicao.includes("estado.scrollLista"), "não pode voltar a guardar scroll numa variável global");
});
