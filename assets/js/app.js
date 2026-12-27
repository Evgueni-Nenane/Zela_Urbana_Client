/* Zela Urbana · arranque da aplicação
   Ponto de entrada do cliente web. A lógica de domínio vive nos módulos
   nucleo/, ocorrencias/, entidade/, admin/ e público, carregados antes
   deste ficheiro. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var util = ZELA.util;

  function protegerNavegacao() {
    /* Voltar atrás depois de terminar sessão não pode mostrar o painel
       guardado no histórico ou na cache do navegador. */
    $(window).on("pageshow", function (evento) {
      if (!ZELA.sessao.activa()) {
        window.location.replace(ZELA.base + "entrar.html");
        return;
      }
      if (evento.originalEvent && evento.originalEvent.persisted) {
        window.location.reload();
      }
    });
    $(window).on("popstate", function () {
      if (!ZELA.sessao.activa()) {
        window.location.replace(ZELA.base + "entrar.html");
      }
    });
  }

  function arrancarPublico() {
    ZELA.sessao.carregarDinamica();
    var alvo = util.parametros();
    var temRota = (window.location.hash || "").indexOf("#/") === 0;
    ZELA.router.carregar(temRota ? alvo.rota : ZELA.inicial, temRota ? alvo.params : {});

    $(window).on("hashchange", function () {
      if ((window.location.hash || "").indexOf("#/") !== 0) return;
      var novo = util.parametros();
      ZELA.router.carregar(novo.rota, novo.params);
    });
  }

  function arrancarShell() {
    protegerNavegacao();
    ZELA.sessao.carregarDinamica().done(function (user) {
      ZELA.router.iniciarShell(user);
      $(window).on("hashchange", function () {
        if ((window.location.hash || "").indexOf("#/") !== 0) return;
        ZELA.router.processarHash();
      });
    });
  }

  function arrancarAplicacao() {
    if (ZELA.shell) {
      arrancarShell();
      return;
    }
    if (ZELA.sessao.paginaProtegida()) {
      protegerNavegacao();
    }
    arrancarPublico();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancarAplicacao);
  } else {
    arrancarAplicacao();
  }
})(window, jQuery);
