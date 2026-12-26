/* Zela Urbana · administração (auditoria)
   Filtros de apresentação dos registos de auditoria existentes na página. */
(function ($) {
  "use strict";

  function aplicarFiltroAuditoria() {
    var nivel = $("[data-filtro-auditoria]").val() || "todos";
    var modulo = $("[data-filtro-auditoria-modulo]").val() || "todos";
    var visiveis = 0;
    $("[data-nivel]").each(function () {
      var $linha = $(this);
      var mostra = (nivel === "todos" || $linha.data("nivel") === nivel) &&
        (modulo === "todos" || $linha.data("modulo") === modulo);
      $linha.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    $("[data-contagem-auditoria]").text(visiveis + (visiveis === 1 ? " registo visível" : " registos visíveis"));
  }

  $(document).on("change", "[data-filtro-auditoria], [data-filtro-auditoria-modulo]", aplicarFiltroAuditoria);
})(jQuery);
