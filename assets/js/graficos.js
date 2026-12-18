/* Zela Urbana · gráficos
   Chart.js é carregado localmente. Cada fragmento traz os seus canvas com
   data-grafico; ao mudar de página os gráficos antigos são destruídos. */
(function ($) {
  "use strict";

  if (typeof window.Chart === "undefined") return;

  var graficos = [];
  var definido = false;
  var familiaFonte = "system-ui, sans-serif";
  var FORMATO = null;
  try {
    FORMATO = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1, useGrouping: "always" });
  } catch (erro) {
    try {
      FORMATO = new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 1 });
    } catch (falha) {
      FORMATO = null;
    }
  }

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
    verdeEscuro: "#0a4038",
    tinta: "#1c241f",
    tinta2: "#59635b",
    tinta3: "#7c857d",
    linha: "#ded7c7",
    superficie: "#fffdf8"
  };

  function numero(valor) {
    var n = Number(valor);
    if (!isFinite(n)) return "0";
    return FORMATO ? FORMATO.format(n) : String(n).replace(".", ",");
  }

  function percentagem(parte, total) {
    if (!total) return "0%";
    return numero(Math.round((Number(parte) / Number(total)) * 1000) / 10) + "%";
  }

  function rgba(hex, alfa) {
    var m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || "").trim());
    if (!m) return hex;
    return "rgba(" + parseInt(m[1], 16) + "," + parseInt(m[2], 16) + "," + parseInt(m[3], 16) + "," + alfa + ")";
  }

  function gradiente(corSerie, alfaTopo, alfaBase, horizontal) {
    return function (contexto) {
      var area = contexto.chart.chartArea;
      if (!area) return rgba(corSerie, alfaTopo);
      var ctx = contexto.chart.ctx;
      var g = horizontal
        ? ctx.createLinearGradient(area.left, 0, area.right, 0)
        : ctx.createLinearGradient(0, area.top, 0, area.bottom);
      g.addColorStop(0, rgba(corSerie, alfaTopo));
      g.addColorStop(1, rgba(corSerie, alfaBase));
      return g;
    };
  }

  /* Escreve o valor no fim de cada barra horizontal (bairros). */
  var pluginValoresBarras = {
    id: "zelaValoresBarras",
    afterDatasetsDraw: function (grafico) {
      var meta = grafico.getDatasetMeta(0);
      if (!meta || !meta.data || !meta.data.length) return;
      var ctx = grafico.ctx;
      var dados = grafico.data.datasets[0].data || [];
      ctx.save();
      ctx.font = "700 11px " + familiaFonte;
      ctx.fillStyle = CORES.tinta2;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      $.each(meta.data, function (indice, barra) {
        if (!barra || barra.x === undefined) return;
        ctx.fillText(numero(dados[indice]), barra.x + 7, barra.y + 0.5);
      });
      ctx.restore();
    }
  };

  /* Escreve o total no topo de cada coluna empilhada. */
  var pluginTotalEmpilhado = {
    id: "zelaTotalEmpilhado",
    afterDatasetsDraw: function (grafico) {
      var meta = grafico.getDatasetMeta(0);
      if (!meta || !meta.data || !meta.data.length) return;
      var ctx = grafico.ctx;
      var datasets = grafico.data.datasets || [];
      ctx.save();
      ctx.font = "700 11px " + familiaFonte;
      ctx.fillStyle = CORES.tinta;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      $.each(meta.data, function (indice, barra) {
        if (!barra || barra.x === undefined) return;
        var total = 0;
        $.each(datasets, function (_, serie) {
          total += Number(serie.data[indice] || 0);
        });
        var y = grafico.scales.y.getPixelForValue(total);
        ctx.fillText(numero(total), barra.x, y - 8);
      });
      ctx.restore();
    }
  };

  /* Total e legenda curta no centro dos gráficos circulares. */
  var pluginCentroDonut = {
    id: "zelaCentroDonut",
    afterDraw: function (grafico) {
      var meta = grafico.getDatasetMeta(0);
      if (!meta || !meta.data || !meta.data.length) return;
      var primeiro = meta.data[0];
      if (!primeiro) return;
      var dados = grafico.data.datasets[0].data || [];
      var total = 0;
      $.each(dados, function (_, valor) { total += Number(valor) || 0; });
      var ctx = grafico.ctx;
      var x = primeiro.x;
      var y = primeiro.y;
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = CORES.tinta;
      ctx.font = "700 22px 'Fraunces', Georgia, serif";
      ctx.fillText(numero(total), x, y - 6);
      ctx.fillStyle = CORES.tinta3;
      ctx.font = "700 10px " + familiaFonte;
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0.06em";
      ctx.fillText("OCORRÊNCIAS", x, y + 14);
      ctx.restore();
    }
  };

  function configurar() {
    if (definido) return;
    definido = true;
    CORES.reportada = cor("ocre", CORES.reportada);
    CORES.analise = cor("azul", CORES.analise);
    CORES.resolucao = cor("laranja", CORES.resolucao);
    CORES.resolvida = cor("verde", CORES.resolvida);
    CORES.cancelada = cor("cinza", CORES.cancelada);
    CORES.verdeEscuro = cor("verde-escuro", CORES.verdeEscuro);
    CORES.tinta = cor("tinta", CORES.tinta);
    CORES.tinta2 = cor("tinta-2", CORES.tinta2);
    CORES.tinta3 = cor("tinta-3", CORES.tinta3);
    CORES.linha = cor("linha", CORES.linha);
    CORES.superficie = cor("superficie", CORES.superficie);

    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    familiaFonte = Chart.defaults.font.family;
    Chart.defaults.font.size = 11.5;
    Chart.defaults.color = CORES.tinta2;
    Chart.defaults.borderColor = rgba(CORES.linha, 0.75);
    Chart.defaults.responsive = true;
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.animation = false;

    Chart.defaults.plugins.legend.position = "bottom";
    Chart.defaults.plugins.legend.align = "center";
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.pointStyle = "circle";
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.legend.labels.boxHeight = 8;
    Chart.defaults.plugins.legend.labels.color = CORES.tinta2;
    Chart.defaults.plugins.legend.labels.padding = 16;
    Chart.defaults.plugins.legend.labels.font = { size: 11.5 };

    Chart.defaults.plugins.tooltip.backgroundColor = CORES.tinta;
    Chart.defaults.plugins.tooltip.titleColor = CORES.superficie;
    Chart.defaults.plugins.tooltip.bodyColor = CORES.superficie;
    Chart.defaults.plugins.tooltip.footerColor = rgba(CORES.superficie, 0.72);
    Chart.defaults.plugins.tooltip.titleFont = { size: 12, weight: "700", family: familiaFonte };
    Chart.defaults.plugins.tooltip.bodyFont = { size: 12, family: familiaFonte };
    Chart.defaults.plugins.tooltip.footerFont = { size: 11, family: familiaFonte };
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.plugins.tooltip.caretSize = 5;
    Chart.defaults.plugins.tooltip.boxPadding = 5;
    Chart.defaults.plugins.tooltip.usePointStyle = true;
    Chart.defaults.plugins.tooltip.displayColors = true;
    Chart.defaults.plugins.tooltip.titleSpacing = 4;
    Chart.defaults.plugins.tooltip.bodySpacing = 5;
  }

  function eixo(extra) {
    return $.extend(true, {
      beginAtZero: true,
      grid: { color: rgba(CORES.linha, 0.7), drawTicks: false, lineWidth: 1 },
      border: { display: false },
      ticks: {
        color: CORES.tinta2,
        font: { size: 11 },
        padding: 8,
        maxRotation: 0,
        autoSkipPadding: 8
      }
    }, extra || {});
  }

  function eixoNumerico(extra) {
    return eixo($.extend(true, {
      ticks: {
        precision: 0,
        callback: function (valor) { return numero(valor); }
      }
    }, extra || {}));
  }

  function base(opcoes) {
    return $.extend(true, {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          display: true,
          position: "bottom",
          labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 8, boxHeight: 8, padding: 16 }
        }
      },
      scales: {
        x: eixo({ grid: { display: false } }),
        y: eixo()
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

  function serieLinha(nome, dados, corSerie, alfaTopo) {
    return {
      label: nome,
      data: dados,
      borderColor: corSerie,
      backgroundColor: gradiente(corSerie, alfaTopo || 0.16, 0.015, false),
      fill: true,
      borderWidth: 2.2,
      borderCapStyle: "round",
      borderJoinStyle: "round",
      tension: 0.34,
      pointRadius: 3,
      pointHoverRadius: 5.5,
      pointBackgroundColor: CORES.superficie,
      pointBorderColor: corSerie,
      pointBorderWidth: 2,
      pointHoverBackgroundColor: corSerie,
      pointHoverBorderColor: CORES.superficie,
      pointHoverBorderWidth: 2,
      pointHitRadius: 16
    };
  }

  function desenharMensal($el) {
    guardar(new Chart($el[0], {
      type: "line",
      data: {
        labels: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
        datasets: [
          serieLinha("Registadas", [80, 78, 90, 96, 103, 107, 113, 119, 127, 140, 171, 60], CORES.reportada, 0.15),
          serieLinha("Resolvidas", [52, 50, 56, 60, 64, 66, 70, 74, 78, 82, 110, 50], CORES.resolvida, 0.14)
        ]
      },
      options: base({
        plugins: {
          tooltip: {
            callbacks: {
              title: function (itens) {
                if (!itens.length) return "";
                return itens[0].dataIndex === 11 ? "Dezembro (parcial)" : itens[0].label;
              },
              label: function (contexto) {
                return " " + contexto.dataset.label + ": " + numero(contexto.parsed.y);
              },
              footer: function (itens) {
                return itens.length && itens[0].dataIndex === 11 ? "Dados contabilizados até ao dia 9" : "";
              }
            }
          }
        },
        scales: {
          x: eixo({ grid: { display: false } }),
          y: eixoNumerico({ ticks: { maxTicksLimit: 6 } })
        }
      })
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
          backgroundColor: gradiente(CORES.resolvida, 0.92, 0.66, true),
          hoverBackgroundColor: CORES.verdeEscuro,
          borderRadius: 6,
          borderSkipped: false,
          barThickness: 13
        }]
      },
      plugins: [pluginValoresBarras],
      options: base({
        indexAxis: "y",
        layout: { padding: { right: 34, top: 2 } },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (contexto) {
                return " " + numero(contexto.parsed.x) + " ocorrências";
              }
            }
          }
        },
        scales: {
          x: eixoNumerico({
            grid: { color: rgba(CORES.linha, 0.65) },
            ticks: { precision: 0, maxTicksLimit: 6 }
          }),
          y: eixo({
            grid: { display: false },
            ticks: { font: { size: 11 }, color: CORES.tinta2 }
          })
        }
      })
    }));
  }

  function criarDonutEstados($el, dados) {
    var nomes = ["Reportada", "Em análise", "Em resolução", "Resolvida", "Cancelada"];
    var cores = [CORES.reportada, CORES.analise, CORES.resolucao, CORES.resolvida, CORES.cancelada];
    guardar(new Chart($el[0], {
      type: "doughnut",
      data: {
        labels: nomes,
        datasets: [{
          data: dados,
          backgroundColor: cores,
          hoverBackgroundColor: cores,
          borderColor: CORES.superficie,
          borderWidth: 2,
          hoverOffset: 6,
          spacing: 1
        }]
      },
      plugins: [pluginCentroDonut],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        layout: { padding: { top: 2, bottom: 0 } },
        plugins: {
          legend: {
            display: true,
            position: "bottom",
            labels: {
              usePointStyle: true,
              pointStyle: "circle",
              boxWidth: 8,
              boxHeight: 8,
              padding: 12,
              generateLabels: function (grafico) {
                var dadosSerie = grafico.data.datasets[0].data || [];
                var fundos = grafico.data.datasets[0].backgroundColor || [];
                return $.map(grafico.data.labels || [], function (nome, indice) {
                  return {
                    text: nome + " · " + numero(dadosSerie[indice] || 0),
                    fillStyle: fundos[indice],
                    strokeStyle: fundos[indice],
                    lineWidth: 0,
                    pointStyle: "circle",
                    hidden: !grafico.getDataVisibility(indice),
                    index: indice
                  };
                });
              }
            }
          },
          tooltip: {
            callbacks: {
              label: function (contexto) {
                var serie = contexto.dataset.data || [];
                var total = 0;
                $.each(serie, function (_, valor) { total += Number(valor) || 0; });
                return " " + contexto.label + ": " + numero(contexto.parsed) +
                  " (" + percentagem(contexto.parsed, total) + ")";
              }
            }
          }
        }
      }
    }));
  }

  function desenharEntidadeEstados($el) {
    var dados = valores($el);
    if (!dados.length) dados = [20, 24, 26, 94, 4];
    criarDonutEstados($el, dados);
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
          serieLinha("Recebidas", recebidas, CORES.analise, 0.14),
          serieLinha("Encerradas", encerradas, CORES.resolvida, 0.14)
        ]
      },
      options: base({
        plugins: {
          tooltip: {
            callbacks: {
              label: function (contexto) {
                return " " + contexto.dataset.label + ": " + numero(contexto.parsed.y);
              },
              footer: function (itens) {
                if (!itens.length) return "";
                var indice = itens[0].dataIndex;
                var saldo = Number(recebidas[indice] || 0) - Number(encerradas[indice] || 0);
                return "Saldo da semana: " + (saldo > 0 ? "+" : "") + numero(saldo);
              }
            }
          }
        },
        scales: {
          x: eixo({ grid: { display: false } }),
          y: eixoNumerico({ ticks: { maxTicksLimit: 5 } })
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
          backgroundColor: $.map(dados, function (valor) {
            return valor > meta ? CORES.resolucao : CORES.analise;
          }),
          borderRadius: 5,
          borderSkipped: false,
          barThickness: 12
        }]
      },
      plugins: [linhaMeta],
      options: base({
        indexAxis: "y",
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (contexto) {
                return " " + numero(contexto.parsed.x) + " dias (meta " + numero(meta) + ")";
              }
            }
          }
        },
        scales: {
          x: eixoNumerico({ beginAtZero: true, max: Math.max(meta + 1, 6) }),
          y: eixo({ grid: { display: false } })
        }
      })
    }));
  }

  function desenharAdminEntidades($el) {
    guardar(new Chart($el[0], {
      type: "bar",
      data: {
        labels: ["EDM", "FIPAG", "Conselho Municipal"],
        datasets: [
          { label: "Reportada", data: [40, 46, 40], backgroundColor: CORES.reportada, borderRadius: 3, borderSkipped: false },
          { label: "Em análise", data: [48, 54, 48], backgroundColor: CORES.analise, borderRadius: 3, borderSkipped: false },
          { label: "Em resolução", data: [56, 58, 46], backgroundColor: CORES.resolucao, borderRadius: 3, borderSkipped: false },
          { label: "Resolvida", data: [260, 280, 272], backgroundColor: CORES.resolvida, borderRadius: 3, borderSkipped: false },
          { label: "Cancelada", data: [8, 12, 16], backgroundColor: CORES.cancelada, borderRadius: 3, borderSkipped: false }
        ]
      },
      plugins: [pluginTotalEmpilhado],
      options: base({
        layout: { padding: { top: 20, right: 4 } },
        plugins: {
          tooltip: {
            callbacks: {
              label: function (contexto) {
                return " " + contexto.dataset.label + ": " + numero(contexto.parsed.y);
              },
              footer: function (itens) {
                if (!itens.length) return "";
                var indice = itens[0].dataIndex;
                var total = 0;
                $.each(itens[0].chart.data.datasets, function (_, serie) {
                  total += Number(serie.data[indice] || 0);
                });
                return "Total: " + numero(total);
              }
            }
          }
        },
        scales: {
          x: eixo({
            stacked: true,
            grid: { display: false },
            ticks: { font: { size: 11 } }
          }),
          y: eixoNumerico({ stacked: true, ticks: { maxTicksLimit: 6 } })
        }
      })
    }));
  }

  function desenharAdminEstados($el) {
    var dados = valores($el);
    if (!dados.length) dados = [126, 150, 160, 812, 36];
    criarDonutEstados($el, dados);
  }

  function desenharSparkline($el) {
    var dados = valores($el);
    var nome = $el.data("cor") || "verde";
    var corSerie = cor(nome, CORES.resolvida);
    guardar(new Chart($el[0], {
      type: "line",
      data: {
        labels: $.map(dados, function (_, indice) { return indice; }),
        datasets: [{
          data: dados,
          borderColor: corSerie,
          backgroundColor: gradiente(corSerie, 0.22, 0.02, false),
          fill: true,
          borderWidth: 2,
          tension: 0.36,
          pointRadius: function (contexto) {
            return contexto.dataIndex === dados.length - 1 ? 2.6 : 0;
          },
          pointBackgroundColor: corSerie,
          pointBorderColor: CORES.superficie,
          pointBorderWidth: 1.5,
          pointHoverRadius: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { top: 5, right: 4, bottom: 3, left: 2 } },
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

  var temporizadorGraficos = null;

  function refrescarGraficos() {
    if (temporizadorGraficos) window.clearTimeout(temporizadorGraficos);
    limpar();
    temporizadorGraficos = window.setTimeout(function () {
      temporizadorGraficos = null;
      desenharTudo();
    }, 30);
  }

  $(document).on("app:pagina", refrescarGraficos);

  /* Se a página já foi carregada por app.js antes deste ficheiro executar,
     desenha os gráficos assim que o DOM estiver pronto. */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      if ($("#app").data("carregado")) refrescarGraficos();
    });
  } else {
    window.setTimeout(function () {
      if ($("#app").data("carregado")) refrescarGraficos();
    }, 0);
  }
})(jQuery);
