/* Zela Urbana · sessão
   Hidratação do utilizador autenticado na interface, protecção das áreas
   privadas, saída de conta e pequenos ecrãs de autenticação embutidos. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var dominio = ZELA.dominio;
  var util = ZELA.util;
  var utilizadorSessao = null;
  var tentativasSessao = 0;

  function sessaoActiva() {
    return Boolean(window.ZelaAPI && window.ZelaAPI.sessaoActiva());
  }

  function perfilUtilizador(user) {
    if (!user) return "Cidadão";
    if (dominio.temAcessoAdmin(user)) {
      return String(user.role || "").toUpperCase() === "ADMIN" ?
        "Administrador global" : (user.role || "Administrador");
    }
    if (dominio.temVinculoEntidade(user)) {
      return user.role || "Utilizador de entidade";
    }
    return "Cidadão";
  }

  function preencherSessao(user) {
    if (!user) return;
    var nome = $.trim((user.name || "") + " " + (user.lastname || "")) || user.email || "Utilizador";
    var perfilNome = perfilUtilizador(user);
    var entidade = $.grep([
      user.responsibleName,
      user.derivationName
    ], function (parte) { return Boolean(parte); }).join(" · ") || "—";
    var hora = new Date().getHours();
    var saudacao = hora < 12 ? "Bom dia" : (hora < 19 ? "Boa tarde" : "Boa noite");

    $("[data-sessao-nome]").text(nome);
    $("[data-sessao-iniciais]").text(util.iniciaisNome(nome));
    $("[data-sessao-email]").text(user.email || "");
    $("[data-sessao-perfil]").text(perfilNome);
    $("[data-sessao-entidade]").text(entidade);
    $("[data-sessao-primeiro-nome]").text(user.name || nome);
    $("[data-sessao-saudacao]").text(saudacao);
  }

  function paginaProtegida() {
    return Boolean(ZELA.shell) ||
      ZELA.app === "cidadao" || ZELA.app === "entidade" || ZELA.app === "admin";
  }

  function limparSessao() {
    if (window.ZelaAPI) {
      window.ZelaAPI.limparSessao();
    }
  }

  function sairDaConta() {
    var terminar = function () {
      limparSessao();
      window.location.replace(ZELA.base + "entrar.html");
    };
    var logout = function () {
      if (window.ZelaAPI && window.ZelaAPI.sessaoActiva()) {
        window.ZelaAPI.logout().always(terminar);
      } else {
        terminar();
      }
    };
    if (ZELA.formularios && typeof ZELA.formularios.confirmarSaida === "function") {
      ZELA.formularios.confirmarSaida({
        mensagem: "Tem alterações não guardadas. Se terminar sessão agora, os dados introduzidos serão perdidos.",
        origem: "logout",
        aoDescartar: logout
      });
      return;
    }
    logout();
  }

  function utilizadorSessaoActual() {
    if (utilizadorSessao) return utilizadorSessao;
    if (window.ZelaAPI && typeof window.ZelaAPI.utilizador === "function") {
      return window.ZelaAPI.utilizador();
    }
    return null;
  }

  function permissoes() {
    var user = utilizadorSessaoActual();
    return (user && user.permissions) || [];
  }

  function temPermissao(permissao) {
    return permissoes().indexOf(permissao) !== -1;
  }

  function temAlgumaPermissao(lista) {
    return dominio.temAlgumaPermissao(permissoes(), lista);
  }

  function carregarSessaoDinamica() {
    var $pronto = $.Deferred();

    if (!paginaProtegida()) {
      ZELA.categoriasApi.carregar();
      $pronto.resolve(null);
      return $pronto.promise();
    }

    if (!sessaoActiva()) {
      window.location.replace(ZELA.base + "entrar.html");
      return $pronto.promise();
    }

    ZELA.categoriasApi.carregar();

    var resolvido = false;
    var cache = typeof window.ZelaAPI.utilizador === "function" ? window.ZelaAPI.utilizador() : null;
    if (cache) {
      utilizadorSessao = cache;
      preencherSessao(cache);
      $(document).trigger("zela:sessao", [cache]);
      resolvido = true;
      $pronto.resolve(cache);
    }

    function tentar() {
      tentativasSessao += 1;
      window.ZelaAPI.utilizadorActual()
        .done(function (user) {
          tentativasSessao = 0;
          utilizadorSessao = user;
          preencherSessao(user);
          $(document).trigger("zela:sessao", [user]);
          if (resolvido && ZELA.shell && ZELA.router &&
              typeof ZELA.router.actualizarSessao === "function") {
            ZELA.router.actualizarSessao(user);
          }
          if (!resolvido) {
            resolvido = true;
            $pronto.resolve(user);
          }
        })
        .fail(function (xhr) {
          var status = xhr && xhr.status;
          if (status === 401 || status === 403) {
            tentativasSessao = 0;
            limparSessao();
            window.location.replace(ZELA.base + "entrar.html");
            return;
          }
          /* Falha transitória (rede/5xx): mantém a sessão em cache e tenta novamente. */
          if (tentativasSessao < 3) {
            window.setTimeout(tentar, tentativasSessao * 2000);
            return;
          }
          tentativasSessao = 0;
          if (!resolvido) {
            limparSessao();
            window.location.replace(ZELA.base + "entrar.html");
          }
        });
    }

    tentar();
    return $pronto.promise();
  }

  ZELA.sessao = {
    activa: sessaoActiva,
    preencher: preencherSessao,
    carregarDinamica: carregarSessaoDinamica,
    sair: sairDaConta,
    paginaProtegida: paginaProtegida,
    utilizador: utilizadorSessaoActual,
    permissoes: permissoes,
    temPermissao: temPermissao,
    temAlgumaPermissao: temAlgumaPermissao
  };

  $(document).on("click", "a[href*='destino=reportar']", function (evento) {
    if (!sessaoActiva()) return;
    evento.preventDefault();
    window.location.hash = "#/reportar";
  });

  $(document).on("click", "[data-terminar-sessao]", function (evento) {
    evento.preventDefault();
    sairDaConta();
  });

  $(document).on("submit", "[data-form-recuperar]", function (evento) {
    evento.preventDefault();
    $(this).find("[data-recuperar-ok]").prop("hidden", false);
    ZELA.ui.toast("Enviámos as instruções de recuperação para o contacto indicado.");
  });
})(window, jQuery);
