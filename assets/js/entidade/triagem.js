/* Zela Urbana · triagem e encaminhamento
   Distribuição por entidade, triagem de equipa, redistribuição e leitura
   das atribuições reais da ocorrência seleccionada. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var ui = ZELA.ui;
  var MOTIVOS_RECUSA = {
    INSUFFICIENT_HUMAN_RESOURCES: "Recursos humanos insuficientes",
    LACK_EQUIPMENT: "Falta de equipamento",
    TECHNICAL_LIMITATION: "Limitação técnica",
    INCOMPATIBLE_COMPETENCIES: "Competências incompatíveis",
    TERRITORIAL_IMPOSSIBILITY: "Impossibilidade territorial",
    OTHER: "Outro motivo"
  };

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
    var $alvo = $("[data-triagem-atribuicoes]");
    if (!$alvo.length) return;
    listarHtml($alvo, lista, "Sem atribuições registadas.", function ($linha, item) {
      var estado = String(item.status || "").toUpperCase();
      var rotulo = {
        PENDING: "Pendente",
        ACCEPTED: "Aceite",
        REFUSED: "Recusada",
        CANCELLED: "Cancelada"
      }[estado] || estado;
      $linha.append($("<dt>").text(
        (item.responsibleEntityName || "Entidade") + " · " + rotulo
      ));
      var partes = [];
      if (item.assignedByName) partes.push("Atribuída por " + item.assignedByName);
      if (item.assignedAt) partes.push(ZELA.util.formatarDataOcorrencia(item.assignedAt, true));
      if (item.respondedByName) partes.push("Respondida por " + item.respondedByName);
      if (item.refusalReason) {
        partes.push("Motivo: " + (MOTIVOS_RECUSA[item.refusalReason] || item.refusalReason));
      }
      if (item.refusalDetails) partes.push(item.refusalDetails);
      $linha.append($("<dd>").text(partes.join(" · ") || "—"));
    });
  }

  function renderizarAtribuicoesEquipa(lista) {
    var $alvo = $("[data-triagem-atribuicoes-equipa]");
    if (!$alvo.length) return;
    listarHtml($alvo, lista, "Sem equipas atribuídas.", function ($linha, item) {
      $linha.append($("<dt>").text(item.teamName || "Equipa"));
      var partes = [];
      if (item.derivationName) partes.push(item.derivationName);
      if (item.assignedByName) partes.push("por " + item.assignedByName);
      if (item.assignedAt) partes.push(ZELA.util.formatarDataOcorrencia(item.assignedAt, true));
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
    if (typeof window.ZelaAPI.atribuicoesEquipa === "function") {
      window.ZelaAPI.atribuicoesEquipa(id)
        .done(function (lista) {
          if (idDaPagina() !== id) return;
          renderizarAtribuicoesEquipa(lista || []);
        })
        .fail(function () { renderizarAtribuicoesEquipa([]); });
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

  function prepararEquipa(id) {
    var $cartao = $("[data-cartao-equipa]");
    if (!$cartao.length) return;
    var permite = ZELA.sessao && ZELA.sessao.temPermissao &&
      ZELA.sessao.temPermissao("TRIAGE_OCCURRENCE");
    $cartao.prop("hidden", !permite);
    if (!permite) return;

    var user = ZELA.sessao.utilizador() || {};
    var $form = $cartao.find("[data-form-escolher-equipa]");
    var $select = $form.find("select[name='teamId']");
    var $ajuda = $cartao.find("[data-ajuda-equipas]");
    if (!user.derivationId) {
      $select.empty().append($("<option>").val("").text("Sem derivação atribuída")).prop("disabled", true);
      $ajuda.text("A conta não pertence a nenhuma derivação.");
      return;
    }
    var ocorrencia = (ZELA.ocorrencias || {})[id];
    if (ocorrencia && ocorrencia.derivationId && ocorrencia.derivationId !== user.derivationId) {
      $select.empty().append($("<option>").val("").text("Outra derivação")).prop("disabled", true);
      $ajuda.text("A ocorrência está atribuída a outra derivação.");
      return;
    }
    $select.empty().append($("<option>").val("").text("A carregar equipas…")).prop("disabled", true);
    $ajuda.text("A carregar equipas da derivação…");
    if (!window.ZelaAPI || typeof window.ZelaAPI.equipasDerivacao !== "function") return;
    window.ZelaAPI.equipasDerivacao(user.derivationId)
      .done(function (lista) {
        if (idDaPagina() !== id) return;
        lista = $.isArray(lista) ? lista : [];
        $select.empty();
        if (!lista.length) {
          $select.append($("<option>").val("").text("Sem equipas na derivação"));
          $select.prop("disabled", true);
          $ajuda.text("A derivação ainda não tem equipas registadas.");
          return;
        }
        $select.append($("<option>").val("").text("Escolher equipa"));
        $.each(lista, function (_, equipa) {
          var rotulo = equipa.name || ("Equipa " + equipa.id);
          if (equipa.leaderName) rotulo += " · " + equipa.leaderName;
          $select.append($("<option>").val(equipa.id).text(rotulo));
        });
        $select.prop("disabled", false);
        $ajuda.text(lista.length + (lista.length === 1 ? " equipa disponível." : " equipas disponíveis."));
      })
      .fail(function (xhr) {
        if (idDaPagina() !== id) return;
        $select.empty().append($("<option>").val("").text("Equipas indisponíveis")).prop("disabled", true);
        $ajuda.text(window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) :
          "Não foi possível carregar as equipas.");
      });
  }

  function prepararTriagem() {
    var $pagina = $("#app [data-pagina-triagem]");
    if (!$pagina.length) return;
    var id = idDaPagina();
    if (!id) return;
    if ($pagina.attr("data-carregado-id") === id) return;
    $pagina.attr("data-carregado-id", id);
    carregarAtribuicoes(id);
    prepararDistribuicao(id);
    prepararEquipa(id);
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
        ui.toast("Redistribuição automática executada.");
        recarregar();
      })
      .fail(function (xhr) {
        ui.toast(window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) :
          "Não foi possível redistribuir a ocorrência.", "erro");
      })
      .always(function () { $botao.prop("disabled", false); });
  });

  $(document).on("submit", "[data-form-escolher-equipa]", function (evento) {
    evento.preventDefault();
    var id = idDaPagina();
    var $form = $(this);
    var equipaId = $form.find("select[name='teamId']").val();
    if (!equipaId) {
      ui.toast("Escolha a equipa responsável.", "erro");
      return;
    }
    if (!window.ZelaAPI || typeof window.ZelaAPI.selecionarEquipa !== "function") {
      ui.toast("Não foi possível atribuir a equipa.", "erro");
      return;
    }
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    window.ZelaAPI.selecionarEquipa(id, Number(equipaId))
      .done(function (resposta) {
        if (resposta) ZELA.dadosOcorrencias.guardar(resposta);
        ui.toast("Equipa atribuída à ocorrência.");
        recarregar();
      })
      .fail(function (xhr) {
        ui.toast(window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) :
          "Não foi possível atribuir a equipa.", "erro");
      })
      .always(function () { $botao.prop("disabled", false); });
  });

  ZELA.triagem = {
    preparar: prepararTriagem
  };
})(window, jQuery);
