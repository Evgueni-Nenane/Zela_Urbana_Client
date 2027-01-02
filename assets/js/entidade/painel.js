/* Zela Urbana · painel da entidade
   Indicadores, gráficos e contagens calculados a partir das ocorrências
   reais visíveis para a sessão, com estados próprios de carregamento, falha
   e vazio real ou por âmbito. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var ui = ZELA.ui;

  var ORDEM_ESTADOS = ["PENDING", "IN_PROGRESS", "RESOLVED", "REJECTED"];
  var ATRIBUTOS_GRAFICO = [
    "data-labels", "data-valores", "data-recebidas", "data-encerradas",
    "data-registadas", "data-resolvidas"
  ];

  function lista() {
    return ZELA.dadosOcorrencias ? ZELA.dadosOcorrencias.ordenadas() : [];
  }

  function limparAtributosGrafico($el) {
    if (!$el || !$el.length) return;
    $.each(ATRIBUTOS_GRAFICO, function (_, atributo) {
      $el.removeAttr(atributo);
    });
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
      limparAtributosGrafico($el);
      return;
    }
    $el.attr("data-labels", JSON.stringify($.map(pares, function (p) { return p.nome; })))
      .attr("data-valores", JSON.stringify($.map(pares, function (p) { return p.total; })));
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

  function limparKpis() {
    $("[data-kpi-aberto], [data-kpi-resolucao], [data-kpi-resolvidas], [data-kpi-canceladas], [data-kpi-total]")
      .text("—");
    $("[data-kpi-aberto-meta]").text("—");
  }

  function mostrarEstadoEntidade(opcoes) {
    var $container = $("[data-estado-entidade]");
    if (!$container.length) return;
    if (!opcoes) {
      $container.prop("hidden", true).empty().removeAttr("data-estado");
      return;
    }
    $container.empty().attr("data-estado", opcoes.tipo || "vazio");
    var $estado = ui.criarEstado($.extend({ compacto: true }, opcoes));
    $.each(opcoes.atributos || {}, function (nome, valor) {
      $estado.attr(nome, valor);
    });
    $container.prop("hidden", false).append($estado);
  }

  function mostrarEstadoGrafico($grafico, tipo, resultado, escopoVazio) {
    if (!$grafico || !$grafico.length) return;
    var $wrapper = $grafico.closest(".grafico");
    if (!$wrapper.length) return;
    $wrapper.find("[data-estado-grafico]").remove();
    limparAtributosGrafico($grafico);
    if (tipo === "sucesso") {
      $grafico.prop("hidden", false).removeAttr("aria-hidden");
      return;
    }
    $grafico.prop("hidden", true).attr("aria-hidden", "true");
    var opcoes;
    var erro = (resultado && resultado.erro) || {};
    if (tipo === "carregando") {
      opcoes = {
        tipo: "carregando",
        compacto: true,
        titulo: "A carregar gráfico",
        texto: "Aguarde enquanto obtemos os indicadores."
      };
    } else if (tipo === "erro") {
      opcoes = {
        tipo: "erro",
        compacto: true,
        titulo: erro.classificacao === "tempo" ?
          "O pedido demorou demasiado" : "Não foi possível carregar o gráfico",
        texto: erro.mensagem || "Tente novamente dentro de momentos.",
        recarregar: true
      };
    } else {
      opcoes = {
        tipo: "vazio",
        compacto: true,
        titulo: escopoVazio ? "Sem ocorrências no âmbito" : "Sem dados para mostrar",
        texto: escopoVazio ?
          "Não existem ocorrências visíveis para a derivação seleccionada." :
          "Os dados aparecerão aqui quando existirem ocorrências registadas.",
        acoes: escopoVazio ? [{
          rotulo: "Limpar âmbito",
          classe: "btn btn--secundario",
          atributos: { "data-limpar-escopo": "" }
        }] : []
      };
    }
    var $estado = ui.criarEstado(opcoes).attr("data-estado-grafico", "");
    if (tipo === "erro") {
      $estado.attr("data-classificacao", erro.classificacao || "http");
    }
    $wrapper.append($estado);
  }

  function mostrarEstadoGraficos(tipo, resultado, escopoVazio) {
    $("[data-grafico]").each(function () {
      mostrarEstadoGrafico($(this), tipo, resultado, escopoVazio);
    });
  }

  function preparar(rota) {
    if (ZELA.app !== "entidade") return;
    if (rota !== "painel" && rota !== "painel-todas") return;
    var resultado = ZELA.dadosOcorrencias && typeof ZELA.dadosOcorrencias.estadoLista === "function" ?
      ZELA.dadosOcorrencias.estadoLista(rota) : null;
    if (resultado && resultado.situacao === "cancelado") return;

    if (!resultado) {
      limparKpis();
      $("[data-kpi-aberto-meta]").text("A carregar…");
      $("[data-fita-derivacoes]").text("A carregar…");
      $("[data-contagem-entidade]").text("A carregar…");
      mostrarEstadoEntidade({
        tipo: "carregando",
        titulo: "A carregar indicadores",
        texto: "Aguarde enquanto obtemos as ocorrências da entidade."
      });
      mostrarEstadoGraficos("carregando");
      return;
    }

    if (resultado.situacao === "falha") {
      var erro = resultado.erro || {};
      limparKpis();
      $("[data-kpi-aberto-meta]").text("Indisponível");
      $("[data-fita-derivacoes]").text("Indisponível");
      $("[data-contagem-entidade]").text("Indisponível");
      mostrarEstadoEntidade({
        tipo: "erro",
        titulo: erro.classificacao === "tempo" ?
          "O pedido demorou demasiado" : "Não foi possível carregar os indicadores",
        texto: erro.mensagem || "Tente novamente dentro de momentos.",
        recarregar: true,
        atributos: { "data-classificacao": erro.classificacao || "http" }
      });
      mostrarEstadoGraficos("erro", resultado);
      return;
    }

    var dados = lista();
    if (!dados.length) {
      var escopoVazio = Boolean(ZELA.dadosOcorrencias &&
        typeof ZELA.dadosOcorrencias.vazioPorEscopo === "function" &&
        ZELA.dadosOcorrencias.vazioPorEscopo());
      limparKpis();
      $("[data-kpi-aberto-meta]").text(escopoVazio ? "Sem ocorrências no âmbito" : "Sem ocorrências registadas");
      $("[data-fita-derivacoes]").text("0 derivações · 0 ocorrências");
      $("[data-contagem-entidade]").text("0");
      mostrarEstadoEntidade({
        tipo: "vazio",
        titulo: escopoVazio ? "Sem ocorrências neste âmbito" : "Ainda não existem ocorrências",
        texto: escopoVazio ?
          "Não existem ocorrências visíveis para a derivação seleccionada." :
          "Quando existirem ocorrências visíveis para a conta, os indicadores aparecerão aqui.",
        acoes: escopoVazio ? [{
          rotulo: "Limpar âmbito",
          classe: "btn btn--secundario",
          atributos: { "data-limpar-escopo": "" }
        }] : []
      });
      mostrarEstadoGraficos("vazio", resultado, escopoVazio);
      return;
    }

    mostrarEstadoEntidade(null);
    mostrarEstadoGraficos("sucesso");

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
