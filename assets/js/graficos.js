/* Zela Urbana · gráficos
   Chart.js é carregado localmente. Cada fragmento traz os seus canvas com
   data-grafico; ao mudar de página os gráficos antigos são destruídos. */
(function ($) {
  "use strict";

  if (typeof window.Chart === "undefined") return;

  var graficos = [];
  var definido = false;

  function cor(nome, alternativa) {
    var valor = getComputedStyle(document.documentElement).getPropertyValue("--" + nome).trim();
    return valor || alternativa || "#0f5a4e";
  }

  var CORES = {
    reportada: "#b7791f",
    analise: "#1f5fa8",
    resolucao: "#c2501b",
    resolvida: "#0f5a4e",
    cancelada: "#6b7380",
    tinta: "#1c241f",
    tinta2: "#59635b",
    linha: "#ded7c7",
    superficie: "#fffdf8"
  };

  function configurar() {
    if (definido) return;
    definido = true;
    CORES.reportada = cor("ocre", CORES.reportada);
    CORES.analise = cor("azul", CORES.analise);
    CORES.resolucao = cor("laranja", CORES.resolucao);
    CORES.resolvida = cor("verde", CORES.resolvida);
    CORES.cancelada = cor("cinza", CORES.cancelada);
    CORES.tinta = cor("tinta", CORES.tinta);
    CORES.tinta2 = cor("tinta-2", CORES.tinta2);
    CORES.linha = cor("linha", CORES.linha);
    CORES.superficie = cor("superficie", CORES.superficie);

    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    Chart.defaults.font.size = 11;
    Chart.defaults.color = CORES.tinta2;
    Chart.defaults.borderColor = CORES.linha;
    Chart.defaults.animation = false;
    Chart.defaults.responsive = true;
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.plugins.legend.position = "bottom";
    Chart.defaults.plugins.legend.labels.boxWidth = 10;
    Chart.defaults.plugins.legend.labels.boxHeight = 10;
    Chart.defaults.plugins.legend.labels.color = CORES.tinta2;
    Chart.defaults.plugins.legend.labels.padding = 14;
    Chart.defaults.plugins.legend.labels.font = { size: 11 };
    Chart.defaults.plugins.tooltip.backgroundColor = CORES.tinta;
    Chart.defaults.plugins.tooltip.titleFont = { size: 12, weight: "700" };
    Chart.defaults.plugins.tooltip.bodyFont = { size: 12 };
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 6;
    Chart.defaults.plugins.tooltip.displayColors = true;
    Chart.defaults.plugins.tooltip.boxPadding = 4;
  }

  function eixo(extra) {
    return $.extend({
      beginAtZero: true,
      grid: { color: CORES.linha, drawTicks: false },
      border: { display: false },
      ticks: { color: CORES.tinta2, font: { size: 11 }, padding: 7, maxRotation: 0 }
    }, extra || {});
  }

  function base(opcoes) {
    return $.extend(true, {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          display: true,
          position: "bottom",
          labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 8, boxHeight: 8, padding: 14 }
        }
      },
      scales: {
        x: eixo({ grid: { display: false } }),
        y: eixo({ ticks: { precision: 0 } })
      }
    }, opcoes || {});
  }

  function guardar(grafico) {
    graficos.push(grafico);
    return grafico;
  }

  function canvas(nome) {
    return $("[data-grafico='" + nome + "']").first();
  }

  function valores($el) {
    var texto = $el.attr("data-valores") || "[]";
    try {
      return JSON.parse(texto);
    } catch (erro) {
      return [];
    }
  }

  function desenharMensal($el) {
    guardar(new Chart($el[0], {
      type: "line",
      data: {
        labels: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
        datasets: [
          {
            label: "Registadas",
            data: [80, 78, 90, 96, 103, 107, 113, 119, 127, 140, 171, 60],
            borderColor: CORES.reportada,
            backgroundColor: CORES.reportada,
            borderWidth: 2,
            pointRadius: 2.5,
            pointHoverRadius: 4,
            tension: 0.2
          },
          {
            label: "Resolvidas",
            data: [52, 50, 56, 60, 64, 66, 70, 74, 78, 82, 110, 50],
            borderColor: CORES.resolvida,
            backgroundColor: CORES.resolvida,
            borderWidth: 2,
            pointRadius: 2.5,
            pointHoverRadius: 4,
            tension: 0.2
          }
        ]
      },
      options: base()
    }));
  }

  function desenharBairros($el) {
    guardar(new Chart($el[0], {
      type: "bar",
      data: {
        labels: ["Polana Cimento", "Chamanculo", "Malhangalene", "Mafalala", "Alto-Maé", "Maxaquene", "Laulane", "Baixa", "Sommerschield", "Costa do Sol", "Zimpeto"],
        datasets: [{
          label: "Ocorrências",
          data: [168, 152, 146, 138, 130, 124, 112, 108, 86, 62, 58],
          backgroundColor: CORES.resolvida,
          hoverBackgroundColor: "#0a4038",
          borderRadius: 3,
          borderSkipped: false,
          barThickness: 12
        }]
      },
      options: base({
        indexAxis: "y",
        plugins: { legend: { display: false } },
        scales: {
          x: eixo({ beginAtZero: true, ticks: { precision: 0 } }),
          y: eixo({ grid: { display: false }, ticks: { font: { size: 10 } } })
        }
      })
    }));
  }

  function desenharEntidadeEstados($el) {
    var dados = valores($el);
    if (!dados.length) dados = [20, 24, 26, 94, 4];
    var nomes = ["Reportada", "Em análise", "Em resolução", "Resolvida", "Cancelada"];
    guardar(new Chart($el[0], {
      type: "doughnut",
      data: {
        labels: nomes.map(function (nome, indice) { return nome + " · " + (dados[indice] || 0); }),
        datasets: [{
          data: dados,
          backgroundColor: [CORES.reportada, CORES.analise, CORES.resolucao, CORES.resolvida, CORES.cancelada],
          borderColor: CORES.superficie,
          borderWidth: 2,
          hoverOffset: 3
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        cutout: "64%",
        plugins: {
          legend: {
            display: true,
            position: "bottom",
            labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 8, boxHeight: 8, padding: 12 }
          },
          tooltip: { callbacks: { label: function (contexto) { return " " + contexto.label + ": " + contexto.parsed; } } }
        }
      }
    }));
  }

  function desenharEntidadeSemanal($el) {
    var recebidas = [];
    var encerradas = [];
    try { recebidas = JSON.parse($el.attr("data-recebidas") || "[]"); } catch (erro) { recebidas = []; }
    try { encerradas = JSON.parse($el.attr("data-encerradas") || "[]"); } catch (erro) { encerradas = []; }
    if (!recebidas.length) recebidas = [9, 11, 10, 14, 12, 16, 13, 18];
    if (!encerradas.length) encerradas = [6, 7, 8, 9, 11, 10, 12, 14];
    guardar(new Chart($el[0], {
      type: "line",
      data: {
        labels: ["20/10", "27/10", "03/11", "10/11", "17/11", "24/11", "01/12", "08/12"],
        datasets: [
          {
            label: "Recebidas",
            data: recebidas,
            borderColor: CORES.analise,
            backgroundColor: CORES.analise,
            borderWidth: 2,
            pointRadius: 2.5,
            tension: 0.2
          },
          {
            label: "Encerradas",
            data: encerradas,
            borderColor: CORES.resolvida,
            backgroundColor: CORES.resolvida,
            borderWidth: 2,
            pointRadius: 2.5,
            tension: 0.2
          }
        ]
      },
      options: base({
        scales: {
          x: eixo({ grid: { display: false } }),
          y: eixo({ beginAtZero: true, ticks: { precision: 0 } })
        }
      })
    }));
  }

  function desenharTempoBairros($el) {
    var dados = valores($el);
    if (!dados.length) dados = [5.6, 5.2, 4.9, 4.5, 4.1, 3.6];
    var meta = Number($el.attr("data-meta") || 5);
    var linhaMeta = {
      id: "linhaMeta",
      afterDatasetsDraw: function (grafico) {
        var x = grafico.scales.x.getPixelForValue(meta);
        var ctx = grafico.ctx;
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = CORES.cancelada;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, grafico.chartArea.top);
        ctx.lineTo(x, grafico.chartArea.bottom);
        ctx.stroke();
        ctx.restore();
      }
    };
    guardar(new Chart($el[0], {
      type: "bar",
      data: {
        labels: ["Mafalala", "Alto-Maé", "Chamanculo", "Malhangalene", "Polana Cimento", "Maxaquene"],
        datasets: [{
          label: "Dias",
          data: dados,
          backgroundColor: dados.map(function (valor) {
            return valor > meta ? CORES.resolucao : CORES.analise;
          }),
          borderRadius: 3,
          borderSkipped: false,
          barThickness: 12
        }]
      },
      options: base({
        indexAxis: "y",
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: function (contexto) { return " " + contexto.parsed.x + " dias (meta " + meta + ")"; } } }
        },
        scales: {
          x: eixo({ beginAtZero: true, max: Math.max(meta + 1, 6), ticks: { precision: 0 } }),
          y: eixo({ grid: { display: false } })
        }
      }),
      plugins: [linhaMeta]
    }));
  }

  function desenharAdminEntidades($el) {
    guardar(new Chart($el[0], {
      type: "bar",
      data: {
        labels: ["EDM", "FIPAG", "Conselho"],
        datasets: [
          { label: "Reportada", data: [40, 46, 40], backgroundColor: CORES.reportada },
          { label: "Em análise", data: [48, 54, 48], backgroundColor: CORES.analise },
          { label: "Em resolução", data: [56, 58, 46], backgroundColor: CORES.resolucao },
          { label: "Resolvida", data: [260, 280, 272], backgroundColor: CORES.resolvida },
          { label: "Cancelada", data: [8, 12, 16], backgroundColor: CORES.cancelada }
        ]
      },
      options: base({
        scales: {
          x: eixo({ stacked: true, grid: { display: false } }),
          y: eixo({ stacked: true, beginAtZero: true })
        }
      })
    }));
  }

  function desenharAdminEstados($el) {
    var dados = valores($el);
    if (!dados.length) dados = [126, 150, 160, 812, 36];
    desenharEntidadeEstados($el);
    var ultimo = graficos[graficos.length - 1];
    ultimo.data.datasets[0].data = dados;
    ultimo.update();
  }

  function desenharSparkline($el) {
    var dados = valores($el);
    var nome = $el.data("cor") || "verde";
    guardar(new Chart($el[0], {
      type: "line",
      data: {
        labels: dados.map(function (_, indice) { return indice; }),
        datasets: [{
          data: dados,
          borderColor: cor(nome, CORES.resolvida),
          backgroundColor: cor(nome, CORES.resolvida),
          borderWidth: 1.6,
          pointRadius: 0,
          tension: 0.3,
          fill: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false } }
      }
    }));
  }

  function limpar() {
    $.each(graficos, function (_, grafico) {
      try { grafico.destroy(); } catch (erro) { /* já removido */ }
    });
    graficos = [];
  }

  function desenharTudo() {
    configurar();
    if (!$("canvas").length) return;

    var $mensal = canvas("mensal");
    if ($mensal.length) desenharMensal($mensal);

    var $bairros = canvas("bairros");
    if ($bairros.length) desenharBairros($bairros);

    var $entEstado = canvas("entidade-estados");
    if ($entEstado.length) desenharEntidadeEstados($entEstado);

    var $entSemana = canvas("entidade-semanal");
    if ($entSemana.length) desenharEntidadeSemanal($entSemana);

    var $tempo = canvas("tempo-bairros");
    if ($tempo.length) desenharTempoBairros($tempo);

    var $adminEnt = canvas("admin-entidades");
    if ($adminEnt.length) desenharAdminEntidades($adminEnt);

    var $adminEst = canvas("admin-estados");
    if ($adminEst.length) desenharAdminEstados($adminEst);

    $(".sparkline canvas, [data-sparkline]").each(function () { desenharSparkline($(this)); });
  }

  $(document).on("app:pagina", function () {
    limpar();
    window.setTimeout(desenharTudo, 30);
  });

  $(function () {
    if (!$("#app").data("carregado")) {
      window.setTimeout(function () {
        if ($("#app").data("carregado")) return;
        desenharTudo();
      }, 250);
    }
  });
})(jQuery);
