/* Zela Urbana · administração (sessão)
   Verificação da sessão administrativa e preenchimento da identidade no
   shell do painel. Só entram utilizadores com permissões globais. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var protecaoEmCurso = 0;

  function preencherShell(user) {
    var nome = admin.nomeCompleto(user) || user.email || "Administrador";
    var perfil = admin.perfilUtilizador(user);
    var letras = admin.iniciais(nome);

    $("[data-admin-nome]").text(nome);
    $("[data-admin-perfil]").text(perfil);
    $("[data-admin-iniciais]").text(letras);
  }

  function aplicarNavegacao(user) {
    var regras = {
      entidades: ["MANAGE_ENTITIES"],
      derivacoes: ["MANAGE_ENTITIES"],
      utilizadores: ["MANAGE_USERS"],
      permissoes: ["MANAGE_GLOBAL_ROLES"],
      categorias: ["MANAGE_CATEGORIES"],
      cidadaos: ["MANAGE_USERS"],
      auditoria: ["MANAGE_GLOBAL_ROLES", "MANAGE_ENTITIES", "MANAGE_USERS"]
    };
    $.each(regras, function (rota, permissoes) {
      var permitido = admin.temAlgumaPermissao(permissoes, user);
      $("[data-nav='" + rota + "']").filter("a").toggle(permitido);
    });
  }

  function redireccionarSemAcesso(user) {
    var permissoes = (user && user.permissions) || [];
    var temEntidade = $.grep(admin.PERMISSOES_ENTIDADE, function (p) {
      return permissoes.indexOf(p) !== -1;
    }).length > 0 || (user && (user.responsibleId || user.derivationId || user.teamId));
    return temEntidade ? "../entidade/index.html#/painel" : "../cidadao/index.html#/inicio";
  }

  function protegerSessao() {
    if (!API || !API.sessaoActiva()) {
      window.location.replace("../entrar.html");
      return;
    }

    var cache = typeof API.utilizador === "function" ? API.utilizador() : null;
    if (cache && admin.temAcessoAdmin(cache)) {
      preencherShell(cache);
      aplicarNavegacao(cache);
      admin.utilizadorSessao = cache;
      admin.sessaoPronta = true;
      if ($("#app").data("carregado")) admin.router.iniciarRota();
    }

    var tentativa = protecaoEmCurso + 1;
    protecaoEmCurso = tentativa;
    API.utilizadorActual()
      .done(function (user) {
        protecaoEmCurso = 0;
        if (!admin.temAcessoAdmin(user)) {
          window.location.replace(redireccionarSemAcesso(user));
          return;
        }
        admin.utilizadorSessao = user;
        admin.sessaoPronta = true;
        preencherShell(user);
        aplicarNavegacao(user);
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
