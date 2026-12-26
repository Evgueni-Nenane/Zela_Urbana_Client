/* Zela Urbana · interface comum
   Selos de estado, avisos temporários, acções genéricas de interface e cópia
   de protocolo. Não conhece páginas nem domínios específicos. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;

  function selo(estado) {
    var e = ZELA.estados[estado] || ZELA.estados.reportada;
    return '<span class="selo selo--' + e.classe + '">' +
      '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + "fa-" + e.icone + '"></use></svg>' +
      e.nome + "</span>";
  }

  function toast(mensagem, tipo) {
    var classe = tipo === "erro" ? " toast--erro" : "";
    var icone = tipo === "erro" ? "triangle-exclamation" : "circle-check";
    var $toast = $('<div class="toast' + classe + '" role="status"></div>');
    $toast.append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + "fa-" + icone + '"></use></svg>');
    $toast.append($("<span>").text(mensagem));
    $("#toasts").append($toast);
    window.setTimeout(function () {
      $toast.fadeOut(220, function () { $toast.remove(); });
    }, 3600);
  }

  ZELA.ui = {
    selo: selo,
    toast: toast
  };

  $(document).on("click", "[data-acao-aviso]", function () {
    toast(String($(this).data("acaoAviso")));
  });

  $(document).on("zela:aviso", function (_, mensagem, tipo) {
    if (mensagem) toast(mensagem, tipo === "erro" ? "erro" : "ok");
  });

  $(document).on("click", ".paginacao__botao:not([disabled])", function () {
    var $botao = $(this);
    var numero = $.trim($botao.text());
    if (!numero) return;
    $botao.closest(".paginacao__botoes").find(".paginacao__botao")
      .removeClass("paginacao__botao--atual")
      .removeAttr("aria-current");
    $botao.addClass("paginacao__botao--atual").attr("aria-current", "page");
    toast("A mostrar a página " + numero + ".");
  });

  $(document).on("click", "[data-copiar]", function () {
    var seletor = $(this).data("copiar");
    var texto = seletor ? $(seletor).text() : "";
    texto = $.trim(texto);
    if (!texto || texto === "Por atribuir") return;

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(texto).then(function () {
        toast("Protocolo copiado.");
      }).catch(function () {
        toast("Não foi possível copiar. Seleccione o protocolo e copie-o manualmente.", "erro");
      });
      return;
    }

    var $temporario = $("<textarea>").val(texto).css({ position: "fixed", top: "-1000px" }).appendTo("body");
    $temporario[0].select();
    try {
      document.execCommand("copy");
      toast("Protocolo copiado.");
    } catch (erro) {
      toast("Não foi possível copiar. Seleccione o protocolo e copie-o manualmente.", "erro");
    }
    $temporario.remove();
  });
})(window, jQuery);
