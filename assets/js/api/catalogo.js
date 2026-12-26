/* Zela Urbana · API de catálogo
   Categorias e entidades responsáveis usadas em selects, filtros e triagem. */
(function (window, $) {
  "use strict";

  var api = window.ZelaAPI = window.ZelaAPI || {};

  function categorias() {
    return api.pedido("GET", "/categories");
  }

  function entidadesResponsaveis() {
    return api.pedido("GET", "/responsible-entities");
  }

  api.categorias = categorias;
  api.entidadesResponsaveis = entidadesResponsaveis;
})(window, jQuery);
