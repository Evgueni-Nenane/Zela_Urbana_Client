/* Zela Urbana · escopo da entidade
   Selectores reais de derivação e equipa no painel e na fila, com filtragem
   local das ocorrências visíveis para a sessão. */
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

  function equipas(derivacaoId) {
    var mapa = {};
    $.each(todas(), function (_, o) {
      if (derivacaoId && Number(o.derivationId) !== Number(derivacaoId)) return;
      if (o.teamId == null) return;
      if (!mapa[o.teamId]) mapa[o.teamId] = o.equipa || ("Equipa " + o.teamId);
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
    preencherSelect($select, derivacoes(), "Todas as derivações", filtro.derivacaoId);
    var $equipa = $("[data-escopo-equipa-select]");
    if ($equipa.length) {
      preencherSelect($equipa, equipas(filtro.derivacaoId), "Todas as equipas", filtro.equipaId);
    }
  }

  function aplicarFiltro() {
    var rota = util.parametros().rota;
    var params = util.parametros().params;
    var derivacaoId = $("[data-escopo-select]").val() || "";
    var equipaId = $("[data-escopo-equipa-select]").length ?
      ($("[data-escopo-equipa-select]").val() || "") : "";
    ZELA.filtroEscopoEntidade = {
      derivacaoId: derivacaoId || null,
      equipaId: equipaId || null
    };
    ZELA.dadosOcorrencias.aplicarEscopo(ZELA.filtroEscopoEntidade);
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
    var derivacaoId = $(this).val() || "";
    var $equipa = $("[data-escopo-equipa-select]");
    if ($equipa.length) {
      preencherSelect($equipa, equipas(derivacaoId), "Todas as equipas", "");
    }
    aplicarFiltro();
  });

  $(document).on("change", "[data-escopo-equipa-select]", function () {
    aplicarFiltro();
  });
})(window, jQuery);
