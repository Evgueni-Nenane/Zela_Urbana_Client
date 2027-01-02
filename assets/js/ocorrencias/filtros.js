/* Zela Urbana · filtros do mapa
   Filtragem local dos cartões de ocorrência por categoria, estado e vista
   escolhida no mapa público/do cidadão/da entidade. Os filtros só actuam
   quando a lista da rota actual terminou com sucesso. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  function resultadoListaMapa() {
    if (!window.ZELA || !ZELA.dadosOcorrencias) return null;
    if (ZELA.app === "publico" &&
        typeof ZELA.dadosOcorrencias.estadoListaPublica === "function") {
      return ZELA.dadosOcorrencias.estadoListaPublica();
    }
    if (typeof ZELA.dadosOcorrencias.estadoLista === "function") {
      return ZELA.dadosOcorrencias.estadoLista("mapa");
    }
    return null;
  }

  function listaIndisponivel() {
    var resultado = resultadoListaMapa();
    return !resultado || resultado.situacao !== "sucesso";
  }

  function seletorCategoriaMapa() {
    return $("[data-filtro-categoria]").not("[data-filtro-distribuicao]").first();
  }

  function seletorEstadoMapa() {
    return $("[data-filtro-estado]").not("[data-filtro-distribuicao]").first();
  }

  function mostrarVazioFiltros($lista) {
    var $vazio = $("<div>")
      .addClass("vazio estado-leitura estado-leitura--vazio-filtros estado-leitura--compacto")
      .attr({
        "data-estado-leitura": "vazio-filtros",
        "data-vazio-filtros": "",
        role: "status"
      });
    $vazio.append('<svg class="icone" aria-hidden="true"><use href="' +
      (window.ZELA && ZELA.util ? ZELA.util.sprite() : "") + 'fa-circle-info"></use></svg>');
    $vazio.append($("<h2>").text("Sem ocorrências com estes filtros"));
    $vazio.append($("<p>").text("Nenhuma ocorrência corresponde à categoria e ao estado seleccionados."));
    $vazio.append($("<div>").addClass("estado-leitura__acoes")
      .append($("<button>").attr({
        type: "button",
        class: "btn btn--secundario",
        "data-limpar-filtros": "mapa"
      }).text("Limpar filtros")));
    $lista.append($vazio);
  }

  function aplicarFiltroMapa() {
    var $itens = $("[data-ocorrencia-item]");
    var $lista = $(".mapa-pagina__lista").first();
    if (listaIndisponivel()) return;
    if (!$itens.length && !$lista.find("[data-vazio-filtros]").length) return;

    var $categoria = seletorCategoriaMapa();
    var $estado = seletorEstadoMapa();
    var categoria = $categoria.length ? ($categoria.val() || "todas") : "todas";
    var estado = $estado.length ? ($estado.val() || "todos") : "todos";
    var visiveis = 0;
    $itens.each(function () {
      var $item = $(this);
      var mostra = (categoria === "todas" || $item.data("categoria") === categoria) &&
        (estado === "todos" || $item.data("estado") === estado);
      $item.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    $("[data-contagem-mapa]").text(visiveis + (visiveis === 1 ? " ocorrência" : " ocorrências"));

    if ($lista.length) {
      var $vazioFiltros = $lista.find("[data-vazio-filtros]");
      if ($itens.length > 0 && visiveis === 0) {
        if (!$vazioFiltros.length) mostrarVazioFiltros($lista);
      } else {
        $vazioFiltros.remove();
      }
    }
    $(document).trigger("zela:filtro-mapa", [categoria, estado]);
  }

  function limparFiltros() {
    var $categoria = seletorCategoriaMapa();
    var $estado = seletorEstadoMapa();
    if ($categoria.length) $categoria.val("todas");
    if ($estado.length) $estado.val("todos");
    aplicarFiltroMapa();
    if (window.ZELA && ZELA.contexto && typeof ZELA.contexto.capturar === "function") {
      ZELA.contexto.capturar({ persistir: true });
    }
    if ($categoria.length) $categoria.trigger("focus");
  }

  ZELA.filtrosMapa = {
    aplicar: aplicarFiltroMapa,
    limpar: limparFiltros
  };

  $(document).on("change",
    "[data-filtro-categoria]:not([data-filtro-distribuicao]), " +
    "[data-filtro-estado]:not([data-filtro-distribuicao])",
    aplicarFiltroMapa);

  $(document).on("click", '[data-limpar-filtros="mapa"]', function (evento) {
    evento.preventDefault();
    limparFiltros();
  });

  $(document).on("click", "[data-vista-botao]", function () {
    var vista = $(this).data("vista-botao");
    $("[data-mapa-pagina]").attr("data-vista", vista);
    $("[data-vista-botao]").each(function () {
      $(this).attr("aria-pressed", String($(this).data("vista-botao") === vista));
    });
    $(document).trigger("zela:redimensionar");
  });
})(window, jQuery);
