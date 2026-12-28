/* Zela Urbana · router por hash
   Definição das rotas de cada shell, resolução de rotas canónicas por área,
   carregamento AJAX dos fragmentos de página e sincronização do estado de
   navegação. */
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
      distribuicao: { arquivo: "entidade/distribuicao", titulo: "Distribuição e encaminhamento" },
      estrutura: { arquivo: "entidade/estrutura", titulo: "Estrutura e derivações" },
      perfis: { arquivo: "entidade/perfis", titulo: "Perfis e permissões" },
      utilizadores: { arquivo: "entidade/utilizadores", titulo: "Utilizadores" },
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
      distribuicao: "distribuicao",
      estrutura: "estrutura",
      perfis: "perfis",
      utilizadores: "utilizadores",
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

  function inicialDaArea(area) {
    var def = ZELA.areas && ZELA.areas.definicoes[area];
    return (def && def.inicial) || ZELA.inicial || "inicio";
  }

  function consultaDoHash() {
    var hash = window.location.hash || "";
    var indice = hash.indexOf("?");
    return indice === -1 ? "" : hash.slice(indice);
  }

  function canonicalizar(area, rota, consulta) {
    if (!ZELA.shell) return;
    var destino = "#/" + area + "/" + rota + (consulta || "");
    if (window.location.hash === destino) return;
    try {
      if (window.history && typeof window.history.replaceState === "function") {
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search + destino
        );
        return;
      }
    } catch (erro) {
      /* fallback abaixo */
    }
    window.location.hash = destino;
  }

  /* Rotas antigas que continuam a funcionar por redirección. */
  var ALIAS = {
    entidade: {
      triagem: "distribuicao"
    }
  };

  function rotaComAlias(area, rota) {
    return (ALIAS[area] && ALIAS[area][rota]) || rota;
  }

  function areaTemRota(area, rota) {
    return Boolean(ROTAS[area] && ROTAS[area][rotaComAlias(area, rota)]);
  }

  function resolverAreaAlias(rota, user) {
    var candidatas = ["admin", "entidade", "cidadao"];
    for (var i = 0; i < candidatas.length; i += 1) {
      var area = candidatas[i];
      if (!areaTemRota(area, rota)) continue;
      if (!ZELA.areas || !ZELA.areas.podeAceder(area, user)) continue;
      return area;
    }
    return ZELA.areas ? ZELA.areas.areaInicial(user) : "cidadao";
  }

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

    var definicoes = ROTAS[ZELA.app] || {};
    var def = definicoes[rota];
    if (!def) {
      var inicial = inicialDaArea(ZELA.app);
      def = definicoes[inicial];
      rota = inicial;
      if (!def) return;
      ZELA.ui.toast("Essa página não existe. Voltámos ao início.", "erro");
      canonicalizar(ZELA.app, rota, "");
    }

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

  function processarHash(opcoes) {
    var alvo = util.parametros();
    var user = ZELA.sessao.utilizador();
    var consulta = consultaDoHash();
    var areaPedida = alvo.area;

    if (areaPedida && !ZELA.areas.podeAceder(areaPedida, user)) {
      var destino = ZELA.areas.destinoInicial(user);
      ZELA.areas.aplicarShell(destino.area, user);
      canonicalizar(destino.area, destino.rota, "");
      carregar(destino.rota, {}, opcoes);
      return;
    }

    var area = areaPedida || resolverAreaAlias(alvo.rota, user);
    var rotaPedida = rotaComAlias(area, alvo.rota);
    var rota = areaTemRota(area, rotaPedida) ? rotaPedida : inicialDaArea(area);
    var manteveRota = rota === rotaPedida;
    ZELA.areas.aplicarShell(area, user);
    canonicalizar(area, rota, manteveRota ? consulta : "");
    carregar(rota, manteveRota ? alvo.params : {}, opcoes);
  }

  function iniciarShell(user) {
    var hash = window.location.hash || "";
    if (hash.indexOf("#/") !== 0) {
      var destino = ZELA.areas.destinoInicial(user);
      ZELA.areas.aplicarShell(destino.area, user);
      canonicalizar(destino.area, destino.rota, "");
      carregar(destino.rota, {});
      return;
    }
    processarHash();
  }

  function actualizarSessao(user) {
    if (!ZELA.shell || !user) return;
    if (!ZELA.app || !ZELA.areas.podeAceder(ZELA.app, user)) {
      var destino = ZELA.areas.destinoInicial(user);
      ZELA.areas.aplicarShell(destino.area, user);
      canonicalizar(destino.area, destino.rota, "");
      carregar(destino.rota, {});
      return;
    }
    ZELA.areas.aplicarShell(ZELA.app, user);
  }

  ZELA.router = {
    carregar: carregar,
    recarregar: recarregarPagina,
    definirPagina: definirPagina,
    processarHash: processarHash,
    iniciarShell: iniciarShell,
    actualizarSessao: actualizarSessao
  };
})(window, jQuery);
