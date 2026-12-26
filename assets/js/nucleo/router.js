/* Zela Urbana · router por hash
   Definição das rotas de cada shell, carregamento AJAX dos fragmentos de
   página e sincronização do estado de navegação. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;

  var ROTAS = {
    publico: {
      inicio: { arquivo: "publico/inicio", titulo: "Início" },
      mapa: { arquivo: "publico/mapa", titulo: "Mapa público" },
      transparencia: { arquivo: "publico/transparencia", titulo: "Transparência" },
      reportar: { arquivo: "publico/reportar", titulo: "Reportar problema" },
      confirmacao: { arquivo: "publico/confirmacao", titulo: "Ocorrência registada" },
      ocorrencia: { arquivo: "publico/detalhe", titulo: "Detalhe da ocorrência" },
      recuperar: { arquivo: "publico/recuperar", titulo: "Recuperar acesso" }
    },
    cidadao: {
      inicio: { arquivo: "cidadao/minhas", titulo: "As minhas ocorrências" },
      acompanhar: { arquivo: "cidadao/acompanhar", titulo: "Acompanhar ocorrência" },
      mapa: { arquivo: "cidadao/mapa", titulo: "Mapa público" }
    },
    entidade: {
      painel: { arquivo: "entidade/painel", titulo: "Painel da entidade" },
      "painel-todas": { arquivo: "entidade/painel-todas", titulo: "Painel da entidade" },
      fila: { arquivo: "entidade/fila", titulo: "Ocorrências" },
      detalhe: { arquivo: "entidade/detalhe", titulo: "Detalhe da ocorrência" },
      triagem: { arquivo: "entidade/triagem", titulo: "Triagem e encaminhamento" },
      mapa: { arquivo: "entidade/mapa", titulo: "Mapa público" }
    },
    admin: {
      painel: { arquivo: "admin/painel", titulo: "Painel do administrador" },
      entidades: { arquivo: "admin/entidades", titulo: "Entidades" },
      derivacoes: { arquivo: "admin/derivacoes", titulo: "Derivações e escopo" },
      utilizadores: { arquivo: "admin/utilizadores", titulo: "Utilizadores e derivações" },
      permissoes: { arquivo: "admin/permissoes", titulo: "Perfis e permissões" },
      vazio: { arquivo: "admin/vazio", titulo: "Entidade sem derivações" },
      categorias: { arquivo: "admin/categorias", titulo: "Categorias" },
      cidadaos: { arquivo: "admin/cidadaos", titulo: "Cidadãos" },
      perfis: { arquivo: "admin/permissoes", titulo: "Perfis e permissões" },
      auditoria: { arquivo: "admin/auditoria", titulo: "Auditoria" }
    }
  };

  var NAV = {
    publico: {
      inicio: "inicio",
      mapa: "mapa",
      ocorrencia: "mapa",
      transparencia: "transparencia"
    },
    cidadao: {
      inicio: "inicio",
      acompanhar: "acompanhar",
      mapa: "mapa"
    },
    entidade: {
      painel: "painel",
      "painel-todas": "painel",
      fila: "fila",
      detalhe: "fila",
      triagem: "triagem",
      mapa: "mapa"
    },
    admin: {
      painel: "painel",
      entidades: "entidades",
      derivacoes: "derivacoes",
      utilizadores: "utilizadores",
      permissoes: "permissoes",
      vazio: "entidades",
      categorias: "categorias",
      cidadaos: "cidadaos",
      perfis: "permissoes",
      auditoria: "auditoria"
    }
  };

  /* Entrada e criação de conta são páginas autónomas, sem cabeçalho nem
     rodapé do site. As rotas antigas continuam a funcionar por redirección. */
  var PAGINAS_AUTH = {
    entrar: "entrar.html",
    "criar-conta": "criar-conta.html",
    recuperar: "recuperar.html"
  };

  function definirPagina(rota) {
    var grupo = (NAV[ZELA.app] || {})[rota] || "";
    ZELA.corpo.toggleClass("rota-mapa", rota === "mapa");
    $("[data-nav]").each(function () {
      var $item = $(this);
      if (grupo && $item.data("nav") === grupo) {
        $item.attr("aria-current", "page");
      } else {
        $item.removeAttr("aria-current");
      }
    });
  }

  function carregar(rota, params, opcoes) {
    var destino = (params && params.destino) || "";
    if (ZELA.app === "publico" && PAGINAS_AUTH[rota]) {
      window.location.replace(ZELA.base + PAGINAS_AUTH[rota] +
        (destino ? "?destino=" + encodeURIComponent(destino) : ""));
      return;
    }

    if (ZELA.app === "admin" && rota === "derivacao-form") {
      window.location.replace("#/derivacoes?nova=1");
      return;
    }

    var definicoes = ROTAS[ZELA.app] || {};
    var def = definicoes[rota];
    if (!def) {
      def = definicoes[ZELA.inicial];
      ZELA.ui.toast("Essa página não existe. Voltámos ao início.", "erro");
    }
    if (!def) return;

    if (ZELA.app === "publico" && rota === "reportar" && !ZELA.sessao.activa()) {
      ZELA.ui.toast("Para registar uma ocorrência, entre ou crie conta.", "erro");
      window.location.href = ZELA.base + "entrar.html?destino=reportar";
      return;
    }

    var primeira = !$("#app").data("carregado");
    var $app = $("#app");
    if (primeira) {
      $app.html('<div class="carregando-pagina"><div class="esqueleto"></div><div class="esqueleto"></div><div class="esqueleto"></div></div>');
    }

    $("#barra-carregamento").prop("hidden", false);
    $app.attr("aria-busy", "true");
    var carga = (window.__zelaCarga || 0) + 1;
    window.__zelaCarga = carga;

    $.ajax({
      url: ZELA.base + "paginas/" + def.arquivo + ".html",
      dataType: "html",
      cache: false
    }).done(function (html) {
      html = util.limparResposta(html);
      $app.html(html).data("carregado", true);
      document.title = def.titulo + " · Zela Urbana";
      $("[data-titulo-pagina]").text(def.titulo);
      definirPagina(rota);

      if (ZELA.detalhe && ZELA.detalhe.preencher) ZELA.detalhe.preencher(rota, params);
      if (ZELA.reporte && ZELA.reporte.preencherProtocolo) ZELA.reporte.preencherProtocolo();
      ZELA.categoriasApi.preencherSelects();
      var sessao = ZELA.sessao.utilizador();
      if (sessao) ZELA.sessao.preencher(sessao);

      ZELA.dadosOcorrencias.preparar(rota, params).always(function () {
        if (window.__zelaCarga !== carga) return;
        ZELA.listaOcorrencias.renderizarPagina(rota, params);
        if (ZELA.app === "admin" && rota === "derivacoes" && params && params.nova === "1") {
          window.setTimeout(function () {
            $("[data-abrir='dialogo-derivacao']").first().trigger("click");
          }, 120);
        }
        if (ZELA.app === "admin" && rota === "derivacoes" && params && params.editar) {
          window.setTimeout(function () {
            $("[data-abrir='dialogo-derivacao']").filter(function () {
              return $(this).attr("data-derivacao-nome") === params.editar;
            }).first().trigger("click");
          }, 120);
        }
        $(document).trigger("app:pagina", [{ rota: rota, params: params, app: ZELA.app }]);
        $app.attr("tabindex", "-1").trigger("focus");
        if (!opcoes || opcoes.rolar !== false) {
          window.scrollTo(0, 0);
        }
      });
    }).fail(function () {
      $app.html('<div class="vazio"><svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-triangle-exclamation"></use></svg><h2>Esta página não abriu</h2><p>Não foi possível carregar o conteúdo. Tente novamente dentro de momentos.</p><button class="btn btn--secundario" type="button" data-recarregar>Tentar novamente</button></div>');
    }).always(function () {
      $("#barra-carregamento").prop("hidden", true);
      $app.attr("aria-busy", "false");
    });
  }

  function recarregarPagina() {
    var actual = util.parametros();
    if (!actual.params.id) {
      var $detalhe = $("#app [data-detalhe][data-detalhe-id]");
      if ($detalhe.length) actual.params.id = $detalhe.attr("data-detalhe-id");
    }
    carregar(actual.rota, actual.params, { rolar: false });
  }

  ZELA.router = {
    carregar: carregar,
    recarregar: recarregarPagina,
    definirPagina: definirPagina
  };
})(window, jQuery);
