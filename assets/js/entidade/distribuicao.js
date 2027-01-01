/* Zela Urbana · mesa de distribuição
   Lista de ocorrências pendentes, ficha da ocorrência actual, atribuição
   com avanço para a próxima e redistribuição automática. */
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

  function carregarAtribuicoes(id) {
    if (!id || !window.ZelaAPI || typeof window.ZelaAPI.atribuicoes !== "function") return;
    window.ZelaAPI.atribuicoes(id)
      .done(function (lista) {
        if (idDaPagina() !== id) return;
        renderizarAtribuicoes(lista || []);
      })
      .fail(function () {
        if (idDaPagina() !== id) return;
        renderizarAtribuicoes([]);
      });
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
    return ZELA.ocorrenciasTodas || ZELA.ocorrencias || {};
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
    if (lista && lista.length) {
      $.each(lista, function (_, categoria) {
        $select.append($("<option>")
          .val(util.chaveCategoria(categoria))
          .text(categoria.name || ("Categoria " + categoria.id)));
      });
    } else {
      $.each(ZELA.categorias || {}, function (chave, categoria) {
        $select.append($("<option>").val(chave).text(categoria.nome || chave));
      });
    }
    var existe = $select.find("option").filter(function () {
      return $(this).val() === String(actual);
    }).length;
    estado.filtroCategoria = existe ? actual : "todas";
    $select.val(estado.filtroCategoria);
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
    var idActual = idDaPagina();
    var todas = listarPendentes();
    var filtradas = filtrar(todas);
    estado.idsFiltrados = $.map(filtradas, function (o) { return o.id; });
    $("[data-contagem-distribuicao]").text(
      filtradas.length + (filtradas.length === 1 ? " pendente" : " pendentes")
    );
    $lista.empty();
    if (!filtradas.length) {
      $lista.append($("<p>").addClass("texto-suave texto-pequeno").text(
        todas.length
          ? "Sem ocorrências pendentes com estes filtros."
          : "Sem ocorrências pendentes de distribuição."
      ));
      return;
    }
    $.each(filtradas, function (_, o) {
      $lista.append(criarItemLista(o, idActual));
    });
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

  function limparSelectEntidades() {
    var $form = $("[data-form-escolher-entidade]");
    if (!$form.length) return;
    $form.find("select[name='responsibleEntityId']")
      .empty().append($("<option>").val("").text("A carregar entidades…")).prop("disabled", true);
    $form.find("button[type='submit']").prop("disabled", true);
    $("[data-ajuda-entidades]").text("A carregar entidades elegíveis…");
    $("[data-recusas-distribuicao]").prop("hidden", true).empty();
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

  function preencherElegiveis(id, lista) {
    if (idDaPagina() !== id) return;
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
      return;
    }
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

  function carregarElegiveis(id) {
    if (estado.elegiveisId === id || estado.elegiveisCarregando) return;
    if (!window.ZelaAPI || typeof window.ZelaAPI.entidadesElegiveis !== "function") {
      preencherElegiveis(id, []);
      return;
    }
    estado.elegiveisId = id;
    estado.elegiveisCarregando = true;
    var $form = $("[data-form-escolher-entidade]");
    $form.find("select[name='responsibleEntityId']")
      .empty().append($("<option>").val("").text("A carregar entidades…")).prop("disabled", true);
    $form.find("button[type='submit']").prop("disabled", true);
    $("[data-ajuda-entidades]").text("A carregar entidades elegíveis…");
    window.ZelaAPI.entidadesElegiveis(id)
      .done(function (lista) {
        if (estado.elegiveisId !== id) return;
        preencherElegiveis(id, lista || []);
      })
      .fail(function (xhr) {
        if (estado.elegiveisId !== id) return;
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível carregar as entidades elegíveis.";
        $form.find("select[name='responsibleEntityId']")
          .empty().append($("<option>").val("").text("Entidades indisponíveis")).prop("disabled", true);
        $form.find("button[type='submit']").prop("disabled", true);
        $("[data-ajuda-entidades]").text(mensagem);
        renderizarRecusas([]);
      })
      .always(function () {
        if (estado.elegiveisId === id) estado.elegiveisCarregando = false;
      });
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
      carregarElegiveis(id);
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
    if ($categoria.length) preencherCategorias($categoria);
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

  $(document).on("click", "[data-distribuicao-item]", function () {
    var id = $(this).attr("data-distribuicao-item");
    if (!id || id === idDaPagina()) return;
    abrirOcorrencia(id);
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
