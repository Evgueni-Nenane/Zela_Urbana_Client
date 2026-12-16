/* Zela Urbana · administração
   Sessão real, CRUD de utilizadores e CRUD de categorias contra a API. */
(function ($) {
  "use strict";

  var API = window.ZelaAPI;
  var sessaoPronta = false;
  var carregandoUtilizadores = false;
  var carregandoCategorias = false;

  var utilizadores = [];
  var roles = [];
  var responsaveis = [];
  var categorias = [];
  var utilizadorSessao = null;

  function toast(mensagem, tipo) {
    $(document).trigger("zela:aviso", [mensagem, tipo === "erro" ? "erro" : "ok"]);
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

    API.utilizadorActual()
      .done(function (user) {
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
      .fail(function () {
        API.limparSessao();
        window.location.replace("../entrar.html");
      });
  }

  function iniciarRota() {
    if (!sessaoPronta) return;
    var rota = rotaActual();
    if (rota === "utilizadores") {
      iniciarUtilizadores();
    } else if (rota === "categorias") {
      iniciarCategorias();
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
    $select.empty().append($("<option>").val("").text("Selecione um perfil"));
    $.each(roles, function (_, role) {
      $("<option>")
        .val(role.id)
        .text(role.name + (role.description ? " · " + role.description : ""))
        .appendTo($select);
    });
  }

  function preencherOpcoesResponsavel() {
    var $select = $("#dialogo-utilizador [name='responsibleId']");
    $select.empty().append($("<option>").val("").text("Selecione uma entidade"));
    $.each(responsaveis, function (_, entidade) {
      $("<option>").val(entidade.id).text(entidade.name).appendTo($select);
    });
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

    if (user) {
      $dialogo.data("utilizador-id", user.id);
      $form.find("[name='name']").val(user.name || "");
      $form.find("[name='lastname']").val(user.lastname || "");
      $form.find("[name='email']").val(user.email || "");
      $form.find("[name='contact']").val(user.contact || "");
      $form.find("[name='roleId']").val(user.roleId || "");
      $form.find("[name='responsibleId']").val(user.responsibleId || "");
    } else {
      preencherOpcoesRole();
      preencherOpcoesResponsavel();
    }

    $dialogo[0].showModal();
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
    return {
      name: $.trim($form.find("[name='name']").val()),
      lastname: $.trim($form.find("[name='lastname']").val()),
      email: $.trim($form.find("[name='email']").val()),
      contact: $.trim($form.find("[name='contact']").val()),
      roleId: Number($form.find("[name='roleId']").val()),
      responsibleId: Number($form.find("[name='responsibleId']").val()),
      active: $form.find("[name='active']").prop("checked")
    };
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

    $dialogo[0].showModal();
  }

  /* ---------------- Eventos ---------------- */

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
      $dialogo[0].close();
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

    $form[0].reset();
    $dialogo.data("utilizador-id", id);
    $dialogo.find("[data-password-nome]").text(user ? nomeCompleto(user) : "utilizador");
    $dialogo.find("[data-erro-password]").prop("hidden", true).text("");
    $dialogo[0].showModal();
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
        $dialogo[0].close();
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
    var $dialogo = $("#dialogo-remover-utilizador");

    if (utilizadorSessao && Number(utilizadorSessao.id) === Number(id)) {
      toast("Não pode remover a conta com que está autenticado.", "erro");
      return;
    }

    $dialogo.data("utilizador-id", id);
    $dialogo.find("[data-nome-remover-utilizador]").text(user ? nomeCompleto(user) : "este utilizador");
    $dialogo.find("[data-erro-remocao-utilizador]").prop("hidden", true).text("");
    $dialogo[0].showModal();
  });

  $(document).on("click", "[data-confirmar-remocao-utilizador]", function () {
    var $dialogo = $("#dialogo-remover-utilizador");
    var id = $dialogo.data("utilizador-id");
    var $erro = $dialogo.find("[data-erro-remocao-utilizador]");
    var $botao = $(this);

    $botao.prop("disabled", true);
    API.pedido("DELETE", "/users/" + id)
      .done(function () {
        $dialogo[0].close();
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
      $dialogo[0].close();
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
    $dialogo[0].showModal();
  });

  $(document).on("click", "[data-confirmar-remocao-categoria]", function () {
    var $dialogo = $("#dialogo-remover-categoria");
    var id = $dialogo.data("categoria-id");
    var $erro = $dialogo.find("[data-erro-remocao-categoria]");
    var $botao = $(this);

    $botao.prop("disabled", true);
    API.pedido("DELETE", "/categories/" + id)
      .done(function () {
        $dialogo[0].close();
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

  $(document).on("app:pagina", iniciarRota);

  $(function () {
    protegerSessao();
  });
})(jQuery);
