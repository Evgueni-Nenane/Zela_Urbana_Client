/* Zela Urbana · categorias
   Catálogo de categorias vindo da API e preenchimento dos selects/filtros
   usados em mapas, filas, reporte e edição de ocorrências. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var categoriasApi = null;

  function chaveCategoria(categoria) {
    return util.chaveCategoria(categoria);
  }

  function chaveContextoFiltroCategoria($select) {
    if ($select.attr("data-filtro-distribuicao") === "categoria") return "distribuicao-categoria";
    if ($select.attr("data-filtro-fila") === "categoria") return "filtro-fila-categoria";
    return "filtro-categoria";
  }

  function preencherFiltrosCategoria() {
    if (!categoriasApi) return;
    $("[data-filtro-categoria], [data-filtro-fila='categoria']").each(function () {
      var $select = $(this);
      var guardado = ZELA.contexto && typeof ZELA.contexto.valorCampo === "function"
        ? ZELA.contexto.valorCampo(chaveContextoFiltroCategoria($select))
        : null;
      var actual = guardado !== null && guardado !== undefined
        ? String(guardado)
        : ($select.val() || "todas");
      $select.empty().append($("<option>").val("todas").text("Todas as categorias"));
      $.each(categoriasApi, function (_, categoria) {
        $("<option>")
          .val(chaveCategoria(categoria))
          .text(categoria.name || ("Categoria " + categoria.id))
          .appendTo($select);
      });
      if ($select.find("option").filter(function () { return $(this).val() === actual; }).length) {
        $select.val(actual);
      } else {
        $select.val("todas");
      }
    });
  }

  function preencherSelectsCategoria() {
    if (!categoriasApi) return;
    $("[data-select-categoria]").each(function () {
      var $select = $(this);
      var actual = $select.val();
      $select.empty().append($("<option>").val("").text("Escolher categoria"));
      $.each(categoriasApi, function (_, categoria) {
        $("<option>")
          .val(chaveCategoria(categoria))
          .attr("data-category-id", categoria.id)
          .text(categoria.name || ("Categoria " + categoria.id))
          .appendTo($select);
      });
      if (actual && $select.find("option").filter(function () { return $(this).val() === actual; }).length) {
        $select.val(actual);
      }
    });
    preencherFiltrosCategoria();
  }

  function aplicarCategoriasApi(dados) {
    categoriasApi = dados || [];
    if (!window.ZELA) window.ZELA = { ocorrencias: {}, estados: {}, categorias: {} };
    if (!window.ZELA.categorias) window.ZELA.categorias = {};
    var icones = ZELA.ICONES_CATEGORIA || {};
    $.each(categoriasApi, function (_, categoria) {
      var chave = chaveCategoria(categoria);
      var icone = icones[util.normalizarTexto(categoria.name)] || "location-dot";
      window.ZELA.categorias[chave] = { nome: categoria.name || chave, icone: icone };
    });
    preencherSelectsCategoria();
  }

  function garantirCategoriasApi() {
    var $pronto = $.Deferred();
    if (categoriasApi && categoriasApi.length) {
      return $pronto.resolve().promise();
    }
    if (!ZELA.sessao.activa() || !window.ZelaAPI || typeof window.ZelaAPI.categorias !== "function") {
      return $pronto.reject().promise();
    }
    window.ZelaAPI.categorias()
      .done(function (dados) {
        aplicarCategoriasApi(dados);
        if (categoriasApi && categoriasApi.length) {
          $pronto.resolve();
        } else {
          $pronto.reject();
        }
      })
      .fail(function () {
        $pronto.reject();
      });
    return $pronto.promise();
  }

  function carregarCategoriasApi() {
    if ((categoriasApi && categoriasApi.length) || !ZELA.sessao.activa() ||
        !window.ZelaAPI || !window.ZelaAPI.categorias) return;
    garantirCategoriasApi();
  }

  function idCategoriaSeleccionada($select) {
    var valor = $select.val();
    if (!valor) return null;

    var idOpcao = $select.find("option:selected").attr("data-category-id");
    if (idOpcao !== undefined && idOpcao !== "") return Number(idOpcao);

    var encontrado = null;
    $.each(categoriasApi || [], function (_, categoria) {
      if (chaveCategoria(categoria) === valor) {
        encontrado = Number(categoria.id);
        return false;
      }
    });
    return isFinite(encontrado) ? encontrado : null;
  }

  ZELA.categoriasApi = {
    aplicar: aplicarCategoriasApi,
    garantir: garantirCategoriasApi,
    carregar: carregarCategoriasApi,
    preencherSelects: preencherSelectsCategoria,
    preencherFiltros: preencherFiltrosCategoria,
    idSelecionada: idCategoriaSeleccionada,
    lista: function () { return categoriasApi; }
  };
})(window, jQuery);
