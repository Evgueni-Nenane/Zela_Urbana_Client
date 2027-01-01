/* Zela Urbana · listas de ocorrências
   Renderização das listas no mapa público, na área do cidadão e na fila da
   entidade, mais a sincronização geral da página de ocorrências. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var ui = ZELA.ui;
  var dados = ZELA.dadosOcorrencias;

  function elementoMetaOcorrencia(icone, texto) {
    return $("<span>")
      .append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + "fa-" + icone + '"></use></svg>')
      .append(document.createTextNode(texto));
  }

  function iconeCategoriaOcorrencia(o) {
    var registada = ZELA.categorias[o.categoria] || {};
    var icones = ZELA.ICONES_CATEGORIA || {};
    return registada.icone ||
      icones[util.normalizarTexto(o.categoriaNome)] ||
      icones[o.categoria] ||
      "location-dot";
  }

  function estadoVazioOcorrencias(titulo, texto, mostrarReportar) {
    var $vazio = $("<div>").addClass("vazio");
    $vazio.append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-circle-info"></use></svg>');
    $vazio.append($("<h2>").text(titulo));
    $vazio.append($("<p>").text(texto));
    if (mostrarReportar) {
      $("<a>").addClass("btn").attr("href", util.hrefRota("inicio")).attr("data-abrir", "dialogo-reportar")
        .text("Reportar problema").appendTo($vazio);
    }
    return $vazio;
  }

  function criarItemMapaOcorrencia(o) {
    var rota = ZELA.app === "cidadao" ? "acompanhar" : (ZELA.app === "entidade" ? "detalhe" : "ocorrencia");
    var href = util.hrefRota(rota, { id: o.id });
    var temFoto = Boolean(o.fotografias && o.fotografias[0]);
    var $item = $("<article>").addClass("ocorrencia-item").attr({
      "data-ocorrencia-item": "",
      "data-protocolo": o.id,
      "data-titulo": o.titulo,
      "data-categoria": o.categoria,
      "data-categoria-nome": o.categoriaNome,
      "data-estado": o.estado,
      "data-estado-nome": o.estadoNome,
      "data-lat": isFinite(o.lat) ? o.lat : "",
      "data-lng": isFinite(o.lng) ? o.lng : "",
      "data-descricao": o.descricao,
      "data-rua": o.rua,
      "data-bairro": o.bairro,
      "data-foto-url": temFoto ? o.fotografias[0] : ""
    });
    if (temFoto) {
      $item.addClass("ocorrencia-item--com-foto");
      var $fotoMapa = $("<img>").attr({ alt: "", loading: "lazy" });
      util.carregarImagemAutenticada($fotoMapa, o.fotografias[0]);
      $("<button>").attr({
        type: "button",
        class: "ocorrencia-item__foto",
        "data-abrir-lightbox": "",
        "data-protocolo": o.id,
        "data-indice": 0,
        "aria-label": "Ampliar fotografia da ocorrência " + (o.titulo || o.id)
      }).append($fotoMapa).appendTo($item);
    }
    var $corpo = $("<div>").addClass("ocorrencia-item__corpo").appendTo($item);
    $("<a>").addClass("ocorrencia-item__titulo").attr("href", href).attr("data-ocorrencia", "")
      .text(o.titulo || "Ocorrência sem título").appendTo($corpo);
    $("<p>").addClass("ocorrencia-item__meta")
      .append(elementoMetaOcorrencia(iconeCategoriaOcorrencia(o), o.categoriaNome))
      .append(elementoMetaOcorrencia("location-dot", o.bairro || "—"))
      .appendTo($corpo);
    $("<div>").addClass("ocorrencia-item__rodape")
      .append($(ZELA.ui.selo(o.estado)))
      .appendTo($corpo);
    return $item;
  }

  function textoContagem(total) {
    return total + (total === 1 ? " ocorrência" : " ocorrências");
  }

  function renderizarListaMapa() {
    var $lista = $(".mapa-pagina__lista");
    if (!$lista.length) return;
    var publico = ZELA.app === "publico";
    var resultado = publico && typeof dados.estadoListaPublica === "function" ?
      dados.estadoListaPublica() : null;
    if (publico && resultado && resultado.situacao === "cancelado") return;

    $lista.empty().removeAttr("aria-busy");
    if (publico && (!resultado || resultado.situacao === "falha")) {
      if (!resultado) {
        $lista.attr("aria-busy", "true").append(ui.criarEstado({
          tipo: "carregando",
          compacto: true,
          titulo: "A carregar ocorrências",
          texto: "Aguarde enquanto obtemos as ocorrências públicas."
        }));
        $("[data-contagem-mapa]").text("A carregar…");
        return;
      }
      var erro = resultado.erro || {};
      var tituloErro = erro.classificacao === "tempo" ?
        "O pedido demorou demasiado" : "Não foi possível carregar as ocorrências";
      $lista.append(ui.criarEstado({
        tipo: "erro",
        compacto: true,
        titulo: tituloErro,
        texto: erro.mensagem || "Não foi possível obter as ocorrências públicas. Tente novamente.",
        recarregar: true
      }));
      $("[data-contagem-mapa]").text("Indisponível");
      return;
    }

    var lista = dados.ordenadas();
    var rota = ZELA.app === "cidadao" ? "acompanhar" : (ZELA.app === "entidade" ? "detalhe" : "ocorrencia");
    if (!lista.length) {
      if (publico) {
        $lista.append(ui.criarEstado({
          tipo: "vazio",
          titulo: "Sem ocorrências para mostrar",
          texto: "As ocorrências registadas aparecerão aqui e no mapa."
        }));
      } else {
        $lista.append($("<div>").addClass("vazio")
          .append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-circle-info"></use></svg>')
          .append($("<h2>").text("Sem ocorrências para mostrar"))
          .append($("<p>").text("As ocorrências registadas aparecerão aqui e no mapa.")));
      }
      $("[data-contagem-mapa]").text(textoContagem(0));
      return;
    }
    $.each(lista, function (_, o) { $lista.append(criarItemMapaOcorrencia(o, rota)); });
    $("[data-contagem-mapa]").text(textoContagem(lista.length));
    if (ZELA.filtrosMapa && typeof ZELA.filtrosMapa.aplicar === "function") {
      ZELA.filtrosMapa.aplicar();
    }
  }

  function renderizarMinhasOcorrencias() {
    var $lista = $(".ocorrencias-cidadao");
    if (!$lista.length) return;
    var lista = dados.ordenadas();
    var total = lista.length;
    var acompanhamento = 0;
    var resolvidas = 0;
    var recebidas = 0;
    $.each(lista, function (_, o) {
      if (o.estado === "resolvida") resolvidas += 1;
      else if (o.estado === "reportada") recebidas += 1;
      else if (o.estado === "resolucao") acompanhamento += 1;
    });
    var $resumo = $(".cidadao-resumo > div strong");
    $resumo.eq(0).text(total);
    $resumo.eq(1).text(acompanhamento);
    $resumo.eq(2).text(resolvidas);
    $resumo.eq(3).text(recebidas);

    $lista.empty();
    if (!lista.length) {
      $lista.append(estadoVazioOcorrencias(
        "Ainda não registou ocorrências",
        "As ocorrências que registar aparecerão aqui e no mapa pessoal.",
        true
      ));
      return;
    }

    var passos = ["Registada", "Recebida", "Em acompanhamento", "Encerrada"];
    var indiceActual = { reportada: 1, resolucao: 2, resolvida: 3, cancelada: 3 };
    $.each(lista, function (_, o) {
      var href = util.hrefRota("acompanhar", { id: o.id });
      var $cartao = $("<article>")
        .addClass("ocorrencia-cidadao ocorrencia-cidadao--" + o.estado)
        .attr({
          "data-cidadao-item": "",
          "data-protocolo": o.id,
          "data-titulo": o.titulo,
          "data-categoria": o.categoria,
          "data-categoria-nome": o.categoriaNome,
          "data-estado": o.estado,
          "data-estado-nome": o.estadoNome,
          "data-lat": isFinite(o.lat) ? o.lat : "",
          "data-lng": isFinite(o.lng) ? o.lng : "",
          "data-rua": o.rua,
          "data-bairro": o.bairro,
          "data-data": o.data,
          "data-actualizacao": o.actualizacao,
          "data-entidade": o.entidade,
          "data-descricao": o.descricao
        });
      var $topo = $("<div>").addClass("ocorrencia-cidadao__topo");
      var $identidade = $("<div>");
      $("<a>").addClass("ocorrencia-cidadao__titulo").attr("href", href)
        .text(o.titulo || "Ocorrência sem título").appendTo($identidade);
      $("<span>").addClass("ocorrencia-cidadao__protocolo").text(o.id).appendTo($identidade);
      $topo.append($identidade).append($(ZELA.ui.selo(o.estado)));
      $cartao.append($topo);
      $cartao.append($("<div>").addClass("ocorrencia-cidadao__meta")
        .append(elementoMetaOcorrencia(iconeCategoriaOcorrencia(o), o.categoriaNome))
        .append(elementoMetaOcorrencia("road", o.rua || "—"))
        .append(elementoMetaOcorrencia("calendar-days", o.data)));

      var $trilho = $("<div>").addClass("trilho-estados").attr("aria-label", "Progresso da ocorrência");
      var actual = indiceActual[o.estado];
      if (actual === undefined) actual = 1;
      $.each(passos, function (indice, passo) {
        var classe = "trilho-estados__passo";
        if (indice < actual) classe += " feito";
        else if (indice === actual) classe += " atual";
        $("<span>").addClass(classe).text(passo).appendTo($trilho);
      });
      $cartao.append($trilho);

      $("<div>").addClass("ocorrencia-cidadao__rodape")
        .append($("<span>").addClass("texto-fraco texto-pequeno").text("Actualizada em " + o.actualizacao))
        .append($("<a>").attr("href", href)
          .text(o.estado === "resolvida" ? "Ver histórico" : "Acompanhar ocorrência")
          .append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-arrow-right"></use></svg>'))
        .appendTo($cartao);
      $lista.append($cartao);
    });
  }

  function renderizarFilaEntidade(rota) {
    var $corpos = $(".fila-cartao tbody");
    if (!$corpos.length) return;
    var todas = dados.ordenadas();
    var ordenadasFila = todas.slice().sort(function (a, b) {
      var diasA = Number(a.diasAberto);
      var diasB = Number(b.diasAberto);
      if (!isFinite(diasA)) diasA = 0;
      if (!isFinite(diasB)) diasB = 0;
      if (diasB !== diasA) return diasB - diasA;
      return String(a.id).localeCompare(String(b.id));
    });
    $("[data-contagem-fila]").text(ordenadasFila.length + (ordenadasFila.length === 1 ? " ocorrência" : " ocorrências"));
    $(".escopo__nota").text(ordenadasFila.length + (ordenadasFila.length === 1 ? " ocorrência" : " ocorrências"));
    var podeDistribuir = ZELA.sessao && ZELA.sessao.temAlgumaPermissao &&
      ZELA.sessao.temAlgumaPermissao(["MANAGE_OCCURRENCES", "DISTRIBUTE_OCCURRENCE"]);
    $corpos.each(function () {
      var $tbody = $(this);
      var lista = rota === "fila" ? ordenadasFila : ordenadasFila.slice(0, 5);
      $tbody.empty();
      if (!lista.length) {
        $tbody.append($("<tr>").append($("<td>").attr("colspan", 6).addClass("texto-suave")
          .text("Sem ocorrências para mostrar.")));
        return;
      }
      $.each(lista, function (_, o) {
        var $linha = $("<tr>").attr({
          "data-linha-fila": "",
          "data-categoria": o.categoria,
          "data-estado": o.estado
        });
        var $identidade = $("<span>").addClass("fila-identidade");
        if (o.fotografias && o.fotografias[0]) {
          var $miniatura = $("<img>").addClass("fila-miniatura")
            .attr({ alt: "", loading: "lazy" });
          util.carregarImagemAutenticada($miniatura, o.fotografias[0]);
          $("<button>").attr({
            type: "button",
            class: "fila-miniatura-botao",
            "data-abrir-lightbox": "",
            "data-protocolo": o.id,
            "data-indice": 0,
            "aria-label": "Ampliar fotografia da ocorrência " + o.id
          }).append($miniatura).appendTo($identidade);
        }
        var $texto = $("<span>").addClass("fila-identidade__texto")
          .append($("<span>").addClass("mono").text(o.id))
          .append($("<span>").addClass("sub").text(o.titulo || "—"));
        $identidade.append($texto);
        $linha.append($("<td>").attr("data-label", "Ocorrência").append($identidade));
        $linha.append($("<td>").attr("data-label", "Bairro").text(o.bairro || "—"));
        $linha.append($("<td>").attr("data-label", "Entidade / derivação")
          .text([o.entidade, o.derivacao].filter(Boolean).join(" · ") || "—"));
        $linha.append($("<td>").attr("data-label", "Estado").append($(ZELA.ui.selo(o.estado))));
        $linha.append($("<td>").addClass("num").attr("data-label", "Dias")
          .append($("<strong>").text(o.diasAberto)));
        var $acoes = $("<span>").addClass("flex");
        if (podeDistribuir) {
          $acoes.append($("<a>").addClass("btn btn--pequeno btn--texto")
            .attr("href", util.hrefRota("distribuicao", { id: o.id })).text("Distribuir"));
        }
        $acoes.append($("<a>").addClass("btn btn--pequeno btn--secundario")
          .attr("href", util.hrefRota("detalhe", { id: o.id })).text("Abrir"));
        $linha.append($("<td>").append($acoes));
        $tbody.append($linha);
      });
    });
  }

  function renderizarPaginaOcorrencias(rota, params) {
    renderizarListaMapa();
    renderizarMinhasOcorrencias();
    renderizarFilaEntidade(rota);
    if (ZELA.app === "publico" && rota === "inicio") {
      var resultadoLista = typeof dados.estadoListaPublica === "function" ?
        dados.estadoListaPublica() : null;
      if (!resultadoLista || resultadoLista.situacao === "cancelado") {
        /* mantém o estado actual enquanto não há um resultado novo */
      } else if (resultadoLista.situacao === "falha") {
        $(".hero__rodape-mapa span").first().text("Não foi possível carregar as ocorrências");
      } else {
        var total = dados.ordenadas().length;
        $(".hero__rodape-mapa span").first().text(
          total + (total === 1 ? " ocorrência visível no mapa" : " ocorrências visíveis no mapa")
        );
      }
    }
    if (ZELA.detalhe && ZELA.detalhe.preencher) ZELA.detalhe.preencher(rota, params);
    if (ZELA.detalhe && ZELA.detalhe.mostrarVazio) ZELA.detalhe.mostrarVazio(rota, params);
    if (ZELA.publicoAgregados && ZELA.publicoAgregados.preparar) ZELA.publicoAgregados.preparar(rota, params);
    if (ZELA.entidadePainel && ZELA.entidadePainel.preparar) ZELA.entidadePainel.preparar(rota, params);
    if (ZELA.distribuicao && ZELA.distribuicao.preparar) ZELA.distribuicao.preparar();
    if (ZELA.detalhe && ZELA.detalhe.injetarAcoes) ZELA.detalhe.injetarAcoes();
  }

  function sincronizarPaginaOcorrencias() {
    var actual = util.parametros();
    renderizarPaginaOcorrencias(actual.rota, actual.params);
    $(document).trigger("app:pagina", [{ rota: actual.rota, params: actual.params, app: ZELA.app }]);
  }

  ZELA.listaOcorrencias = {
    renderizarPagina: renderizarPaginaOcorrencias,
    sincronizarPagina: sincronizarPaginaOcorrencias,
    renderizarListaMapa: renderizarListaMapa,
    renderizarMinhas: renderizarMinhasOcorrencias,
    renderizarFila: renderizarFilaEntidade
  };
})(window, jQuery);
