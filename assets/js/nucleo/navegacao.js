/* Zela Urbana · navegação e gaveta
   Abertura/fecho do menu lateral em ecrãs pequenos. */
(function ($) {
  "use strict";

  $(document).on("click", "[data-menu]", function () {
    var $botao = $(this);
    var aberto = !$("#gaveta").hasClass("aberta");
    $("#gaveta").toggleClass("aberta", aberto);
    $("body").toggleClass("sem-rolagem", aberto);
    $botao.attr("aria-expanded", String(aberto));
    if (aberto) $("#gaveta [data-fechar-gaveta]").trigger("focus");
  });

  $(document).on("click", "[data-fechar-gaveta], #gaveta [data-nav]", function () {
    $("#gaveta").removeClass("aberta");
    $("body").removeClass("sem-rolagem");
    $("[data-menu]").attr("aria-expanded", "false");
  });

  $(document).on("keydown", function (evento) {
    if (evento.key === "Escape") {
      $("#gaveta").removeClass("aberta");
      $("body").removeClass("sem-rolagem");
      $("[data-menu]").attr("aria-expanded", "false");
    }
  });
})(jQuery);
