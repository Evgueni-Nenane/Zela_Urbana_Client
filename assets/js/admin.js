/* Zela Urbana · administração (ponto de entrada)
   Liga a protecção de sessão do painel e o despacho de rotas por página. */
(function (window, $) {
  "use strict";

  var admin = window.ZELA.admin;

  $(document).on("app:pagina", admin.router.iniciarRota);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", admin.sessao.proteger);
  } else {
    admin.sessao.proteger();
  }
})(window, jQuery);
