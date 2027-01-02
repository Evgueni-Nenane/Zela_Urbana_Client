/* Zela Urbana · categorias
   Catálogo de categorias vindo da API e preenchimento dos selects/filtros
   usados em mapas, filas, reporte e edição de ocorrências. As leituras usam
   o contrato normalizado de pedidos e ficam em cache durante a sessão. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var CHAVE_CATEGORIAS = "catalogo:categorias";
  var categoriasApi = [];
  var carregado = false;

  function chaveCategoria(categoria) {
    return util.chaveCategoria(categoria);
  }

  function resultadoSucesso(dados) {
    return {
      situacao: "sucesso",
      dados: dados,
      erro: null,
      origem: CHAVE_CATEGORIAS,
      geracao: 0
    };
  }

  function resolvido(resultado) {
    var $pronto = $.Deferred();
    $pronto.resolve(resultado);
    return $pronto.promise();
  }

  function chaveContextoFiltroCategoria($select) {
    if ($select.attr("data-filtro-distribuicao") === "categoria") return "distribuicao-categoria";
    if ($select.attr("data-filtro-fila") === "categoria") return "filtro-fila-categoria";
    return "filtro-categoria";
  }

  function preencherFiltrosCategoria() {
    if (!carregado) return;
    $("[data-filtro-categoria]:not([data-filtro-distribuicao]), [data-filtro-fila='categoria']").each(function () {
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
    if (!carregado) return;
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

  function notificarCategorias() {
    if (ZELA.filtrosMapa && typeof ZELA.filtrosMapa.aplicar === "function") {
      ZELA.filtrosMapa.aplicar();
    }
    if (ZELA.fila && typeof ZELA.fila.aplicarFiltro === "function") {
      ZELA.fila.aplicarFiltro();
    }
    $(document).trigger("zela:categorias", [categoriasApi.slice()]);
  }

  function aplicarCategoriasApi(dados) {
    categoriasApi = $.isArray(dados) ? dados.slice() : [];
    carregado = true;
    if (!window.ZELA) window.ZELA = { ocorrencias: {}, estados: {}, categorias: {} };
    if (!window.ZELA.categorias) window.ZELA.categorias = {};
    var icones = ZELA.ICONES_CATEGORIA || {};
    $.each(categoriasApi, function (_, categoria) {
      var chave = chaveCategoria(categoria);
      var icone = icones[util.normalizarTexto(categoria.name)] || "location-dot";
      window.ZELA.categorias[chave] = { nome: categoria.name || chave, icone: icone };
    });
    preencherSelectsCategoria();
    notificarCategorias();
  }

  function fabricanteCategorias() {
    if (!window.ZelaAPI || typeof window.ZelaAPI.categorias !== "function") {
      throw new Error("ZelaAPI.categorias não está disponível.");
    }
    return window.ZelaAPI.categorias();
  }

  function carregarCategoriasApi(opcoes) {
    opcoes = opcoes || {};
    if (carregado && !opcoes.forcar) {
      return resolvido(resultadoSucesso(categoriasApi.slice()));
    }
    var $pronto = $.Deferred();
    if (!ZELA.pedidos || typeof ZELA.pedidos.ler !== "function") {
      throw new Error("ZELA.pedidos.ler não está disponível.");
    }
    if (opcoes.forcar && typeof ZELA.pedidos.invalidar === "function") {
      carregado = false;
      ZELA.pedidos.invalidar(CHAVE_CATEGORIAS);
    }
    ZELA.pedidos.ler(CHAVE_CATEGORIAS, fabricanteCategorias, {
      origem: CHAVE_CATEGORIAS
    }).done(function (resultado) {
      if (!resultado) {
        $pronto.resolve(resultadoSucesso(categoriasApi.slice()));
        return;
      }
      if (resultado.situacao === "cancelado") {
        $pronto.resolve(resultado);
        return;
      }
      if (resultado.situacao !== "sucesso") {
        $pronto.resolve(resultado);
        return;
      }
      var dados = $.isArray(resultado.dados) ? resultado.dados : [];
      aplicarCategoriasApi(dados);
      $pronto.resolve({
        situacao: "sucesso",
        dados: dados,
        erro: null,
        origem: resultado.origem || CHAVE_CATEGORIAS,
        geracao: resultado.geracao || 0
      });
    });
    return $pronto.promise();
  }

  function carregarCategorias(opcoes) {
    try {
      return carregarCategoriasApi(opcoes);
    } catch (erro) {
      /* Sem o contrato de pedidos ou a API, o catálogo fica indisponível e
         os módulos mostram os seus próprios estados de erro. */
      if (window.console && typeof window.console.error === "function") {
        window.console.error(erro);
      }
      return resolvido({
        situacao: "falha",
        dados: null,
        erro: {
          mensagem: "Não foi possível carregar as categorias.",
          classificacao: "programacao",
          status: 0
        },
        origem: CHAVE_CATEGORIAS,
        geracao: 0
      });
    }
  }

  function garantirCategoriasApi() {
    if (carregado) return resolvido(resultadoSucesso(categoriasApi.slice()));
    return carregarCategorias();
  }

  function estadoCategorias() {
    if (carregado) return resultadoSucesso(categoriasApi.slice());
    return ZELA.pedidos && typeof ZELA.pedidos.ultimo === "function" ?
      ZELA.pedidos.ultimo(CHAVE_CATEGORIAS) : null;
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
    carregar: carregarCategorias,
    estado: estadoCategorias,
    preencherSelects: preencherSelectsCategoria,
    preencherFiltros: preencherFiltrosCategoria,
    idSelecionada: idCategoriaSeleccionada,
    lista: function () { return categoriasApi; }
  };
})(window, jQuery);
