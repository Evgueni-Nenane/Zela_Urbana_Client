/* Zela Urbana · administração (utilizadores)
   CRUD de utilizadores, perfis, entidade responsável e palavra-passe. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var carregandoUtilizadores = false;
  var utilizadores = [];
  var roles = [];
  var responsaveis = [];

  function iniciarUtilizadores() {
    if (!$("[data-lista-utilizadores]").length || carregandoUtilizadores) {
      return;
    }

    carregandoUtilizadores = true;
    admin.linhaMensagem($("[data-lista-utilizadores]"), "A carregar utilizadores…", 5);

    API.pedido("GET", "/users")
      .done(function (dados) {
        utilizadores = dados || [];
        renderizarUtilizadores();
      })
      .fail(function (xhr) {
        admin.linhaMensagem($("[data-lista-utilizadores]"), API.mensagemErro(xhr), 5);
        admin.toast(API.mensagemErro(xhr), "erro");
      });

    API.pedido("GET", "/roles")
      .done(function (dados) {
        roles = dados || [];
        preencherOpcoesRole();
      })
      .fail(function () {
        admin.toast("Não foi possível carregar os perfis.", "erro");
      });

    API.pedido("GET", "/responsible-entities")
      .done(function (dados) {
        responsaveis = dados || [];
        preencherOpcoesResponsavel();
      })
      .fail(function () {
        admin.toast("Não foi possível carregar as entidades.", "erro");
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
        .text(admin.descricaoPerfil(role) + (role.description ? " · " + role.description : ""))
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

      var nome = admin.nomeCompleto(user) || user.email || "Utilizador";
      var texto = (nome + " " + (user.email || "") + " " + (user.role || "") + " " + (user.contact || "")).toLowerCase();
      if (termo && texto.indexOf(termo) === -1) return;
      visiveis += 1;

      var $linha = $("<tr>").attr("data-utilizador", user.id);

      var $identidade = $("<span>").addClass("auditoria-utilizador");
      $identidade.append($("<span>").addClass("avatar").text(admin.iniciais(nome)));
      var $info = $("<span>").addClass("entidade-nome");
      $info.append($("<strong>").text(nome));
      $info.append($("<span>").text(user.email || ""));
      $identidade.append($info);
      $linha.append($("<td>").attr("data-label", "Utilizador").append($identidade));

      $linha.append($("<td>").attr("data-label", "Perfil").text(admin.descricaoPerfil({ name: user.role }) || "—"));
      $linha.append($("<td>").attr("data-label", "Contacto").text(user.contact || "—"));

      var $estado = $("<span>")
        .addClass("selo " + (user.active ? "selo--resolvida" : "selo--neutro"))
        .text(user.active ? "Ativo" : "Inativo");
      $linha.append($("<td>").attr("data-label", "Estado").append($estado));

      var $acoes = $("<span>").addClass("flex");
      $acoes.append(admin.botao("Editar", "data-editar-utilizador", user.id, "btn btn--pequeno btn--secundario"));
      $acoes.append(admin.botao("Password", "data-password-utilizador", user.id, "btn btn--pequeno btn--texto"));
      $acoes.append(admin.botao("Remover", "data-remover-utilizador", user.id, "btn btn--pequeno btn--texto"));
      $linha.append($("<td>").attr("data-label", "Ações").append($acoes));

      $tbody.append($linha);
    });

    if (!visiveis) {
      admin.linhaMensagem($tbody, termo ? "Nenhum utilizador corresponde à pesquisa." : "Ainda não existem utilizadores.", 5);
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
    var roleRaw = $form.find("[name='roleId']").val();
    var responsibleRaw = $form.find("[name='responsibleId']").val();
    var role = roleSelecionada($form);
    var cidadao = String((role && role.name) || "").toUpperCase() === "CIDADAO";
    return {
      name: $.trim($form.find("[name='name']").val()),
      lastname: $.trim($form.find("[name='lastname']").val()),
      email: $.trim($form.find("[name='email']").val()),
      contact: admin.normalizarContacto($form.find("[name='contact']").val()),
      roleId: roleRaw ? Number(roleRaw) : null,
      responsibleId: cidadao || !responsibleRaw ? null : Number(responsibleRaw),
      active: $form.find("[name='active']").prop("checked")
    };
  }

  function carregarUtilizadores() {
    if (!$("[data-lista-utilizadores]").length) return;
    admin.linhaMensagem($("[data-lista-utilizadores]"), "A carregar utilizadores…", 5);
    API.pedido("GET", "/users")
      .done(function (dados) {
        utilizadores = dados || [];
        renderizarUtilizadores();
      })
      .fail(function (xhr) {
        admin.linhaMensagem($("[data-lista-utilizadores]"), API.mensagemErro(xhr), 5);
        admin.toast(API.mensagemErro(xhr), "erro");
      });
  }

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
      $dialogo[0].close();
      admin.toast(editando ? "Utilizador atualizado." : "Utilizador criado.");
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
    $dialogo.find("[data-password-nome]").text(user ? admin.nomeCompleto(user) : "utilizador");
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
        admin.toast("Palavra-passe redefinida.");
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

    if (admin.utilizadorSessao && Number(admin.utilizadorSessao.id) === Number(id)) {
      admin.toast("Não pode remover a conta com que está autenticado.", "erro");
      return;
    }

    $dialogo.data("utilizador-id", id);
    $dialogo.find("[data-nome-remover-utilizador]").text(user ? admin.nomeCompleto(user) : "este utilizador");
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
        admin.toast("Utilizador removido.");
        carregarUtilizadores();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("input", "[data-pesquisa-utilizadores]", renderizarUtilizadores);

  admin.utilizadores = {
    iniciar: iniciarUtilizadores,
    carregar: carregarUtilizadores,
    renderizar: renderizarUtilizadores
  };
})(window, jQuery);
