/* Zela Urbana · administração (sessão)
   Verificação da sessão administrativa e preenchimento da identidade no
   shell do painel. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var protecaoEmCurso = 0;

  function preencherShell(user) {
    var nome = admin.nomeCompleto(user) || user.email || "Administrador";
    var perfil = String(user.role || "").toUpperCase() === "ADMIN" ? "Administrador global" : (user.role || "Administrador");
    var letras = admin.iniciais(nome);

    $("[data-admin-nome]").text(nome);
    $("[data-admin-perfil]").text(perfil);
    $("[data-admin-iniciais]").text(letras);
  }

  function protegerSessao() {
    if (!API || !API.sessaoActiva()) {
      window.location.replace("../entrar.html");
      return;
    }

    var cache = typeof API.utilizador === "function" ? API.utilizador() : null;
    if (cache && String(cache.role || "").toUpperCase() === "ADMIN") {
      preencherShell(cache);
      admin.utilizadorSessao = cache;
      admin.sessaoPronta = true;
      if ($("#app").data("carregado")) admin.router.iniciarRota();
    }

    var tentativa = protecaoEmCurso + 1;
    protecaoEmCurso = tentativa;
    API.utilizadorActual()
      .done(function (user) {
        protecaoEmCurso = 0;
        if (String(user.role || "").toUpperCase() !== "ADMIN") {
          API.limparSessao();
          window.location.replace("../cidadao/index.html#/inicio");
          return;
        }
        admin.utilizadorSessao = user;
        admin.sessaoPronta = true;
        preencherShell(user);
        admin.router.iniciarRota();
      })
      .fail(function (xhr) {
        var status = xhr && xhr.status;
        if (status === 401 || status === 403) {
          protecaoEmCurso = 0;
          API.limparSessao();
          window.location.replace("../entrar.html");
          return;
        }
        /* Falha transitória (rede/5xx): mantém a sessão em cache. */
        if (tentativa < 3) {
          window.setTimeout(protegerSessao, tentativa * 2000);
          return;
        }
        protecaoEmCurso = 0;
        if (admin.sessaoPronta) {
          if ($("#app").data("carregado")) admin.router.iniciarRota();
        } else {
          API.limparSessao();
          window.location.replace("../entrar.html");
        }
      });
  }

  admin.sessao = {
    preencherShell: preencherShell,
    proteger: protegerSessao
  };
})(window, jQuery);
