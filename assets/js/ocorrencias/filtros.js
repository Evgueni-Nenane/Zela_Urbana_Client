/* Zela Urbana · filtros do mapa
   Filtragem local dos cartões de ocorrência por categoria, estado e vista
   escolhida no mapa público/da entidade. */
(function (window, $) {
  "use strict";

  function aplicarFiltroMapa() {
    var categoria = $("[data-filtro-categoria]").val() || "todas";
    var estado = $("[data-filtro-estado]").val() || "todos";
    var visiveis = 0;
    $("[data-ocorrencia-item]").each(function () {
      var $item = $(this);
      var mostra = (categoria === "todas" || $item.data("categoria") === categoria) &&
        (estado === "todos" || $item.data("estado") === estado);
      $item.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    $("[data-contagem-mapa]").text(visiveis + (visiveis === 1 ? " ocorrência" : " ocorrências"));
    $(document).trigger("zela:filtro-mapa", [categoria, estado]);
  }

  $(document).on("change", "[data-filtro-categoria], [data-filtro-estado]", aplicarFiltroMapa);

  $(document).on("click", "[data-vista-botao]", function () {
    var vista = $(this).data("vista-botao");
    $("[data-mapa-pagina]").attr("data-vista", vista);
    $("[data-vista-botao]").each(function () {
      $(this).attr("aria-pressed", String($(this).data("vista-botao") === vista));
    });
    $(document).trigger("zela:redimensionar");
  });
})(window, jQuery);
