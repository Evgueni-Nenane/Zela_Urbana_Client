/* Zela Urbana · painel da entidade
   Indicadores, gráficos, mini-mapa e contagens calculados a partir das
   ocorrências reais visíveis para a sessão. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  var ORDEM_ESTADOS = ["PENDING", "IN_PROGRESS", "RESOLVED", "REJECTED"];

  function lista() {
    return ZELA.dadosOcorrencias ? ZELA.dadosOcorrencias.ordenadas() : [];
  }

  function paresContagem(mapa, limite) {
    var pares = $.map(mapa, function (total, nome) { return { nome: nome, total: total }; })
      .sort(function (a, b) { return b.total - a.total || a.nome.localeCompare(b.nome); });
    return limite ? pares.slice(0, limite) : pares;
  }

  function preencherBarras(nomeGrafico, mapa, limite) {
    var $el = $("[data-grafico='" + nomeGrafico + "']");
    if (!$el.length) return;
    var pares = paresContagem(mapa, limite);
    if (!pares.length) {
      $el.removeAttr("data-labels").removeAttr("data-valores");
      return;
    }
    $el.attr("data-labels", JSON.stringify($.map(pares, function (p) { return p.nome; })))
      .attr("data-valores", JSON.stringify($.map(pares, function (p) { return p.total; })));
  }

  function preencherMiniMapa(dados) {
    var $mapa = $("[data-mini-mapa]");
    if (!$mapa.length) return;
    $mapa.find("[data-ponto-atraso]").remove();
    var pontos = $.grep(dados, function (o) {
      return isFinite(Number(o.lat)) && isFinite(Number(o.lng));
    }).slice(0, 30);
    $.each(pontos, function (_, o) {
      $("<span>").attr({
        hidden: true,
        "data-ponto-atraso": "",
        "data-id": o.id,
        "data-titulo": o.titulo || "",
        "data-categoria": o.categoria || "",
        "data-categoria-nome": o.categoriaNome || "",
        "data-estado": o.estado || "reportada",
        "data-estado-nome": o.estadoNome || "",
        "data-rua": o.rua || "",
        "data-bairro": o.bairro || "",
        "data-lat": o.lat,
        "data-lng": o.lng
      }).appendTo($mapa);
    });
  }

  function preencherSemanal(dados) {
    var $el = $("[data-grafico='entidade-semanal']");
    if (!$el.length) return;
    var agora = new Date();
    var semanaAtual = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    var diaSemana = (semanaAtual.getDay() + 6) % 7;
    semanaAtual.setDate(semanaAtual.getDate() - diaSemana);
    semanaAtual.setHours(0, 0, 0, 0);

    var labels = [];
    var inicios = [];
    for (var i = 7; i >= 0; i -= 1) {
      var inicio = new Date(semanaAtual.getTime());
      inicio.setDate(inicio.getDate() - i * 7);
      inicios.push(inicio);
    }
    var recebidas = $.map(inicios, function () { return 0; });
    var encerradas = $.map(inicios, function () { return 0; });

    function indiceSemana(data) {
      var ms = data.getTime();
      for (var k = 0; k < inicios.length; k += 1) {
        var ini = inicios[k].getTime();
        if (ms >= ini && ms < ini + 7 * 86400000) return k;
      }
      return -1;
    }

    $.each(inicios, function (indice, inicio) {
      var fim = new Date(inicio.getTime() + 6 * 86400000);
      labels.push(
        String(inicio.getDate()).padStart(2, "0") + "/" + String(inicio.getMonth() + 1).padStart(2, "0") +
        "–" +
        String(fim.getDate()).padStart(2, "0") + "/" + String(fim.getMonth() + 1).padStart(2, "0")
      );
    });

    $.each(dados, function (_, o) {
      var r = new Date(o.registoMs);
      if (isFinite(r.getTime())) {
        var ia = indiceSemana(r);
        if (ia !== -1) recebidas[ia] += 1;
      }
      if (o.status === "RESOLVED" || o.status === "REJECTED") {
        var u = new Date(o.actualizacaoMs);
        if (isFinite(u.getTime())) {
          var ib = indiceSemana(u);
          if (ib !== -1) encerradas[ib] += 1;
        }
      }
    });

    $el.attr("data-labels", JSON.stringify(labels))
      .attr("data-recebidas", JSON.stringify(recebidas))
      .attr("data-encerradas", JSON.stringify(encerradas));
  }

  function preparar(rota) {
    if (ZELA.app !== "entidade") return;
    if (rota !== "painel" && rota !== "painel-todas") return;
    var dados = lista();
    var contagens = { PENDING: 0, IN_PROGRESS: 0, RESOLVED: 0, REJECTED: 0 };
    $.each(dados, function (_, o) {
      if (contagens[o.status] === undefined) contagens[o.status] = 0;
      contagens[o.status] += 1;
    });
    var emAberto = contagens.PENDING + contagens.IN_PROGRESS;

    var $aberto = $("[data-kpi-aberto]");
    if ($aberto.length) {
      $aberto.text(emAberto);
      $("[data-kpi-aberto-meta]").text(
        contagens.PENDING + " recebidas · " + contagens.IN_PROGRESS + " em acompanhamento"
      );
      $("[data-kpi-resolucao]").text(contagens.IN_PROGRESS);
      $("[data-kpi-resolvidas]").text(contagens.RESOLVED);
      $("[data-kpi-canceladas]").text(contagens.REJECTED);
      $("[data-kpi-total]").text(dados.length);
    }

    var $estados = $("[data-grafico='entidade-estados']");
    if ($estados.length) {
      $estados.attr("data-valores", JSON.stringify($.map(ORDEM_ESTADOS, function (s) {
        return contagens[s] || 0;
      })));
    }

    var porDerivacao = {};
    var porCategoria = {};
    var porBairro = {};
    $.each(dados, function (_, o) {
      var d = o.derivacao || "Sem derivação";
      var c = o.categoriaNome || "Sem categoria";
      var b = o.bairro || "Sem bairro";
      porDerivacao[d] = (porDerivacao[d] || 0) + 1;
      porCategoria[c] = (porCategoria[c] || 0) + 1;
      porBairro[b] = (porBairro[b] || 0) + 1;
    });
    preencherBarras("entidade-derivacoes", porDerivacao);
    preencherBarras("entidade-categorias", porCategoria, 8);
    preencherBarras("entidade-bairros", porBairro, 8);
    preencherSemanal(dados);
    preencherMiniMapa(dados);

    var $fita = $("[data-fita-derivacoes]");
    if ($fita.length) {
      $fita.text(Object.keys(porDerivacao).filter(function (d) { return d !== "Sem derivação"; }).length +
        " derivações · " + dados.length + (dados.length === 1 ? " ocorrência" : " ocorrências"));
    }
    $("[data-contagem-entidade]").text(dados.length);
  }

  ZELA.entidadePainel = {
    preparar: preparar
  };
})(window, jQuery);
