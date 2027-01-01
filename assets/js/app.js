/* Zela Urbana · arranque da aplicação
   Ponto de entrada do cliente web. A lógica de domínio vive nos módulos
   nucleo/, ocorrencias/, entidade/, admin/ e público, carregados antes
   deste ficheiro. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var util = ZELA.util;
  var hashConfirmado = "";
  var estadoConfirmado = null;
  var ignorarProximoHash = "";

  function hashActual() {
    return window.location.hash || "";
  }

  function urlComHash(hash) {
    return window.location.pathname + window.location.search + (hash || "");
  }

  function guardarEstadoRota() {
    hashConfirmado = hashActual();
    try {
      estadoConfirmado = window.history ? window.history.state : null;
    } catch (erro) {
      estadoConfirmado = null;
    }
  }

  function restaurarUrlConfirmada() {
    var hash = hashConfirmado;
    if (!hash || hashActual() === hash) return;
    try {
      if (window.history && typeof window.history.pushState === "function") {
        window.history.pushState(estadoConfirmado, "", urlComHash(hash));
        return;
      }
    } catch (erro) {
      /* usa o fallback por hash */
    }
    ignorarProximoHash = hash;
    window.location.hash = hash;
  }

  function aoMudarHash(processar) {
    var hash = hashActual();
    if (hash.indexOf("#/") !== 0) return;
    if (ignorarProximoHash && hash === ignorarProximoHash) {
      ignorarProximoHash = "";
      guardarEstadoRota();
      return;
    }
    var formularios = ZELA.formularios;
    if (formularios && typeof formularios.confirmarSaida === "function" &&
        typeof formularios.temAlteracoes === "function" &&
        formularios.temAlteracoes()) {
      if (typeof formularios.confirmacaoAberta === "function" &&
          formularios.confirmacaoAberta()) return;
      formularios.confirmarSaida({
        mensagem: "Tem alterações não guardadas. Se sair desta página, os dados introduzidos serão perdidos.",
        origem: "historico",
        aoContinuar: function () {
          restaurarUrlConfirmada();
        },
        aoDescartar: function () {
          ignorarProximoHash = "";
          guardarEstadoRota();
          processar();
        }
      });
      return;
    }
    guardarEstadoRota();
    processar();
  }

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
    guardarEstadoRota();
    ZELA.router.carregar(temRota ? alvo.rota : ZELA.inicial, temRota ? alvo.params : {});

    $(window).on("hashchange", function () {
      aoMudarHash(function () {
        var novo = util.parametros();
        ZELA.router.carregar(novo.rota, novo.params);
      });
    });
  }

  function arrancarShell() {
    protegerNavegacao();
    ZELA.sessao.carregarDinamica().done(function (user) {
      ZELA.router.iniciarShell(user);
      $(window).on("hashchange", function () {
        aoMudarHash(function () {
          ZELA.router.processarHash();
        });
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

  guardarEstadoRota();
  $(document).on("app:pagina", guardarEstadoRota);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancarAplicacao);
  } else {
    arrancarAplicacao();
  }
})(window, jQuery);
