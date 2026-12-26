/* Zela Urbana · administração (perfis e permissões)
   Leitura dos perfis/roles e respectiva contagem de utilizadores. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var perfis = [];
  var carregandoPerfis = false;

  function iniciarPermissoes() {
    var $lista = $("[data-lista-perfis]");
    if (!$lista.length || carregandoPerfis) return;
    carregandoPerfis = true;
    $lista.html('<p class="texto-suave">A carregar perfis…</p>');

    $.when(API.pedido("GET", "/roles"), API.pedido("GET", "/users"))
      .done(function (respostaRoles, respostaUsers) {
        var listaRoles = respostaRoles && respostaRoles[0];
        var listaUsers = respostaUsers && respostaUsers[0];
        perfis = $.isArray(listaRoles) ? listaRoles : [];
        renderizarPerfis(perfis, $.isArray(listaUsers) ? listaUsers : []);
      })
      .fail(function (xhr) {
        $lista.html($("<p>").addClass("texto-suave").text(API.mensagemErro(xhr)));
        admin.toast(API.mensagemErro(xhr), "erro");
      })
      .always(function () {
        carregandoPerfis = false;
      });
  }

  function escopoPerfil(role) {
    var nome = String((role && role.name) || "").toUpperCase();
    if (nome === "ADMIN") {
      return {
        alcance: "Plataforma",
        derivacoes: "Todas",
        altera: "Sim",
        sensiveis: "Auditoria global"
      };
    }
    if (nome === "OFFICER") {
      return {
        alcance: "Entidade",
        derivacoes: "Todas as da entidade",
        altera: "Sim",
        sensiveis: "Notas internas"
      };
    }
    return {
      alcance: "Apenas próprias",
      derivacoes: "Nenhuma",
      altera: "Não",
      sensiveis: "Sem acesso interno"
    };
  }

  function renderizarPerfis(listaRoles, listaUsers) {
    var $lista = $("[data-lista-perfis]");
    var $tabela = $("[data-tabela-perfis-escopo]");
    if (!$lista.length) return;
    $lista.empty();
    if ($tabela.length) $tabela.empty();

    $.each(listaRoles, function (_, role) {
      var nome = String(role.name || "").toUpperCase();
      var utilizadoresPerfil = $.grep(listaUsers, function (user) {
        return String(user.role || "").toUpperCase() === nome;
      });
      var activos = $.grep(utilizadoresPerfil, function (user) {
        return Boolean(user.active);
      }).length;
      var escopo = escopoPerfil(role);

      var $cartao = $("<article>").addClass("perfil-admin");
      var $topo = $("<div>").addClass("perfil-admin__topo");
      var $identidade = $("<div>");
      $identidade.append($("<strong>").text(admin.descricaoPerfil(role)));
      $identidade.append($("<span>").text(role.name || "—"));
      $topo.append($identidade);
      $topo.append($("<span>").addClass("perfil-admin__contagem").text(utilizadoresPerfil.length));
      $cartao.append($topo);
      $cartao.append($("<p>").text(role.description || "Sem descrição."));

      var $tags = $("<div>").addClass("escopo-tags");
      $tags.append($("<span>").addClass("chip chip--pequeno").text(escopo.alcance));
      $cartao.append($tags);

      var $permissoes = $("<div>").addClass("perfil-admin__permissoes");
      $permissoes.append(
        $('<span><svg class="icone" aria-hidden="true"><use href="../assets/fa/icones.svg#fa-users"></use></svg></span>')
          .append(document.createTextNode(" " + utilizadoresPerfil.length + " utilizador" + (utilizadoresPerfil.length === 1 ? "" : "es")))
      );
      $permissoes.append(
        $('<span><svg class="icone" aria-hidden="true"><use href="../assets/fa/icones.svg#fa-circle-check"></use></svg></span>')
          .append(document.createTextNode(" " + activos + " activo" + (activos === 1 ? "" : "s")))
      );
      $cartao.append($permissoes);
      $lista.append($cartao);

      if ($tabela.length) {
        var $linha = $("<tr>");
        $linha.append($("<td>").attr("data-label", "Perfil").append($("<strong>").text(admin.descricaoPerfil(role))));
        $linha.append($("<td>").attr("data-label", "Alcance").append($("<span>").addClass("chip chip--pequeno").text(escopo.alcance)));
        $linha.append($("<td>").attr("data-label", "Derivações").text(escopo.derivacoes));
        $linha.append($("<td>").attr("data-label", "Altera dados?").text(escopo.altera));
        $linha.append($("<td>").attr("data-label", "Dados sensíveis").text(escopo.sensiveis));
        $tabela.append($linha);
      }
    });

    if (!listaRoles.length) {
      $lista.append($("<p>").addClass("texto-suave").text("Ainda não existem perfis registados."));
      if ($tabela.length) {
        $tabela.append($("<tr>").append($("<td>").attr("colspan", 5).addClass("texto-suave").text("Ainda não existem perfis registados.")));
      }
    }

    $("[data-total-perfis]").text(listaRoles.length);
    $("[data-total-utilizadores-perfil]").text(listaUsers.length);
  }

  admin.perfis = {
    iniciar: iniciarPermissoes,
    renderizar: renderizarPerfis
  };
})(window, jQuery);
