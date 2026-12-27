/* Zela Urbana · administração (sessão)
   Preenche a identidade administrativa no shell a partir da sessão única
   carregada pelo núcleo. A navegação é gerada pelas capacidades do
   utilizador em nucleo/areas.js. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;

  function preencherShell(user) {
    if (!user) return;
    var nome = admin.nomeCompleto(user) || user.email || "Administrador";
    var perfil = admin.perfilUtilizador(user);
    var letras = admin.iniciais(nome);

    $("[data-admin-nome]").text(nome);
    $("[data-admin-perfil]").text(perfil);
    $("[data-admin-iniciais]").text(letras);
  }

  function preparar(user) {
    if (!user) return;
    admin.utilizadorSessao = user;
    admin.sessaoPronta = true;
    preencherShell(user);
  }

  $(document).on("zela:sessao", function (_, user) {
    preparar(user);
  });

  admin.sessao = {
    preencherShell: preencherShell,
    preparar: preparar
  };

  var cache = window.ZelaAPI && typeof window.ZelaAPI.utilizador === "function" ?
    window.ZelaAPI.utilizador() : null;
  if (cache) preparar(cache);
})(window, jQuery);
