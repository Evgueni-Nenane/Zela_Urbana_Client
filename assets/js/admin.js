/* Zela Urbana · administração
   Sessão real, CRUD de utilizadores e CRUD de categorias contra a API. */
(function ($) {
  "use strict";

  var API = window.ZelaAPI;
  var sessaoPronta = false;
  var carregandoUtilizadores = false;
  var carregandoCategorias = false;
  var carregandoCidadaos = false;

  var utilizadores = [];
  var roles = [];
  var responsaveis = [];
  var categorias = [];
  var cidadaos = [];
  var entidadesLista = [];
  var perfis = [];
  var carregandoPerfis = false;
  var utilizadorSessao = null;
  var protecaoEmCurso = 0;

  function toast(mensagem, tipo) {
    $(document).trigger("zela:aviso", [mensagem, tipo === "erro" ? "erro" : "ok"]);
  }

  function abrirDialogo($dialogo, mensagem) {
    if (!$dialogo || !$dialogo.length) {
      toast(mensagem || "Não foi possível abrir a janela. Recarregue a página.", "erro");
      return false;
    }
    var dialogo = $dialogo[0];
    if (typeof dialogo.showModal === "function") {
      if (!dialogo.open) dialogo.showModal();
      return true;
    }
    if (typeof dialogo.setAttribute === "function") {
      dialogo.setAttribute("open", "");
      return true;
    }
    toast(mensagem || "O browser não suporta janelas modais.", "erro");
    return false;
  }

  function fecharDialogo($dialogo) {
    if (!$dialogo || !$dialogo.length) return;
    var dialogo = $dialogo[0];
    if (typeof dialogo.close === "function") {
      if (dialogo.open) dialogo.close();
    } else {
      dialogo.removeAttribute("open");
    }
  }

  function dialogoRemocaoUtilizador() {
    var $dialogo = $("#dialogo-remover-utilizador");
    if ($dialogo.length) return $dialogo;

    $dialogo = $(
      '<dialog class="dialogo" id="dialogo-remover-utilizador" aria-labelledby="titulo-remover-utilizador">' +
        '<div class="dialogo__conteudo">' +
          '<div class="dialogo__topo">' +
            '<div>' +
              '<span class="rotulo">Conta de acesso</span>' +
              '<h2 id="titulo-remover-utilizador">Remover utilizador</h2>' +
              '<p class="texto-pequeno texto-suave">Esta acção é definitiva.</p>' +
            '</div>' +
            '<button class="botao-icone" type="button" aria-label="Fechar" data-fechar>' +
              '<svg class="icone" aria-hidden="true"><use href="../assets/fa/icones.svg#fa-xmark"></use></svg>' +
            '</button>' +
          '</div>' +
          '<div class="aviso aviso--erro">' +
            '<svg class="icone" aria-hidden="true"><use href="../assets/fa/icones.svg#fa-triangle-exclamation"></use></svg>' +
            '<span>A conta de <strong data-nome-remover-utilizador>este utilizador</strong> será eliminada e deixará de conseguir autenticar-se.</span>' +
          '</div>' +
          '<p class="aviso aviso--erro" data-erro-remocao-utilizador hidden></p>' +
          '<div class="acoes">' +
            '<button class="btn" type="button" data-confirmar-remocao-utilizador>Remover utilizador</button>' +
            '<button class="btn btn--texto" type="button" data-fechar>Cancelar</button>' +
          '</div>' +
        '</div>' +
      '</dialog>'
    ).appendTo(document.body);

    return $dialogo;
  }

  function rotaActual() {
    return (window.location.hash || "").replace(/^#\/?/, "").split("?")[0] || "painel";
  }

  function iniciais(nome) {
    var partes = $.trim(nome || "").split(/\s+/);
    if (!partes.length || !partes[0]) return "AD";
    var primeira = partes[0].charAt(0);
    var ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : "";
    return (primeira + ultima).toUpperCase();
  }

  function nomeCompleto(user) {
    return $.trim((user.name || "") + " " + (user.lastname || ""));
  }

  function preencherShell(user) {
    var nome = nomeCompleto(user) || user.email || "Administrador";
    var perfil = String(user.role || "").toUpperCase() === "ADMIN" ? "Administrador global" : (user.role || "Administrador");
    var letras = iniciais(nome);

    $("[data-admin-nome]").text(nome);
    $("[data-admin-email]").text(user.email || "");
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
      utilizadorSessao = cache;
      sessaoPronta = true;
      if ($("#app").data("carregado")) iniciarRota();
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
        utilizadorSessao = user;
        sessaoPronta = true;
        preencherShell(user);
        iniciarRota();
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
        if (sessaoPronta) {
          if ($("#app").data("carregado")) iniciarRota();
        } else {
          API.limparSessao();
          window.location.replace("../entrar.html");
        }
      });
  }

  function iniciarRota() {
    if (!sessaoPronta) return;
    var rota = rotaActual();
    if (rota === "painel") {
      iniciarPainel();
    } else if (rota === "utilizadores") {
      iniciarUtilizadores();
    } else if (rota === "categorias") {
      iniciarCategorias();
    } else if (rota === "cidadaos") {
      iniciarCidadaos();
    } else if (rota === "entidades") {
      iniciarEntidades();
    } else if (rota === "permissoes" || rota === "perfis") {
      iniciarPermissoes();
    }
  }

  function linhaMensagem($tbody, texto, colunas) {
    $tbody.html($("<tr>").append(
      $("<td>").attr("colspan", colunas).addClass("texto-suave").text(texto)
    ));
  }

  function botao(texto, atributo, valor, classe) {
    return $("<button>")
      .attr("type", "button")
      .attr(atributo, valor)
      .addClass(classe)
      .text(texto);
  }

  /* ---------------- Painel ---------------- */

  function iniciarPainel() {
    if (!$("[data-kpi-utilizadores]").length) return;

    API.pedido("GET", "/users")
      .done(function (dados) {
        var lista = dados || [];
        var ativos = $.grep(lista, function (user) { return Boolean(user.active); }).length;
        var contasCidadao = $.grep(lista, function (user) {
          return String(user.role || "").toUpperCase() === "CIDADAO";
        }).length;
        $("[data-kpi-utilizadores]").text(lista.length);
        $("[data-kpi-utilizadores-meta]").text(ativos + " ativos · " + (lista.length - ativos) + " inativos");
        $("[data-kpi-cidadaos]").text(contasCidadao);
      })
      .fail(function (xhr) {
        $("[data-kpi-utilizadores]").text("—");
        $("[data-kpi-utilizadores-meta]").text(API.mensagemErro(xhr));
      });

    API.pedido("GET", "/responsible-entities")
      .done(function (dados) {
        $("[data-kpi-entidades]").text((dados || []).length);
      })
      .fail(function () {
        $("[data-kpi-entidades]").text("—");
      });

    API.pedido("GET", "/categories")
      .done(function (dados) {
        $("[data-kpi-categorias]").text((dados || []).length);
      })
      .fail(function () {
        $("[data-kpi-categorias]").text("—");
      });
  }

  /* ---------------- Cidadãos ---------------- */

  function iniciarCidadaos() {
    if (!$("[data-lista-cidadaos]").length || carregandoCidadaos) return;
    carregandoCidadaos = true;
    linhaMensagem($("[data-lista-cidadaos]"), "A carregar cidadãos…", 4);

    API.pedido("GET", "/users")
      .done(function (dados) {
        cidadaos = $.grep(dados || [], function (user) {
          return String(user.role || "").toUpperCase() === "CIDADAO";
        });
        renderizarCidadaos();
      })
      .fail(function (xhr) {
        linhaMensagem($("[data-lista-cidadaos]"), API.mensagemErro(xhr), 4);
        toast(API.mensagemErro(xhr), "erro");
      })
      .always(function () {
        carregandoCidadaos = false;
      });
  }

  function renderizarCidadaos() {
    var $tbody = $("[data-lista-cidadaos]");
    if (!$tbody.length) return;

    var termo = $.trim($("[data-pesquisa-cidadaos]").val() || "").toLowerCase();
    var ativos = 0;
    var inativos = 0;
    var visiveis = 0;
    $tbody.empty();

    $.each(cidadaos, function (_, user) {
      if (user.active) ativos += 1;
      else inativos += 1;

      var nome = nomeCompleto(user) || user.email || "Cidadão";
      var texto = (nome + " " + (user.email || "") + " " + (user.contact || "")).toLowerCase();
      if (termo && texto.indexOf(termo) === -1) return;
      visiveis += 1;

      var $linha = $("<tr>").attr("data-cidadao", user.id);
      var $identidade = $("<span>").addClass("auditoria-utilizador");
      $identidade.append($("<span>").addClass("avatar").text(iniciais(nome)));
      var $info = $("<span>").addClass("entidade-nome");
      $info.append($("<strong>").text(nome));
      $info.append($("<span>").text(user.email || ""));
      $identidade.append($info);
      $linha.append($("<td>").attr("data-label", "Cidadão").append($identidade));

      var $contacto = $("<span>");
      $contacto.append($("<span>").addClass("texto-pequeno").text(user.contact || "—"));
      $contacto.append($("<span>").addClass("sub").text(user.email || ""));
      $linha.append($("<td>").attr("data-label", "Contacto").append($contacto));

      var $estado = $("<span>")
        .addClass("selo " + (user.active ? "selo--resolvida" : "selo--neutro"))
        .text(user.active ? "Ativa" : "Inativa");
      $linha.append($("<td>").attr("data-label", "Estado").append($estado));

      var $ficha = botao("Ver ficha", "data-abrir", "dialogo-cidadao", "btn btn--pequeno btn--secundario");
      $ficha.attr({
        "data-nome-cidadao": nome,
        "data-email-cidadao": user.email || "",
        "data-contacto-cidadao": user.contact || "",
        "data-estado-cidadao": user.active ? "Ativa" : "Inativa"
      });
      $linha.append($("<td>").attr("data-label", "Ações").append($("<span>").addClass("flex").append($ficha)));

      $tbody.append($linha);
    });

    if (!visiveis) {
      linhaMensagem($tbody, termo ? "Nenhum cidadão corresponde à pesquisa." : "Ainda não existem contas de cidadão.", 4);
    }

    $("[data-total-cidadaos]").text(cidadaos.length);
    $("[data-ativos-cidadaos]").text(ativos);
    $("[data-inativos-cidadaos]").text(inativos);
    $("[data-pesquisa-cidadaos]").data("total", cidadaos.length);
    $("[data-contagem-cidadaos]").text(visiveis + " de " + cidadaos.length + " cidadãos");
  }

  /* ---------------- Entidades responsáveis ---------------- */

  function iniciarEntidades() {
    var $tbody = $("[data-lista-entidades]");
    if (!$tbody.length) return;
    linhaMensagem($tbody, "A carregar entidades…", 4);

    API.pedido("GET", "/responsible-entities")
      .done(function (dados) {
        entidadesLista = dados || [];
        renderizarEntidades();
      })
      .fail(function (xhr) {
        linhaMensagem($tbody, API.mensagemErro(xhr), 4);
        toast(API.mensagemErro(xhr), "erro");
      });
  }

  function renderizarEntidades() {
    var $tbody = $("[data-lista-entidades]");
    if (!$tbody.length) return;
    $tbody.empty();

    $.each(entidadesLista, function (_, entidade) {
      var $linha = $("<tr>").attr("data-entidade", entidade.id);
      var $nome = $("<span>").addClass("entidade-nome");
      $nome.append($("<strong>").text(entidade.name || "—"));
      $nome.append($("<span>").text("ID " + entidade.id));
      $linha.append($("<td>").attr("data-label", "Entidade").append($nome));
      $linha.append($("<td>").attr("data-label", "Contacto").text(entidade.contact || "—"));
      $linha.append($("<td>").attr("data-label", "Email").text(entidade.email || "—"));
      $linha.append($("<td>").attr("data-label", "ID").addClass("num").text(entidade.id));
      $tbody.append($linha);
    });

    if (!entidadesLista.length) {
      linhaMensagem($tbody, "Ainda não existem entidades registadas.", 4);
    }
    $("[data-total-entidades]").text(entidadesLista.length);
  }

  /* ---------------- Perfis e permissões ---------------- */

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
        toast(API.mensagemErro(xhr), "erro");
      })
      .always(function () {
        carregandoPerfis = false;
      });
  }

  function descricaoPerfil(role) {
    var nome = String((role && role.name) || "").toUpperCase();
    if (nome === "ADMIN") return "Administrador global";
    if (nome === "OFFICER") return "Utilizador de entidade";
    if (nome === "CIDADAO") return "Cidadão";
    return role && role.name ? role.name : "Perfil";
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
      $identidade.append($("<strong>").text(descricaoPerfil(role)));
      $identidade.append($("<span>").text(role.name || "—"));
      $topo.append($identidade);
      $topo.append($("<span>").addClass("perfil-admin__contagem").text(utilizadoresPerfil.length));
      $cartao.append($topo);
      $cartao.append($("<p>").text(role.description || "Sem descrição na API."));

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
        $linha.append($("<td>").attr("data-label", "Perfil").append($("<strong>").text(descricaoPerfil(role))));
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

  /* ---------------- Utilizadores ---------------- */

  function iniciarUtilizadores() {
    if (!$("[data-lista-utilizadores]").length || carregandoUtilizadores) {
      return;
    }

    carregandoUtilizadores = true;
    linhaMensagem($("[data-lista-utilizadores]"), "A carregar utilizadores…", 5);

    API.pedido("GET", "/users")
      .done(function (dados) {
        utilizadores = dados || [];
        renderizarUtilizadores();
      })
      .fail(function (xhr) {
        linhaMensagem($("[data-lista-utilizadores]"), API.mensagemErro(xhr), 5);
        toast(API.mensagemErro(xhr), "erro");
      });

    API.pedido("GET", "/roles")
      .done(function (dados) {
        roles = dados || [];
        preencherOpcoesRole();
      })
      .fail(function (xhr) {
        toast("Não foi possível carregar os perfis: " + API.mensagemErro(xhr), "erro");
      });

    API.pedido("GET", "/responsible-entities")
      .done(function (dados) {
        responsaveis = dados || [];
        preencherOpcoesResponsavel();
      })
      .fail(function (xhr) {
        toast("Não foi possível carregar as entidades: " + API.mensagemErro(xhr), "erro");
      });

    carregandoUtilizadores = false;
  }

  function preencherOpcoesRole() {
    var $select = $("#dialogo-utilizador [name='roleId']");
    var valorActual = $select.val();
    $select.empty().append($("<option>").val("").text("Selecione um perfil"));
    $.each(roles, function (_, role) {
      $("<option>")
        .val(role.id)
        .text(role.name + (role.description ? " · " + role.description : ""))
        .appendTo($select);
    });
    if (valorActual) $select.val(valorActual);
  }

  function preencherOpcoesResponsavel() {
    var $select = $("#dialogo-utilizador [name='responsibleId']");
    var valorActual = $select.val();
    $select.empty().append($("<option>").val("").text("Selecione uma entidade"));
    $.each(responsaveis, function (_, entidade) {
      $("<option>").val(entidade.id).text(entidade.name).appendTo($select);
    });
    if (valorActual) $select.val(valorActual);
  }

  function roleSelecionada($form) {
    var id = Number($form.find("[name='roleId']").val());
    if (!id) return null;
    return $.grep(roles, function (role) {
      return Number(role.id) === id;
    })[0] || null;
  }

  function atualizarCampoResponsavel($form) {
    var role = roleSelecionada($form);
    var nome = String((role && role.name) || "").toUpperCase();
    var $select = $form.find("[name='responsibleId']");
    var $campo = $select.closest(".campo");
    var $rotulo = $form.find("[data-rotulo-responsavel]");
    var $ajuda = $form.find("[data-ajuda-responsavel]");

    $campo.removeClass("campo--erro");

    if (!role) {
      $select.val("").prop("disabled", true).prop("required", false);
      $rotulo.text("Entidade responsável");
      $ajuda.text("Seleccione primeiro o perfil.");
      return;
    }

    if (nome === "CIDADAO") {
      $select.val("").prop("disabled", true).prop("required", false);
      $rotulo.text("Entidade responsável");
      $ajuda.text("Cidadãos não têm entidade responsável associada.");
    } else if (nome === "OFFICER") {
      $select.prop("disabled", false).prop("required", true);
      $rotulo.text("Entidade responsável *");
      $ajuda.text("Obrigatória para utilizadores de entidade.");
    } else {
      $select.prop("disabled", false).prop("required", false);
      $rotulo.text("Entidade responsável");
      $ajuda.text("Opcional para administradores.");
    }
  }

  function renderizarUtilizadores() {
    var $tbody = $("[data-lista-utilizadores]");
    if (!$tbody.length) return;

    var termo = $.trim($("[data-pesquisa-utilizadores]").val() || "").toLowerCase();
    var ativos = 0;
    var inativos = 0;
    var visiveis = 0;

    $tbody.empty();

    $.each(utilizadores, function (_, user) {
      if (user.active) ativos += 1;
      else inativos += 1;

      var nome = nomeCompleto(user) || user.email || "Utilizador";
      var texto = (nome + " " + (user.email || "") + " " + (user.role || "") + " " + (user.contact || "")).toLowerCase();
      if (termo && texto.indexOf(termo) === -1) return;
      visiveis += 1;

      var $linha = $("<tr>").attr("data-utilizador", user.id);

      var $identidade = $("<span>").addClass("auditoria-utilizador");
      $identidade.append($("<span>").addClass("avatar").text(iniciais(nome)));
      var $info = $("<span>").addClass("entidade-nome");
      $info.append($("<strong>").text(nome));
      $info.append($("<span>").text(user.email || ""));
      $identidade.append($info);
      $linha.append($("<td>").attr("data-label", "Utilizador").append($identidade));

      $linha.append($("<td>").attr("data-label", "Perfil").text(user.role || "—"));
      $linha.append($("<td>").attr("data-label", "Contacto").text(user.contact || "—"));

      var $estado = $("<span>")
        .addClass("selo " + (user.active ? "selo--resolvida" : "selo--neutro"))
        .text(user.active ? "Ativo" : "Inativo");
      $linha.append($("<td>").attr("data-label", "Estado").append($estado));

      var $acoes = $("<span>").addClass("flex");
      $acoes.append(botao("Editar", "data-editar-utilizador", user.id, "btn btn--pequeno btn--secundario"));
      $acoes.append(botao("Password", "data-password-utilizador", user.id, "btn btn--pequeno btn--texto"));
      $acoes.append(botao("Remover", "data-remover-utilizador", user.id, "btn btn--pequeno btn--texto"));
      $linha.append($("<td>").attr("data-label", "Ações").append($acoes));

      $tbody.append($linha);
    });

    if (!visiveis) {
      linhaMensagem($tbody, termo ? "Nenhum utilizador corresponde à pesquisa." : "Ainda não existem utilizadores.", 5);
    }

    $("[data-total-utilizadores]").text(utilizadores.length);
    $("[data-ativos-utilizadores]").text(ativos);
    $("[data-inativos-utilizadores]").text(inativos);
    $("[data-contagem-utilizadores]").text(visiveis + " de " + utilizadores.length + " utilizadores");
  }

  function encontrarUtilizador(id) {
    return $.grep(utilizadores, function (user) {
      return Number(user.id) === Number(id);
    })[0];
  }

  function abrirDialogoUtilizador(id) {
    var $dialogo = $("#dialogo-utilizador");
    var $form = $dialogo.find("[data-form-utilizador]");
    var user = id ? encontrarUtilizador(id) : null;

    if (!$dialogo.length) return;

    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.removeData("utilizador-id");
    $dialogo.find("[data-erro-utilizador]").prop("hidden", true).text("");
    $dialogo.find("#titulo-utilizador").text(user ? "Editar utilizador" : "Novo utilizador");
    $dialogo.find("[data-campo-password]").prop("hidden", Boolean(user));
    $dialogo.find("[name='password']").prop("required", !user);
    $form.find("[name='active']").prop("checked", user ? Boolean(user.active) : true);

    preencherOpcoesRole();
    preencherOpcoesResponsavel();

    if (user) {
      $dialogo.data("utilizador-id", user.id);
      $form.find("[name='name']").val(user.name || "");
      $form.find("[name='lastname']").val(user.lastname || "");
      $form.find("[name='email']").val(user.email || "");
      $form.find("[name='contact']").val(user.contact || "");
      $form.find("[name='roleId']").val(user.roleId || "");
      $form.find("[name='responsibleId']").val(user.responsibleId || "");
    }
    atualizarCampoResponsavel($form);

    abrirDialogo($dialogo);
  }

  function validarUtilizador($form, exigirPassword) {
    var valido = true;
    $form.find("[required]").each(function () {
      var $campo = $(this);
      var preenchido = $campo.is(":checkbox, :radio")
        ? $campo.prop("checked")
        : Boolean($.trim($campo.val()));
      $campo.closest(".campo").toggleClass("campo--erro", !preenchido);
      if (!preenchido) valido = false;
    });

    if (exigirPassword) {
      var password = $form.find("[name='password']").val() || "";
      if (password.length < 8) {
        $form.find("[name='password']").closest(".campo").addClass("campo--erro");
        valido = false;
      }
    }
    return valido;
  }

  function dadosUtilizador($form) {
    var roleRaw = $form.find("[name='roleId']").val();
    var responsibleRaw = $form.find("[name='responsibleId']").val();
    var role = roleSelecionada($form);
    var cidadao = String((role && role.name) || "").toUpperCase() === "CIDADAO";
    return {
      name: $.trim($form.find("[name='name']").val()),
      lastname: $.trim($form.find("[name='lastname']").val()),
      email: $.trim($form.find("[name='email']").val()),
      contact: normalizarContacto($form.find("[name='contact']").val()),
      roleId: roleRaw ? Number(roleRaw) : null,
      responsibleId: cidadao || !responsibleRaw ? null : Number(responsibleRaw),
      active: $form.find("[name='active']").prop("checked")
    };
  }

  function normalizarContacto(valor) {
    return $.trim(valor || "").replace(/\s+/g, "");
  }

  function carregarUtilizadores() {
    if (!$("[data-lista-utilizadores]").length) return;
    linhaMensagem($("[data-lista-utilizadores]"), "A carregar utilizadores…", 5);
    API.pedido("GET", "/users")
      .done(function (dados) {
        utilizadores = dados || [];
        renderizarUtilizadores();
      })
      .fail(function (xhr) {
        linhaMensagem($("[data-lista-utilizadores]"), API.mensagemErro(xhr), 5);
        toast(API.mensagemErro(xhr), "erro");
      });
  }

  /* ---------------- Categorias ---------------- */

  function iniciarCategorias() {
    if (!$("[data-lista-categorias]").length || carregandoCategorias) {
      return;
    }
    carregandoCategorias = true;
    carregarCategorias();
    carregandoCategorias = false;
  }

  function carregarCategorias() {
    var $tbody = $("[data-lista-categorias]");
    if (!$tbody.length) return;
    linhaMensagem($tbody, "A carregar categorias…", 3);

    API.pedido("GET", "/categories")
      .done(function (dados) {
        categorias = dados || [];
        renderizarCategorias();
      })
      .fail(function (xhr) {
        linhaMensagem($tbody, API.mensagemErro(xhr), 3);
        toast(API.mensagemErro(xhr), "erro");
      });
  }

  function renderizarCategorias() {
    var $tbody = $("[data-lista-categorias]");
    if (!$tbody.length) return;

    var termo = $.trim($("[data-pesquisa-categorias]").val() || "").toLowerCase();
    var visiveis = 0;
    $tbody.empty();

    $.each(categorias, function (_, categoria) {
      var texto = ((categoria.name || "") + " " + (categoria.description || "")).toLowerCase();
      if (termo && texto.indexOf(termo) === -1) return;
      visiveis += 1;

      var $linha = $("<tr>").attr("data-categoria", categoria.id);
      var $nome = $("<span>").addClass("entidade-nome");
      $nome.append($("<strong>").text(categoria.name || "—"));
      $nome.append($("<span>").text("ID " + categoria.id));
      $linha.append($("<td>").attr("data-label", "Categoria").append($nome));
      $linha.append($("<td>").attr("data-label", "Descrição").text(categoria.description || "—"));

      var $acoes = $("<span>").addClass("flex");
      $acoes.append(botao("Editar", "data-editar-categoria", categoria.id, "btn btn--pequeno btn--secundario"));
      $acoes.append(botao("Remover", "data-remover-categoria", categoria.id, "btn btn--pequeno btn--texto"));
      $linha.append($("<td>").attr("data-label", "Ações").append($acoes));

      $tbody.append($linha);
    });

    if (!visiveis) {
      linhaMensagem($tbody, termo ? "Nenhuma categoria corresponde à pesquisa." : "Ainda não existem categorias.", 3);
    }

    $("[data-total-categorias]").text(categorias.length);
    $("[data-contagem-categorias]").text(visiveis + " de " + categorias.length + " categorias");
  }

  function encontrarCategoria(id) {
    return $.grep(categorias, function (categoria) {
      return Number(categoria.id) === Number(id);
    })[0];
  }

  function abrirDialogoCategoria(id) {
    var $dialogo = $("#dialogo-categoria");
    var $form = $dialogo.find("[data-form-categoria]");
    var categoria = id ? encontrarCategoria(id) : null;

    if (!$dialogo.length) return;

    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.removeData("categoria-id");
    $dialogo.find("[data-erro-categoria]").prop("hidden", true).text("");
    $dialogo.find("#titulo-categoria").text(categoria ? "Editar categoria" : "Nova categoria");
    $dialogo.find("[data-form-categoria] button[type='submit']").text(categoria ? "Guardar alterações" : "Guardar categoria");

    if (categoria) {
      $dialogo.data("categoria-id", categoria.id);
      $form.find("[name='name']").val(categoria.name || "");
      $form.find("[name='description']").val(categoria.description || "");
    }

    abrirDialogo($dialogo);
  }

  /* ---------------- Eventos ---------------- */

  $(document).on("change", "#dialogo-utilizador [name='roleId']", function () {
    atualizarCampoResponsavel($(this).closest("form"));
  });

  $(document).on("click", "[data-novo-utilizador]", function () {
    abrirDialogoUtilizador(null);
  });

  $(document).on("click", "[data-editar-utilizador]", function () {
    abrirDialogoUtilizador($(this).attr("data-editar-utilizador"));
  });

  $(document).on("submit", "[data-form-utilizador]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var id = $dialogo.data("utilizador-id");
    var editando = Boolean(id);
    var $erro = $dialogo.find("[data-erro-utilizador]");
    var $botao = $form.find("button[type='submit']");

    $erro.prop("hidden", true).text("");

    if (!validarUtilizador($form, !editando)) {
      $erro.text(editando ? "Preencha os campos assinalados." : "Preencha os campos e uma palavra-passe com pelo menos 8 caracteres.")
        .prop("hidden", false);
      return;
    }

    var dados = dadosUtilizador($form);
    if (!editando) {
      dados.password = $form.find("[name='password']").val();
    }

    $botao.prop("disabled", true);
    var pedido = editando
      ? API.pedido("PUT", "/users/" + id, dados)
      : API.pedido("POST", "/users", dados);

    pedido.done(function () {
      fecharDialogo($dialogo);
      toast(editando ? "Utilizador atualizado." : "Utilizador criado.");
      carregarUtilizadores();
    }).fail(function (xhr) {
      $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
    }).always(function () {
      $botao.prop("disabled", false);
    });
  });

  $(document).on("click", "[data-password-utilizador]", function () {
    var id = $(this).attr("data-password-utilizador");
    var user = encontrarUtilizador(id);
    var $dialogo = $("#dialogo-password");
    var $form = $dialogo.find("[data-form-password]");

    if (!$dialogo.length) {
      toast("Não foi possível abrir a janela de palavra-passe.", "erro");
      return;
    }
    $form[0].reset();
    $dialogo.data("utilizador-id", id);
    $dialogo.find("[data-password-nome]").text(user ? nomeCompleto(user) : "utilizador");
    $dialogo.find("[data-erro-password]").prop("hidden", true).text("");
    abrirDialogo($dialogo);
  });

  $(document).on("submit", "[data-form-password]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var id = $dialogo.data("utilizador-id");
    var password = $form.find("[name='newPassword']").val() || "";
    var $erro = $dialogo.find("[data-erro-password]");
    var $botao = $form.find("button[type='submit']");

    if (password.length < 8) {
      $erro.text("A palavra-passe deve ter pelo menos 8 caracteres.").prop("hidden", false);
      return;
    }

    $botao.prop("disabled", true);
    API.pedido("PUT", "/users/" + id + "/password", { newPassword: password })
      .done(function () {
        fecharDialogo($dialogo);
        toast("Palavra-passe redefinida.");
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-remover-utilizador]", function () {
    var id = $(this).attr("data-remover-utilizador");
    var user = encontrarUtilizador(id);

    if (utilizadorSessao && Number(utilizadorSessao.id) === Number(id)) {
      toast("Não pode remover a conta com que está autenticado.", "erro");
      return;
    }

    var $dialogo = dialogoRemocaoUtilizador();
    $dialogo.data("utilizador-id", id);
    $dialogo.find("[data-nome-remover-utilizador]").text(user ? nomeCompleto(user) : "este utilizador");
    $dialogo.find("[data-erro-remocao-utilizador]").prop("hidden", true).text("");
    abrirDialogo($dialogo);
  });

  $(document).on("click", "[data-confirmar-remocao-utilizador]", function () {
    var $dialogo = $("#dialogo-remover-utilizador");
    var id = $dialogo.data("utilizador-id");
    var $erro = $dialogo.find("[data-erro-remocao-utilizador]");
    var $botao = $(this);

    $botao.prop("disabled", true);
    API.pedido("DELETE", "/users/" + id)
      .done(function () {
        fecharDialogo($dialogo);
        toast("Utilizador removido.");
        carregarUtilizadores();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-nova-categoria]", function () {
    abrirDialogoCategoria(null);
  });

  $(document).on("click", "[data-editar-categoria]", function () {
    abrirDialogoCategoria($(this).attr("data-editar-categoria"));
  });

  $(document).on("submit", "[data-form-categoria]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var id = $dialogo.data("categoria-id");
    var editando = Boolean(id);
    var $erro = $dialogo.find("[data-erro-categoria]");
    var $botao = $form.find("button[type='submit']");

    var dados = {
      name: $.trim($form.find("[name='name']").val()),
      description: $.trim($form.find("[name='description']").val())
    };

    var valido = true;
    $form.find("[required]").each(function () {
      var $campo = $(this);
      var preenchido = Boolean($.trim($campo.val()));
      $campo.closest(".campo").toggleClass("campo--erro", !preenchido);
      if (!preenchido) valido = false;
    });

    $erro.prop("hidden", true).text("");
    if (!valido) {
      $erro.text("Preencha os campos assinalados.").prop("hidden", false);
      return;
    }

    $botao.prop("disabled", true);
    var pedido = editando
      ? API.pedido("PUT", "/categories/" + id, dados)
      : API.pedido("POST", "/categories", dados);

    pedido.done(function () {
      fecharDialogo($dialogo);
      toast(editando ? "Categoria atualizada." : "Categoria criada.");
      carregarCategorias();
    }).fail(function (xhr) {
      $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
    }).always(function () {
      $botao.prop("disabled", false);
    });
  });

  $(document).on("click", "[data-remover-categoria]", function () {
    var id = $(this).attr("data-remover-categoria");
    var categoria = encontrarCategoria(id);
    var $dialogo = $("#dialogo-remover-categoria");

    $dialogo.data("categoria-id", id);
    $dialogo.find("[data-nome-remover-categoria]").text(categoria ? categoria.name : "esta categoria");
    $dialogo.find("[data-erro-remocao-categoria]").prop("hidden", true).text("");
    abrirDialogo($dialogo);
  });

  $(document).on("click", "[data-confirmar-remocao-categoria]", function () {
    var $dialogo = $("#dialogo-remover-categoria");
    var id = $dialogo.data("categoria-id");
    var $erro = $dialogo.find("[data-erro-remocao-categoria]");
    var $botao = $(this);

    $botao.prop("disabled", true);
    API.pedido("DELETE", "/categories/" + id)
      .done(function () {
        fecharDialogo($dialogo);
        toast("Categoria removida.");
        carregarCategorias();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("input", "[data-pesquisa-utilizadores]", renderizarUtilizadores);
  $(document).on("input", "[data-pesquisa-categorias]", renderizarCategorias);
  $(document).on("input", "[data-pesquisa-cidadaos]", renderizarCidadaos);

  $(document).on("app:pagina", iniciarRota);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", protegerSessao);
  } else {
    protegerSessao();
  }
})(jQuery);
