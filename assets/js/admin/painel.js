/* Zela Urbana · administração (painel)
   Indicadores, mapa operacional e gráficos do painel administrativo com
   dados reais da API e sem estados fictícios. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var util = ZELA.util;

  var ORDEM_ESTADOS = ["PENDING", "IN_PROGRESS", "RESOLVED", "REJECTED"];

  function ehCidadao(user) {
    if (!user) return false;
    if (user.responsibleId || user.derivationId || user.teamId) return false;
    return !(user.permissions && user.permissions.length);
  }

  function ocorrenciascarregadas() {
    return $.map(ZELA.ocorrencias || {}, function (o) { return o; });
  }

  function temVisibilidadeOcorrencias() {
    return admin.temAlgumaPermissao([
      "VIEW_ALL_OCCURRENCES", "MANAGE_OCCURRENCES", "DISTRIBUTE_OCCURRENCE"
    ]);
  }

  function carregarKpis() {
    API.listarUtilizadores()
      .done(function (dados) {
        var lista = $.isArray(dados) ? dados : [];
        var ativos = $.grep(lista, function (user) { return Boolean(user.active); }).length;
        var cidadaos = $.grep(lista, ehCidadao).length;
        $("[data-kpi-utilizadores]").text(lista.length);
        $("[data-kpi-utilizadores-meta]").text(ativos + " ativos · " + (lista.length - ativos) + " inativos");
        $("[data-kpi-cidadaos]").text(cidadaos);
      })
      .fail(function (xhr) {
        $("[data-kpi-utilizadores]").text("—");
        $("[data-kpi-utilizadores-meta]").text(API.mensagemErro(xhr));
        $("[data-kpi-cidadaos]").text("—");
        $("[data-kpi-cidadaos-meta]").text("Sem dados disponíveis.");
      });

    API.listarEntidades()
      .done(function (dados) {
        var lista = $.isArray(dados) ? dados : [];
        $("[data-kpi-entidades]").text(lista.length);
      })
      .fail(function (xhr) {
        $("[data-kpi-entidades]").text("—");
        $("[data-kpi-entidades-meta]").text(API.mensagemErro(xhr));
      });

    API.pedido("GET", "/categories")
      .done(function (dados) {
        $("[data-kpi-categorias]").text($.isArray(dados) ? dados.length : 0);
      })
      .fail(function (xhr) {
        $("[data-kpi-categorias]").text("—");
        $("[data-kpi-categorias-meta]").text(API.mensagemErro(xhr));
      });
  }

  function atualizarMapaECharts() {
    var lista = ocorrenciascarregadas();
    var visivel = temVisibilidadeOcorrencias();

    if (!visivel) {
      $("[data-mapa-nota]").text("A conta não tem permissão para consultar ocorrências.");
      $("[data-mapa-contagem]").text("—");
      $("[data-mapa-entidades]").text("—");
      $("[data-mapa-distribuicao]").html($("<li>").append(
        $("<span>").addClass("texto-suave").text("Sem permissão para consultar ocorrências.")
      ));
      $("[data-nota-grafico-entidades]").text("A conta não tem permissão para consultar ocorrências.");
      $("[data-nota-grafico-estados]").text("A conta não tem permissão para consultar ocorrências.");
      $("[data-kpi-entidades-meta]").text("Indicador de ocorrências indisponível.");
      return;
    }

    var contagens = { PENDING: 0, IN_PROGRESS: 0, RESOLVED: 0, REJECTED: 0 };
    var porEntidade = {};
    var noMapa = 0;
    var ultimaActualizacao = 0;

    $.each(lista, function (_, o) {
      var status = String(o.status || "PENDING").toUpperCase();
      if (contagens[status] === undefined) contagens[status] = 0;
      contagens[status] += 1;

      var nomeEntidade = o.responsibleEntityName || "Sem entidade atribuída";
      if (!porEntidade[nomeEntidade]) {
        porEntidade[nomeEntidade] = { PENDING: 0, IN_PROGRESS: 0, RESOLVED: 0, REJECTED: 0, total: 0 };
      }
      porEntidade[nomeEntidade][status] = (porEntidade[nomeEntidade][status] || 0) + 1;
      porEntidade[nomeEntidade].total += 1;

      if (isFinite(Number(o.lat)) && isFinite(Number(o.lng))) noMapa += 1;
      var referencia = Math.max(Number(o.actualizacaoMs) || 0, Number(o.registoMs) || 0);
      if (referencia > ultimaActualizacao) ultimaActualizacao = referencia;
    });

    var entidadesComOcorrencias = $.grep($.map(porEntidade, function (_, nome) { return nome; }), function (nome) {
      return nome !== "Sem entidade atribuída";
    }).length;

    $("[data-mapa-contagem]").text(noMapa);
    $("[data-mapa-entidades]").text(entidadesComOcorrencias);
    if (ultimaActualizacao) {
      var data = new Date(ultimaActualizacao);
      $("[data-mapa-actualizacao]").text(util.formatarDataOcorrencia(data.toISOString(), true));
    } else {
      $("[data-mapa-actualizacao]").text("—");
    }

    var pares = $.map(porEntidade, function (dados, nome) {
      return { nome: nome, total: dados.total };
    }).sort(function (a, b) { return b.total - a.total; });

    var $distribuicao = $("[data-mapa-distribuicao]");
    $distribuicao.empty();
    if (!pares.length) {
      $distribuicao.append($("<li>").append(
        $("<span>").addClass("texto-suave").text("Sem ocorrências registadas.")
      ));
    } else {
      $.each(pares, function (_, par) {
        $distribuicao.append(
          $("<li>").append($("<span>").text(par.nome)).append($("<strong>").text(par.total))
        );
      });
    }

    $("[data-mapa-nota]").text(
      lista.length
        ? "O mapa reúne as ocorrências visíveis para a conta. Última actualização: " +
          (ultimaActualizacao ? util.formatarDataOcorrencia(new Date(ultimaActualizacao).toISOString(), true) : "—") + "."
        : "Ainda não existem ocorrências visíveis para esta conta."
    );

    $("[data-kpi-entidades-meta]").text(
      entidadesComOcorrencias + " com ocorrências atribuídas"
    );

    var rotulos = $.map(pares, function (par) { return par.nome; });
    var series = [[], [], [], []];
    $.each(ORDEM_ESTADOS, function (indice, status) {
      $.each(pares, function (_, par) {
        series[indice].push(porEntidade[par.nome][status] || 0);
      });
    });
    var $adminEnt = $("[data-grafico='admin-entidades']");
    if (rotulos.length) {
      $adminEnt.attr("data-labels", JSON.stringify(rotulos))
        .attr("data-valores", JSON.stringify(series));
      $("[data-nota-grafico-entidades]").text("Ocorrências visíveis por entidade responsável e estado.");
    } else {
      $adminEnt.removeAttr("data-labels").removeAttr("data-valores");
      $("[data-nota-grafico-entidades]").text("Sem ocorrências visíveis para apresentar.");
    }

    var $adminEst = $("[data-grafico='admin-estados']");
    var valoresEstados = $.map(ORDEM_ESTADOS, function (status) { return contagens[status] || 0; });
    $adminEst.attr("data-valores", JSON.stringify(valoresEstados));
    $("[data-nota-grafico-estados]").text(
      lista.length ? "Distribuição global das ocorrências visíveis por estado." :
        "Sem ocorrências visíveis para apresentar."
    );
  }

  function iniciarPainel() {
    if (!$("[data-kpi-utilizadores]").length) return;
    carregarKpis();
    atualizarMapaECharts();
  }

  admin.painel = { iniciar: iniciarPainel };
})(window, jQuery);
