/* Zela Urbana · triagem e encaminhamento
   Preparação dos selectores de entidade/derivação e submissão do formulário
   de triagem da área operacional da entidade. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var ui = ZELA.ui;
  var entidadesTriagemCache = null;

  function preencherSelectEntidadesTriagem($select, $ajuda, entidades) {
    $select.empty().append($("<option>").val("").text(entidades.length ? "Escolher entidade" : "Sem entidades registadas"));
    $.each(entidades, function (_, entidade) {
      $("<option>")
        .val(entidade.id)
        .text(entidade.name || ("Entidade " + entidade.id))
        .appendTo($select);
    });
    $select.prop("disabled", !entidades.length);
    $ajuda.text(entidades.length ?
      entidades.length + (entidades.length === 1 ? " entidade disponível." : " entidades disponíveis.") :
      "Ainda não existem entidades responsáveis registadas.");
  }

  function prepararTriagem() {
    var $form = $("#app [data-form-triagem]");
    if (!$form.length) return;

    var $indisponivel = $form.find("[data-triagem-indisponivel]");
    var $submeter = $form.find('button[type="submit"]');
    var disponivel = !(typeof window.ZelaAPI === "undefined" ||
      typeof window.ZelaAPI.encaminharOcorrencia !== "function");
    $indisponivel.prop("hidden", disponivel);
    $submeter.prop("disabled", !disponivel)
      .attr("aria-disabled", String(!disponivel));
    if (!disponivel) {
      $submeter.attr("title", "O encaminhamento ainda não está disponível neste serviço.");
    } else {
      $submeter.removeAttr("title");
    }

    var $selectEntidade = $form.find("[data-select-entidade-triagem]");
    var $ajudaEntidade = $form.find("[data-ajuda-entidade-triagem]");
    var $selectDerivacao = $form.find("[data-select-derivacao-triagem]");
    var $ajudaDerivacao = $form.find("[data-ajuda-derivacao-triagem]");

    $selectDerivacao.empty()
      .append($("<option>").val("").text("Sem derivações disponíveis"))
      .prop("disabled", true);
    $ajudaDerivacao.text("A API ainda não disponibiliza derivações. A lista aparecerá aqui quando estiver configurada.");

    if (!window.ZelaAPI || typeof window.ZelaAPI.entidadesResponsaveis !== "function") {
      $selectEntidade.empty().append($("<option>").val("").text("Entidades indisponíveis"));
      $ajudaEntidade.text("Não foi possível consultar as entidades responsáveis neste serviço.");
      return;
    }

    if (entidadesTriagemCache) {
      preencherSelectEntidadesTriagem($selectEntidade, $ajudaEntidade, entidadesTriagemCache);
      return;
    }

    $selectEntidade.empty().append($("<option>").val("").text("A carregar entidades…")).prop("disabled", true);
    $ajudaEntidade.text("A carregar entidades responsáveis…");
    window.ZelaAPI.entidadesResponsaveis()
      .done(function (dados) {
        entidadesTriagemCache = $.isArray(dados) ? dados : [];
        if (!$selectEntidade.closest("body").length) return;
        preencherSelectEntidadesTriagem($selectEntidade, $ajudaEntidade, entidadesTriagemCache);
      })
      .fail(function (xhr) {
        if (!$selectEntidade.closest("body").length) return;
        $selectEntidade.empty().append($("<option>").val("").text("Entidades indisponíveis")).prop("disabled", true);
        var status = xhr && xhr.status;
        if (status === 403) {
          $ajudaEntidade.text("A lista de entidades está restrita a administradores neste serviço.");
        } else {
          $ajudaEntidade.text("Não foi possível carregar as entidades responsáveis. Tente novamente.");
        }
      });
  }

  ZELA.triagem = {
    preparar: prepararTriagem
  };

  $(document).on("submit", "[data-form-triagem]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $detalhe = $form.closest("[data-detalhe]");
    var id = $detalhe.attr("data-detalhe-id") || "";
    if (!id) {
      ui.toast("Seleccione uma ocorrência para encaminhar.", "erro");
      return;
    }
    if (!window.ZelaAPI || typeof window.ZelaAPI.encaminharOcorrencia !== "function") {
      $form.find("[data-triagem-indisponivel]").prop("hidden", false);
      ui.toast("O encaminhamento ainda não está disponível no serviço.", "erro");
      return;
    }

    var entidade = $form.find("[name='entidade']").val();
    var derivacao = $form.find("[name='derivacao']").val();
    var $campoEntidade = $form.find("[name='entidade']").closest(".campo");
    var $campoDerivacao = $form.find("[name='derivacao']").closest(".campo");
    $campoEntidade.removeClass("campo--erro");
    $campoDerivacao.removeClass("campo--erro");
    if (!entidade) {
      $campoEntidade.addClass("campo--erro");
      ui.toast("Escolha a entidade responsável.", "erro");
      return;
    }
    if (!derivacao) {
      $campoDerivacao.addClass("campo--erro");
      ui.toast("Escolha a derivação responsável.", "erro");
      return;
    }

    var $botao = $form.find('button[type="submit"]');
    $botao.prop("disabled", true).attr("aria-busy", "true");
    window.ZelaAPI.encaminharOcorrencia(id, {
      responsibleEntityId: Number(entidade),
      derivationId: derivacao,
      priority: $form.find("[name='prioridade']").val(),
      deadlineDays: Number($form.find("[name='prazo']").val()),
      note: $.trim($form.find("[name='nota_triagem']").val())
    })
      .done(function (resposta) {
        if (resposta) ZELA.dadosOcorrencias.guardar(resposta);
        ui.toast("Ocorrência encaminhada para a entidade responsável.");
        window.location.hash = "#/fila";
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível encaminhar a ocorrência.";
        ui.toast(mensagem, "erro");
      })
      .always(function () {
        $botao.prop("disabled", false).removeAttr("aria-busy");
      });
  });
})(window, jQuery);
