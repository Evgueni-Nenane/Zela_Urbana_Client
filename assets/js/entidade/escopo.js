/* Zela Urbana · escopo da entidade
   Troca de âmbito/derivação através do selector do painel e da fila. */
(function ($) {
  "use strict";

  $(document).on("change", "[data-escopo-select]", function () {
    window.location.hash = "#/" + $(this).val();
  });
})(jQuery);
