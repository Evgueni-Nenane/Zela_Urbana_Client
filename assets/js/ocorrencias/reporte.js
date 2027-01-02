/* Zela Urbana · reporte de ocorrências
   Validação e envio do formulário de reporte, gestão de fotografias
   (limites e pré-visualização), bloqueio de submissão, feedback persistente
   e confirmação do protocolo. Os resultados incertos nunca são apresentados
   como falha e não repetem o pedido automaticamente. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var ui = ZELA.ui;

  var LIMITE_FOTO = 5 * 1024 * 1024;
  var LIMITE_TOTAL_FOTOS = 15 * 1024 * 1024;
  var MAX_FOTOS = 4;

  function formatoFotoValido(ficheiro) {
    if (!ficheiro) return false;
    var tipo = String(ficheiro.type || "").toLowerCase();
    if (tipo) return tipo === "image/png" || tipo === "image/jpeg" || tipo === "image/jpg";
    return /\.(png|jpe?g)$/i.test(String(ficheiro.name || ""));
  }

  function validarFotosReporte(fotos) {
    if (!fotos || !fotos.length) return "";
    if (fotos.length > MAX_FOTOS) {
      return "Pode adicionar no máximo " + MAX_FOTOS + " fotografias.";
    }
    var total = 0;
    for (var i = 0; i < fotos.length; i += 1) {
      var ficheiro = fotos[i];
      if (!formatoFotoValido(ficheiro)) {
        return "As fotografias devem ser ficheiros JPG ou PNG.";
      }
      if (ficheiro.size > LIMITE_FOTO) {
        return "Cada fotografia não pode exceder 5 MB.";
      }
      total += Number(ficheiro.size) || 0;
    }
    if (total > LIMITE_TOTAL_FOTOS) {
      return "O conjunto de fotografias não pode exceder 15 MB.";
    }
    return "";
  }

  function fotosReporte($form) {
    var guardadas = $form.data("fotosReporte");
    if ($.isArray(guardadas)) return guardadas;
    var input = $form.find("input[type='file'][name='fotos']")[0];
    return input && input.files ? Array.prototype.slice.call(input.files) : [];
  }

  function revogarPreviewsReporte($form) {
    var urls = $form.data("previewUrls");
    if (!$.isArray(urls) || !window.URL || typeof window.URL.revokeObjectURL !== "function") return;
    $.each(urls, function (_, url) {
      try { window.URL.revokeObjectURL(url); } catch (erro) { /* ignorar */ }
    });
    $form.removeData("previewUrls");
  }

  function renderizarPreviewsReporte($form) {
    var $preview = $form.find("[data-foto-preview]");
    if (!$preview.length) return;
    revogarPreviewsReporte($form);
    var fotos = fotosReporte($form);
    $preview.empty().prop("hidden", !fotos.length);
    if (!fotos.length) return;

    var urls = [];
    $.each(fotos, function (indice, ficheiro) {
      var url = window.URL && typeof window.URL.createObjectURL === "function" ?
        window.URL.createObjectURL(ficheiro) : "";
      if (url) urls.push(url);
      var $item = $("<figure>").addClass("foto-preview__item");
      if (url) {
        $item.append($("<img>").attr({
          src: url,
          alt: "Pré-visualização da fotografia " + (indice + 1)
        }));
      }
      $item.append($("<figcaption>").text(ficheiro.name || ("Fotografia " + (indice + 1))));
      var $remover = $("<button>").attr({
        type: "button",
        class: "foto-preview__remover",
        "data-remover-foto": indice,
        "aria-label": "Remover fotografia " + (indice + 1)
      });
      $remover.append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-xmark"></use></svg>');
      $item.append($remover);
      $preview.append($item);
    });
    $form.data("previewUrls", urls);
  }

  function sincronizarInputFotos($form, fotos) {
    var input = $form.find("input[type='file'][name='fotos']")[0];
    if (!input) return;
    try {
      if (typeof window.DataTransfer === "function") {
        var transferencia = new window.DataTransfer();
        $.each(fotos, function (_, ficheiro) { transferencia.items.add(ficheiro); });
        input.files = transferencia.files;
      } else if (!fotos.length) {
        input.value = "";
      }
    } catch (erro) {
      if (!fotos.length) input.value = "";
    }
  }

  function definirFotosReporte($form, fotos) {
    $form.data("fotosReporte", fotos || []);
    sincronizarInputFotos($form, fotos || []);
    renderizarPreviewsReporte($form);
  }

  function limparFotosReporte($form) {
    if (!$form || !$form.length) return;
    revogarPreviewsReporte($form);
    $form.removeData("fotosReporte");
    var input = $form.find("input[type='file'][name='fotos']")[0];
    if (input) input.value = "";
    $form.find("[data-foto-preview]").prop("hidden", true).empty();
  }

  function instantaneoReporte($form) {
    var fotos = [];
    $.each(fotosReporte($form), function (_, ficheiro) {
      ficheiro = ficheiro || {};
      fotos.push([
        String(ficheiro.name || ""),
        Number(ficheiro.size) || 0,
        String(ficheiro.type || ""),
        Number(ficheiro.lastModified) || 0
      ]);
    });
    return JSON.stringify({
      fotos: fotos,
      lat: $.trim($form.find("[name='lat']").val() || ""),
      lng: $.trim($form.find("[name='lng']").val() || "")
    });
  }

  function limparFormularioReporte($form) {
    if (!$form || !$form.length) return;
    limparFotosReporte($form);
    $form.removeData("reporteRegisto");
    var cancelarGeocodificacao = $form.data("cancelar-geocodificacao");
    if (typeof cancelarGeocodificacao === "function") cancelarGeocodificacao();
    if (ZELA.mapas && typeof ZELA.mapas.limparMarcadorFormulario === "function") {
      ZELA.mapas.limparMarcadorFormulario($form);
    } else {
      $form.find("[name='lat'], [name='lng']").val("");
    }
    $form.find("[name='rua']")
      .val("")
      .attr("placeholder", "Preenchida pelo ponto no mapa")
      .removeClass("input--aviso");
    $form.find(".campo--erro").removeClass("campo--erro");
    if (ZELA.formularios && typeof ZELA.formularios.limparFeedback === "function") {
      ZELA.formularios.limparFeedback($form.find("[data-operacao-feedback]").first());
    }
  }

  function registarFormularioReporte($form) {
    if (!$form || !$form.length) return;
    if (!ZELA.formularios || typeof ZELA.formularios.proteger !== "function") return;
    if ($form.data("zelaReporteProtegido")) return;
    $form.data("zelaReporteProtegido", true);
    ZELA.formularios.proteger($form, {
      instantaneo: instantaneoReporte,
      limpar: limparFormularioReporte
    });
  }

  function registarFormulariosReporte() {
    $("[data-form-reportar]").each(function () {
      registarFormularioReporte($(this));
    });
  }

  function guardarProtocolo(protocolo) {
    try {
      window.sessionStorage.setItem("zela-protocolo", protocolo || "");
    } catch (erro) {
      /* a confirmação fica sem protocolo se a sessão não estiver disponível */
    }
  }

  function preencherProtocolo() {
    var $alvo = $("#app [data-protocolo-novo]");
    if (!$alvo.length) return;
    var guardado = "";
    try {
      guardado = window.sessionStorage.getItem("zela-protocolo") || "";
    } catch (erro) {
      guardado = "";
    }
    $alvo.text(guardado || "Por atribuir");
    $("#app [data-protocolo-copia]").attr("data-copiar", "#app [data-protocolo-novo]");
  }

  function areaReporte($form) {
    var $dialogo = $form.closest("#dialogo-reportar");
    if ($dialogo.length) {
      return { $dialogo: $dialogo, $area: $dialogo };
    }
    var $principal = $form.closest(".reportar-principal");
    return {
      $dialogo: $(),
      $area: $principal.length ? $principal : $form.closest(".reportar-grade")
    };
  }

  function painelSucesso($form) {
    var partes = areaReporte($form);
    var $painel = partes.$area.find("[data-reportar-sucesso]").first();
    return { $dialogo: partes.$dialogo, $painel: $painel };
  }

  function configurarPainelSucesso($form, protocolo) {
    var encontrado = painelSucesso($form);
    var $sucesso = encontrado.$painel;
    if (!$sucesso.length) return { $dialogo: encontrado.$dialogo, $sucesso: $() };
    $form.prop("hidden", true);
    $sucesso.find("[data-reportar-protocolo]").text(protocolo || "Por atribuir");
    $sucesso.attr("tabindex", "-1").prop("hidden", false);
    var $continuar = $sucesso.find("[data-reportar-continuar]");
    if ($continuar.length) $continuar.prop("hidden", false);
    return { $dialogo: encontrado.$dialogo, $sucesso: $sucesso };
  }

  function sincronizarPaginasAposCriacao() {
    if (ZELA.listaOcorrencias && typeof ZELA.listaOcorrencias.sincronizarPagina === "function") {
      ZELA.listaOcorrencias.sincronizarPagina();
    }
  }

  function actualizarDadosAposCriacao(protocolo) {
    var dados = ZELA.dadosOcorrencias;
    if (!dados) {
      sincronizarPaginasAposCriacao();
      return;
    }
    if (typeof dados.invalidarDadosAfectados === "function") {
      dados.invalidarDadosAfectados(protocolo);
    }
    var $recarga = typeof dados.recarregarListaActual === "function" ?
      dados.recarregarListaActual() : null;
    sincronizarPaginasAposCriacao();
    if ($recarga && typeof $recarga.always === "function") {
      $recarga.always(function () {
        sincronizarPaginasAposCriacao();
      });
    }
  }

  function concluirSucessoTotal($form, op, protocolo) {
    op.concluir({ limparFeedback: true });
    $form.removeData("reporteRegisto");
    limparFotosReporte($form);
    if (ZELA.formularios && typeof ZELA.formularios.marcarLimpo === "function") {
      ZELA.formularios.marcarLimpo($form);
    }
    var encontrado = painelSucesso($form);
    if (encontrado.$dialogo.length) {
      var configurado = configurarPainelSucesso($form, protocolo);
      if (configurado.$sucesso.length) {
        configurado.$sucesso.find("[data-reportar-fotos]").empty().prop("hidden", true);
        ZELA.formularios.focar(configurado.$sucesso);
      }
      ui.toast("Ocorrência recebida.");
    } else {
      guardarProtocolo(protocolo);
      window.location.hash = util.hrefRota("confirmacao");
    }
    actualizarDadosAposCriacao(protocolo);
  }

  function mensagemResultado(resultado, fallback) {
    return resultado && resultado.erro && resultado.erro.mensagem ?
      resultado.erro.mensagem : fallback;
  }

  function iniciarEnvioFotos($form, protocolo, fotografias) {
    if (ZELA.formularios.estaOcupado($form)) return;
    var $dialogo = $form.closest("#dialogo-reportar");
    var $principal = $form.closest(".reportar-principal");
    var $area = $dialogo.length ? $dialogo : ($principal.length ? $principal : $form);
    var $sucesso = $area.find("[data-reportar-sucesso]").first();
    var $fotosArea = $sucesso.find("[data-reportar-fotos]").first();
    if (!$fotosArea.length) return;
    var op = ZELA.formularios.iniciar($form, {
      escopo: $sucesso.length ? $sucesso : $area,
      feedback: $fotosArea,
      dialogo: $dialogo.length ? $dialogo : null,
      mensagem: "A enviar fotografias…"
    });
    if (!op) return;
    enviarFotosOperacao($form, op, protocolo, fotografias);
  }

  function mostrarConfirmacaoReenvioFotos($form, $fotosArea, protocolo, fotografias, estado) {
    ZELA.formularios.feedback($fotosArea, {
      tipo: "incerto",
      titulo: "Confirmar novo envio de fotografias",
      mensagem: "As fotografias podem já estar associadas à ocorrência. " +
        "Enviar novamente pode duplicá-las. Confirme apenas se pretender repetir o envio.",
      classificacao: estado.classificacao,
      acoes: [
        {
          rotulo: "Confirmar reenvio das fotografias",
          classe: "btn btn--pequeno",
          onClick: function () { iniciarEnvioFotos($form, protocolo, fotografias); }
        },
        {
          rotulo: "Manter como está",
          classe: "btn btn--pequeno btn--secundario",
          onClick: function () {
            mostrarFotosIncerto($form, $fotosArea, protocolo, fotografias, estado);
          }
        }
      ]
    });
  }

  function mostrarFotosIncerto($form, $fotosArea, protocolo, fotografias, estado) {
    var motivo = mensagemResultado(estado, "");
    var mensagem = (motivo ? motivo + " " : "") +
      "A ocorrência já está registada com o protocolo " + (protocolo || "atribuído") +
      ". As fotografias podem já ter sido recebidas; não repetimos o envio automaticamente.";
    ZELA.formularios.feedback($fotosArea, {
      tipo: "incerto",
      titulo: "Não foi possível confirmar se as fotografias foram enviadas",
      mensagem: mensagem,
      classificacao: estado.classificacao,
      acoes: [
        {
          rotulo: "Enviar fotografias novamente",
          classe: "btn btn--pequeno btn--secundario",
          onClick: function () {
            mostrarConfirmacaoReenvioFotos($form, $fotosArea, protocolo, fotografias, estado);
          }
        }
      ]
    });
  }

  function mostrarSucessoParcial($form, protocolo, fotografias, estado) {
    $form.data("reporteRegisto", {
      protocolo: protocolo,
      fotografias: fotografias.slice ? fotografias.slice() : fotografias
    });
    guardarProtocolo(protocolo);
    var configurado = configurarPainelSucesso($form, protocolo);
    if (ZELA.formularios && typeof ZELA.formularios.marcarLimpo === "function") {
      ZELA.formularios.marcarLimpo($form);
    }
    var $fotosArea = configurado.$sucesso.find("[data-reportar-fotos]").first();
    if (!$fotosArea.length) return;
    $fotosArea.prop("hidden", false);

    if (estado.situacao === "falha") {
      var motivo = mensagemResultado(estado, "");
      ZELA.formularios.feedback($fotosArea, {
        tipo: "erro",
        titulo: "Ocorrência registada, mas as fotografias não foram enviadas",
        mensagem: (motivo ? motivo + " " : "") +
          "A ocorrência já está registada; pode tentar enviar apenas as fotografias.",
        classificacao: estado.classificacao,
        acoes: [
          {
            rotulo: "Tentar enviar fotografias novamente",
            classe: "btn btn--pequeno",
            onClick: function () { iniciarEnvioFotos($form, protocolo, fotografias); }
          }
        ]
      });
    } else {
      mostrarFotosIncerto($form, $fotosArea, protocolo, fotografias, estado);
    }

    actualizarDadosAposCriacao(protocolo);
  }

  function enviarFotosOperacao($form, op, protocolo, fotografias) {
    if (!window.ZelaAPI || typeof window.ZelaAPI.enviarImagens !== "function") {
      op.retomar({ limparFeedback: true });
      mostrarSucessoParcial($form, protocolo, fotografias, {
        situacao: "falha",
        classificacao: "programacao",
        erro: { mensagem: "O envio de fotografias não está disponível." }
      });
      return;
    }

    op.mensagem("carregando", "Ocorrência registada. A enviar fotografias…");

    ZELA.pedidos.escrever(function () {
      return window.ZelaAPI.enviarImagens(protocolo, fotografias);
    }, {
      tipo: "ficheiros",
      origem: "reporte:fotografias"
    }).done(function (resultado) {
      if (resultado.situacao === "cancelado") {
        op.retomar({ limparFeedback: true });
        return;
      }
      if (resultado.situacao === "sucesso") {
        if (resultado.dados && resultado.dados.occurrenceId) {
          ZELA.dadosOcorrencias.guardar(resultado.dados);
        }
        concluirSucessoTotal($form, op, protocolo);
        return;
      }
      op.retomar({ limparFeedback: true });
      mostrarSucessoParcial($form, protocolo, fotografias, {
        situacao: resultado.situacao,
        classificacao: resultado.erro && resultado.erro.classificacao,
        erro: resultado.erro
      });
    });
  }

  function avisarCriacaoIncerta($form, op, dados, fotografias, resultado) {
    var motivo = mensagemResultado(resultado, "O tempo de espera terminou antes de o serviço confirmar a operação.");
    var mensagem = motivo + " A ocorrência pode já ter sido registada. " +
      "Verifique \"As minhas ocorrências\" antes de tentar novamente.";

    function confirmarNovoEnvio() {
      ZELA.formularios.feedback($form.find("[data-operacao-feedback]").first(), {
        tipo: "incerto",
        titulo: "Confirmar novo envio da ocorrência",
        mensagem: "O envio anterior pode já ter criado uma ocorrência. Repetir agora pode gerar um registo duplicado.",
        classificacao: resultado.erro && resultado.erro.classificacao,
        acoes: [
          {
            rotulo: "Confirmar novo envio",
            classe: "btn btn--pequeno",
            onClick: function () {
              op.retomar({ limparFeedback: true });
              $form.trigger("submit");
            }
          },
          {
            rotulo: "Manter bloqueado",
            classe: "btn btn--pequeno btn--secundario",
            onClick: function () { avisarCriacaoIncerta($form, op, dados, fotografias, resultado); }
          }
        ]
      });
    }

    op.incerto({
      titulo: "Não foi possível confirmar se a ocorrência foi registada",
      mensagem: mensagem,
      classificacao: resultado.erro && resultado.erro.classificacao,
      acoes: [
        {
          rotulo: "Ver as minhas ocorrências",
          classe: "btn btn--pequeno",
          onClick: function (evento) {
            evento.preventDefault();
            op.retomar({ limparFeedback: true });
            var $dialogo = $form.closest("#dialogo-reportar");
            if ($dialogo.length && $dialogo[0].open && typeof $dialogo[0].close === "function") {
              $dialogo[0].close();
            }
            if (ZELA.shell) {
              if (window.location.hash === "#/cidadao/inicio") {
                if (ZELA.router && typeof ZELA.router.carregar === "function") {
                  ZELA.router.carregar("inicio", {});
                }
              } else {
                window.location.hash = "#/cidadao/inicio";
              }
            } else {
              window.location.href = ZELA.base + "app/index.html#/cidadao/inicio";
            }
          }
        },
        {
          rotulo: "Enviar novamente",
          classe: "btn btn--pequeno btn--secundario",
          onClick: confirmarNovoEnvio
        }
      ]
    });
  }

  function assegurarCategorias() {
    var $pronto = $.Deferred();
    var api = ZELA.categoriasApi;
    var lista = api && typeof api.lista === "function" ? api.lista() : null;
    if ($.isArray(lista) && lista.length) {
      $pronto.resolve({
        situacao: "sucesso",
        dados: lista,
        erro: null,
        origem: "catalogo:categorias",
        geracao: 0
      });
      return $pronto.promise();
    }
    if (!api || typeof api.garantir !== "function") {
      $pronto.resolve({
        situacao: "falha",
        dados: null,
        erro: {
          mensagem: "Não foi possível carregar as categorias. Tente novamente.",
          classificacao: "programacao",
          status: 0
        },
        origem: "catalogo:categorias",
        geracao: 0
      });
      return $pronto.promise();
    }
    var promessa;
    try {
      promessa = api.garantir();
    } catch (erro) {
      if (window.console && typeof window.console.error === "function") {
        window.console.error(erro);
      }
      $pronto.resolve({
        situacao: "falha",
        dados: null,
        erro: {
          mensagem: "Não foi possível carregar as categorias. Tente novamente.",
          classificacao: "programacao",
          status: 0
        },
        origem: "catalogo:categorias",
        geracao: 0
      });
      return $pronto.promise();
    }
    if (!promessa || typeof promessa.done !== "function") {
      $pronto.resolve({
        situacao: "falha",
        dados: null,
        erro: {
          mensagem: "Não foi possível carregar as categorias. Tente novamente.",
          classificacao: "programacao",
          status: 0
        },
        origem: "catalogo:categorias",
        geracao: 0
      });
      return $pronto.promise();
    }
    promessa.done(function (resultado) {
      if (!resultado || resultado.situacao === "cancelado") {
        $pronto.resolve(resultado || {
          situacao: "cancelado",
          dados: null,
          erro: null,
          origem: "catalogo:categorias",
          geracao: 0
        });
        return;
      }
      if (resultado.situacao !== "sucesso") {
        $pronto.resolve(resultado);
        return;
      }
      var dados = $.isArray(resultado.dados) ? resultado.dados : [];
      if (!dados.length) {
        $pronto.resolve({
          situacao: "falha",
          dados: null,
          erro: {
            mensagem: "Não foi possível carregar as categorias. Tente novamente.",
            classificacao: "vazio",
            status: 0
          },
          origem: resultado.origem || "catalogo:categorias",
          geracao: resultado.geracao || 0
        });
        return;
      }
      $pronto.resolve({
        situacao: "sucesso",
        dados: dados,
        erro: null,
        origem: resultado.origem || "catalogo:categorias",
        geracao: resultado.geracao || 0
      });
    });
    return $pronto.promise();
  }

  function enviarCriacao($form, op, dados, fotografias) {
    ZELA.pedidos.escrever(function () {
      return window.ZelaAPI.criarOcorrencia(dados);
    }, {
      tipo: "escrita",
      origem: "reporte:criar"
    }).done(function (resultado) {
      if (resultado.situacao === "cancelado") {
        op.retomar({ limparFeedback: true });
        return;
      }
      if (resultado.situacao === "falha") {
        op.falhar({
          titulo: "Não foi possível enviar a ocorrência",
          mensagem: mensagemResultado(resultado, "Não foi possível enviar a ocorrência. Tente novamente."),
          classificacao: resultado.erro && resultado.erro.classificacao
        });
        return;
      }
      if (resultado.situacao === "incerto") {
        avisarCriacaoIncerta($form, op, dados, fotografias, resultado);
        return;
      }

      var resposta = resultado.dados;
      var protocolo = (resposta && (resposta.occurrenceId || resposta.id)) || "";
      if (!protocolo) {
        avisarCriacaoIncerta($form, op, dados, fotografias, {
          erro: {
            mensagem: "A ocorrência foi enviada, mas o protocolo não foi devolvido.",
            classificacao: "resposta"
          }
        });
        return;
      }

      ZELA.dadosOcorrencias.guardar(resposta);
      $form.data("reporteRegisto", {
        protocolo: protocolo,
        fotografias: fotografias.slice ? fotografias.slice() : fotografias
      });

      if (!fotografias.length || typeof window.ZelaAPI.enviarImagens !== "function") {
        if (!fotografias.length) {
          concluirSucessoTotal($form, op, protocolo);
          return;
        }
        // Há fotografias mas o envio não está disponível: regista o sucesso
        // parcial sem repetir a criação.
        op.retomar({ limparFeedback: true });
        mostrarSucessoParcial($form, protocolo, fotografias, {
          situacao: "falha",
          classificacao: "programacao",
          erro: { mensagem: "O envio de fotografias não está disponível." }
        });
        return;
      }

      enviarFotosOperacao($form, op, protocolo, fotografias);
    });
  }

  function submeterReporte($form) {
    if ($form.prop("hidden") || $form.data("reporteRegisto")) return;
    if (ZELA.formularios.estaOcupado($form)) return;

    var valido = true;
    $form.find("[required]").each(function () {
      var $campo = $(this);
      var $caixa = $campo.closest(".campo");
      var preenchido = $campo.is(":checkbox, :radio") ?
        $campo.prop("checked") : Boolean($.trim($campo.val()));
      if (!preenchido) {
        $caixa.addClass("campo--erro");
        valido = false;
      } else {
        $caixa.removeClass("campo--erro");
      }
    });

    if (!valido) {
      ui.toast("Faltam dados obrigatórios. Reveja os campos assinalados.", "erro");
      return;
    }

    var latitude = Number($.trim($form.find("[name='lat']").val()));
    var longitude = Number($.trim($form.find("[name='lng']").val()));
    if (!$form.find("[name='lat']").val() || !$form.find("[name='lng']").val() ||
        !isFinite(latitude) || !isFinite(longitude)) {
      ui.toast("Marque o local da ocorrência no mapa.", "erro");
      return;
    }

    if (!window.ZelaAPI || typeof window.ZelaAPI.criarOcorrencia !== "function") {
      ui.toast("Não foi possível enviar a ocorrência. Tente novamente.", "erro");
      return;
    }

    var fotografias = fotosReporte($form);
    var erroFotos = validarFotosReporte(fotografias);
    if (erroFotos) {
      ui.toast(erroFotos, "erro");
      return;
    }
    fotografias = fotografias.slice ? fotografias.slice() : fotografias;

    var $dialogo = $form.closest("#dialogo-reportar");
    var $principal = $form.closest(".reportar-principal");
    var $escopo = $dialogo.length ? $dialogo :
      ($principal.length ? $principal : $form.closest(".reportar-grade"));

    var op = ZELA.formularios.iniciar($form, {
      escopo: $escopo.length ? $escopo : $form,
      rotuloOcupado: "A enviar…",
      mensagem: "A enviar a ocorrência…"
    });
    if (!op) return;

    assegurarCategorias().done(function (resultadoCategorias) {
      if (resultadoCategorias.situacao === "cancelado") {
        op.retomar({ limparFeedback: true });
        return;
      }
      if (resultadoCategorias.situacao !== "sucesso") {
        op.falhar({
          titulo: "Não foi possível carregar as categorias",
          mensagem: mensagemResultado(resultadoCategorias, "Não foi possível carregar as categorias. Tente novamente."),
          classificacao: resultadoCategorias.erro && resultadoCategorias.erro.classificacao
        });
        return;
      }

      var categoryId = ZELA.categoriasApi.idSelecionada($form.find("[name='categoria']"));
      if (!categoryId) {
        op.falhar({
          titulo: "Categoria não identificada",
          mensagem: "Não foi possível identificar a categoria. Escolha novamente a categoria."
        });
        return;
      }

      var dados = {
        title: $.trim($form.find("[name='titulo']").val()),
        description: $.trim($form.find("[name='descricao']").val()),
        categoryId: categoryId,
        latitude: latitude,
        longitude: longitude
      };
      var rua = $.trim($form.find("[name='rua']").val());
      if (rua) dados.street = rua;

      enviarCriacao($form, op, dados, fotografias);
    });
  }

  ZELA.reporte = {
    preencherProtocolo: preencherProtocolo,
    limparFotos: limparFotosReporte,
    validarFotos: validarFotosReporte
  };

  $(document).on("submit", "[data-form-reportar]", function (evento) {
    evento.preventDefault();
    submeterReporte($(this));
  });

  $(document).on("change", "[data-form-reportar] input[type='file']", function () {
    var $input = $(this);
    var $form = $input.closest("form");
    var ficheiros = this.files ? Array.prototype.slice.call(this.files) : [];
    if (!ficheiros.length) return;
    var erro = validarFotosReporte(ficheiros);
    if (erro) {
      this.value = "";
      ui.toast(erro, "erro");
      return;
    }
    definirFotosReporte($form, ficheiros);
  });

  $(document).on("click", "[data-remover-foto]", function (evento) {
    evento.preventDefault();
    var $botao = $(this);
    var $form = $botao.closest("form");
    var indice = Number($botao.attr("data-remover-foto"));
    var fotos = fotosReporte($form).slice();
    if (!isFinite(indice) || indice < 0 || indice >= fotos.length) return;
    fotos.splice(indice, 1);
    definirFotosReporte($form, fotos);
  });

  $(document).on("input change", ".campo [required]", function () {
    $(this).closest(".campo").removeClass("campo--erro");
  });

  $(document).on("app:pagina", registarFormulariosReporte);

  $(document).on("zela:abrir-dialogo", function (_, dialogo) {
    if (!dialogo || dialogo.id !== "dialogo-reportar") return;
    assegurarCategorias();
  });

  registarFormulariosReporte();

  $("#dialogo-reportar").on("close", function () {
    var $dialogo = $(this);
    var $form = $dialogo.find("[data-form-reportar]");
    if (!$form.length) return;
    try { $form[0].reset(); } catch (erro) { /* formulário sem reset nativo */ }
    $form.prop("hidden", false);
    limparFormularioReporte($form);
    var $sucesso = $dialogo.find("[data-reportar-sucesso]");
    $sucesso.prop("hidden", true);
    $sucesso.find("[data-reportar-protocolo]").text("Por atribuir");
    $sucesso.find("[data-reportar-fotos]").empty().prop("hidden", true);
    $dialogo.find("[data-reportar-continuar]").prop("hidden", true);
    if (ZELA.formularios && typeof ZELA.formularios.marcarLimpo === "function") {
      ZELA.formularios.marcarLimpo($form);
    }
  });
})(window, jQuery);
