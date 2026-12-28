/* Zela Urbana · distribuição e encaminhamento
   Distribuição administrativa por entidade responsável, redistribuição
   automática e leitura das atribuições reais da ocorrência seleccionada. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var dominio = ZELA.dominio;
  var ui = ZELA.ui;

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
      if (item.assignedAt) partes.push(ZELA.util.formatarDataOcorrencia(item.assignedAt, true));
      if (item.respondedByName) partes.push("Respondida por " + item.respondedByName);
      if (item.refusalReason) {
        partes.push("Motivo: " + dominio.rotularMotivoRecusa(item.refusalReason));
      }
      if (item.refusalDetails) partes.push(item.refusalDetails);
      $linha.append($("<dd>").text(partes.join(" · ") || "—"));
    });
  }

  function carregarAtribuicoes(id) {
    if (!window.ZelaAPI) return;
    if (typeof window.ZelaAPI.atribuicoes === "function") {
      window.ZelaAPI.atribuicoes(id)
        .done(function (lista) {
          if (idDaPagina() !== id) return;
          renderizarAtribuicoes(lista || []);
        })
        .fail(function () { renderizarAtribuicoes([]); });
    }
  }

  function idDaPagina() {
    var $detalhe = $("#app [data-detalhe]");
    return $detalhe.length ? ($detalhe.attr("data-detalhe-id") || "") : "";
  }

  function prepararDistribuicao(id) {
    var $cartao = $("[data-cartao-distribuicao]");
    if (!$cartao.length) return;
    var permite = ZELA.sessao && ZELA.sessao.temPermissao &&
      ZELA.sessao.temPermissao("DISTRIBUTE_OCCURRENCE");
    $cartao.prop("hidden", !permite);
    if (!permite) return;

    var $form = $cartao.find("[data-form-escolher-entidade]");
    var $select = $form.find("select[name='responsibleEntityId']");
    var $ajuda = $cartao.find("[data-ajuda-entidades]");
    var $redistribuir = $cartao.find("[data-acao-redistribuir]");
    $select.empty().append($("<option>").val("").text("A carregar entidades…")).prop("disabled", true);
    $ajuda.text("A carregar entidades elegíveis…");
    if (!window.ZelaAPI || typeof window.ZelaAPI.entidadesElegiveis !== "function") return;

    window.ZelaAPI.entidadesElegiveis(id)
      .done(function (lista) {
        if (idDaPagina() !== id) return;
        lista = $.isArray(lista) ? lista : [];
        $select.empty();
        if (!lista.length) {
          $select.append($("<option>").val("").text("Sem entidades elegíveis"));
          $select.prop("disabled", true);
          $ajuda.text("Não existem entidades elegíveis para esta ocorrência.");
          return;
        }
        $select.append($("<option>").val("").text("Escolher entidade"));
        $.each(lista, function (_, entidade) {
          var rotulo = entidade.name || ("Entidade " + entidade.id);
          if (entidade.refused) rotulo += " (recusou)";
          $select.append($("<option>")
            .val(entidade.id)
            .prop("disabled", Boolean(entidade.refused))
            .text(rotulo));
        });
        $select.prop("disabled", false);
        var disponiveis = $.grep(lista, function (e) { return !e.refused; }).length;
        $ajuda.text(disponiveis + (disponiveis === 1 ?
          " entidade disponível." : " entidades disponíveis.") +
          (lista.length > disponiveis ? " Entidades que recusaram aparecem assinaladas." : ""));
      })
      .fail(function (xhr) {
        if (idDaPagina() !== id) return;
        $select.empty().append($("<option>").val("").text("Entidades indisponíveis")).prop("disabled", true);
        $ajuda.text(window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) :
          "Não foi possível carregar as entidades elegíveis.");
      });

    $redistribuir.prop("hidden", !permite);
  }

  function prepararDistribuicaoPagina() {
    var $pagina = $("#app [data-pagina-distribuicao]");
    if (!$pagina.length) return;
    var id = idDaPagina();
    if (!id) return;
    if ($pagina.attr("data-carregado-id") === id) return;
    $pagina.attr("data-carregado-id", id);
    carregarAtribuicoes(id);
    prepararDistribuicao(id);
  }

  function recarregar() {
    if (ZELA.router && typeof ZELA.router.recarregar === "function") {
      ZELA.router.recarregar();
    }
  }

  $(document).on("submit", "[data-form-escolher-entidade]", function (evento) {
    evento.preventDefault();
    var id = idDaPagina();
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
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    window.ZelaAPI.selecionarEntidade(id, Number(entidadeId))
      .done(function (resposta) {
        if (resposta) ZELA.dadosOcorrencias.guardar(resposta);
        ui.toast("Ocorrência atribuída à entidade seleccionada.");
        recarregar();
      })
      .fail(function (xhr) {
        ui.toast(window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) :
          "Não foi possível atribuir a entidade.", "erro");
      })
      .always(function () { $botao.prop("disabled", false); });
  });

  $(document).on("click", "[data-acao-redistribuir]", function (evento) {
    evento.preventDefault();
    var id = idDaPagina();
    if (!window.ZelaAPI || typeof window.ZelaAPI.redistribuir !== "function") {
      ui.toast("Não foi possível redistribuir a ocorrência.", "erro");
      return;
    }
    var $botao = $(this);
    $botao.prop("disabled", true);
    window.ZelaAPI.redistribuir(id)
      .done(function (resposta) {
        if (resposta) ZELA.dadosOcorrencias.guardar(resposta);
        ui.toast("Distribuição automática executada.");
        recarregar();
      })
      .fail(function (xhr) {
        ui.toast(window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) :
          "Não foi possível redistribuir a ocorrência.", "erro");
      })
      .always(function () { $botao.prop("disabled", false); });
  });

  ZELA.distribuicao = {
    preparar: prepararDistribuicaoPagina
  };
})(window, jQuery);
