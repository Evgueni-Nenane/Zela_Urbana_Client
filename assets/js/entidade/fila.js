/* Zela Urbana · filtros da fila da entidade
   Filtragem local dos registos da fila por categoria e estado. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  function aplicarFiltroFila() {
    if (ZELA.app !== "entidade") return;
    var categoria = $('[data-filtro-fila="categoria"]').val() || "todas";
    var estado = $('[data-filtro-fila="estado"]').val() || "todos";
    var visiveis = 0;
    $("[data-linha-fila]").each(function () {
      var $linha = $(this);
      var mostra = (categoria === "todas" || $linha.data("categoria") === categoria) &&
        (estado === "todos" || $linha.data("estado") === estado);
      $linha.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    if ($("[data-linha-fila]").length) {
      $("[data-contagem-fila]").text(visiveis + (visiveis === 1 ? " ocorrência" : " ocorrências"));
    }
  }

  $(document).on("change", "[data-filtro-fila]", aplicarFiltroFila);

  $(document).on("app:pagina", function (_, contexto) {
    if (!contexto || ["fila", "painel", "painel-todas"].indexOf(contexto.rota) === -1) return;
    aplicarFiltroFila();
  });

  window.ZELA = window.ZELA || {};
  ZELA.fila = { aplicarFiltro: aplicarFiltroFila };
})(window, jQuery);
