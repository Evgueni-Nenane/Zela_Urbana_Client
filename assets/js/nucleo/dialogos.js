/* Zela Urbana · diálogos genéricos
   Abertura/fecho de <dialog>, preenchimento por módulos interessados através
   do evento zela:abrir-dialogo e recarregamento da rota actual. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  $(document).on("click", "[data-abrir]", function (evento) {
    evento.preventDefault();
    var $gatilho = $(this);
    var dialogo = document.getElementById($gatilho.data("abrir"));
    if (!dialogo) return;

    $(document).trigger("zela:abrir-dialogo", [dialogo, $gatilho]);
    if (typeof dialogo.showModal === "function") {
      if (!dialogo.open) dialogo.showModal();
    } else {
      dialogo.setAttribute("open", "");
    }
    window.setTimeout(function () {
      $(document).trigger("zela:redimensionar");
      if (dialogo.id === "dialogo-cidadao") {
        $(document).trigger("zela:ficha-cidadao", [{
          nome: $gatilho.data("nome-cidadao") || "",
          bairro: $gatilho.data("bairro-cidadao") || ""
        }]);
      }
    }, 90);
  });

  $(document).on("click", "dialog", function (evento) {
    if (evento.target === this) this.close();
  });

  $(document).on("click", "[data-fechar]", function () {
    var $dialogo = $(this).closest("dialog");
    if ($dialogo.length) $dialogo[0].close();
  });

  $(document).on("click", "[data-recarregar]", function () {
    if (ZELA.router && typeof ZELA.router.recarregar === "function") {
      ZELA.router.recarregar();
      return;
    }
    var alvo = ZELA.util.parametros();
    ZELA.router.carregar(alvo.rota, alvo.params);
  });
})(window, jQuery);
