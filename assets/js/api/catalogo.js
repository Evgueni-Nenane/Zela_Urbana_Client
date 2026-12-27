/* Zela Urbana · API de catálogo
   Leitura e gestão de categorias usadas em reporte, filtros e painéis. */
(function (window, $) {
  "use strict";

  var api = window.ZelaAPI = window.ZelaAPI || {};

  function enc(id) {
    return encodeURIComponent(id);
  }

  function categorias() {
    return api.pedido("GET", "/categories");
  }

  function criarCategoria(dados) {
    return api.pedido("POST", "/categories", dados);
  }

  function atualizarCategoria(id, dados) {
    return api.pedido("PUT", "/categories/" + enc(id), dados);
  }

  function removerCategoria(id) {
    return api.pedido("DELETE", "/categories/" + enc(id));
  }

  api.categorias = categorias;
  api.listarCategorias = categorias;
  api.criarCategoria = criarCategoria;
  api.atualizarCategoria = atualizarCategoria;
  api.removerCategoria = removerCategoria;
})(window, jQuery);
