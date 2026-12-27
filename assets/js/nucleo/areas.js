/* Zela Urbana · áreas autenticadas
   Definição das áreas privadas, regras de acesso, geração dinâmica da
   navegação a partir das capacidades do utilizador e textos do shell único. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var dominio = ZELA.dominio;

  var DEFINICOES = {
    admin: {
      inicial: "painel",
      nome: "Administração",
      descritor: "Administração",
      escopoRotulo: "Sessão",
      escopoPrincipal: "utilizador",
      escopoSecundario: "perfil"
    },
    entidade: {
      inicial: "painel",
      nome: "Área da entidade",
      descritor: "Entidade",
      escopoRotulo: "Entidade activa",
      escopoPrincipal: "entidade",
      escopoSecundario: "texto:Entidade responsável"
    },
    cidadao: {
      inicial: "inicio",
      nome: "Área do cidadão",
      descritor: "Cidadão",
      escopoRotulo: "Sessão",
      escopoPrincipal: "utilizador",
      escopoSecundario: "perfil"
    }
  };

  var MENUS = {
    admin: [
      {
        grupo: "Visão geral",
        itens: [
          { rota: "painel", nav: "painel", rotulo: "Painel", curto: "Painel", icone: "fa-chart-simple" }
        ]
      },
      {
        grupo: "Estrutura",
        itens: [
          {
            rota: "entidades", nav: "entidades", rotulo: "Entidades", curto: "Entidades",
            icone: "fa-building", permissoes: ["MANAGE_ENTITIES"]
          },
          {
            rota: "derivacoes", nav: "derivacoes", rotulo: "Derivações e escopo",
            icone: "fa-layer-group", permissoes: ["MANAGE_ENTITIES"]
          },
          {
            rota: "utilizadores", nav: "utilizadores", rotulo: "Utilizadores",
            icone: "fa-users", permissoes: ["MANAGE_USERS"]
          },
          {
            rota: "permissoes", nav: "permissoes", rotulo: "Perfis e permissões",
            icone: "fa-shield-halved", permissoes: ["MANAGE_GLOBAL_ROLES"]
          }
        ]
      },
      {
        grupo: "Catálogo e registos",
        itens: [
          {
            rota: "categorias", nav: "categorias", rotulo: "Categorias",
            icone: "fa-thumbtack", permissoes: ["MANAGE_CATEGORIES"]
          },
          {
            rota: "cidadaos", nav: "cidadaos", rotulo: "Cidadãos",
            icone: "fa-user", permissoes: ["MANAGE_USERS"]
          },
          {
            rota: "auditoria", nav: "auditoria", rotulo: "Auditoria",
            icone: "fa-file-lines",
            permissoes: ["MANAGE_GLOBAL_ROLES", "MANAGE_ENTITIES", "MANAGE_USERS"]
          }
        ]
      }
    ],
    entidade: [
      {
        grupo: "Operação",
        itens: [
          { rota: "painel", nav: "painel", rotulo: "Painel", curto: "Painel", icone: "fa-chart-simple" },
          {
            rota: "fila", nav: "fila", rotulo: "Fila de ocorrências", curto: "Fila",
            icone: "fa-clipboard-list"
          },
          {
            rota: "triagem", nav: "triagem", rotulo: "Triagem", curto: "Triagem",
            icone: "fa-sliders",
            permissoes: ["TRIAGE_OCCURRENCE", "DISTRIBUTE_OCCURRENCE", "MANAGE_OCCURRENCES"]
          }
        ]
      },
      {
        grupo: "Gestão da entidade",
        chefe: true,
        itens: [
          {
            rota: "estrutura", nav: "estrutura", rotulo: "Estrutura e derivações",
            icone: "fa-layer-group"
          },
          {
            rota: "perfis", nav: "perfis", rotulo: "Perfis e permissões",
            icone: "fa-shield-halved"
          },
          { rota: "utilizadores", nav: "utilizadores", rotulo: "Utilizadores", icone: "fa-users" }
        ]
      },
      {
        grupo: "Consulta",
        itens: [
          { rota: "mapa", nav: "mapa", rotulo: "Mapa público", icone: "fa-map" }
        ]
      }
    ],
    cidadao: [
      {
        grupo: "A minha área",
        itens: [
          {
            rota: "inicio", nav: "inicio", rotulo: "As minhas ocorrências", curto: "Início",
            icone: "fa-house"
          },
          {
            rota: "acompanhar", nav: "acompanhar", rotulo: "Acompanhar ocorrência", curto: "Acompanhar",
            icone: "fa-magnifying-glass"
          }
        ]
      },
      {
        grupo: "Serviços",
        itens: [
          {
            rota: "inicio", nav: "reportar", rotulo: "Reportar problema", curto: "Reportar",
            icone: "fa-plus", acao: "reportar"
          },
          { rota: "mapa", nav: "mapa", rotulo: "Mapa público", icone: "fa-map" }
        ]
      }
    ]
  };

  var MENU_INFERIOR = {
    admin: ["painel", "entidades"],
    entidade: ["painel", "fila", "triagem"],
    cidadao: ["inicio", "acompanhar", "reportar"]
  };

  var estado = {
    area: "",
    user: null,
    ehChefe: false
  };

  function nomeCompleto(user) {
    return $.trim(((user && user.name) || "") + " " + ((user && user.lastname) || "")) ||
      (user && user.email) || "Utilizador";
  }

  function entidadeTexto(user) {
    if (!user) return "—";
    var partes = $.grep([user.responsibleName, user.derivationName, user.teamName], function (parte) {
      return Boolean(parte);
    });
    return partes.join(" · ") || "—";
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

  function podeAceder(area, user) {
    if (!DEFINICOES[area] || !user) return false;
    if (area === "admin") return dominio.temAcessoAdmin(user);
    if (area === "entidade") return dominio.temVinculoEntidade(user);
    return true;
  }

  function areaInicial(user) {
    if (user && dominio.temAcessoAdmin(user)) return "admin";
    if (user && dominio.temVinculoEntidade(user)) return "entidade";
    return "cidadao";
  }

  function destinoInicial(user) {
    var area = areaInicial(user);
    return { area: area, rota: DEFINICOES[area].inicial };
  }

  function itemPermitido(item, user) {
    if (!item.permissoes || !item.permissoes.length) return true;
    return dominio.temAlgumaPermissao((user && user.permissions) || [], item.permissoes);
  }

  function gruposPermitidos(area, user) {
    var grupos = MENUS[area] || [];
    var resultado = [];
    $.each(grupos, function (_, grupo) {
      if (grupo.chefe && !estado.ehChefe) return;
      var itens = $.grep(grupo.itens || [], function (item) {
        return itemPermitido(item, user);
      });
      if (!itens.length) return;
      resultado.push({ grupo: grupo.grupo, itens: itens });
    });
    return resultado;
  }

  function itensPermitidos(area, user) {
    var itens = [];
    $.each(gruposPermitidos(area, user), function (_, grupo) {
      $.each(grupo.itens, function (_, item) { itens.push(item); });
    });
    return itens;
  }

  function criarIcone(icone) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    var use = document.createElementNS(ns, "use");
    svg.setAttribute("class", "icone");
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", ZELA.util.sprite() + icone);
    svg.appendChild(use);
    return $(svg);
  }

  function hrefItem(area, item) {
    return "#/" + area + "/" + item.rota;
  }

  function criarLigacao(area, item) {
    var $link = $("<a>")
      .attr("href", hrefItem(area, item))
      .append(criarIcone(item.icone))
      .append($("<span>").text(item.rotulo));
    if (item.nav) $link.attr("data-nav", item.nav);
    if (item.acao === "reportar") {
      $link.attr("data-abrir", "dialogo-reportar");
    }
    return $link;
  }

  function definirAtivo(rota) {
    if (!ZELA.router || typeof ZELA.router.definirPagina !== "function" || !rota) return;
    ZELA.router.definirPagina(rota);
  }

  function renderizarMenu(area, user) {
    if (!DEFINICOES[area] || !user) return;
    estado.area = area;
    estado.user = user;

    var grupos = gruposPermitidos(area, user);
    var itens = itensPermitidos(area, user);

    var $lateral = $("[data-nav-lateral]");
    $lateral.empty();
    $.each(grupos, function (_, grupo) {
      $lateral.append($("<span>").addClass("app-nav__rotulo").text(grupo.grupo));
      $.each(grupo.itens, function (_, item) {
        $lateral.append(criarLigacao(area, item));
      });
    });

    var $gaveta = $("[data-nav-gaveta]");
    $gaveta.empty();
    $.each(itens, function (_, item) {
      var $link = $("<a>")
        .attr("href", hrefItem(area, item))
        .attr("data-fechar-gaveta", "")
        .text(item.rotulo);
      if (item.nav) $link.attr("data-nav", item.nav);
      if (item.acao === "reportar") $link.attr("data-abrir", "dialogo-reportar");
      $gaveta.append($link);
    });
    $("<a>")
      .attr("href", "../index.html#/inicio")
      .attr("data-terminar-sessao", "")
      .attr("data-fechar-gaveta", "")
      .text("Sair")
      .appendTo($gaveta);

    var $inferior = $("[data-nav-inferior]");
    $inferior.empty();
    var chaves = MENU_INFERIOR[area] || [];
    $.each(chaves, function (_, chave) {
      var item = null;
      for (var i = 0; i < itens.length; i += 1) {
        if (itens[i].nav === chave) {
          item = itens[i];
          break;
        }
      }
      if (!item) return;
      var $link = $("<a>").attr("href", hrefItem(area, item));
      if (item.acao === "reportar") {
        $link.addClass("nav-inferior__acao")
          .attr("href", "#/" + area + "/" + DEFINICOES[area].inicial)
          .attr("data-abrir", "dialogo-reportar")
          .attr("aria-label", item.rotulo);
      } else {
        $link.attr("data-nav", item.nav);
      }
      $link.append(criarIcone(item.icone)).append($("<span>").text(item.curto || item.rotulo));
      $inferior.append($link);
    });

    if (area === "admin") {
      $("<button>")
        .addClass("nav-inferior__acao")
        .attr({
          type: "button",
          "data-menu": "",
          "aria-label": "Abrir todos os módulos",
          "aria-expanded": "false",
          "aria-controls": "gaveta"
        })
        .append(criarIcone("fa-bars"))
        .append($("<span>").text("Módulos"))
        .appendTo($inferior);
    }

    $("<a>")
      .attr("href", "../index.html#/inicio")
      .attr("data-terminar-sessao", "")
      .append(criarIcone("fa-right-to-bracket"))
      .append($("<span>").text("Sair"))
      .appendTo($inferior);

    $inferior.css("grid-template-columns", "repeat(" + $inferior.children().length + ", minmax(0, 1fr))");

    var actual = ZELA.util.parametros().rota;
    definirAtivo(actual);
  }

  function aplicarShell(area, user) {
    var def = DEFINICOES[area];
    if (!def) return;
    ZELA.app = area;
    ZELA.inicial = def.inicial;
    ZELA.corpo.attr("data-app", area);

    var entidade = entidadeTexto(user);
    var nome = nomeCompleto(user);
    var perfil = perfilUtilizador(user);

    var trilho = def.nome;
    if (area === "entidade") trilho = entidade;
    else if (area === "cidadao") trilho = "Área do cidadão";

    $("[data-marca-link]").attr("href", "#/" + area + "/" + def.inicial);
    $("[data-area-descritor]").text(def.descritor);
    $("[data-area-trilho]").text(trilho);
    $("[data-area-escopo-rotulo]").text(def.escopoRotulo);
    $("[data-area-escopo-principal]").text(
      def.escopoPrincipal === "entidade" ? entidade : nome
    );
    $("[data-area-escopo-secundario]").text(
      def.escopoSecundario === "perfil" ? perfil :
        String(def.escopoSecundario || "").replace(/^texto:/, "")
    );

    var rodape = "Zela Urbana";
    if (area === "admin") rodape = "Zela Urbana · administração";
    else if (area === "entidade") rodape = "Zela Urbana · " + entidade;
    else if (area === "cidadao") rodape = "Zela Urbana · Maputo";
    $("[data-area-rodape]").text(rodape);

    $("[data-so-area]").each(function () {
      var $elemento = $(this);
      $elemento.prop("hidden", $elemento.attr("data-so-area") !== area);
    });

    renderizarMenu(area, user);
  }

  function definirEhChefe(ehChefe) {
    estado.ehChefe = Boolean(ehChefe);
    if (estado.area === "entidade" && estado.user) {
      renderizarMenu(estado.area, estado.user);
    }
  }

  ZELA.areas = {
    definicoes: DEFINICOES,
    podeAceder: podeAceder,
    areaInicial: areaInicial,
    destinoInicial: destinoInicial,
    aplicarShell: aplicarShell,
    renderizarMenu: renderizarMenu,
    definirEhChefe: definirEhChefe,
    ehChefe: function () { return estado.ehChefe; },
    perfilUtilizador: perfilUtilizador,
    entidadeTexto: entidadeTexto,
    nomeCompleto: nomeCompleto
  };
})(window, jQuery);
