/* Zela Urbana · sessão
   Hidratação do utilizador autenticado na interface, protecção das áreas
   privadas, saída de conta e pequenos ecrãs de autenticação embutidos. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var utilizadorSessao = null;
  var tentativasSessao = 0;

  function sessaoActiva() {
    return Boolean(window.ZelaAPI && window.ZelaAPI.sessaoActiva());
  }

  function preencherSessao(user) {
    if (!user) return;
    var nome = $.trim((user.name || "") + " " + (user.lastname || "")) || user.email || "Utilizador";
    var permissoes = user.permissions || [];
    var globais = ["MANAGE_USERS", "MANAGE_CATEGORIES", "MANAGE_ENTITIES",
      "MANAGE_GLOBAL_ROLES", "MANAGE_OCCURRENCES", "DISTRIBUTE_OCCURRENCE",
      "VIEW_ALL_OCCURRENCES"];
    var operacionais = ["RESPOND_ASSIGNED_OCCURRENCE", "TRIAGE_OCCURRENCE",
      "UPDATE_OCCURRENCE_STATUS", "VIEW_TEAM_OCCURRENCES",
      "VIEW_DERIVATION_OCCURRENCES"];
    var temGlobal = $.grep(globais, function (p) { return permissoes.indexOf(p) !== -1; }).length > 0;
    var temOperacional = $.grep(operacionais, function (p) { return permissoes.indexOf(p) !== -1; }).length > 0;
    var perfilNome = temGlobal ? (user.role || "Administrador") :
      (temOperacional || user.responsibleId ? (user.role || "Utilizador de entidade") : "Cidadão");
    var entidade = $.grep([
      user.responsibleName,
      user.derivationName,
      user.teamName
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

  function mostrarUtilizadorEmCache() {
    if (ZELA.app !== "cidadao" && ZELA.app !== "entidade") return false;
    if (!window.ZelaAPI || typeof window.ZelaAPI.utilizador !== "function") return false;
    var cache = window.ZelaAPI.utilizador();
    if (!cache) return false;
    utilizadorSessao = cache;
    preencherSessao(cache);
    return true;
  }

  function carregarSessaoDinamica() {
    if (ZELA.app !== "cidadao" && ZELA.app !== "entidade") {
      ZELA.categoriasApi.carregar();
      return;
    }
    if (!sessaoActiva()) {
      window.location.replace(ZELA.base + "entrar.html");
      return;
    }
    mostrarUtilizadorEmCache();
    tentativasSessao += 1;
    window.ZelaAPI.utilizadorActual()
      .done(function (user) {
        tentativasSessao = 0;
        utilizadorSessao = user;
        preencherSessao(user);
        ZELA.categoriasApi.carregar();
      })
      .fail(function (xhr) {
        var status = xhr && xhr.status;
        if (status === 401 || status === 403) {
          if (window.ZelaAPI) window.ZelaAPI.limparSessao();
          window.location.replace(ZELA.base + "entrar.html");
          return;
        }
        /* Falha transitória (rede/5xx): mantém a sessão em cache e tenta novamente. */
        if (tentativasSessao < 3) {
          window.setTimeout(carregarSessaoDinamica, tentativasSessao * 2000);
        }
      });
  }

  function limparSessao() {
    if (window.ZelaAPI) {
      window.ZelaAPI.limparSessao();
    }
  }

  function paginaProtegida() {
    return ZELA.app === "cidadao" || ZELA.app === "entidade" || ZELA.app === "admin";
  }

  function sairDaConta() {
    var terminar = function () {
      limparSessao();
      window.location.replace(ZELA.base + "entrar.html");
    };
    if (window.ZelaAPI && window.ZelaAPI.sessaoActiva()) {
      window.ZelaAPI.logout().always(terminar);
    } else {
      terminar();
    }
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
    var minhas = permissoes();
    for (var i = 0; i < (lista || []).length; i += 1) {
      if (minhas.indexOf(lista[i]) !== -1) return true;
    }
    return false;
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
