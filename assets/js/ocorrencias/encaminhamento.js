/* Zela Urbana · reencaminhamento institucional
   Permite reencaminhar uma ocorrência para outra derivação da mesma entidade
   ou para outra entidade elegível, com motivo e descrição. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var ui = ZELA.ui;

  function idDaOcorrenciaActual() {
    var $detalhe = $("#app [data-detalhe]");
    return $detalhe.length ? ($detalhe.attr("data-detalhe-id") || "") : "";
  }

  function ocorrenciaActual() {
    var id = idDaOcorrenciaActual();
    return id ? (ZELA.ocorrencias || {})[id] || null : null;
  }

  function podeReencaminhar(o) {
    if (!o) return false;
    if (ZELA.sessao && ZELA.sessao.temPermissao &&
        ZELA.sessao.temPermissao("MANAGE_OCCURRENCES")) return true;
    if (!ZELA.sessao || !ZELA.sessao.temAlgumaPermissao) return false;
    if (!ZELA.sessao.temAlgumaPermissao(["MANAGE_OCCURRENCES", "FORWARD_OCCURRENCE"])) return false;
    var user = ZELA.sessao.utilizador() || {};
    if (user.derivationId && o.derivationId != null) {
      return Number(user.derivationId) === Number(o.derivationId);
    }
    return Boolean(user.responsibleId);
  }

  function podeReencaminharOcorrencia(o) {
    return podeReencaminhar(o);
  }

  function aplicarTipo($form) {
    var tipo = $form.find("[name='tipoDestino']").val();
    $form.find("[data-campo-destino-derivacao]").prop("hidden", tipo !== "derivacao");
    $form.find("[data-campo-destino-entidade]").prop("hidden", tipo !== "entidade");
  }

  function limparErro($form) {
    $form.closest("dialog").find("[data-erro-reencaminhamento]").prop("hidden", true).text("");
  }

  function mostrarErro($form, mensagem) {
    $form.closest("dialog").find("[data-erro-reencaminhamento]").prop("hidden", false).text(mensagem);
  }

  function carregarDerivacoesMesmaEntidade($form, o) {
    var $select = $form.find("[name='derivacaoDestino']");
    $select.empty().append($("<option>").val("").text("A carregar derivações…")).prop("disabled", true);
    if (!o.responsibleEntityId || !window.ZelaAPI || typeof window.ZelaAPI.derivacoesEntidade !== "function") {
      $select.empty().append($("<option>").val("").text("Sem outras derivações"));
      return $.Deferred().resolve(false).promise();
    }
    var $pronto = $.Deferred();
    window.ZelaAPI.derivacoesEntidade(o.responsibleEntityId)
      .done(function (lista) {
        var opcoes = $.grep($.isArray(lista) ? lista : [], function (derivacao) {
          return Number(derivacao.id) !== Number(o.derivationId);
        });
        $select.empty();
        if (!opcoes.length) {
          $select.append($("<option>").val("").text("Sem outras derivações nesta entidade"));
          $select.prop("disabled", true);
          $pronto.resolve(false);
          return;
        }
        $select.append($("<option>").val("").text("Escolher derivação"));
        $.each(opcoes, function (_, derivacao) {
          $select.append($("<option>").val(derivacao.id).text(derivacao.name || ("Derivação #" + derivacao.id)));
        });
        $select.prop("disabled", false);
        $pronto.resolve(true);
      })
      .fail(function () {
        $select.empty().append($("<option>").val("").text("Derivações indisponíveis"));
        $select.prop("disabled", true);
        $pronto.resolve(false);
      });
    return $pronto.promise();
  }

  function carregarEntidadesElegiveis($form, o) {
    var $select = $form.find("[name='entidadeDestino']");
    $select.empty().append($("<option>").val("").text("A carregar entidades…")).prop("disabled", true);
    if (!window.ZelaAPI || typeof window.ZelaAPI.entidadesElegiveis !== "function") {
      $select.empty().append($("<option>").val("").text("Entidades indisponíveis"));
      return $.Deferred().resolve(false).promise();
    }
    var $pronto = $.Deferred();
    window.ZelaAPI.entidadesElegiveis(o.id)
      .done(function (lista) {
        var opcoes = $.grep($.isArray(lista) ? lista : [], function (entidade) {
          return Number(entidade.id) !== Number(o.responsibleEntityId);
        });
        $select.empty();
        if (!opcoes.length) {
          $select.append($("<option>").val("").text("Sem outras entidades elegíveis"));
          $select.prop("disabled", true);
          $pronto.resolve(false);
          return;
        }
        $select.append($("<option>").val("").text("Escolher entidade"));
        $.each(opcoes, function (_, entidade) {
          var rotulo = entidade.name || ("Entidade #" + entidade.id);
          if (entidade.refused) rotulo += " (recusou)";
          $select.append(
            $("<option>").val(entidade.id)
              .prop("disabled", Boolean(entidade.refused))
              .text(rotulo)
          );
        });
        $select.prop("disabled", false);
        $pronto.resolve(true);
      })
      .fail(function () {
        $select.empty().append($("<option>").val("").text("Entidades indisponíveis"));
        $select.prop("disabled", true);
        $pronto.resolve(false);
      });
    return $pronto.promise();
  }

  function carregarDerivacoesEntidadeDestino($form, entidadeId) {
    var $select = $form.find("[name='derivacaoEntidadeDestino']");
    $select.empty().append($("<option>").val("").text("Automática (derivação elegível)"));
    if (!entidadeId || !window.ZelaAPI || typeof window.ZelaAPI.derivacoesEntidade !== "function") {
      return;
    }
    $select.prop("disabled", true);
    window.ZelaAPI.derivacoesEntidade(entidadeId)
      .done(function (lista) {
        if (String($form.find("[name='entidadeDestino']").val()) !== String(entidadeId)) return;
        $select.empty().append($("<option>").val("").text("Automática (derivação elegível)"));
        $.each($.isArray(lista) ? lista : [], function (_, derivacao) {
          $select.append(
            $("<option>").val(derivacao.id).text(derivacao.name || ("Derivação #" + derivacao.id))
          );
        });
        $select.prop("disabled", false);
      })
      .fail(function () {
        $select.prop("disabled", false);
      });
  }

  function abrirDialogo(o) {
    var $dialogo = $("#dialogo-reencaminhar");
    if (!$dialogo.length) return;
    var $form = $dialogo.find("[data-form-reencaminhar]");
    $form[0].reset();
    limparErro($form);
    $dialogo.find("[data-reencaminhar-protocolo]").text(o.id || "—");
    $dialogo.find("[data-reencaminhar-actual]").text(
      [o.entidade, o.derivacao].filter(Boolean).join(" · ") || "—"
    );
    $form.find("[data-campo-destino-derivacao]").prop("hidden", false);
    $form.find("[data-campo-destino-entidade]").prop("hidden", true);
    carregarDerivacoesEntidadeDestino($form, "");

    $.when(
      carregarDerivacoesMesmaEntidade($form, o),
      carregarEntidadesElegiveis($form, o)
    ).done(function (temDerivacoes, temEntidades) {
      var $tipo = $form.find("[name='tipoDestino']");
      $tipo.find("option[value='derivacao']").prop("disabled", !temDerivacoes);
      $tipo.find("option[value='entidade']").prop("disabled", !temEntidades);
      if (!temDerivacoes && temEntidades) $tipo.val("entidade");
      else if (temDerivacoes && !temEntidades) $tipo.val("derivacao");
      else $tipo.val(temDerivacoes ? "derivacao" : "entidade");
      aplicarTipo($form);
      if (!temDerivacoes && !temEntidades) {
        mostrarErro($form, "Não existem destinos elegíveis para reencaminhar esta ocorrência.");
      }
    });

    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  $(document).on("click", "[data-acao-reencaminhar]", function () {
    var o = ocorrenciaActual();
    if (!o) return;
    if (!podeReencaminhar(o)) {
      ui.toast("Não tem permissão para reencaminhar esta ocorrência.", "erro");
      return;
    }
    abrirDialogo(o);
  });

  $(document).on("change", "#dialogo-reencaminhar [name='tipoDestino']", function () {
    aplicarTipo($(this).closest("form"));
  });

  $(document).on("change", "#dialogo-reencaminhar [name='entidadeDestino']", function () {
    var $form = $(this).closest("form");
    carregarDerivacoesEntidadeDestino($form, $(this).val());
  });

  $(document).on("submit", "[data-form-reencaminhar]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var o = ocorrenciaActual();
    if (!o) return;
    limparErro($form);

    var tipo = $form.find("[name='tipoDestino']").val();
    var motivo = $.trim($form.find("[name='motivo']").val() || "");
    var descricao = $.trim($form.find("[name='descricao']").val() || "");
    if (!motivo) {
      mostrarErro($form, "Indique o motivo do reencaminhamento.");
      return;
    }

    var dados = {
      reason: motivo,
      description: descricao || null,
      destinationDerivationId: null,
      destinationEntityId: null
    };

    if (tipo === "derivacao") {
      var derivacaoId = Number($form.find("[name='derivacaoDestino']").val());
      if (!derivacaoId) {
        mostrarErro($form, "Escolha a derivação de destino.");
        return;
      }
      dados.destinationDerivationId = derivacaoId;
    } else {
      var entidadeId = Number($form.find("[name='entidadeDestino']").val());
      if (!entidadeId) {
        mostrarErro($form, "Escolha a entidade de destino.");
        return;
      }
      dados.destinationEntityId = entidadeId;
      var derivacaoEntidade = $form.find("[name='derivacaoEntidadeDestino']").val();
      if (derivacaoEntidade) dados.destinationDerivationId = Number(derivacaoEntidade);
    }

    if (!window.ZelaAPI || typeof window.ZelaAPI.reencaminharOcorrencia !== "function") {
      mostrarErro($form, "Não foi possível reencaminhar a ocorrência.");
      return;
    }

    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    window.ZelaAPI.reencaminharOcorrencia(o.id, dados)
      .done(function () {
        var $dialogo = $form.closest("dialog");
        if ($dialogo.length && $dialogo[0].open) $dialogo[0].close();
        ui.toast("Ocorrência reencaminhada.");
        if (ZELA.router && typeof ZELA.router.recarregar === "function") {
          ZELA.router.recarregar();
        }
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível reencaminhar a ocorrência.";
        mostrarErro($form, mensagem);
        ui.toast(mensagem, "erro");
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  ZELA.encaminhamento = {
    abrir: abrirDialogo,
    podeReencaminhar: podeReencaminharOcorrencia
  };
})(window, jQuery);
