/* Zela Urbana · escopo da entidade
   Selector real de derivação no painel e na fila, com filtragem local das
   ocorrências visíveis para a sessão e preservação da selecção guardada. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var emAtualizacao = false;

  function todas() {
    return ZELA.ocorrenciasTodas || {};
  }

  function derivacoes() {
    var mapa = {};
    var user = ZELA.sessao && ZELA.sessao.utilizador ? ZELA.sessao.utilizador() : null;
    if (user && user.derivationId) {
      mapa[user.derivationId] = user.derivationName || ("Derivação " + user.derivationId);
    }
    $.each(todas(), function (_, o) {
      if (o.derivationId == null) return;
      if (!mapa[o.derivationId]) mapa[o.derivationId] = o.derivacao || ("Derivação " + o.derivationId);
    });
    return mapa;
  }

  function preencherSelect($select, opcoes, vazioTexto, valor) {
    $select.empty().append($("<option>").val("").text(vazioTexto));
    $.each(opcoes, function (id, nome) {
      $select.append($("<option>").val(id).text(nome));
    });
    var existe = $select.find("option").filter(function () { return $(this).val() === String(valor || ""); }).length;
    $select.val(existe ? String(valor || "") : "");
  }

  function preencherSelects() {
    var $select = $("[data-escopo-select]");
    if (!$select.length) return;
    var filtro = ZELA.filtroEscopoEntidade || {};
    var guardado = ZELA.contexto && typeof ZELA.contexto.valorCampo === "function"
      ? ZELA.contexto.valorCampo("escopo-select")
      : null;
    var temGuardado = guardado !== null && guardado !== undefined;
    var valor = temGuardado
      ? String(guardado)
      : (filtro.derivacaoId == null ? "" : String(filtro.derivacaoId));
    var opcoes = derivacoes();
    if (valor && !Object.prototype.hasOwnProperty.call(opcoes, valor)) {
      var user = ZELA.sessao && ZELA.sessao.utilizador ? ZELA.sessao.utilizador() : null;
      var nome = user && String(user.derivationId) === valor && user.derivationName ?
        user.derivationName :
        (filtro.derivacao && String(filtro.derivacaoId) === valor ?
          filtro.derivacao : ("Derivação " + valor));
      opcoes[valor] = nome;
    }
    preencherSelect($select, opcoes, "Todas as derivações", valor);
    var valorActual = filtro.derivacaoId == null ? "" : String(filtro.derivacaoId);
    if (temGuardado && valor !== valorActual) {
      aplicarFiltro();
    }
  }

  function aplicarFiltro() {
    var parametros = util.parametros();
    var rota = parametros.rota;
    var params = parametros.params;
    var derivacaoId = $("[data-escopo-select]").val() || "";
    ZELA.filtroEscopoEntidade = {
      derivacaoId: derivacaoId || null
    };
    if (ZELA.dadosOcorrencias && typeof ZELA.dadosOcorrencias.aplicarEscopo === "function") {
      ZELA.dadosOcorrencias.aplicarEscopo(ZELA.filtroEscopoEntidade);
    }
    emAtualizacao = true;
    try {
      ZELA.listaOcorrencias.renderizarPagina(rota, params);
      $(document).trigger("app:pagina", [{ rota: rota, params: params, app: ZELA.app }]);
    } finally {
      emAtualizacao = false;
    }
  }

  $(document).on("app:pagina", function (_, contexto) {
    if (emAtualizacao || ZELA.app !== "entidade") return;
    if (!contexto || ["painel", "painel-todas", "fila"].indexOf(contexto.rota) === -1) return;
    preencherSelects();
  });

  $(document).on("change", "[data-escopo-select]", function () {
    aplicarFiltro();
  });

  $(document).on("click", "[data-limpar-escopo]", function (evento) {
    evento.preventDefault();
    $("[data-escopo-select]").val("");
    aplicarFiltro();
    if (ZELA.contexto && typeof ZELA.contexto.capturar === "function") {
      ZELA.contexto.capturar({ persistir: true });
    }
  });
})(window, jQuery);
