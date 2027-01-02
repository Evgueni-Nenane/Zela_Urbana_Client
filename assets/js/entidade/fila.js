/* Zela Urbana · filtros da fila da entidade
   Filtragem local dos registos da fila por categoria e estado, distinguindo
   vazio por filtros de vazio real e sem alterar contagens durante leituras. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  function rotaActual() {
    if (ZELA.util && typeof ZELA.util.parametros === "function") {
      try {
        return ZELA.util.parametros().rota || "";
      } catch (erro) {
        return "";
      }
    }
    return "";
  }

  function estadoListaFila() {
    if (!ZELA.dadosOcorrencias || typeof ZELA.dadosOcorrencias.estadoLista !== "function") {
      return null;
    }
    return ZELA.dadosOcorrencias.estadoLista(rotaActual() || "fila");
  }

  function criarLinhaVazioFiltros($tbody) {
    var $estado = $("<div>")
      .addClass("estado-leitura estado-leitura--vazio-filtros estado-leitura--compacto")
      .attr({
        "data-estado-leitura": "vazio-filtros",
        "data-vazio-filtros": "",
        role: "status"
      });
    $estado.append('<svg class="icone" aria-hidden="true"><use href="' +
      (ZELA.util ? ZELA.util.sprite() : "") + 'fa-circle-info"></use></svg>');
    $estado.append($("<h2>").text("Sem ocorrências com estes filtros"));
    $estado.append($("<p>").text("Nenhuma ocorrência da fila corresponde aos filtros seleccionados."));
    $estado.append($("<div>").addClass("estado-leitura__acoes")
      .append($("<button>").attr({
        type: "button",
        class: "btn btn--pequeno btn--secundario",
        "data-limpar-filtros": "fila"
      }).text("Limpar filtros")));
    return $("<tr>").attr("data-linha-vazia-filtro", "")
      .append($("<td>").attr("colspan", 6).append($estado));
  }

  function aplicarFiltroFila() {
    if (ZELA.app !== "entidade") return;
    $("[data-linha-vazia-filtro]").remove();
    var resultado = estadoListaFila();
    if (resultado && resultado.situacao === "cancelado") return;
    if (!resultado || resultado.situacao !== "sucesso") return;

    var categoria = $('[data-filtro-fila="categoria"]').val() || "todas";
    var estado = $('[data-filtro-fila="estado"]').val() || "todos";
    var $linhas = $("[data-linha-fila]");
    var visiveis = 0;
    $linhas.each(function () {
      var $linha = $(this);
      var mostra = (categoria === "todas" || $linha.data("categoria") === categoria) &&
        (estado === "todos" || $linha.data("estado") === estado);
      $linha.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    $("[data-contagem-fila]").text(visiveis + (visiveis === 1 ? " ocorrência" : " ocorrências"));
    var filtroActivo = categoria !== "todas" || estado !== "todos";
    if ($linhas.length && visiveis === 0 && filtroActivo) {
      var $tbody = $linhas.first().closest("tbody");
      if ($tbody.length) $tbody.append(criarLinhaVazioFiltros($tbody));
    }
  }

  function limparFiltrosFila() {
    $('[data-filtro-fila="categoria"]').val("todas");
    $('[data-filtro-fila="estado"]').val("todos");
    aplicarFiltroFila();
    if (ZELA.contexto && typeof ZELA.contexto.capturar === "function") {
      ZELA.contexto.capturar({ persistir: true });
    }
  }

  $(document).on("change", "[data-filtro-fila]", aplicarFiltroFila);

  $(document).on("click", '[data-limpar-filtros="fila"]', function (evento) {
    evento.preventDefault();
    limparFiltrosFila();
    $('[data-filtro-fila="categoria"]').trigger("focus");
  });

  function garantirCategoriasFila() {
    if (!ZELA.categoriasApi || typeof ZELA.categoriasApi.garantir !== "function") return;
    var lista = typeof ZELA.categoriasApi.lista === "function" ? ZELA.categoriasApi.lista() : null;
    if (lista && lista.length) return;
    try {
      ZELA.categoriasApi.garantir();
    } catch (erro) {
      if (window.console && typeof window.console.error === "function") {
        window.console.error(erro);
      }
    }
  }

  $(document).on("app:pagina", function (_, contexto) {
    if (!contexto || ["fila", "painel", "painel-todas"].indexOf(contexto.rota) === -1) return;
    garantirCategoriasFila();
    aplicarFiltroFila();
  });

  window.ZELA = window.ZELA || {};
  ZELA.fila = {
    aplicarFiltro: aplicarFiltroFila,
    limpar: limparFiltrosFila
  };
})(window, jQuery);
