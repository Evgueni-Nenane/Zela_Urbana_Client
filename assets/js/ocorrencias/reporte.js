/* Zela Urbana · reporte de ocorrências
   Validação e envio do formulário de reporte, gestão de fotografias
   (limites e pré-visualização) e confirmação do protocolo. */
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

  function mostrarSucessoReporte($form, protocolo) {
    var $dialogoReportar = $form.closest("#dialogo-reportar");
    if ($dialogoReportar.length) {
      $form.prop("hidden", true);
      var $sucesso = $dialogoReportar.find("[data-reportar-sucesso]");
      $sucesso.find("[data-reportar-protocolo]").text(protocolo || "Por atribuir");
      $sucesso.prop("hidden", false);
      return;
    }

    try {
      window.sessionStorage.setItem("zela-protocolo", protocolo || "");
    } catch (erro) {
      /* a confirmação fica sem protocolo se a sessão não estiver disponível */
    }
    window.location.hash = util.hrefRota("confirmacao");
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

  ZELA.reporte = {
    preencherProtocolo: preencherProtocolo,
    limparFotos: limparFotosReporte,
    validarFotos: validarFotosReporte
  };

  $(document).on("submit", "[data-form-reportar]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    if ($form.data("a-submeter")) return;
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

    var $botao = $form.find('button[type="submit"]');
    var htmlBotao = $botao.html();
    $form.data("a-submeter", true);
    $botao.prop("disabled", true).attr("aria-busy", "true").text("A enviar…");

    function finalizar() {
      $form.removeData("a-submeter");
      $botao.prop("disabled", false).removeAttr("aria-busy").html(htmlBotao);
    }

    ZELA.categoriasApi.garantir()
      .done(function () {
        var categoryId = ZELA.categoriasApi.idSelecionada($form.find("[name='categoria']"));
        if (!categoryId) {
          finalizar();
          ui.toast("Não foi possível identificar a categoria. Escolha novamente a categoria.", "erro");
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

        window.ZelaAPI.criarOcorrencia(dados)
          .done(function (resposta) {
            var protocolo = (resposta && (resposta.occurrenceId || resposta.id)) || "";
            if (!protocolo) {
              finalizar();
              ui.toast("A ocorrência foi enviada, mas o protocolo não foi devolvido.", "erro");
              return;
            }
            ZELA.dadosOcorrencias.guardar(resposta);

            var concluir = function () {
              finalizar();
              limparFotosReporte($form);
              mostrarSucessoReporte($form, protocolo);
              ZELA.listaOcorrencias.sincronizarPagina();
              ui.toast("Ocorrência recebida.");
            };

            if (!fotografias.length || typeof window.ZelaAPI.enviarImagens !== "function") {
              concluir();
              return;
            }

            window.ZelaAPI.enviarImagens(protocolo, fotografias)
              .done(function (respostaImagem) {
                if (respostaImagem && respostaImagem.occurrenceId) {
                  ZELA.dadosOcorrencias.guardar(respostaImagem);
                }
                concluir();
              })
              .fail(function (xhr) {
                finalizar();
                limparFotosReporte($form);
                mostrarSucessoReporte($form, protocolo);
                ZELA.listaOcorrencias.sincronizarPagina();
                var motivo = window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) : "";
                ui.toast("Ocorrência registada, mas as fotografias não foram enviadas." +
                  (motivo ? " " + motivo : ""), "erro");
              });
          })
          .fail(function (xhr) {
            finalizar();
            var mensagem = window.ZelaAPI && window.ZelaAPI.mensagemErro ?
              window.ZelaAPI.mensagemErro(xhr) : "Não foi possível enviar a ocorrência. Tente novamente.";
            ui.toast(mensagem, "erro");
          });
      })
      .fail(function () {
        finalizar();
        ui.toast("Não foi possível carregar as categorias. Tente novamente.", "erro");
      });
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

  $("#dialogo-reportar").on("close", function () {
    var $dialogo = $(this);
    var $form = $dialogo.find("[data-form-reportar]");
    if ($form.length) {
      $form[0].reset();
      $form.prop("hidden", false);
      $form.find(".campo--erro").removeClass("campo--erro");
      limparFotosReporte($form);
      $form.find("[name='rua']").attr("placeholder", "Preenchida pelo ponto no mapa").removeClass("input--aviso");
    }
    if ($form.length) {
      var cancelarGeocodificacao = $form.data("cancelar-geocodificacao");
      if (typeof cancelarGeocodificacao === "function") cancelarGeocodificacao();
    }
    $dialogo.find("[data-reportar-sucesso]").prop("hidden", true);
    $dialogo.find("[data-reportar-protocolo]").text("Por atribuir");
  });
})(window, jQuery);
