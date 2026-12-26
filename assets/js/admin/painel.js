/* Zela Urbana · administração (painel)
   Indicadores gerais do painel administrativo obtidos da API. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();

  function iniciarPainel() {
    if (!$("[data-kpi-utilizadores]").length) return;

    API.pedido("GET", "/users")
      .done(function (dados) {
        var lista = dados || [];
        var ativos = $.grep(lista, function (user) { return Boolean(user.active); }).length;
        var contasCidadao = $.grep(lista, function (user) {
          return String(user.role || "").toUpperCase() === "CIDADAO";
        }).length;
        $("[data-kpi-utilizadores]").text(lista.length);
        $("[data-kpi-utilizadores-meta]").text(ativos + " ativos · " + (lista.length - ativos) + " inativos");
        $("[data-kpi-cidadaos]").text(contasCidadao);
      })
      .fail(function () {
        $("[data-kpi-utilizadores]").text("—");
        $("[data-kpi-utilizadores-meta]").text("Não foi possível obter os indicadores.");
      });

    API.pedido("GET", "/responsible-entities")
      .done(function (dados) {
        $("[data-kpi-entidades]").text((dados || []).length);
      })
      .fail(function () {
        $("[data-kpi-entidades]").text("—");
      });

    API.pedido("GET", "/categories")
      .done(function (dados) {
        $("[data-kpi-categorias]").text((dados || []).length);
      })
      .fail(function () {
        $("[data-kpi-categorias]").text("—");
      });
  }

  admin.painel = { iniciar: iniciarPainel };
})(window, jQuery);
