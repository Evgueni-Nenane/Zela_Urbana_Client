/* Zela Urbana · contexto de navegação
   Associa filtros, vista e scroll à entrada certa do histórico. O contexto
   vive por identificador de entrada (history.state + sessionStorage) e nunca
   numa variável global partilhada entre listas ou navegações. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var CHAVE_ESTADO = "__zelaContexto";
  var PREFIXO_SESSAO = "zela:contexto:";

  var memoria = {};
  var sequencia = 0;
  var entradaActiva = null;
  var rotaActiva = "";
  var paginaValida = false;
  var restauracaoPendente = null;
  var temporizadorPersistencia = null;
  var idPendentePersistencia = null;

  /* Campos persistentes por entrada. Os seletores são lidos depois de o
     fragmento entrar no DOM; selects cujas opções chegam mais tarde são
     tratados pelos módulos que os preenchem (categorias e escopo). */
  var CAMPOS = [
    { seletor: "[data-filtro-categoria]", chave: "filtro-categoria" },
    { seletor: "[data-filtro-estado]", chave: "filtro-estado" },
    { seletor: "[data-filtro-fila='categoria']", chave: "filtro-fila-categoria" },
    { seletor: "[data-filtro-fila='estado']", chave: "filtro-fila-estado" },
    { seletor: "[data-pesquisa-cidadaos]", chave: "pesquisa-cidadaos" },
    { seletor: "[data-pesquisa-categorias]", chave: "pesquisa-categorias" },
    { seletor: "[data-pesquisa-utilizadores]", chave: "pesquisa-utilizadores" },
    { seletor: "[data-filtro-distribuicao='texto']", chave: "distribuicao-texto" },
    { seletor: "[data-filtro-distribuicao='categoria']", chave: "distribuicao-categoria" },
    { seletor: "[data-escopo-select]", chave: "escopo-select" }
  ];

  var SELETOR_CAMPOS = $.map(CAMPOS, function (campo) { return campo.seletor; }).join(", ");
  var SELETOR_SCROLL = "[data-contexto-scroll]";

  function objeto(valor) {
    return valor && typeof valor === "object" && !Array.isArray(valor) ? valor : {};
  }

  function estadoActual() {
    try {
      return objeto(window.history && window.history.state);
    } catch (erro) {
      return {};
    }
  }

  function lerSessao(id) {
    if (!id) return null;
    try {
      var texto = window.sessionStorage && window.sessionStorage.getItem(PREFIXO_SESSAO + id);
      if (!texto) return null;
      var dados = JSON.parse(texto);
      return dados && typeof dados === "object" ? dados : null;
    } catch (erro) {
      return null;
    }
  }

  function guardarSessao(id, registo) {
    if (!id) return;
    try {
      if (!window.sessionStorage) return;
      window.sessionStorage.setItem(PREFIXO_SESSAO + id, JSON.stringify(registo || {}));
    } catch (erro) {
      /* sem sessionStorage o contexto mantém-se em memória nesta navegação */
    }
  }

  function novoId() {
    sequencia += 1;
    return "ctx-" + Date.now().toString(36) + "-" + sequencia.toString(36) + "-" +
      Math.random().toString(36).slice(2, 8);
  }

  function urlActual() {
    try {
      return (window.location.pathname || "") +
        (window.location.search || "") +
        (window.location.hash || "");
    } catch (erro) {
      return "";
    }
  }

  function escreverEstado(estado, url) {
    if (!window.history || typeof window.history.replaceState !== "function") return false;
    try {
      window.history.replaceState(estado, "", url === undefined ? urlActual() : url);
      return true;
    } catch (erro) {
      return false;
    }
  }

  function garantirEstado() {
    var estado = estadoActual();
    if (!estado[CHAVE_ESTADO]) {
      estado[CHAVE_ESTADO] = novoId();
      escreverEstado(estado);
    }
    return estado;
  }

  function identificadorActual() {
    return garantirEstado()[CHAVE_ESTADO];
  }

  function registoVazio() {
    return { rota: "", campos: {}, vista: "", scroll: null, elementos: {} };
  }

  function normalizarRegisto(registo) {
    registo = objeto(registo);
    if (!registo.campos || typeof registo.campos !== "object") registo.campos = {};
    if (!registo.elementos || typeof registo.elementos !== "object") registo.elementos = {};
    if (typeof registo.rota !== "string") registo.rota = "";
    if (typeof registo.vista !== "string") registo.vista = "";
    if (!registo.scroll || typeof registo.scroll !== "object") registo.scroll = null;
    return registo;
  }

  function obterRegisto(id) {
    if (!id) return registoVazio();
    if (!memoria[id]) {
      memoria[id] = normalizarRegisto(lerSessao(id) || registoVazio());
    }
    return memoria[id];
  }

  function persistirAgora(id) {
    if (temporizadorPersistencia) {
      window.clearTimeout(temporizadorPersistencia);
      temporizadorPersistencia = null;
      idPendentePersistencia = null;
    }
    if (!id || !memoria[id]) return;
    guardarSessao(id, memoria[id]);
  }

  function agendarPersistencia(id) {
    if (!id || !memoria[id]) return;
    if (idPendentePersistencia && idPendentePersistencia !== id) {
      guardarSessao(idPendentePersistencia, memoria[idPendentePersistencia] || {});
    }
    idPendentePersistencia = id;
    if (temporizadorPersistencia) window.clearTimeout(temporizadorPersistencia);
    temporizadorPersistencia = window.setTimeout(function () {
      temporizadorPersistencia = null;
      var alvo = idPendentePersistencia;
      idPendentePersistencia = null;
      if (alvo && memoria[alvo]) guardarSessao(alvo, memoria[alvo]);
    }, 150);
  }

  function valorJanela() {
    var x = Number(window.scrollX);
    var y = Number(window.scrollY);
    if (!isFinite(x)) x = Number(window.pageXOffset) || 0;
    if (!isFinite(y)) y = Number(window.pageYOffset) || 0;
    return { x: isFinite(x) ? Math.max(0, x) : 0, y: isFinite(y) ? Math.max(0, y) : 0 };
  }

  function capturarCampos(registo) {
    var encontrou = false;
    $.each(CAMPOS, function (_, campo) {
      var $elemento = $(campo.seletor).first();
      if (!$elemento.length) return;
      var valor = $elemento.val();
      if (valor === undefined || valor === null) return;
      registo.campos[campo.chave] = String(valor);
      encontrou = true;
    });
    var $pagina = $("[data-mapa-pagina]").first();
    if ($pagina.length) {
      var vista = $pagina.attr("data-vista");
      if (vista) {
        registo.vista = String(vista);
        encontrou = true;
      }
    }
    return encontrou;
  }

  function capturarElementos(registo) {
    var encontrou = false;
    $(SELETOR_SCROLL).each(function () {
      var chave = $(this).attr("data-contexto-scroll");
      if (!chave) return;
      registo.elementos[chave] = Math.max(0, Number(this.scrollTop) || 0);
      encontrou = true;
    });
    return encontrou;
  }

  function capturar(opcoes) {
    opcoes = opcoes || {};
    if (!entradaActiva) return;
    if (paginaValida) {
      var registo = obterRegisto(entradaActiva);
      if (!registo.rota) registo.rota = rotaActiva || "";
      capturarCampos(registo);
      capturarElementos(registo);
      registo.scroll = valorJanela();
    }
    if (opcoes.persistir !== false) persistirAgora(entradaActiva);
  }

  function restaurarCampos(registo) {
    $.each(CAMPOS, function (_, campo) {
      var $elemento = $(campo.seletor).first();
      if (!$elemento.length) return;
      if (!Object.prototype.hasOwnProperty.call(registo.campos, campo.chave)) return;
      var valor = registo.campos[campo.chave];
      if (valor === undefined || valor === null) return;
      valor = String(valor);
      if ($elemento.is("select")) {
        var existe = $elemento.find("option").filter(function () {
          return String($(this).val()) === valor;
        }).length;
        if (existe) $elemento.val(valor);
        return;
      }
      $elemento.val(valor);
    });
  }

  function restaurarVista(registo) {
    if (!registo.vista) return;
    var $pagina = $("[data-mapa-pagina]").first();
    if (!$pagina.length) return;
    $pagina.attr("data-vista", registo.vista);
    $("[data-vista-botao]").each(function () {
      var $botao = $(this);
      var vista = String($botao.attr("data-vista-botao") || $botao.data("vista-botao") || "");
      $botao.attr("aria-pressed", String(vista === registo.vista));
    });
  }

  function iniciarPagina(rota, params, opcoes) {
    opcoes = opcoes || {};
    var id = identificadorActual();
    entradaActiva = id;
    rotaActiva = rota || "";
    paginaValida = !opcoes.falha;
    restauracaoPendente = null;
    if (opcoes.falha) return obterRegisto(id);

    var registo = obterRegisto(id);
    if (registo.rota && rota && registo.rota !== rota) {
      registo = registoVazio();
      memoria[id] = registo;
    }
    registo.rota = rota || registo.rota || "";
    restauracaoPendente = {
      scroll: registo.scroll ? { x: registo.scroll.x || 0, y: registo.scroll.y || 0 } : null,
      elementos: $.extend({}, registo.elementos || {})
    };
    restaurarCampos(registo);
    restaurarVista(registo);
    return registo;
  }

  function restaurarScroll(opcoes) {
    opcoes = opcoes || {};
    if (!entradaActiva || !paginaValida) return;
    var pendente = restauracaoPendente || {};
    var rolar = opcoes.rolar !== false;
    if (rolar) {
      var scroll = pendente.scroll || { x: 0, y: 0 };
      var x = Number(scroll.x) || 0;
      var y = Number(scroll.y) || 0;
      if (typeof window.scrollTo === "function") {
        window.scrollTo(x, y);
      }
    }
    var elementos = pendente.elementos || {};
    $(SELETOR_SCROLL).each(function () {
      var chave = $(this).attr("data-contexto-scroll");
      if (!chave) return;
      this.scrollTop = Math.max(0, Number(elementos[chave]) || 0);
    });
    restauracaoPendente = null;
  }

  function substituirUrl(url, extras) {
    var estado = estadoActual();
    if (!estado[CHAVE_ESTADO]) estado[CHAVE_ESTADO] = novoId();
    if (extras && typeof extras === "object") $.extend(estado, extras);
    return escreverEstado(estado, url);
  }

  function valorCampo(chave) {
    var id = entradaActiva || identificadorActual();
    var registo = obterRegisto(id);
    if (!registo.campos || !Object.prototype.hasOwnProperty.call(registo.campos, chave)) return null;
    return registo.campos[chave];
  }

  function aoScroll(evento) {
    if (!entradaActiva || !paginaValida) return;
    var alvo = evento && evento.target;
    var registo = obterRegisto(entradaActiva);
    if (alvo && alvo.nodeType === 1 && alvo.hasAttribute &&
        alvo.hasAttribute("data-contexto-scroll")) {
      var chave = alvo.getAttribute("data-contexto-scroll");
      if (chave) registo.elementos[chave] = Math.max(0, Number(alvo.scrollTop) || 0);
    } else {
      registo.scroll = valorJanela();
    }
    agendarPersistencia(entradaActiva);
  }

  function capturarCamposActuais() {
    if (!entradaActiva || !paginaValida) return;
    var registo = obterRegisto(entradaActiva);
    capturarCampos(registo);
    agendarPersistencia(entradaActiva);
  }

  if (window.history && "scrollRestoration" in window.history) {
    try {
      window.history.scrollRestoration = "manual";
    } catch (erro) {
      /* alguns contextos não permitem alterar a restauração do browser */
    }
  }

  if (document && typeof document.addEventListener === "function") {
    document.addEventListener("scroll", aoScroll, true);
  }

  $(document).on("app:antes-pagina", function () {
    capturar({ persistir: true });
  });

  $(document).on("input change", SELETOR_CAMPOS, capturarCamposActuais);

  $(document).on("click", "[data-vista-botao]", function () {
    if (!entradaActiva || !paginaValida) return;
    var registo = obterRegisto(entradaActiva);
    var $botao = $(this);
    registo.vista = String($botao.attr("data-vista-botao") || $botao.data("vista-botao") || "");
    agendarPersistencia(entradaActiva);
  });

  $(document).on("click", "[data-limpar-filtros]", function () {
    window.setTimeout(capturarCamposActuais, 0);
  });

  $(window).on("pagehide", function () {
    capturar({ persistir: true });
  });

  ZELA.contexto = {
    entradaActual: identificadorActual,
    iniciarPagina: iniciarPagina,
    restaurarScroll: restaurarScroll,
    capturar: capturar,
    substituirUrl: substituirUrl,
    valorCampo: valorCampo
  };
})(window, jQuery);
