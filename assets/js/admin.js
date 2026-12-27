/* Zela Urbana · administração (ponto de entrada)
   Liga o despacho de rotas administrativas ao evento de página carregada. */
(function (window, $) {
  "use strict";

  var admin = window.ZELA.admin;

  $(document).on("app:pagina", admin.router.iniciarRota);
})(window, jQuery);
