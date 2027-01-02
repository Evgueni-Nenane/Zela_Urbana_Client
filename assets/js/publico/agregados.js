/* Zela Urbana · indicadores públicos
   Agregações calculadas a partir das ocorrências públicas reais para o
   início, o mapa da cidade e a página de transparência. Distinguem
   carregamento, falha, vazio real e dados disponíveis. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;

  var ORDEM_CATEGORIAS = ["iluminacao", "agua", "drenagem", "vias", "residuos", "administracao"];
  var ORDEM_ESTADOS = ["PENDING", "IN_PROGRESS", "RESOLVED", "REJECTED"];
  var MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
  var ATRIBUTOS_GRAFICO = [
    "data-labels", "data-valores", "data-registadas", "data-resolvidas",
    "data-recebidas", "data-encerradas"
  ];

  function lista() {
    return ZELA.dadosOcorrencias ? ZELA.dadosOcorrencias.ordenadas() : [];
  }

  function emAberto(o) {
    return o.status === "PENDING" || o.status === "IN_PROGRESS";
  }

  function diasResolucao(o) {
    if (o.status !== "RESOLVED") return null;
    var inicio = Number(o.registoMs);
    var fim = Number(o.actualizacaoMs);
    if (!isFinite(inicio) || !isFinite(fim) || fim < inicio) return null;
    return Math.max(0, Math.round((fim - inicio) / 86400000));
  }

  function limparAtributosGrafico($el) {
    if (!$el || !$el.length) return;
    $.each(ATRIBUTOS_GRAFICO, function (_, atributo) {
      $el.removeAttr(atributo);
    });
  }

  function contarPor(listaOcorrencias, chave) {
    var mapa = {};
    $.each(listaOcorrencias, function (_, o) {
      var valor = chave(o);
      if (!valor) return;
      mapa[valor] = (mapa[valor] || 0) + 1;
    });
    return mapa;
  }

  function paresOrdenados(mapa, limite) {
    var pares = $.map(mapa, function (total, nome) { return { nome: nome, total: total }; })
      .sort(function (a, b) { return b.total - a.total || a.nome.localeCompare(b.nome); });
    return limite ? pares.slice(0, limite) : pares;
  }

  function preencherInicio(dados) {
    var resolvidas = $.grep(dados, function (o) { return o.status === "RESOLVED"; });
    var tempos = $.map(resolvidas, diasResolucao).filter(function (d) { return d !== null; });
    var media = tempos.length ?
      Math.round(tempos.reduce(function (a, b) { return a + b; }, 0) / tempos.length) : null;
    var bairros = contarPor(dados, function (o) { return o.bairro; });

    $("[data-faixa-registadas]").text(dados.length);
    $("[data-faixa-resolvidas]").text(resolvidas.length);
    $("[data-faixa-tempo]").text(media === null ? "—" : media + (media === 1 ? " dia" : " dias"));
    $("[data-faixa-bairros]").text(Object.keys(bairros).length);

    var abertas = $.grep(dados, emAberto).length;
    $("[data-resumo-registadas]").text(dados.length);
    $("[data-resumo-resolvidas]").text(resolvidas.length);
    $("[data-resumo-aberto]").text(abertas);

    var porCategoria = contarPor(dados, function (o) { return o.categoria; });
    var $categorias = $("[data-resumo-categorias]");
    if ($categorias.length) {
      $categorias.empty();
      if (!dados.length) {
        $categorias.append($("<li>")
          .append($("<span>").text("Sem ocorrências registadas"))
          .append($("<strong>").text("—")));
      } else {
        var totalCategorias = 0;
        $.each(ORDEM_CATEGORIAS, function (_, chave) {
          var total = porCategoria[chave] || 0;
          if (!total && !ZELA.categorias[chave]) return;
          totalCategorias += total;
          var nome = (ZELA.categorias[chave] || {}).nome || chave;
          $categorias.append($("<li>")
            .append($("<span>")
              .append($('<i class="ponto-categoria ponto-categoria--' + chave + '"></i>'))
              .append(document.createTextNode(nome)))
            .append($("<strong>").text(total)));
        });
        if (!totalCategorias && !$categorias.children().length) {
          $categorias.append($("<li>").append($("<span>").text("Sem dados disponíveis")).append($("<strong>").text("—")));
        }
      }
    }

    var $bairros = $("[data-resumo-bairros]");
    if ($bairros.length) {
      $bairros.empty();
      var topBairros = paresOrdenados(bairros, 5);
      if (!topBairros.length) {
        $bairros.append($("<li>")
          .append($("<span>").text(dados.length ? "Sem dados disponíveis" : "Sem ocorrências registadas"))
          .append($("<strong>").text("—")));
      } else {
        $.each(topBairros, function (_, par) {
          $bairros.append($("<li>").append($("<span>").text(par.nome)).append($("<strong>").text(par.total)));
        });
      }
    }

    var $entidades = $("[data-entidades-publicas]");
    if ($entidades.length) {
      $entidades.empty();
      var entidades = {};
      $.each(dados, function (_, o) {
        if (!o.entidade) return;
        if (!entidades[o.entidade]) entidades[o.entidade] = {};
        entidades[o.entidade][o.categoriaNome || "Ocorrências"] = true;
      });
      var nomes = $.map(entidades, function (_, nome) { return nome; }).sort();
      if (!nomes.length) {
        $entidades.append($('<article class="entidade-cartao"><div class="entidade-cartao__topo"><div><strong>Sem entidades atribuídas</strong><span>Ainda não existem ocorrências encaminhadas.</span></div></div><p>As entidades responsáveis aparecem aqui quando existirem ocorrências atribuídas.</p></article>'));
      } else {
        $.each(nomes, function (_, nome) {
          var categorias = Object.keys(entidades[nome]).slice(0, 4).join(", ");
          var $cartao = $("<article>").addClass("entidade-cartao");
          var $topo = $("<div>").addClass("entidade-cartao__topo");
          $topo.append('<span class="entidade-cartao__icone"><svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-building"></use></svg></span>');
          $topo.append($("<div>").append($("<strong>").text(nome)).append($("<span>").text("Entidade responsável")));
          $cartao.append($topo);
          $cartao.append($("<p>").text("Categorias com ocorrências: " + categorias + "."));
          $entidades.append($cartao);
        });
      }
    }
  }

  function chaveMes(data) {
    return data.getFullYear() + "-" + String(data.getMonth() + 1).padStart(2, "0");
  }

  function preencherTransparencia(dados) {
    var resolvidas = $.grep(dados, function (o) { return o.status === "RESOLVED"; });
    $("[data-transp-registadas]").text(dados.length);
    $("[data-transp-resolvidas]").text(resolvidas.length);
    $("[data-transp-taxa]").text(dados.length ?
      Math.round((resolvidas.length / dados.length) * 100) + "%" : "—");
    $("[data-transp-aberto]").text($.grep(dados, emAberto).length);

    var contagensEstado = {};
    $.each(ORDEM_ESTADOS, function (_, status) { contagensEstado[status] = 0; });
    $.each(dados, function (_, o) {
      if (contagensEstado[o.status] === undefined) contagensEstado[o.status] = 0;
      contagensEstado[o.status] += 1;
    });
    var total = dados.length || 1;
    $("[data-transp-barras-estado]").prop("hidden", !dados.length);
    $("[data-transp-barras-estado] span").each(function (indice) {
      var status = ORDEM_ESTADOS[indice];
      var pct = status ? Math.round((contagensEstado[status] / total) * 100) : 0;
      $(this).css("width", (dados.length ? pct : 0) + "%");
    });
    $("[data-transp-estado]").each(function () {
      var $item = $(this);
      var status = $item.attr("data-transp-estado");
      $item.text($item.attr("data-transp-rotulo") + " · " + (contagensEstado[status] || 0));
    });

    var agora = new Date();
    var meses = [];
    var chaves = [];
    for (var i = 5; i >= 0; i -= 1) {
      var d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
      meses.push(MESES[d.getMonth()] + (d.getMonth() === 0 ? " " + d.getFullYear() : ""));
      chaves.push(chaveMes(d));
    }
    var registadasMes = $.map(chaves, function () { return 0; });
    var resolvidasMes = $.map(chaves, function () { return 0; });
    $.each(dados, function (_, o) {
      var r = new Date(o.registoMs);
      if (isFinite(r.getTime())) {
        var idx = chaves.indexOf(chaveMes(r));
        if (idx !== -1) registadasMes[idx] += 1;
      }
      if (o.status === "RESOLVED") {
        var u = new Date(o.actualizacaoMs);
        if (isFinite(u.getTime())) {
          var jdx = chaves.indexOf(chaveMes(u));
          if (jdx !== -1) resolvidasMes[jdx] += 1;
        }
      }
    });
    var $mensal = $("[data-grafico='mensal']");
    if ($mensal.length) {
      if (dados.length) {
        $mensal.attr("data-labels", JSON.stringify(meses))
          .attr("data-registadas", JSON.stringify(registadasMes))
          .attr("data-resolvidas", JSON.stringify(resolvidasMes));
      } else {
        limparAtributosGrafico($mensal);
      }
    }
    var $corpo = $("[data-transp-mensal-corpo]");
    if ($corpo.length) {
      $corpo.empty();
      if (!dados.length) {
        $corpo.append($("<tr>").append($("<td>").attr("colspan", 3)
          .addClass("texto-suave").text("Sem ocorrências registadas no período.")));
      } else {
        $.each(meses, function (indice, mes) {
          $corpo.append($("<tr>")
            .append($("<td>").text(mes))
            .append($("<td>").addClass("num").text(registadasMes[indice]))
            .append($("<td>").addClass("num").text(resolvidasMes[indice])));
        });
      }
      $("[data-transp-mensal-total-reg]").text(registadasMes.reduce(function (a, b) { return a + b; }, 0));
      $("[data-transp-mensal-total-res]").text(resolvidasMes.reduce(function (a, b) { return a + b; }, 0));
    }

    var porEntidade = paresOrdenados(contarPor(dados, function (o) { return o.entidade || "Sem entidade atribuída"; }));
    var $entidades = $("[data-transp-entidades]");
    if ($entidades.length) {
      $entidades.empty();
      if (!porEntidade.length) {
        $entidades.append($("<div>").addClass("transp-lista__item")
          .append($("<span>").text("Sem ocorrências registadas"))
          .append($("<strong>").text("—")));
      } else {
        $.each(porEntidade, function (_, par) {
          $entidades.append($("<div>").addClass("transp-lista__item")
            .append($("<span>")
              .append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-building"></use></svg>')
              .append(document.createTextNode(par.nome)))
            .append($("<strong>").text(par.total)));
        });
      }
    }

    var porBairro = paresOrdenados(contarPor(dados, function (o) { return o.bairro; }), 10);
    var $bairros = $("[data-grafico='bairros']");
    if ($bairros.length) {
      if (porBairro.length && dados.length) {
        $bairros.attr("data-labels", JSON.stringify($.map(porBairro, function (p) { return p.nome; })))
          .attr("data-valores", JSON.stringify($.map(porBairro, function (p) { return p.total; })));
      } else {
        limparAtributosGrafico($bairros);
      }
    }

    var temposPorBairro = {};
    $.each(dados, function (_, o) {
      var dias = diasResolucao(o);
      if (dias === null || !o.bairro) return;
      if (!temposPorBairro[o.bairro]) temposPorBairro[o.bairro] = { total: 0, soma: 0 };
      temposPorBairro[o.bairro].total += 1;
      temposPorBairro[o.bairro].soma += dias;
    });
    var $tempo = $("[data-transp-tempo-bairros]");
    if ($tempo.length) {
      $tempo.empty();
      var linhas = $.map(temposPorBairro, function (v, nome) {
        return { nome: nome, media: Math.round((v.soma / v.total) * 10) / 10 };
      }).sort(function (a, b) { return b.media - a.media; }).slice(0, 8);
      if (!linhas.length) {
        $tempo.append(ZELA.ui.criarEstado({
          tipo: "vazio",
          compacto: true,
          titulo: "Sem dados de tempo de resposta",
          texto: "Os tempos médios por bairro aparecerão quando existirem ocorrências resolvidas."
        }));
      } else {
        var maximo = Math.max.apply(null, $.map(linhas, function (l) { return l.media; })) || 1;
        $.each(linhas, function (_, linha) {
          var $b = $("<div>").addClass("barra");
          $b.append($("<span>").addClass("barra__nome").text(linha.nome));
          var $trilho = $("<span>").addClass("barra__trilho");
          $("<span>").addClass("barra__valor")
            .css({ width: Math.max(6, Math.round((linha.media / maximo) * 100)) + "%", "--cor": "var(--azul)" })
            .appendTo($trilho);
          $b.append($trilho);
          $b.append($("<span>").addClass("barra__num").text(linha.media + " d"));
          $tempo.append($b);
        });
      }
    }
  }

  function mensagemResultado(resultado, alternativa) {
    var erro = resultado && resultado.erro ? resultado.erro : {};
    if (erro.classificacao === "tempo") {
      return "O serviço demorou demasiado a responder. Tente novamente.";
    }
    return erro.mensagem || alternativa;
  }

  function atualizarEstadoContainer($container, resultado, opcoes) {
    if (!$container.length) return;
    opcoes = opcoes || {};
    if (resultado && resultado.situacao === "cancelado") return;
    $container.empty();
    if (!resultado) {
      $container.attr("data-estado", "carregando").prop("hidden", false).append(ZELA.ui.criarEstado({
        tipo: "carregando",
        compacto: true,
        titulo: opcoes.tituloCarregando || "A carregar indicadores",
        texto: opcoes.textoCarregando || "Aguarde enquanto obtemos os dados públicos."
      }));
      return;
    }
    if (resultado.situacao === "falha") {
      var erro = resultado.erro || {};
      var titulo = erro.classificacao === "tempo" ? "O pedido demorou demasiado" : opcoes.titulo;
      $container.attr("data-estado", "erro").prop("hidden", false).append(ZELA.ui.criarEstado({
        tipo: "erro",
        compacto: true,
        titulo: titulo,
        texto: mensagemResultado(resultado, opcoes.texto),
        recarregar: true
      }).attr("data-classificacao", erro.classificacao || "http"));
      return;
    }
    if (resultado.situacao === "sucesso") {
      if (opcoes.vazio) {
        $container.attr("data-estado", "vazio").prop("hidden", false).append(ZELA.ui.criarEstado({
          tipo: "vazio",
          compacto: true,
          titulo: opcoes.tituloVazio,
          texto: opcoes.textoVazio
        }));
      } else {
        $container.removeAttr("data-estado").prop("hidden", true);
      }
    }
  }

  function mostrarEstadoGrafico($grafico, resultado, vazio) {
    if (!$grafico || !$grafico.length) return;
    if (resultado && resultado.situacao === "cancelado") return;
    var $canvas = $grafico.is("canvas") ? $grafico : $grafico.find("canvas").first();
    var $wrapper = $canvas.closest(".grafico");
    if (!$wrapper.length) return;
    $wrapper.find("[data-estado-grafico]").remove();
    if (resultado && resultado.situacao === "sucesso" && !vazio) {
      $canvas.prop("hidden", false).removeAttr("aria-hidden");
      return;
    }
    limparAtributosGrafico($canvas);
    $canvas.prop("hidden", true).attr("aria-hidden", "true");
    var $estado;
    if (!resultado) {
      $estado = ZELA.ui.criarEstado({
        tipo: "carregando",
        compacto: true,
        titulo: "A carregar gráfico",
        texto: "Aguarde enquanto obtemos os indicadores públicos."
      });
    } else if (resultado.situacao === "falha") {
      $estado = ZELA.ui.criarEstado({
        tipo: "erro",
        compacto: true,
        titulo: "Não foi possível carregar o gráfico",
        texto: mensagemResultado(resultado, "Tente novamente dentro de momentos."),
        recarregar: true
      }).attr("data-classificacao", (resultado.erro && resultado.erro.classificacao) || "http");
    } else {
      $estado = ZELA.ui.criarEstado({
        tipo: "vazio",
        compacto: true,
        titulo: "Sem dados para mostrar",
        texto: "Os dados aparecerão aqui quando existirem ocorrências registadas."
      });
    }
    $wrapper.append($estado.attr("data-estado-grafico", ""));
  }

  function mostrarCarregamentoInicio() {
    $("[data-faixa-registadas], [data-faixa-resolvidas], [data-faixa-tempo], [data-faixa-bairros]").text("—");
    $("[data-resumo-registadas], [data-resumo-resolvidas], [data-resumo-aberto]").text("—");
    $("[data-resumo-categorias], [data-resumo-bairros]").each(function () {
      $(this).empty().append($("<li>")
        .append($("<span>").text("A carregar…"))
        .append($("<strong>").text("—")));
    });
    var $entidades = $("[data-entidades-publicas]");
    if ($entidades.length) {
      $entidades.empty().append(ZELA.ui.criarEstado({
        tipo: "carregando",
        compacto: true,
        titulo: "A carregar entidades",
        texto: "Aguarde enquanto obtemos as entidades responsáveis."
      }));
    }
  }

  function mostrarErroInicio(resultado) {
    var texto = mensagemResultado(resultado, "Tente novamente dentro de momentos.");
    $("[data-faixa-registadas], [data-faixa-resolvidas], [data-faixa-tempo], [data-faixa-bairros]").text("—");
    $("[data-resumo-registadas], [data-resumo-resolvidas], [data-resumo-aberto]").text("—");
    $("[data-resumo-categorias], [data-resumo-bairros]").each(function () {
      $(this).empty().append($("<li>")
        .append($("<span>").text("Dados indisponíveis"))
        .append($("<strong>").text("—")));
    });
    var $entidades = $("[data-entidades-publicas]");
    if ($entidades.length) {
      $entidades.empty().append(ZELA.ui.criarEstado({
        tipo: "erro",
        compacto: true,
        titulo: "Não foi possível carregar as entidades",
        texto: texto,
        recarregar: true
      }).attr("data-classificacao", (resultado && resultado.erro && resultado.erro.classificacao) || "http"));
    }
  }

  function mostrarCarregamentoTransparencia() {
    $("[data-transp-registadas], [data-transp-resolvidas], [data-transp-taxa], [data-transp-aberto], " +
      "[data-transp-mensal-total-reg], [data-transp-mensal-total-res]").text("—");
    $("[data-transp-barras-estado]").prop("hidden", true);
    $("[data-transp-barras-estado] span").css("width", "0%");
    $("[data-transp-estado]").each(function () {
      var $item = $(this);
      $item.text(($item.attr("data-transp-rotulo") || "") + " · —");
    });
    var $mensal = $("[data-transp-mensal-corpo]");
    if ($mensal.length) {
      $mensal.empty().append($("<tr>").append($("<td>").attr("colspan", 3)
        .addClass("texto-suave").text("A carregar dados mensais…")));
    }
    var $entidades = $("[data-transp-entidades]");
    if ($entidades.length) {
      $entidades.empty().append($("<div>").addClass("transp-lista__item")
        .append($("<span>").text("A carregar…"))
        .append($("<strong>").text("—")));
    }
    var $tempo = $("[data-transp-tempo-bairros]");
    if ($tempo.length) {
      $tempo.empty().append(ZELA.ui.criarEstado({
        tipo: "carregando",
        compacto: true,
        titulo: "A carregar tempos de resposta",
        texto: "Aguarde enquanto obtemos os indicadores por bairro."
      }));
    }
    mostrarEstadoGrafico($("[data-grafico='mensal']"), null);
    mostrarEstadoGrafico($("[data-grafico='bairros']"), null);
  }

  function mostrarErroTransparencia(resultado) {
    var texto = mensagemResultado(resultado, "Tente novamente dentro de momentos.");
    $("[data-transp-registadas], [data-transp-resolvidas], [data-transp-taxa], [data-transp-aberto], " +
      "[data-transp-mensal-total-reg], [data-transp-mensal-total-res]").text("—");
    $("[data-transp-barras-estado]").prop("hidden", true);
    $("[data-transp-barras-estado] span").css("width", "0%");
    $("[data-transp-estado]").each(function () {
      var $item = $(this);
      $item.text(($item.attr("data-transp-rotulo") || "") + " · —");
    });
    limparAtributosGrafico($("[data-grafico='mensal']"));
    mostrarEstadoGrafico($("[data-grafico='mensal']"), resultado);
    var $mensal = $("[data-transp-mensal-corpo]");
    if ($mensal.length) {
      $mensal.empty().append($("<tr>").append($("<td>").attr("colspan", 3)
        .addClass("texto-suave").text("Não foi possível carregar os dados mensais.")));
    }
    var $entidades = $("[data-transp-entidades]");
    if ($entidades.length) {
      $entidades.empty().append($("<div>").addClass("transp-lista__item")
        .append($("<span>").text("Dados indisponíveis"))
        .append($("<strong>").text("—")));
    }
    limparAtributosGrafico($("[data-grafico='bairros']"));
    mostrarEstadoGrafico($("[data-grafico='bairros']"), resultado);
    var $tempo = $("[data-transp-tempo-bairros]");
    if ($tempo.length) {
      $tempo.empty().append(ZELA.ui.criarEstado({
        tipo: "erro",
        compacto: true,
        titulo: "Não foi possível carregar os tempos de resposta",
        texto: texto,
        recarregar: true
      }).attr("data-classificacao", (resultado && resultado.erro && resultado.erro.classificacao) || "http"));
    }
  }

  function preparar(rota) {
    if (ZELA.app !== "publico") return;
    var resultado = ZELA.dadosOcorrencias &&
      typeof ZELA.dadosOcorrencias.estadoListaPublica === "function" ?
      ZELA.dadosOcorrencias.estadoListaPublica() : null;
    if (resultado && resultado.situacao === "cancelado") return;
    if (rota === "inicio") {
      if (!resultado) {
        atualizarEstadoContainer($("[data-estado-faixa]"), null, {
          tituloCarregando: "A carregar indicadores",
          textoCarregando: "Aguarde enquanto obtemos os indicadores públicos."
        });
        atualizarEstadoContainer($("[data-estado-resumo]"), null, {
          tituloCarregando: "A carregar situação actual",
          textoCarregando: "Aguarde enquanto obtemos as ocorrências públicas."
        });
        mostrarCarregamentoInicio();
        return;
      }
      if (resultado.situacao === "falha") {
        atualizarEstadoContainer($("[data-estado-faixa]"), resultado, {
          titulo: "Não foi possível carregar os indicadores",
          texto: "Tente novamente dentro de momentos."
        });
        atualizarEstadoContainer($("[data-estado-resumo]"), resultado, {
          titulo: "Não foi possível carregar a situação actual",
          texto: "Tente novamente dentro de momentos."
        });
        mostrarErroInicio(resultado);
        return;
      }
      var dadosInicio = lista();
      var vazioInicio = !dadosInicio.length;
      atualizarEstadoContainer($("[data-estado-faixa]"), resultado, {});
      atualizarEstadoContainer($("[data-estado-resumo]"), resultado, vazioInicio ? {
        vazio: true,
        tituloVazio: "Ainda não existem ocorrências registadas",
        textoVazio: "As ocorrências registadas aparecerão aqui e no mapa público."
      } : {});
      preencherInicio(dadosInicio);
      return;
    }
    if (rota === "transparencia") {
      if (!resultado) {
        atualizarEstadoContainer($("[data-estado-transparencia]"), null, {
          tituloCarregando: "A carregar indicadores públicos",
          textoCarregando: "Aguarde enquanto obtemos os dados de transparência."
        });
        mostrarCarregamentoTransparencia();
        return;
      }
      if (resultado.situacao === "falha") {
        atualizarEstadoContainer($("[data-estado-transparencia]"), resultado, {
          titulo: "Não foi possível carregar os indicadores públicos",
          texto: "Tente novamente dentro de momentos."
        });
        mostrarErroTransparencia(resultado);
        return;
      }
      var dadosTransp = lista();
      var vazioTransp = !dadosTransp.length;
      atualizarEstadoContainer($("[data-estado-transparencia]"), resultado, vazioTransp ? {
        vazio: true,
        tituloVazio: "Ainda não existem ocorrências registadas",
        textoVazio: "Os indicadores de transparência aparecerão quando existirem ocorrências registadas."
      } : {});
      preencherTransparencia(dadosTransp);
      mostrarEstadoGrafico($("[data-grafico='mensal']"), resultado, vazioTransp);
      mostrarEstadoGrafico($("[data-grafico='bairros']"), resultado, vazioTransp);
      return;
    }
  }

  ZELA.publicoAgregados = {
    preparar: preparar,
    mostrarErroInicio: mostrarErroInicio,
    mostrarErroTransparencia: mostrarErroTransparencia
  };
})(window, jQuery);
