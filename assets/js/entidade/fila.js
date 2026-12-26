/* Zela Urbana · filtros da fila da entidade
   Filtragem local dos registos da fila por categoria e estado. */
(function ($) {
  "use strict";

  $(document).on("change", "[data-filtro-fila]", function () {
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
    $("[data-contagem-fila]").text(visiveis + (visiveis === 1 ? " ocorrência" : " ocorrências"));
  });
})(jQuery);
