/* Zela Urbana · listas de ocorrências
   Renderização das listas no mapa público, na área do cidadão e na fila da
   entidade, mais a sincronização geral da página de ocorrências. Cada lista
   distingue carregamento, falha, vazio real e vazio por âmbito. */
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

  function estadoLista(rota) {
    if (!dados || typeof dados.estadoLista !== "function") return null;
    return dados.estadoLista(rota);
  }

  function vazioPorEscopo() {
    return Boolean(dados && typeof dados.vazioPorEscopo === "function" && dados.vazioPorEscopo());
  }

  function estadoCarregamento(titulo, texto) {
    return ui.criarEstado({
      tipo: "carregando",
      compacto: true,
      titulo: titulo,
      texto: texto
    });
  }

  function estadoErro(resultado, titulo) {
    var erro = (resultado && resultado.erro) || {};
    var tituloErro = erro.classificacao === "tempo" ?
      "O pedido demorou demasiado" : titulo;
    return ui.criarEstado({
      tipo: "erro",
      compacto: true,
      titulo: tituloErro,
      texto: erro.mensagem || "Não foi possível obter as ocorrências. Tente novamente.",
      recarregar: true
    }).attr("data-classificacao", erro.classificacao || "http");
  }

  function estadoVazioEscopo(titulo, texto) {
    return ui.criarEstado({
      tipo: "vazio",
      compacto: true,
      titulo: titulo,
      texto: texto,
      acoes: [{
        rotulo: "Limpar âmbito",
        classe: "btn btn--secundario",
        atributos: { "data-limpar-escopo": "" }
      }]
    });
  }

  function renderizarListaMapa(rota) {
    var $lista = $(".mapa-pagina__lista");
    if (!$lista.length) return;
    var resultado = estadoLista(rota);
    if (resultado && resultado.situacao === "cancelado") return;

    $lista.empty().removeAttr("aria-busy");
    if (!resultado) {
      $lista.attr({ "aria-busy": "true", "data-estado-lista": "carregando" });
      $lista.append(estadoCarregamento(
        "A carregar ocorrências",
        "Aguarde enquanto obtemos as ocorrências."
      ));
      $("[data-contagem-mapa]").text("A carregar…");
      return;
    }
    if (resultado.situacao === "falha") {
      $lista.attr("data-estado-lista", "erro");
      $lista.append(estadoErro(resultado, "Não foi possível carregar as ocorrências"));
      $("[data-contagem-mapa]").text("Indisponível");
      return;
    }

    var lista = dados.ordenadas();
    if (!lista.length) {
      if (vazioPorEscopo()) {
        $lista.attr("data-estado-lista", "vazio-escopo");
        $lista.append(estadoVazioEscopo(
          "Sem ocorrências neste âmbito",
          "Não existem ocorrências visíveis para a derivação seleccionada."
        ));
        $("[data-contagem-mapa]").text(textoContagem(0));
        return;
      }
      $lista.attr("data-estado-lista", "vazio");
      $lista.append(ui.criarEstado({
        tipo: "vazio",
        compacto: true,
        titulo: "Sem ocorrências para mostrar",
        texto: "As ocorrências registadas aparecerão aqui e no mapa."
      }));
      $("[data-contagem-mapa]").text(textoContagem(0));
      return;
    }
    $lista.attr("data-estado-lista", "sucesso");
    $.each(lista, function (_, o) { $lista.append(criarItemMapaOcorrencia(o)); });
    $("[data-contagem-mapa]").text(textoContagem(lista.length));
    if (ZELA.filtrosMapa && typeof ZELA.filtrosMapa.aplicar === "function") {
      ZELA.filtrosMapa.aplicar();
    }
  }

  function renderizarMinhasOcorrencias(rota) {
    var $lista = $(".ocorrencias-cidadao");
    if (!$lista.length) return;
    var resultado = estadoLista(rota);
    if (resultado && resultado.situacao === "cancelado") return;
    var $resumo = $(".cidadao-resumo > div strong");

    if (!resultado) {
      $resumo.text("—");
      $lista.empty().attr({ "aria-busy": "true", "data-estado-lista": "carregando" });
      $lista.append(estadoCarregamento(
        "A carregar as suas ocorrências",
        "Aguarde enquanto obtemos as ocorrências registadas na sua conta."
      ));
      $("[data-cidadao-contagem-mapa]").text("A carregar…");
      return;
    }
    if (resultado.situacao === "falha") {
      $resumo.text("—");
      $lista.empty().removeAttr("aria-busy").attr("data-estado-lista", "erro");
      $lista.append(estadoErro(resultado, "Não foi possível carregar as suas ocorrências"));
      $("[data-cidadao-contagem-mapa]").text("Indisponível");
      return;
    }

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
    $resumo.eq(0).text(total);
    $resumo.eq(1).text(acompanhamento);
    $resumo.eq(2).text(resolvidas);
    $resumo.eq(3).text(recebidas);

    $lista.empty().removeAttr("aria-busy");
    if (!lista.length) {
      $lista.attr("data-estado-lista", "vazio");
      $lista.append(estadoVazioOcorrencias(
        "Ainda não registou ocorrências",
        "As ocorrências que registar aparecerão aqui e no mapa pessoal.",
        true
      ));
      return;
    }
    $lista.attr("data-estado-lista", "sucesso");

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

  function criarLinhaEstado($tbody, $conteudo) {
    var $tr = $("<tr>").attr("data-linha-estado", "");
    $tbody.append($tr.append($("<td>").attr("colspan", 6).append($conteudo)));
  }

  function textoAvisoContagem(valor, unidade) {
    return valor + " " + unidade;
  }

  function renderizarFilaEntidade(rota) {
    var $corpos = $(".fila-cartao tbody");
    if (!$corpos.length) return;
    var resultado = estadoLista(rota);
    if (resultado && resultado.situacao === "cancelado") return;

    if (!resultado) {
      $("[data-contagem-fila]").text("A carregar…");
      $(".escopo__nota").text("A carregar…");
      $corpos.each(function () {
        var $tbody = $(this);
        $tbody.empty().attr({ "aria-busy": "true", "data-estado-lista": "carregando" });
        criarLinhaEstado($tbody, estadoCarregamento(
          "A carregar ocorrências",
          "Aguarde enquanto obtemos as ocorrências da fila."
        ));
      });
      return;
    }
    if (resultado.situacao === "falha") {
      $("[data-contagem-fila]").text("Indisponível");
      $(".escopo__nota").text("Indisponível");
      $corpos.each(function () {
        var $tbody = $(this);
        $tbody.empty().removeAttr("aria-busy").attr("data-estado-lista", "erro");
        criarLinhaEstado($tbody, estadoErro(resultado, "Não foi possível carregar a fila"));
      });
      return;
    }

    var todas = dados.ordenadas();
    var ordenadasFila = todas.slice().sort(function (a, b) {
      var diasA = Number(a.diasAberto);
      var diasB = Number(b.diasAberto);
      if (!isFinite(diasA)) diasA = 0;
      if (!isFinite(diasB)) diasB = 0;
      if (diasB !== diasA) return diasB - diasA;
      return String(a.id).localeCompare(String(b.id));
    });
    var contagem = textoAvisoContagem(ordenadasFila.length,
      ordenadasFila.length === 1 ? "ocorrência" : "ocorrências");
    $("[data-contagem-fila]").text(contagem);
    $(".escopo__nota").text(contagem);
    var podeDistribuir = ZELA.sessao && ZELA.sessao.temAlgumaPermissao &&
      ZELA.sessao.temAlgumaPermissao(["MANAGE_OCCURRENCES", "DISTRIBUTE_OCCURRENCE"]);
    $corpos.each(function () {
      var $tbody = $(this);
      var lista = rota === "fila" ? ordenadasFila : ordenadasFila.slice(0, 5);
      $tbody.empty().removeAttr("aria-busy");
      if (!lista.length) {
        $tbody.attr("data-estado-lista", vazioPorEscopo() ? "vazio-escopo" : "vazio");
        var $vazio = vazioPorEscopo() ?
          estadoVazioEscopo(
            "Sem ocorrências neste âmbito",
            "Não existem ocorrências visíveis para a derivação seleccionada."
          ) :
          ui.criarEstado({
            tipo: "vazio",
            compacto: true,
            titulo: "Sem ocorrências para mostrar",
            texto: "Quando existirem ocorrências visíveis para a conta, aparecerão nesta lista."
          });
        criarLinhaEstado($tbody, $vazio);
        return;
      }
      $tbody.attr("data-estado-lista", "sucesso");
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
    if (ZELA.fila && typeof ZELA.fila.aplicarFiltro === "function") {
      ZELA.fila.aplicarFiltro();
    }
  }

  function renderizarPaginaOcorrencias(rota, params) {
    renderizarListaMapa(rota);
    renderizarMinhasOcorrencias(rota);
    renderizarFilaEntidade(rota);
    if (ZELA.app === "publico" && rota === "inicio") {
      var resultadoLista = typeof dados.estadoListaPublica === "function" ?
        dados.estadoListaPublica() : null;
      var $hero = $(".hero__rodape-mapa span").first();
      if (!resultadoLista) {
        $hero.text("A carregar ocorrências…");
      } else if (resultadoLista.situacao === "falha") {
        $hero.text("Não foi possível carregar as ocorrências");
      } else if (resultadoLista.situacao === "sucesso") {
        var total = dados.ordenadas().length;
        $hero.text(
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

  function renderizarCarregamentoOcorrencias(rota, params) {
    renderizarPaginaOcorrencias(rota, params);
    if (ZELA.mapas && typeof ZELA.mapas.mostrarCarregamento === "function") {
      ZELA.mapas.mostrarCarregamento();
    }
  }

  function sincronizarPaginaOcorrencias() {
    var actual = util.parametros();
    renderizarPaginaOcorrencias(actual.rota, actual.params);
    $(document).trigger("app:pagina", [{ rota: actual.rota, params: actual.params, app: ZELA.app }]);
  }

  ZELA.listaOcorrencias = {
    renderizarPagina: renderizarPaginaOcorrencias,
    renderizarCarregamento: renderizarCarregamentoOcorrencias,
    sincronizarPagina: sincronizarPaginaOcorrencias,
    renderizarListaMapa: renderizarListaMapa,
    renderizarMinhas: renderizarMinhasOcorrencias,
    renderizarFila: renderizarFilaEntidade
  };
})(window, jQuery);
