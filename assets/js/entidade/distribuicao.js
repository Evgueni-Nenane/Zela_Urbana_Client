/* Zela Urbana · mesa de distribuição
   Lista de ocorrências pendentes, ficha da ocorrência actual, atribuição
   com avanço para a próxima e redistribuição automática. As leituras usam o
   contrato normalizado de pedidos e cada bloco distingue carregamento,
   falha, vazio real, vazio por filtros e vazio por âmbito. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var dominio = ZELA.dominio;
  var util = ZELA.util;
  var ui = ZELA.ui;

  var estado = {
    filtroTexto: "",
    filtroCategoria: "todas",
    idsFiltrados: [],
    elegiveisId: null,
    elegiveisCarregando: false
  };

  function valorContexto(chave) {
    if (!ZELA.contexto || typeof ZELA.contexto.valorCampo !== "function") return null;
    var valor = ZELA.contexto.valorCampo(chave);
    return valor === null || valor === undefined ? null : String(valor);
  }

  function guardarContexto() {
    if (ZELA.contexto && typeof ZELA.contexto.capturar === "function") {
      ZELA.contexto.capturar({ persistir: true });
    }
  }

  function rolarListaTopo() {
    var $lista = $("[data-distribuicao-lista]");
    if ($lista.length) $lista.scrollTop(0);
  }

  function dadosOcorrencias() {
    return ZELA.dadosOcorrencias || null;
  }

  function contextoActivoPara(id) {
    return {
      activo: function () { return String(idDaPagina()) === String(id); }
    };
  }

  function estadoListaDistribuicao() {
    var dados = dadosOcorrencias();
    if (!dados || typeof dados.estadoLista !== "function") return null;
    return dados.estadoLista("distribuicao");
  }

  function vazioPorEscopo() {
    var dados = dadosOcorrencias();
    return Boolean(dados && typeof dados.vazioPorEscopo === "function" && dados.vazioPorEscopo());
  }

  function estadoCarregando(titulo, texto) {
    return ui.criarEstado({
      tipo: "carregando",
      compacto: true,
      titulo: titulo,
      texto: texto
    });
  }

  function estadoErro(resultado, titulo, fallback) {
    var erro = (resultado && resultado.erro) || {};
    var tituloErro = erro.classificacao === "tempo" ?
      "O pedido demorou demasiado" : titulo;
    return ui.criarEstado({
      tipo: "erro",
      compacto: true,
      titulo: tituloErro,
      texto: erro.mensagem || fallback || "Tente novamente dentro de momentos.",
      recarregar: true
    }).attr("data-classificacao", erro.classificacao || "http");
  }

  function listarHtml($alvo, itens, vazio, formatar) {
    if (!$alvo.length) return;
    $alvo.empty();
    if (!itens || !itens.length) {
      $alvo.append($("<p>").addClass("texto-suave texto-pequeno").text(vazio));
      return;
    }
    $.each(itens, function (_, item) {
      var $linha = $("<div>").addClass("detalhe-linha");
      formatar($linha, item);
      $alvo.append($linha);
    });
  }

  function renderizarAtribuicoes(lista) {
    var $alvo = $("[data-distribuicao-atribuicoes]");
    if (!$alvo.length) return;
    listarHtml($alvo, lista, "Sem atribuições registadas.", function ($linha, item) {
      var rotulo = dominio.rotularAtribuicao(item.status);
      $linha.append($("<dt>").text(
        (item.responsibleEntityName || "Entidade") + " · " + rotulo
      ));
      var partes = [];
      if (item.assignedByName) partes.push("Atribuída por " + item.assignedByName);
      if (item.assignedAt) partes.push(util.formatarDataOcorrencia(item.assignedAt, true));
      if (item.respondedByName) partes.push("Respondida por " + item.respondedByName);
      if (item.refusalReason) {
        partes.push("Motivo: " + dominio.rotularMotivoRecusa(item.refusalReason));
      }
      if (item.refusalDetails) partes.push(item.refusalDetails);
      $linha.append($("<dd>").text(partes.join(" · ") || "—"));
    });
  }

  function acrescentarEstadoDl($alvo, $estado) {
    $alvo.append($("<div>").addClass("detalhe-linha detalhe-linha--estado").append($estado));
  }

  function aplicarResultadoAtribuicoes(id, resultado) {
    if (String(idDaPagina()) !== String(id)) return;
    var $alvo = $("[data-distribuicao-atribuicoes]");
    if (!$alvo.length) return;
    if (!resultado) {
      $alvo.empty().attr({ "aria-busy": "true", "data-estado": "carregando" });
      acrescentarEstadoDl($alvo, estadoCarregando(
        "A carregar atribuições",
        "Aguarde enquanto obtemos o histórico de atribuições."
      ));
      return;
    }
    if (resultado.situacao === "cancelado") return;
    if (resultado.situacao === "falha") {
      $alvo.empty().removeAttr("aria-busy").attr("data-estado", "erro");
      var $erro = estadoErro(
        resultado,
        "Não foi possível carregar as atribuições",
        "Tente novamente dentro de momentos."
      );
      $erro.find("[data-recarregar]").removeAttr("data-recarregar")
        .attr("data-recarregar-atribuicoes", String(id));
      acrescentarEstadoDl($alvo, $erro);
      return;
    }
    if (resultado.situacao !== "sucesso") return;
    var lista = $.isArray(resultado.dados) ? resultado.dados : [];
    $alvo.removeAttr("aria-busy");
    if (!lista.length) {
      $alvo.empty().attr("data-estado", "vazio");
      acrescentarEstadoDl($alvo, ui.criarEstado({
        tipo: "vazio",
        compacto: true,
        titulo: "Sem atribuições registadas",
        texto: "As atribuições e respostas das entidades aparecerão aqui."
      }));
      return;
    }
    $alvo.attr("data-estado", "sucesso");
    renderizarAtribuicoes(lista);
  }

  function carregarAtribuicoes(id, forcar) {
    if (!id) return;
    var dados = dadosOcorrencias();
    var cache = !forcar && dados && typeof dados.estadoAtribuicoes === "function" ?
      dados.estadoAtribuicoes(id) : null;
    if (cache) {
      aplicarResultadoAtribuicoes(id, cache);
      return;
    }
    if (!dados || typeof dados.carregarAtribuicoes !== "function") {
      aplicarResultadoAtribuicoes(id, {
        situacao: "falha",
        erro: {
          classificacao: "programacao",
          mensagem: "Não foi possível carregar as atribuições."
        }
      });
      return;
    }
    aplicarResultadoAtribuicoes(id, null);
    try {
      dados.carregarAtribuicoes(id, contextoActivoPara(id), Boolean(forcar));
    } catch (erro) {
      if (window.console && typeof window.console.error === "function") {
        window.console.error(erro);
      }
      aplicarResultadoAtribuicoes(id, {
        situacao: "falha",
        erro: {
          classificacao: "programacao",
          mensagem: "Não foi possível carregar as atribuições."
        }
      });
    }
  }

  function idDaPagina() {
    var $detalhe = $("#app [data-detalhe]");
    return $detalhe.length ? ($detalhe.attr("data-detalhe-id") || "") : "";
  }

  function ocorrenciaActual() {
    var id = idDaPagina();
    return id ? (ZELA.ocorrencias || {})[id] || null : null;
  }

  function normalizar(valor) {
    return String(valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function todasOcorrencias() {
    return ZELA.ocorrencias || ZELA.ocorrenciasTodas || {};
  }

  function listarPendentes() {
    var mapa = todasOcorrencias();
    var lista = [];
    $.each(mapa, function (_, o) {
      if (o.estado !== "reportada" || o.responsibleEntityId || o.entidade) return;
      lista.push(o);
    });
    lista.sort(function (a, b) {
      var registoA = Number(a.registoMs);
      var registoB = Number(b.registoMs);
      if (!isFinite(registoA)) registoA = 0;
      if (!isFinite(registoB)) registoB = 0;
      if (registoA !== registoB) return registoA - registoB;
      return String(a.id).localeCompare(String(b.id));
    });
    return lista;
  }

  function filtrar(lista) {
    var texto = normalizar(estado.filtroTexto);
    var categoria = estado.filtroCategoria || "todas";
    return $.grep(lista || [], function (o) {
      if (categoria !== "todas" && o.categoria !== categoria) return false;
      if (!texto) return true;
      var conteudo = normalizar([
        o.id, o.titulo, o.bairro, o.rua, o.categoriaNome, o.district, o.province
      ].join(" "));
      return conteudo.indexOf(texto) !== -1;
    });
  }

  function preencherCategorias($select) {
    var actual = estado.filtroCategoria || "todas";
    $select.empty().append($("<option>").val("todas").text("Todas as categorias"));
    var lista = null;
    if (ZELA.categoriasApi && typeof ZELA.categoriasApi.lista === "function") {
      lista = ZELA.categoriasApi.lista();
    }
    var existentes = {};
    if (lista && lista.length) {
      $.each(lista, function (_, categoria) {
        var chave = util.chaveCategoria(categoria);
        existentes[chave] = true;
        $select.append($("<option>")
          .val(chave)
          .text(categoria.name || ("Categoria " + categoria.id)));
      });
    } else {
      $.each(ZELA.categorias || {}, function (chave, categoria) {
        existentes[chave] = true;
        $select.append($("<option>").val(chave).text(categoria.nome || chave));
      });
    }
    /* A categoria guardada no contexto mantém-se mesmo antes de o catálogo
       chegar, para não perder a selecção ao recarregar a página. */
    if (actual !== "todas" && !existentes[actual]) {
      var nome = "";
      $.each(todasOcorrencias(), function (_, o) {
        if (o.categoria === actual) {
          nome = o.categoriaNome || "";
          return false;
        }
      });
      if (!nome && ZELA.categorias && ZELA.categorias[actual]) {
        nome = ZELA.categorias[actual].nome || "";
      }
      $select.append($("<option>").val(actual).text(nome || "Categoria seleccionada"));
    }
    $select.val(actual);
  }

  function criarItemLista(o, idActual) {
    var $item = $("<button>").attr({
      type: "button",
      class: "distribuicao-item",
      "data-distribuicao-item": o.id
    });
    if (String(o.id) === String(idActual)) {
      $item.addClass("distribuicao-item--actual").attr("aria-current", "true");
    }
    var $topo = $("<span>").addClass("distribuicao-item__topo")
      .append($(ui.selo(o.estado)))
      .append($("<span>").addClass("mono").text(o.id));
    $item.append($topo);
    $item.append($("<strong>").addClass("distribuicao-item__titulo")
      .text(o.titulo || "Ocorrência sem título"));
    var meta = [o.categoriaNome, o.bairro].filter(Boolean).join(" · ");
    if (meta) {
      $item.append($("<span>").addClass("distribuicao-item__meta").text(meta));
    }
    var rodape = [];
    if (o.data) rodape.push("Recebida em " + o.data);
    if (o.diasAberto !== undefined && o.diasAberto !== null && isFinite(Number(o.diasAberto))) {
      rodape.push(Number(o.diasAberto) + (Number(o.diasAberto) === 1 ? " dia" : " dias"));
    }
    $item.append($("<span>").addClass("distribuicao-item__rodape").text(rodape.join(" · ")));
    return $item;
  }

  function renderizarLista() {
    var $lista = $("[data-distribuicao-lista]");
    if (!$lista.length) return;
    var $contagem = $("[data-contagem-distribuicao]");
    var resultado = estadoListaDistribuicao();
    if (resultado && resultado.situacao === "cancelado") return;

    if (!resultado) {
      estado.idsFiltrados = [];
      $contagem.text("A carregar…");
      $lista.empty().attr({ "aria-busy": "true", "data-estado-lista": "carregando" });
      $lista.append(estadoCarregando(
        "A carregar ocorrências",
        "Aguarde enquanto obtemos as ocorrências pendentes de distribuição."
      ));
      return;
    }
    if (resultado.situacao === "falha") {
      estado.idsFiltrados = [];
      $contagem.text("Indisponível");
      $lista.empty().removeAttr("aria-busy").attr("data-estado-lista", "erro");
      $lista.append(estadoErro(
        resultado,
        "Não foi possível carregar as ocorrências",
        "Não foi possível obter as ocorrências pendentes. Tente novamente."
      ));
      return;
    }
    if (resultado.situacao !== "sucesso") return;

    var idActual = idDaPagina();
    var todas = listarPendentes();
    var filtradas = filtrar(todas);
    estado.idsFiltrados = $.map(filtradas, function (o) { return o.id; });
    $contagem.text(
      filtradas.length + (filtradas.length === 1 ? " pendente" : " pendentes")
    );
    $lista.empty().removeAttr("aria-busy");
    if (!filtradas.length) {
      if (todas.length) {
        $lista.attr("data-estado-lista", "vazio-filtros");
        var $vazioFiltros = ui.criarEstado({
          tipo: "vazio",
          compacto: true,
          titulo: "Sem ocorrências com estes filtros",
          texto: "Nenhuma ocorrência pendente corresponde aos filtros seleccionados.",
          acoes: [{
            rotulo: "Limpar filtros",
            classe: "btn btn--pequeno btn--secundario",
            atributos: { "data-limpar-filtros": "distribuicao" }
          }]
        }).attr("data-vazio-filtros", "");
        $lista.append($vazioFiltros);
        return;
      }
      if (vazioPorEscopo()) {
        $lista.attr("data-estado-lista", "vazio-escopo");
        $lista.append(ui.criarEstado({
          tipo: "vazio",
          compacto: true,
          titulo: "Sem ocorrências neste âmbito",
          texto: "Não existem ocorrências pendentes visíveis para a derivação seleccionada.",
          acoes: [{
            rotulo: "Limpar âmbito",
            classe: "btn btn--pequeno btn--secundario",
            atributos: { "data-limpar-escopo": "" }
          }]
        }));
        return;
      }
      $lista.attr("data-estado-lista", "vazio");
      $lista.append(ui.criarEstado({
        tipo: "vazio",
        compacto: true,
        titulo: "Sem ocorrências pendentes de distribuição",
        texto: "Quando existirem ocorrências recebidas por atribuir, aparecerão nesta lista."
      }));
      return;
    }
    $lista.attr("data-estado-lista", "sucesso");
    $.each(filtradas, function (_, o) {
      $lista.append(criarItemLista(o, idActual));
    });
  }

  function limparFiltrosDistribuicao() {
    estado.filtroTexto = "";
    estado.filtroCategoria = "todas";
    var $pagina = $("[data-pagina-distribuicao]");
    $pagina.find("[data-filtro-distribuicao='texto']").val("");
    var $categoria = $pagina.find("[data-filtro-distribuicao='categoria']");
    if ($categoria.length) {
      preencherCategorias($categoria);
      $categoria.val("todas");
    }
    rolarListaTopo();
    renderizarLista();
    guardarContexto();
    $pagina.find("[data-filtro-distribuicao='texto']").trigger("focus");
  }

  function salvarScrollLista() {
    guardarContexto();
  }

  function abrirOcorrencia(id) {
    salvarScrollLista();
    var hash = util.hrefRota("distribuicao", id ? { id: id } : {});
    var podeSubstituirUrl = Boolean(
      (window.history && typeof window.history.replaceState === "function") ||
      (ZELA.contexto && typeof ZELA.contexto.substituirUrl === "function")
    );
    try {
      if (podeSubstituirUrl && ZELA.router && typeof ZELA.router.carregar === "function") {
        if (ZELA.contexto && typeof ZELA.contexto.substituirUrl === "function") {
          ZELA.contexto.substituirUrl(hash);
        } else {
          window.history.replaceState(null, "", hash);
        }
        ZELA.router.carregar("distribuicao", id ? { id: id } : {}, { rolar: false });
        return;
      }
    } catch (erro) {
      /* fallback por hash abaixo */
    }
    window.location.hash = hash;
  }

  function podeDistribuir() {
    return Boolean(ZELA.sessao && ZELA.sessao.temPermissao &&
      ZELA.sessao.temPermissao("DISTRIBUTE_OCCURRENCE"));
  }

  function mostrarSelectCarregando() {
    var $form = $("[data-form-escolher-entidade]");
    if (!$form.length) return;
    $form.find("select[name='responsibleEntityId']")
      .empty().append($("<option>").val("").text("A carregar entidades…")).prop("disabled", true);
    $form.find("button[type='submit']").prop("disabled", true);
    $("[data-ajuda-entidades]").text("A carregar entidades elegíveis…");
    $("[data-recusas-distribuicao]").prop("hidden", true).empty();
  }

  function limparSelectEntidades() {
    mostrarSelectCarregando();
    estado.elegiveisId = null;
    estado.elegiveisCarregando = false;
  }

  function renderizarRecusas(recusadas) {
    var $box = $("[data-recusas-distribuicao]");
    if (!$box.length) return;
    $box.empty();
    if (!recusadas.length) {
      $box.prop("hidden", true);
      return;
    }
    $box.append($("<strong>").text("Entidades que recusaram"));
    $.each(recusadas, function (_, entidade) {
      var partes = [];
      if (entidade.refusalReason) {
        partes.push(dominio.rotularMotivoRecusa(entidade.refusalReason));
      }
      if (entidade.refusalDetails) partes.push(entidade.refusalDetails);
      $box.append($("<div>").addClass("distribuicao-recusa")
        .append($("<strong>").text(entidade.name || ("Entidade " + entidade.id)))
        .append($("<span>").text(partes.join(" · ") || "Sem fundamentação registada.")));
    });
    $box.prop("hidden", false);
  }

  function mostrarEstadoElegiveis(opcoes, id) {
    var $container = $("[data-estado-elegiveis]");
    if (!$container.length) return;
    $container.empty();
    if (!opcoes) {
      $container.prop("hidden", true).removeAttr("data-estado");
      return;
    }
    var $estado;
    if (opcoes.tipo === "carregando") {
      $estado = ui.criarEstado($.extend({ compacto: true }, opcoes));
    } else if (opcoes.tipo === "erro") {
      var erro = opcoes.erro || {};
      var $erro = ui.criarEstado({
        tipo: "erro",
        compacto: true,
        titulo: erro.classificacao === "tempo" ?
          "O pedido demorou demasiado" : "Não foi possível carregar as entidades elegíveis",
        texto: erro.mensagem || "Tente novamente dentro de momentos.",
        acoes: [{
          rotulo: "Tentar novamente",
          atributos: { "data-recarregar-elegiveis": String(id || "") }
        }]
      }).attr("data-classificacao", erro.classificacao || "http");
      $estado = $erro;
    } else {
      $estado = ui.criarEstado($.extend({ compacto: true }, opcoes));
    }
    $container.attr("data-estado", opcoes.tipo || "vazio").prop("hidden", false).append($estado);
  }

  function preencherElegiveis(id, lista) {
    if (String(idDaPagina()) !== String(id)) return;
    var $form = $("[data-form-escolher-entidade]");
    if (!$form.length) return;
    var $select = $form.find("select[name='responsibleEntityId']");
    var $ajuda = $("[data-ajuda-entidades]");
    var $botao = $form.find("button[type='submit']");
    var entidades = $.isArray(lista) ? lista : [];
    $select.empty();
    if (!entidades.length) {
      $select.append($("<option>").val("").text("Sem entidades elegíveis")).prop("disabled", true);
      $botao.prop("disabled", true);
      $ajuda.text("Não existem entidades elegíveis para esta ocorrência.");
      renderizarRecusas([]);
      mostrarEstadoElegiveis({
        tipo: "vazio",
        titulo: "Sem entidades elegíveis",
        texto: "Não existem entidades elegíveis para esta ocorrência."
      }, id);
      return;
    }
    mostrarEstadoElegiveis(null, id);
    $select.append($("<option>").val("").text("Escolher entidade"));
    var disponiveis = 0;
    var recusadas = [];
    $.each(entidades, function (_, entidade) {
      var rotulo = entidade.name || ("Entidade " + entidade.id);
      if (entidade.refused) {
        var motivo = entidade.refusalReason ? dominio.rotularMotivoRecusa(entidade.refusalReason) : "";
        rotulo += " — recusou" + (motivo ? ": " + motivo : "");
        recusadas.push(entidade);
      } else {
        disponiveis += 1;
      }
      $select.append($("<option>")
        .val(entidade.id)
        .prop("disabled", Boolean(entidade.refused))
        .text(rotulo));
    });
    $select.prop("disabled", false);
    $botao.prop("disabled", disponiveis === 0);
    $ajuda.text(disponiveis
      ? disponiveis + (disponiveis === 1
        ? " entidade disponível." : " entidades disponíveis.")
      : "Todas as entidades elegíveis recusaram esta ocorrência.");
    renderizarRecusas(recusadas);
  }

  function mostrarErroElegiveis(id, erro) {
    if (String(idDaPagina()) !== String(id)) return;
    var $form = $("[data-form-escolher-entidade]");
    if ($form.length) {
      $form.find("select[name='responsibleEntityId']")
        .empty().append($("<option>").val("").text("Entidades indisponíveis")).prop("disabled", true);
      $form.find("button[type='submit']").prop("disabled", true);
    }
    $("[data-ajuda-entidades]").text(
      erro.mensagem || "Não foi possível carregar as entidades elegíveis."
    );
    renderizarRecusas([]);
    mostrarEstadoElegiveis({ tipo: "erro", erro: erro }, id);
  }

  function aplicarResultadoElegiveis(id, resultado) {
    if (String(idDaPagina()) !== String(id)) return;
    if (!resultado || resultado.situacao === "cancelado") return;
    estado.elegiveisCarregando = false;
    if (resultado.situacao === "falha") {
      mostrarErroElegiveis(id, resultado.erro || {});
      return;
    }
    if (resultado.situacao === "sucesso") {
      var entidades = $.isArray(resultado.dados) ? resultado.dados : [];
      preencherElegiveis(id, entidades);
    }
  }

  function carregarElegiveis(id, forcar) {
    if (!id) return;
    var dados = dadosOcorrencias();
    var cache = !forcar && dados && typeof dados.estadoElegiveis === "function" ?
      dados.estadoElegiveis(id) : null;
    if (cache) {
      estado.elegiveisId = id;
      estado.elegiveisCarregando = false;
      aplicarResultadoElegiveis(id, cache);
      return;
    }
    if (!dados || typeof dados.carregarElegiveis !== "function") {
      mostrarErroElegiveis(id, {
        classificacao: "programacao",
        mensagem: "Não foi possível carregar as entidades elegíveis."
      });
      return;
    }
    estado.elegiveisId = id;
    estado.elegiveisCarregando = true;
    mostrarSelectCarregando();
    mostrarEstadoElegiveis({
      tipo: "carregando",
      titulo: "A carregar entidades",
      texto: "Aguarde enquanto obtemos as entidades elegíveis."
    }, id);
    try {
      dados.carregarElegiveis(id, contextoActivoPara(id), Boolean(forcar))
        .always(function () {
          if (estado.elegiveisId === id) estado.elegiveisCarregando = false;
        });
    } catch (erro) {
      if (window.console && typeof window.console.error === "function") {
        window.console.error(erro);
      }
      estado.elegiveisCarregando = false;
      mostrarErroElegiveis(id, {
        classificacao: "programacao",
        mensagem: "Não foi possível carregar as entidades elegíveis."
      });
    }
  }

  function prepararAcoes(id) {
    var o = ocorrenciaActual();
    var $cartao = $("[data-cartao-distribuicao]");
    var $aviso = $("[data-aviso-distribuicao]");
    var $link = $("[data-campo='link-ficha']");
    if (!$cartao.length) return;
    $link.prop("hidden", !o);
    if (!o) {
      $cartao.prop("hidden", true);
      $aviso.prop("hidden", true);
      return;
    }
    if (!podeDistribuir()) {
      $cartao.prop("hidden", true);
      $aviso.removeClass("aviso--erro")
        .text("A sua conta não tem permissão para distribuir ocorrências.")
        .prop("hidden", false);
      return;
    }
    var pendente = o.estado === "reportada" && !o.responsibleEntityId && !o.entidade;
    if (!pendente) {
      $cartao.data("distribuicao-id", null).prop("hidden", true);
      $aviso.removeClass("aviso--erro")
        .text(o.entidade || o.responsibleEntityId
          ? "Esta ocorrência já tem entidade responsável."
          : "Esta ocorrência não está pendente de distribuição.")
        .prop("hidden", false);
      limparSelectEntidades();
      return;
    }
    $aviso.prop("hidden", true);
    $cartao.prop("hidden", false);
    if ($cartao.data("distribuicao-id") !== id) {
      $cartao.data("distribuicao-id", id);
      estado.elegiveisId = null;
      estado.elegiveisCarregando = false;
      limparSelectEntidades();
      carregarElegiveis(id, false);
    }
  }

  function prepararDistribuicaoPagina() {
    var $pagina = $("#app [data-pagina-distribuicao]");
    if (!$pagina.length) return;
    var textoGuardado = valorContexto("distribuicao-texto");
    var categoriaGuardada = valorContexto("distribuicao-categoria");
    estado.filtroTexto = textoGuardado !== null ? textoGuardado : "";
    estado.filtroCategoria = categoriaGuardada !== null ? categoriaGuardada : "todas";
    var $texto = $pagina.find("[data-filtro-distribuicao='texto']");
    var $categoria = $pagina.find("[data-filtro-distribuicao='categoria']");
    if ($texto.length) $texto.val(estado.filtroTexto || "");
    if ($categoria.length) {
      preencherCategorias($categoria);
      if (ZELA.categoriasApi && typeof ZELA.categoriasApi.garantir === "function" &&
          !(typeof ZELA.categoriasApi.lista === "function" && ZELA.categoriasApi.lista().length)) {
        try {
          ZELA.categoriasApi.garantir();
        } catch (erro) {
          if (window.console && typeof window.console.error === "function") {
            window.console.error(erro);
          }
        }
      }
    }
    renderizarLista();
    var id = idDaPagina();
    prepararAcoes(id);
    if (id && ocorrenciaActual()) carregarAtribuicoes(id);
  }

  function irParaProxima(idActual, posicao) {
    var filtradas = filtrar(listarPendentes());
    var proxima = null;
    if (filtradas.length) {
      var indice = posicao >= 0 ? posicao : 0;
      if (indice >= filtradas.length) indice = filtradas.length - 1;
      proxima = filtradas[indice] || null;
    } else {
      var todas = listarPendentes();
      if (todas.length && (estado.filtroTexto || estado.filtroCategoria !== "todas")) {
        estado.filtroTexto = "";
        estado.filtroCategoria = "todas";
        var $texto = $("[data-filtro-distribuicao='texto']");
        var $categoria = $("[data-filtro-distribuicao='categoria']");
        if ($texto.length) $texto.val("");
        if ($categoria.length) $categoria.val("todas");
        rolarListaTopo();
        proxima = todas[0];
      }
    }
    if (!proxima && idActual) {
      /* manter a mesma ocorrência quando ainda não foi possível avançar */
      var aindaPendente = $.grep(listarPendentes(), function (o) {
        return String(o.id) === String(idActual);
      })[0];
      if (aindaPendente) proxima = aindaPendente;
    }
    abrirOcorrencia(proxima ? proxima.id : null);
  }

  function posicaoNaLista(id) {
    var indice = $.inArray(String(id), $.map(estado.idsFiltrados, function (item) {
      return String(item);
    }));
    if (indice !== -1) return indice;
    return 0;
  }

  function invalidarAfectados(id) {
    if (ZELA.dadosOcorrencias && typeof ZELA.dadosOcorrencias.invalidarDadosAfectados === "function") {
      ZELA.dadosOcorrencias.invalidarDadosAfectados(id);
    }
  }

  $(document).on("input", "[data-filtro-distribuicao='texto']", function () {
    estado.filtroTexto = $(this).val() || "";
    rolarListaTopo();
    renderizarLista();
    guardarContexto();
  });

  $(document).on("change", "[data-filtro-distribuicao='categoria']", function () {
    estado.filtroCategoria = $(this).val() || "todas";
    rolarListaTopo();
    renderizarLista();
    guardarContexto();
  });

  $(document).on("click", '[data-limpar-filtros="distribuicao"]', function (evento) {
    evento.preventDefault();
    limparFiltrosDistribuicao();
  });

  $(document).on("click", "[data-distribuicao-item]", function () {
    var id = $(this).attr("data-distribuicao-item");
    if (!id || id === idDaPagina()) return;
    abrirOcorrencia(id);
  });

  $(document).on("click", "[data-recarregar-elegiveis]", function (evento) {
    evento.preventDefault();
    var id = $(this).attr("data-recarregar-elegiveis") || idDaPagina();
    if (id) carregarElegiveis(id, true);
  });

  $(document).on("click", "[data-recarregar-atribuicoes]", function (evento) {
    evento.preventDefault();
    var id = $(this).attr("data-recarregar-atribuicoes") || idDaPagina();
    if (id) carregarAtribuicoes(id, true);
  });

  $(document).on("zela:atribuicoes", function (_, id, resultado) {
    if (!id || String(id) !== String(idDaPagina())) return;
    if (!resultado || resultado.situacao === "cancelado") return;
    aplicarResultadoAtribuicoes(id, resultado);
  });

  $(document).on("zela:elegiveis", function (_, id, resultado) {
    if (!id || String(id) !== String(idDaPagina())) return;
    if (!resultado || resultado.situacao === "cancelado") return;
    estado.elegiveisId = id;
    estado.elegiveisCarregando = false;
    aplicarResultadoElegiveis(id, resultado);
  });

  $(document).on("zela:categorias", function () {
    var $categoria = $("[data-pagina-distribuicao] [data-filtro-distribuicao='categoria']");
    if (!$categoria.length) return;
    preencherCategorias($categoria);
    renderizarLista();
  });

  $(document).on("submit", "[data-form-escolher-entidade]", function (evento) {
    evento.preventDefault();
    var id = idDaPagina();
    if (!id) return;
    var $form = $(this);
    var entidadeId = $form.find("select[name='responsibleEntityId']").val();
    if (!entidadeId) {
      ui.toast("Escolha a entidade responsável.", "erro");
      return;
    }
    if (!window.ZelaAPI || typeof window.ZelaAPI.selecionarEntidade !== "function") {
      ui.toast("Não foi possível atribuir a entidade.", "erro");
      return;
    }
    var posicao = posicaoNaLista(id);
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    window.ZelaAPI.selecionarEntidade(id, Number(entidadeId))
      .done(function (resposta) {
        if (resposta) ZELA.dadosOcorrencias.guardar(resposta, { publico: false });
        invalidarAfectados(id);
        ui.toast("Ocorrência atribuída à entidade seleccionada.");
        irParaProxima(id, posicao);
      })
      .fail(function (xhr) {
        ui.toast(window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) :
          "Não foi possível atribuir a entidade.", "erro");
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-acao-redistribuir]", function (evento) {
    evento.preventDefault();
    var id = idDaPagina();
    if (!id) return;
    if (!window.ZelaAPI || typeof window.ZelaAPI.redistribuir !== "function") {
      ui.toast("Não foi possível redistribuir a ocorrência.", "erro");
      return;
    }
    var $botao = $(this);
    var posicao = posicaoNaLista(id);
    $botao.prop("disabled", true);
    window.ZelaAPI.redistribuir(id)
      .done(function (resposta) {
        if (resposta) ZELA.dadosOcorrencias.guardar(resposta, { publico: false });
        invalidarAfectados(id);
        if (resposta && resposta.responsibleEntityId != null) {
          ui.toast("Distribuição automática executada.");
          irParaProxima(id, posicao);
          return;
        }
        ui.toast("A distribuição automática não atribuiu entidade.");
        salvarScrollLista();
        if (ZELA.router && typeof ZELA.router.carregar === "function") {
          ZELA.router.carregar("distribuicao", { id: id }, { rolar: false });
        } else {
          window.location.hash = util.hrefRota("distribuicao", { id: id });
        }
      })
      .fail(function (xhr) {
        ui.toast(window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) :
          "Não foi possível redistribuir a ocorrência.", "erro");
        $botao.prop("disabled", false);
      });
  });

  ZELA.distribuicao = {
    preparar: prepararDistribuicaoPagina
  };
})(window, jQuery);
