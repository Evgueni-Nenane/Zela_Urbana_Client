/* Zela Urbana · entidade (gestão)
   Identifica se o utilizador autenticado é chefe da entidade, revela apenas
   a ele a navegação de gestão e despacha as rotas de estrutura, perfis e
   utilizadores para os módulos partilhados da administração. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var admin = ZELA.admin;
  var API = admin.api();

  var ROTAS_GESTAO = {
    estrutura: true,
    perfis: true,
    utilizadores: true
  };

  var estado = {
    utilizador: null,
    entidade: null,
    ehChefe: false,
    deteccao: null
  };

  function sessaoUtilizador() {
    return (ZELA.sessao && ZELA.sessao.utilizador && ZELA.sessao.utilizador()) ||
      (API && API.utilizador ? API.utilizador() : null) ||
      estado.utilizador;
  }

  function registarUtilizador(user) {
    if (!user) return null;
    estado.utilizador = user;
    admin.utilizadorSessao = user;
    return user;
  }

  function aplicarNavegacao(ehChefe) {
    $("[data-so-chefe]").prop("hidden", !ehChefe);
    if (ZELA.areas && ZELA.areas.definirEhChefe) {
      ZELA.areas.definirEhChefe(ehChefe);
    }
  }

  function obterUtilizador() {
    var user = sessaoUtilizador();
    if (user) return $.Deferred().resolve(registarUtilizador(user)).promise();
    if (!API || typeof API.utilizadorActual !== "function") {
      return $.Deferred().resolve(null).promise();
    }
    return API.utilizadorActual().then(registarUtilizador, function () { return null; });
  }

  function obterEntidade(entidadeId) {
    if (!entidadeId) return $.Deferred().resolve(null).promise();
    return API.obterEntidade(entidadeId).then(
      function (entidade) { return entidade || null; },
      function () {
        return API.listarEntidades().then(function (lista) {
          return $.grep(lista || [], function (entidade) {
            return Number(entidade.id) === Number(entidadeId);
          })[0] || null;
        }, function () { return null; });
      }
    );
  }

  function garantirDeteccao() {
    if (estado.deteccao) return estado.deteccao;
    estado.deteccao = obterUtilizador()
      .then(function (user) {
        if (!user) return null;
        return obterEntidade(user.responsibleId);
      })
      .then(function (entidade) {
        var user = estado.utilizador || sessaoUtilizador();
        estado.entidade = entidade || null;
        estado.ehChefe = Boolean(user && entidade && admin.ehChefeEntidade(entidade));
        aplicarNavegacao(estado.ehChefe);
        return estado.ehChefe;
      }, function () {
        estado.ehChefe = false;
        aplicarNavegacao(false);
        return false;
      });
    return estado.deteccao;
  }

  function mostrarRestrito() {
    var $app = $("#app");
    $app.empty().append(
      $("<div>").addClass("vazio")
        .append($("<h2>").text("Acesso reservado ao chefe da entidade"))
        .append($("<p>").text(
          "A estrutura, os perfis e os utilizadores da entidade só podem ser geridos pelo seu chefe."
        ))
        .append($("<a>").addClass("btn btn--secundario")
          .attr("href", ZELA.util && ZELA.util.hrefRota ? ZELA.util.hrefRota("painel") : "#/entidade/painel")
          .text("Voltar ao painel"))
    );
  }

  function iniciarModulo(rota) {
    if (!ROTAS_GESTAO[rota]) return;
    garantirDeteccao().done(function (ehChefe) {
      if (!ehChefe) {
        mostrarRestrito();
        return;
      }
      if (rota === "estrutura" && admin.derivacoes) {
        admin.derivacoes.iniciar();
      } else if (rota === "perfis" && admin.perfis) {
        admin.perfis.iniciar();
      } else if (rota === "utilizadores" && admin.utilizadores) {
        admin.utilizadores.iniciar();
      }
    });
  }

  $(document).on("app:pagina", function (_, contexto) {
    if (ZELA.app !== "entidade" || !contexto) return;
    registarUtilizador(sessaoUtilizador());
    garantirDeteccao();
    if (ROTAS_GESTAO[contexto.rota]) iniciarModulo(contexto.rota);
  });

  registarUtilizador(sessaoUtilizador());
})(window, jQuery);
