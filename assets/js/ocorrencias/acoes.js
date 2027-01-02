/* Zela Urbana · acções sobre ocorrências
   Edição, remoção e actualização de estado da ocorrência, incluindo os
   diálogos modais e o mapa de edição da localização. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var ui = ZELA.ui;

  function podeGerirOcorrencias() {
    return Boolean(ZELA.sessao && ZELA.sessao.temPermissao &&
      ZELA.sessao.temPermissao("MANAGE_OCCURRENCES"));
  }

  function idDaOcorrenciaActual() {
    var $detalhe = $("#app [data-detalhe]");
    return $detalhe.length ? ($detalhe.attr("data-detalhe-id") || "") : "";
  }

  function recarregarDetalhe() {
    if (ZELA.router && typeof ZELA.router.recarregar === "function") {
      ZELA.router.recarregar();
    }
  }

  function invalidarAfectados(id) {
    var dados = ZELA.dadosOcorrencias;
    if (!dados || typeof dados.invalidarDadosAfectados !== "function") return;
    dados.invalidarDadosAfectados(id);
  }

  function mensagemResultado(resultado, fallback) {
    return resultado && resultado.erro && resultado.erro.mensagem ?
      resultado.erro.mensagem : fallback;
  }

  function limparFormularioEdicao($form) {
    if (!$form || !$form.length) return;
    var cancelarGeocodificacao = $form.data("cancelar-geocodificacao");
    if (typeof cancelarGeocodificacao === "function") cancelarGeocodificacao();
    if (ZELA.mapas && typeof ZELA.mapas.limparMarcadorFormulario === "function") {
      ZELA.mapas.limparMarcadorFormulario($form);
    } else {
      $form.find("[name='lat'], [name='lng']").val("");
    }
    $form.find("[name='rua']").val("").removeClass("input--aviso");
    $form.find("option[data-categoria-fallback]").remove();
    $form.find(".campo--erro").removeClass("campo--erro");
    $form.find("[data-erro-ocorrencia]").prop("hidden", true).text("");
    if (ZELA.formularios && typeof ZELA.formularios.limparFeedback === "function") {
      ZELA.formularios.limparFeedback($form.find("[data-operacao-feedback]").first());
    }
  }

  function alteracoesAplicadas(actual, dados) {
    if (!actual || !dados) return false;
    if (dados.title !== undefined && String(actual.titulo || "") !== String(dados.title || "")) return false;
    if (dados.description !== undefined && String(actual.descricao || "") !== String(dados.description || "")) return false;
    if (dados.street !== undefined &&
        $.trim(String(actual.rua || "")) !== $.trim(String(dados.street || ""))) return false;
    if (dados.categoryId !== undefined &&
        Number(actual.categoryId) !== Number(dados.categoryId)) return false;
    if (dados.latitude !== undefined &&
        Math.abs(Number(actual.lat) - Number(dados.latitude)) > 0.00001) return false;
    if (dados.longitude !== undefined &&
        Math.abs(Number(actual.lng) - Number(dados.longitude)) > 0.00001) return false;
    return true;
  }

  function confirmarRetentativaEdicao($form, op, id, dados, contexto) {
    var $feedback = $form.find("[data-operacao-feedback]").first();
    var resultado = (contexto && contexto.resultado) || {};
    ZELA.formularios.feedback($feedback, {
      tipo: "incerto",
      titulo: "Confirmar nova tentativa de actualização",
      mensagem: "A tentativa anterior pode já ter actualizado a ocorrência. " +
        "Repetir agora pode aplicar alterações duplicadas. Confirme apenas se pretender repetir.",
      classificacao: resultado.erro && resultado.erro.classificacao,
      acoes: [
        {
          rotulo: "Confirmar nova tentativa",
          classe: "btn btn--pequeno",
          onClick: function () {
            if (op.estado !== "incerto") return;
            op.retomar({ limparFeedback: true });
            $form.trigger("submit");
          }
        },
        {
          rotulo: "Manter como está",
          classe: "btn btn--pequeno btn--secundario",
          onClick: function () {
            mostrarEdicaoIncerta($form, op, id, dados, contexto);
          }
        }
      ]
    });
  }

  function mostrarEdicaoIncerta($form, op, id, dados, contexto) {
    contexto = contexto || {};
    var resultado = contexto.resultado || {};
    var motivo = contexto.motivo ||
      mensagemResultado(resultado, "O tempo de espera terminou antes de o serviço confirmar a operação.");
    var mensagem = motivo + (contexto.mensagem ||
      " A ocorrência pode já ter sido actualizada; não repetimos o pedido automaticamente.");
    op.incerto({
      titulo: contexto.titulo || "Não foi possível confirmar se a ocorrência foi actualizada",
      mensagem: mensagem,
      classificacao: resultado.erro && resultado.erro.classificacao,
      acoes: [
        {
          rotulo: "Verificar estado actual",
          classe: "btn btn--pequeno",
          onClick: function () {
            verificarEstadoEdicao($form, op, id, dados, resultado);
          }
        },
        {
          rotulo: "Tentar novamente",
          classe: "btn btn--pequeno btn--secundario",
          onClick: function () {
            confirmarRetentativaEdicao($form, op, id, dados, { resultado: resultado });
          }
        }
      ]
    });
  }

  function verificarEstadoEdicao($form, op, id, dados, resultadoOriginal) {
    if (op.estado !== "incerto") return;
    if (!window.ZelaAPI || typeof window.ZelaAPI.obterOcorrencia !== "function") {
      mostrarEdicaoIncerta($form, op, id, dados, {
        resultado: resultadoOriginal,
        motivo: "Não foi possível verificar o estado actual da ocorrência."
      });
      return;
    }
    var $feedback = $form.find("[data-operacao-feedback]").first();
    ZELA.formularios.feedback($feedback, {
      tipo: "carregando",
      mensagem: "A verificar o estado actual da ocorrência…"
    });
    ZELA.pedidos.ler("ocorrencia:verificar:" + id, function () {
      return window.ZelaAPI.obterOcorrencia(id);
    }, {
      origem: "ocorrencia:verificar"
    }).done(function (resultado) {
      if (resultado.situacao === "cancelado") {
        mostrarEdicaoIncerta($form, op, id, dados, { resultado: resultadoOriginal });
        return;
      }
      if (resultado.situacao !== "sucesso") {
        var motivo = mensagemResultado(resultado, "Não foi possível verificar o estado actual da ocorrência.");
        mostrarEdicaoIncerta($form, op, id, dados, {
          resultado: resultadoOriginal,
          motivo: motivo + " A operação anterior continua por confirmar."
        });
        return;
      }
      ZELA.dadosOcorrencias.guardar(resultado.dados);
      invalidarAfectados(id);
      var actual = ZELA.dadosOcorrencias.mapear(resultado.dados || {});
      var aplicadas = alteracoesAplicadas(actual, dados);
      if (aplicadas) {
        ZELA.formularios.feedback($feedback, {
          tipo: "info",
          titulo: "As alterações constam do estado actual",
          mensagem: "A leitura confirma que a ocorrência já tem os dados que tentou guardar.",
          classificacao: resultadoOriginal && resultadoOriginal.erro && resultadoOriginal.erro.classificacao,
          acoes: [
            {
              rotulo: "Continuar a edição",
              classe: "btn btn--pequeno",
              onClick: function () {
                if (op.estado !== "incerto") return;
                op.retomar({ limparFeedback: true });
                ZELA.formularios.marcarLimpo($form);
              }
            },
            {
              rotulo: "Fechar e actualizar",
              classe: "btn btn--pequeno btn--secundario",
              onClick: function () {
                if (op.estado !== "incerto") return;
                op.retomar({ limparFeedback: true });
                ZELA.formularios.marcarLimpo($form);
                var $dialogo = $form.closest("dialog");
                if ($dialogo.length && $dialogo[0].open) $dialogo[0].close();
                ui.toast("As alterações já constavam da ocorrência.");
                recarregarDetalhe();
              }
            }
          ]
        });
        return;
      }
      ZELA.formularios.feedback($feedback, {
        tipo: "incerto",
        titulo: "As alterações ainda não constam do estado actual",
        mensagem: "A ocorrência no servidor difere das alterações por guardar. " +
          "Pode tentar guardar novamente ou descartar as alterações.",
        classificacao: resultadoOriginal && resultadoOriginal.erro && resultadoOriginal.erro.classificacao,
        acoes: [
          {
            rotulo: "Confirmar nova tentativa",
            classe: "btn btn--pequeno",
            onClick: function () {
              if (op.estado !== "incerto") return;
              op.retomar({ limparFeedback: true });
              $form.trigger("submit");
            }
          },
          {
            rotulo: "Descartar alterações e fechar",
            classe: "btn btn--pequeno btn--secundario",
            onClick: function () {
              if (op.estado !== "incerto") return;
              op.retomar({ limparFeedback: true });
              ZELA.formularios.descartar($form);
              var $dialogo = $form.closest("dialog");
              if ($dialogo.length && $dialogo[0].open) $dialogo[0].close();
            }
          },
          {
            rotulo: "Manter como está",
            classe: "btn btn--pequeno btn--secundario",
            onClick: function () {
              mostrarEdicaoIncerta($form, op, id, dados, { resultado: resultadoOriginal });
            }
          }
        ]
      });
    });
  }

  function garantirDialogoEdicaoOcorrencia() {
    var $dialogo = $("#dialogo-editar-ocorrencia");
    if ($dialogo.length) return $dialogo;
    $dialogo = $(
      '<dialog class="dialogo" id="dialogo-editar-ocorrencia" aria-labelledby="titulo-editar-ocorrencia">' +
        '<div class="dialogo__conteudo">' +
          '<div class="dialogo__topo">' +
            '<div>' +
              '<span class="rotulo">Ocorrência</span>' +
              '<h2 id="titulo-editar-ocorrencia">Editar ocorrência</h2>' +
              '<p class="texto-pequeno texto-suave">Actualize os dados registados da ocorrência.</p>' +
            '</div>' +
            '<button class="botao-icone" type="button" aria-label="Fechar" data-fechar>' +
              '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-xmark"></use></svg>' +
            '</button>' +
          '</div>' +
          '<form class="formulario" data-form-editar-ocorrencia>' +
            '<label class="campo">' +
              '<span class="campo__rotulo">Título</span>' +
              '<input class="input" name="titulo" type="text" maxlength="150">' +
            '</label>' +
            '<label class="campo">' +
              '<span class="campo__rotulo">Descrição</span>' +
              '<textarea class="textarea" name="descricao" rows="4"></textarea>' +
            '</label>' +
            '<label class="campo">' +
              '<span class="campo__rotulo">Rua ou avenida <span class="texto-fraco">(automático)</span></span>' +
              '<input class="input" name="rua" type="text" maxlength="150" placeholder="Preenchida pelo ponto no mapa" readonly aria-readonly="true">' +
            '</label>' +
            '<label class="campo">' +
              '<span class="campo__rotulo">Categoria</span>' +
              '<select class="select" name="categoria" data-select-categoria></select>' +
            '</label>' +
            '<div class="campo" data-campo-localizacao>' +
              '<span class="campo__rotulo">Localização no mapa</span>' +
              '<div class="mapa mapa--form mapa--edicao" data-mapa-edicao role="application" aria-label="Mapa para ajustar a localização da ocorrência"></div>' +
              '<button class="btn btn--secundario btn--pequeno botao-localizacao" type="button" data-usar-localizacao>' +
                '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-location-crosshairs"></use></svg>' +
                'Usar a minha localização' +
              '</button>' +
              '<span class="campo__ajuda" data-form-coordenadas role="status" aria-live="polite">Clique no mapa para marcar o local.</span>' +
              '<span class="campo__ajuda">Clique noutro ponto ou arraste o marcador para ajustar. Se não alterar, mantém-se a localização actual.</span>' +
              '<input type="hidden" name="lat" value="">' +
              '<input type="hidden" name="lng" value="">' +
            '</div>' +
            '<p class="aviso aviso--erro" data-erro-ocorrencia hidden></p>' +
            '<div class="operacao-feedback" data-operacao-feedback hidden></div>' +
            '<div class="acoes">' +
              '<button class="btn" type="submit">Guardar alterações</button>' +
              '<button class="btn btn--texto" type="button" data-fechar>Cancelar</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</dialog>'
    );
    $dialogo.appendTo("body");
    var $form = $dialogo.find("[data-form-editar-ocorrencia]").first();
    if (ZELA.formularios && typeof ZELA.formularios.proteger === "function") {
      ZELA.formularios.proteger($form, {
        limpar: limparFormularioEdicao
      });
    }
    $dialogo.on("close", function () {
      try { $form[0].reset(); } catch (erro) { /* formulário sem reset nativo */ }
      limparFormularioEdicao($form);
      $dialogo.removeData("ocorrencia-id");
      if (ZELA.formularios && typeof ZELA.formularios.marcarLimpo === "function") {
        ZELA.formularios.marcarLimpo($form);
      }
    });
    return $dialogo;
  }

  function garantirDialogoRemocaoOcorrencia() {
    var $dialogo = $("#dialogo-remover-ocorrencia");
    if ($dialogo.length) return $dialogo;
    $dialogo = $(
      '<dialog class="dialogo" id="dialogo-remover-ocorrencia" aria-labelledby="titulo-remover-ocorrencia">' +
        '<div class="dialogo__conteudo">' +
          '<div class="dialogo__topo">' +
            '<div>' +
              '<span class="rotulo">Ocorrência</span>' +
              '<h2 id="titulo-remover-ocorrencia">Remover ocorrência</h2>' +
              '<p class="texto-pequeno texto-suave">Esta acção elimina a ocorrência e as suas evidências.</p>' +
            '</div>' +
            '<button class="botao-icone" type="button" aria-label="Fechar" data-fechar>' +
              '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-xmark"></use></svg>' +
            '</button>' +
          '</div>' +
          '<div class="aviso aviso--erro">' +
            '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-triangle-exclamation"></use></svg>' +
            '<span>Vai remover <strong data-nome-remover-ocorrencia>esta ocorrência</strong>.</span>' +
          '</div>' +
          '<p class="aviso aviso--erro" data-erro-remocao-ocorrencia hidden></p>' +
          '<div class="acoes">' +
            '<button class="btn" type="button" data-confirmar-remocao-ocorrencia>Remover ocorrência</button>' +
            '<button class="btn btn--texto" type="button" data-fechar>Cancelar</button>' +
          '</div>' +
        '</div>' +
      '</dialog>'
    );
    $dialogo.appendTo("body");
    return $dialogo;
  }

  function temCoordenadasOcorrencia(o) {
    if (!o || o.lat === null || o.lat === undefined || o.lat === "" ||
        o.lng === null || o.lng === undefined || o.lng === "") return false;
    return isFinite(Number(o.lat)) && isFinite(Number(o.lng));
  }

  function prepararMapaEdicaoOcorrencia($dialogo, o) {
    var $mapa = $dialogo.find("[data-mapa-edicao]").first();
    var mapaApi = window.ZELA && window.ZELA.mapas;
    if (!$mapa.length || !mapaApi || typeof mapaApi.iniciarMarcadorFormulario !== "function") return;
    var temCoordenadas = temCoordenadasOcorrencia(o);
    var textoInicial = temCoordenadas ?
      "Localização actual marcada no mapa. Clique noutro ponto ou arraste o marcador para corrigir." :
      "Esta ocorrência ainda não tem localização. Clique no mapa para indicar o local.";
    $dialogo.find("[data-form-coordenadas]").first().text(textoInicial);
    mapaApi.iniciarMarcadorFormulario($mapa, {
      $form: $dialogo.find("[data-form-editar-ocorrencia]").first(),
      categoria: o && o.categoria ? o.categoria : "iluminacao",
      estado: o && o.estado ? o.estado : "reportada",
      zoom: temCoordenadas ? 16 : 13,
      mostrarCoordenadas: false,
      placeholderRua: o && o.rua ? "Preenchida pelo ponto no mapa" : "Rua não identificada — marque o ponto no mapa",
      notaInicial: textoInicial,
      notaVazia: "Esta ocorrência ainda não tem localização. Clique no mapa para indicar o local.",
      notaMarcada: "Localização seleccionada no mapa."
    });
  }

  function abrirDialogoEdicaoOcorrencia(id) {
    var o = (ZELA.ocorrencias || {})[id];
    if (!o) return;
    var $dialogo = garantirDialogoEdicaoOcorrencia();
    var $form = $dialogo.find("[data-form-editar-ocorrencia]");
    try { $form[0].reset(); } catch (erro) { /* formulário sem reset nativo */ }
    limparFormularioEdicao($form);
    $dialogo.data("ocorrencia-id", id);
    $form.find("[name='titulo']").val(o.titulo || "");
    $form.find("[name='descricao']").val(o.descricao || "");
    $form.find("[name='rua']").val(o.rua || "")
      .attr("placeholder", o.rua ? "Preenchida pelo ponto no mapa" : "Rua não identificada — marque o ponto no mapa")
      .removeClass("input--aviso");
    var temCoordenadas = temCoordenadasOcorrencia(o);
    $form.find("[name='lat']").val(temCoordenadas ? o.lat : "");
    $form.find("[name='lng']").val(temCoordenadas ? o.lng : "");
    $form.find("[name='categoria']").val(o.categoria || "");

    function mostrar() {
      ZELA.categoriasApi.garantir().always(function () {
        if (ZELA.categoriasApi.lista().length) ZELA.categoriasApi.preencherSelects();
        var $select = $form.find("[name='categoria']");
        $select.find("option[data-categoria-fallback]").remove();
        if (o.categoria && !$select.find("option").filter(function () {
          return $(this).val() === o.categoria;
        }).length) {
          $select.append($("<option>")
            .val(o.categoria)
            .attr("data-category-id", o.categoryId == null ? "" : o.categoryId)
            .attr("data-categoria-fallback", "")
            .text(o.categoriaNome || "Categoria"));
        }
        $select.val(o.categoria);
        if (!$dialogo[0].open) $dialogo[0].showModal();
        prepararMapaEdicaoOcorrencia($dialogo, o);
        if (ZELA.formularios && typeof ZELA.formularios.proteger === "function") {
          ZELA.formularios.proteger($form, {
            limpar: limparFormularioEdicao
          });
        }
        window.setTimeout(function () {
          $(document).trigger("zela:redimensionar");
        }, 90);
      });
    }
    mostrar();
  }

  function abrirDialogoRemocaoOcorrencia(id) {
    var o = (ZELA.ocorrencias || {})[id];
    var $dialogo = garantirDialogoRemocaoOcorrencia();
    $dialogo.data("ocorrencia-id", id);
    $dialogo.find("[data-nome-remover-ocorrencia]").text(o ? (o.titulo || o.id) : id);
    $dialogo.find("[data-erro-remocao-ocorrencia]").prop("hidden", true).text("");
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  $(document).on("submit", "[data-form-estado]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var id = idDaOcorrenciaActual();
    var novo = $form.find("[data-select-estado]").val();
    var status = ZELA.ESTADO_UI_PARA_API[novo];
    var motivo = $.trim($form.find("[name='motivo']").val() || "");
    if (!id || !status || !window.ZelaAPI || typeof window.ZelaAPI.atualizarEstadoOcorrencia !== "function") {
      ui.toast("Não foi possível actualizar a ocorrência.", "erro");
      return;
    }
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    window.ZelaAPI.atualizarEstadoOcorrencia(id, status, motivo || undefined)
      .done(function (resposta) {
        if (resposta) ZELA.dadosOcorrencias.guardar(resposta);
        invalidarAfectados(id);
        var e = ZELA.estados[novo] || ZELA.estados.reportada;
        ui.toast("Estado actualizado para " + e.nome + ".");
        recarregarDetalhe();
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível actualizar a ocorrência.";
        ui.toast(mensagem, "erro");
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-editar-ocorrencia]", function (evento) {
    evento.preventDefault();
    if (!podeGerirOcorrencias()) {
      ui.toast("Não tem permissão para editar ocorrências.", "erro");
      return;
    }
    var id = $(this).attr("data-editar-ocorrencia") || "";
    if (id) abrirDialogoEdicaoOcorrencia(id);
  });

  $(document).on("submit", "[data-form-editar-ocorrencia]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var $erro = $dialogo.find("[data-erro-ocorrencia]");
    var id = $dialogo.data("ocorrencia-id");
    if (!id || !window.ZelaAPI || typeof window.ZelaAPI.atualizarOcorrencia !== "function") {
      $erro.text("Não foi possível actualizar a ocorrência.").prop("hidden", false);
      return;
    }
    if (!ZELA.formularios || typeof ZELA.formularios.iniciar !== "function" ||
        typeof ZELA.formularios.estaOcupado !== "function" ||
        ZELA.formularios.estaOcupado($form)) {
      return;
    }
    var dados = {
      title: $.trim($form.find("[name='titulo']").val()),
      description: $.trim($form.find("[name='descricao']").val()),
      street: $.trim($form.find("[name='rua']").val())
    };
    var categoryId = ZELA.categoriasApi.idSelecionada($form.find("[name='categoria']"));
    if (categoryId !== null) dados.categoryId = categoryId;
    var latValor = $.trim($form.find("[name='lat']").val() || "");
    var lngValor = $.trim($form.find("[name='lng']").val() || "");
    if (latValor !== "" && lngValor !== "") {
      var latitude = Number(latValor);
      var longitude = Number(lngValor);
      if (isFinite(latitude) && isFinite(longitude)) {
        dados.latitude = latitude;
        dados.longitude = longitude;
      }
    }

    $erro.prop("hidden", true).text("");
    var op = ZELA.formularios.iniciar($form, {
      escopo: $dialogo,
      rotuloOcupado: "A guardar…",
      mensagem: "A guardar alterações…"
    });
    if (!op) return;

    ZELA.pedidos.escrever(function () {
      return window.ZelaAPI.atualizarOcorrencia(id, dados);
    }, {
      tipo: "escrita",
      origem: "ocorrencia:editar"
    }).done(function (resultado) {
      if (resultado.situacao === "cancelado") {
        op.retomar({ limparFeedback: true });
        return;
      }
      if (resultado.situacao === "falha") {
        op.falhar({
          titulo: "Não foi possível actualizar a ocorrência",
          mensagem: mensagemResultado(resultado, "Não foi possível actualizar a ocorrência. Tente novamente."),
          classificacao: resultado.erro && resultado.erro.classificacao
        });
        return;
      }
      if (resultado.situacao === "incerto") {
        mostrarEdicaoIncerta($form, op, id, dados, {
          resultado: resultado
        });
        return;
      }
      op.concluir({ limparFeedback: true });
      ZELA.dadosOcorrencias.guardar(resultado.dados);
      invalidarAfectados(id);
      if (ZELA.formularios && typeof ZELA.formularios.marcarLimpo === "function") {
        ZELA.formularios.marcarLimpo($form);
      }
      if ($dialogo.length && $dialogo[0].open) $dialogo[0].close();
      ui.toast("Ocorrência actualizada.");
      recarregarDetalhe();
    });
  });

  $(document).on("click", "[data-remover-ocorrencia]", function (evento) {
    evento.preventDefault();
    if (!podeGerirOcorrencias()) {
      ui.toast("Não tem permissão para remover ocorrências.", "erro");
      return;
    }
    var id = $(this).attr("data-remover-ocorrencia") || "";
    if (id) abrirDialogoRemocaoOcorrencia(id);
  });

  function enviarRespostaEntidade(id, dados, $botao, $erro) {
    if (!id || !window.ZelaAPI || typeof window.ZelaAPI.responderEntidade !== "function") {
      $erro.text("Não foi possível registar a resposta.").prop("hidden", false);
      return;
    }
    $erro.prop("hidden", true).text("");
    $botao.prop("disabled", true);
    window.ZelaAPI.responderEntidade(id, dados)
      .done(function (resposta) {
        if (resposta) ZELA.dadosOcorrencias.guardar(resposta);
        invalidarAfectados(id);
        ui.toast(dados.accepted ?
          "Atribuição aceite. A ocorrência passa a estar em acompanhamento." :
          "Recusa registada. A ocorrência regressa à distribuição.");
        recarregarDetalhe();
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível registar a resposta.";
        $erro.text(mensagem).prop("hidden", false);
        ui.toast(mensagem, "erro");
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  }

  $(document).on("click", "[data-resposta-aceitar], [data-resposta-recusar]", function (evento) {
    evento.preventDefault();
    var $botao = $(this);
    var $form = $botao.closest("[data-form-resposta]");
    var $erro = $form.find("[data-erro-resposta]");
    var id = idDaOcorrenciaActual();
    var aceitar = $botao.is("[data-resposta-aceitar]");
    if (aceitar) {
      enviarRespostaEntidade(id, { accepted: true }, $botao, $erro);
      return;
    }
    var motivo = $form.find("[name='motivo-recusa']").val() || "";
    var detalhes = $.trim($form.find("[name='detalhes-recusa']").val() || "");
    if (!motivo || !detalhes) {
      $erro.text("Indique o motivo e os detalhes da recusa.").prop("hidden", false);
      return;
    }
    enviarRespostaEntidade(id, {
      accepted: false,
      reason: motivo,
      details: detalhes
    }, $botao, $erro);
  });

  function preencherMotivosRecusa($select) {
    if (!$select.length) return;
    var rotulos = (ZELA.dominio && ZELA.dominio.rotulosMotivosRecusa) || {};
    var actual = $select.val() || "";
    $select.empty().append($("<option>").val("").text("Escolher motivo"));
    $.each([
      "OUTSIDE_COMPETENCE",
      "TERRITORIAL_IMPOSSIBILITY",
      "DUPLICATE_OCCURRENCE",
      "INSUFFICIENT_INFORMATION",
      "OTHER"
    ], function (_, chave) {
      if (!rotulos[chave]) return;
      $select.append($("<option>").val(chave).text(rotulos[chave]));
    });
    $select.val(actual);
  }

  function aplicarRespostaEntidade(id, resultado) {
    var $form = $("#app [data-form-resposta]");
    if (!$form.length || !$form.closest("body").length) return;
    if (idDaOcorrenciaActual() !== String(id)) return;
    if (!resultado || resultado.situacao === "cancelado") return;
    if (resultado.situacao !== "sucesso") {
      $form.prop("hidden", true);
      return;
    }
    var user = ZELA.sessao && typeof ZELA.sessao.utilizador === "function" ?
      (ZELA.sessao.utilizador() || {}) : {};
    var lista = $.isArray(resultado.dados) ? resultado.dados : [];
    var pendente = null;
    $.each(lista, function (_, item) {
      if (String(item.status || "").toUpperCase() === "PENDING" &&
          item.responsibleEntityId === user.responsibleId) {
        pendente = item;
      }
    });
    $form.prop("hidden", !pendente);
    if (pendente) {
      $form.find("[data-form-resposta-entidade]").text(pendente.responsibleEntityName || "");
    }
  }

  function prepararRespostaEntidade(id) {
    var $form = $("#app [data-form-resposta]");
    if (!$form.length) return;
    if (!ZELA.sessao || !ZELA.sessao.temPermissao ||
        !ZELA.sessao.temPermissao("RESPOND_ASSIGNED_OCCURRENCE")) {
      $form.prop("hidden", true);
      return;
    }
    preencherMotivosRecusa($form.find("[name='motivo-recusa']"));
    var dados = ZELA.dadosOcorrencias;
    if (!dados || typeof dados.carregarAtribuicoes !== "function") {
      $form.prop("hidden", true);
      return;
    }
    var cache = typeof dados.estadoAtribuicoes === "function" ?
      dados.estadoAtribuicoes(id) : null;
    if (cache) {
      aplicarRespostaEntidade(id, cache);
      return;
    }
    $form.prop("hidden", true);
    try {
      dados.carregarAtribuicoes(id, {
        activo: function () { return idDaOcorrenciaActual() === String(id); }
      });
    } catch (erro) {
      if (window.console && typeof window.console.error === "function") {
        window.console.error(erro);
      }
      $form.prop("hidden", true);
    }
  }

  $(document).on("zela:atribuicoes", function (_, id, resultado) {
    if (!id) return;
    aplicarRespostaEntidade(id, resultado);
  });

  $(document).on("app:pagina", function (_, contexto) {
    if (ZELA.app !== "entidade" || !contexto || contexto.rota !== "detalhe") return;
    var id = idDaOcorrenciaActual();
    if (id) prepararRespostaEntidade(id);
  });

  $(document).on("click", "[data-confirmar-remocao-ocorrencia]", function () {
    var $dialogo = $(this).closest("dialog");
    var $erro = $dialogo.find("[data-erro-remocao-ocorrencia]");
    var id = $dialogo.data("ocorrencia-id");
    var $botao = $(this);
    if (!id || !window.ZelaAPI || typeof window.ZelaAPI.removerOcorrencia !== "function") {
      $erro.text("Não foi possível remover a ocorrência.").prop("hidden", false);
      return;
    }

    $erro.prop("hidden", true).text("");
    $botao.prop("disabled", true);
    window.ZelaAPI.removerOcorrencia(id)
      .done(function () {
        if (ZELA.ocorrencias) delete ZELA.ocorrencias[id];
        if (ZELA.ocorrenciasTodas) delete ZELA.ocorrenciasTodas[id];
        invalidarAfectados(id);
        $dialogo[0].close();
        ui.toast("Ocorrência removida.");
        var rotaActual = util.parametros().rota;
        if (rotaActual === "detalhe" || rotaActual === "acompanhar" ||
            rotaActual === "ocorrencia" || rotaActual === "distribuicao") {
          window.location.hash = util.hrefRota(ZELA.app === "entidade" ? "fila" :
            (ZELA.app === "cidadao" ? "inicio" : "mapa"));
        } else {
          ZELA.router.recarregar();
        }
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível remover a ocorrência.";
        $erro.text(mensagem).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });
})(window, jQuery);
