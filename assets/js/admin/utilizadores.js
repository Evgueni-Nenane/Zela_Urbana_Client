/* Zela Urbana · administração (utilizadores)
   CRUD de utilizadores com perfis, entidade responsável, derivação, equipa
   e palavra-passe, usando os endpoints institucionais reais. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();

  var estado = {
    utilizadores: [],
    roles: [],
    entidades: [],
    derivacoesPorEntidade: {},
    equipasPorDerivacao: {},
    carregando: false
  };

  function modoEntidade() {
    return admin.emModoEntidade();
  }

  function utilizadorSessao() {
    return admin.utilizadorSessaoActual();
  }

  function podeGerirUtilizadores() {
    if (!modoEntidade()) return admin.temPermissao("MANAGE_USERS");
    var user = utilizadorSessao();
    if (!user) return false;
    return admin.ehChefeEntidade(encontrarEntidade(user.responsibleId));
  }

  function rolesDisponiveis() {
    if (!modoEntidade()) return estado.roles;
    var user = utilizadorSessao();
    var entidadeId = user && user.responsibleId;
    return $.grep(estado.roles, function (role) {
      return role && !role.systemRole && role.entityId != null &&
        Number(role.entityId) === Number(entidadeId);
    });
  }

  function iniciarUtilizadores() {
    var $tbody = $("[data-lista-utilizadores]");
    if (!$tbody.length || estado.carregando) return;
    estado.carregando = true;
    estado.utilizadores = [];
    estado.roles = [];
    estado.entidades = [];
    estado.derivacoesPorEntidade = {};
    estado.equipasPorDerivacao = {};

    admin.linhaMensagem($tbody, "A carregar utilizadores…", 8);

    var pedidos = [
      API.listarUtilizadores().done(function (dados) {
        estado.utilizadores = $.isArray(dados) ? dados : [];
      }),
      API.listarPerfis().done(function (dados) {
        estado.roles = $.isArray(dados) ? dados : [];
      }),
      API.listarEntidades().done(function (dados) {
        estado.entidades = $.isArray(dados) ? dados : [];
      })
    ];
    var restantes = pedidos.length;
    var erros = [];
    $.each(pedidos, function (_, pedido) {
      pedido.fail(function (xhr) {
        erros.push(API.mensagemErro(xhr));
      }).always(function () {
        restantes -= 1;
        if (restantes > 0) return;
        estado.carregando = false;
        preencherOpcoesRole();
        preencherOpcoesResponsavel();
        renderizarUtilizadores();
        if (erros.length) {
          admin.toast(erros[0], "erro");
        }
      });
    });
  }

  function encontrarRole(id) {
    return $.grep(estado.roles, function (role) {
      return Number(role.id) === Number(id);
    })[0] || null;
  }

  function encontrarUtilizador(id) {
    return $.grep(estado.utilizadores, function (user) {
      return Number(user.id) === Number(id);
    })[0] || null;
  }

  function encontrarEntidade(id) {
    return $.grep(estado.entidades, function (entidade) {
      return Number(entidade.id) === Number(id);
    })[0] || null;
  }

  function analiseRole(role) {
    if (!role) return { tipo: "indefinido" };
    var nome = String(role.name || "").toUpperCase();
    if (role.systemRole && nome === "CIDADAO") return { tipo: "cidadao" };
    if (role.systemRole) return { tipo: "sistema" };
    if (role.entityId) return { tipo: "entidade", entityId: role.entityId };
    return { tipo: "global" };
  }

  function carregarDerivacoesEntidade(entityId) {
    var chave = String(entityId || "");
    if (!chave) return $.Deferred().resolve([]).promise();
    if (estado.derivacoesPorEntidade[chave]) {
      return $.Deferred().resolve(estado.derivacoesPorEntidade[chave]).promise();
    }
    return API.derivacoesEntidade(entityId).then(function (dados) {
      estado.derivacoesPorEntidade[chave] = $.isArray(dados) ? dados : [];
      return estado.derivacoesPorEntidade[chave];
    });
  }

  function carregarEquipasDerivacao(derivacaoId) {
    var chave = String(derivacaoId || "");
    if (!chave) return $.Deferred().resolve([]).promise();
    if (estado.equipasPorDerivacao[chave]) {
      return $.Deferred().resolve(estado.equipasPorDerivacao[chave]).promise();
    }
    return API.equipasDerivacao(derivacaoId).then(function (dados) {
      estado.equipasPorDerivacao[chave] = $.isArray(dados) ? dados : [];
      return estado.equipasPorDerivacao[chave];
    });
  }

  function preencherOpcoesRole(seleccionada, roleActual) {
    var $select = $("#dialogo-utilizador [name='roleId']");
    var roles = rolesDisponiveis();
    $select.empty().append($("<option>").val("").text("Selecione um perfil"));
    $.each(roles, function (_, role) {
      $select.append(
        $("<option>").val(role.id).text(
          admin.descricaoPerfil(role) +
          (role.systemRole ? " · sistema" : (role.entityId ? " · entidade" : " · global"))
        )
      );
    });
    var idActual = seleccionada || (roleActual && roleActual.id);
    if (idActual && !$select.find("option").filter(function () {
      return Number($(this).val()) === Number(idActual);
    }).length) {
      var role = roleActual || encontrarRole(idActual);
      if (role) {
        $select.append($("<option>").val(role.id).text(
          admin.descricaoPerfil(role) + " · perfil actual"
        ));
      }
    }
    if (idActual) $select.val(idActual);
  }

  function preencherOpcoesResponsavel(seleccionada) {
    var $select = $("#dialogo-utilizador [name='responsibleId']");
    var lista = estado.entidades;
    if (modoEntidade()) {
      var user = utilizadorSessao();
      var entidadeId = user && user.responsibleId;
      lista = $.grep(estado.entidades, function (entidade) {
        return Number(entidade.id) === Number(entidadeId);
      });
    }
    $select.empty().append($("<option>").val("").text("Sem entidade"));
    $.each(lista, function (_, entidade) {
      $select.append($("<option>").val(entidade.id).text(entidade.name || ("Entidade #" + entidade.id)));
    });
    if (seleccionada) $select.val(seleccionada);
  }

  function roleSelecionada($form) {
    var id = Number($form.find("[name='roleId']").val());
    return id ? encontrarRole(id) : null;
  }

  function limparSelect($select, texto) {
    $select.empty().append($("<option>").val("").text(texto)).val("").prop("disabled", true);
  }

  function preencherDerivacoes($form, entidadeId, seleccionada, equipaSeleccionada) {
    var $derivacao = $form.find("[name='derivationId']");
    var $equipa = $form.find("[name='teamId']");
    limparSelect($equipa, "Sem equipa");
    if (!entidadeId) {
      limparSelect($derivacao, "Sem derivação");
      return;
    }
    $derivacao.empty().append($("<option>").val("").text("A carregar derivações…")).prop("disabled", true);
    carregarDerivacoesEntidade(entidadeId)
      .done(function (lista) {
        if (Number($form.find("[name='responsibleId']").val()) !== Number(entidadeId) &&
            analiseRole(roleSelecionada($form)).tipo !== "entidade") return;
        $derivacao.empty().append($("<option>").val("").text("Sem derivação"));
        $.each(lista, function (_, derivacao) {
          $derivacao.append(
            $("<option>").val(derivacao.id).text(
              derivacao.name + (derivacao.parentDerivationName ? " (" + derivacao.parentDerivationName + ")" : "")
            )
          );
        });
        if (seleccionada) $derivacao.val(seleccionada);
        $derivacao.prop("disabled", !lista.length);
        preencherEquipas($form, $derivacao.val(), equipaSeleccionada);
      })
      .fail(function () {
        limparSelect($derivacao, "Derivações indisponíveis");
      });
  }

  function preencherEquipas($form, derivacaoId, seleccionada) {
    var $equipa = $form.find("[name='teamId']");
    if (!derivacaoId) {
      limparSelect($equipa, "Sem equipa");
      return;
    }
    $equipa.empty().append($("<option>").val("").text("A carregar equipas…")).prop("disabled", true);
    carregarEquipasDerivacao(derivacaoId)
      .done(function (lista) {
        if (String($form.find("[name='derivationId']").val()) !== String(derivacaoId)) return;
        $equipa.empty().append($("<option>").val("").text("Sem equipa"));
        $.each(lista, function (_, equipa) {
          $equipa.append(
            $("<option>").val(equipa.id).text(
              equipa.name + (equipa.leaderName ? " · chefe: " + equipa.leaderName : "")
            )
          );
        });
        if (seleccionada) $equipa.val(seleccionada);
        $equipa.prop("disabled", !lista.length);
      })
      .fail(function () {
        limparSelect($equipa, "Equipas indisponíveis");
      });
  }

  function atualizarCampoResponsavel($form, seleccoes) {
    seleccoes = seleccoes || {};
    var role = roleSelecionada($form);
    var analise = analiseRole(role);
    var $responsavel = $form.find("[name='responsibleId']");
    var $derivacao = $form.find("[name='derivationId']");
    var $equipa = $form.find("[name='teamId']");
    var $campoResp = $responsavel.closest(".campo");
    var $campoDeriv = $derivacao.closest(".campo");
    var $campoEquipa = $equipa.closest(".campo");
    var $rotulo = $form.find("[data-rotulo-responsavel]");
    var $ajuda = $form.find("[data-ajuda-responsavel]");

    $campoResp.removeClass("campo--erro");
    $campoDeriv.removeClass("campo--erro");
    $campoEquipa.removeClass("campo--erro");

    if (modoEntidade() && analise.tipo !== "indefinido") {
      var sessao = utilizadorSessao();
      var entidadeSessao = sessao && sessao.responsibleId;
      if (entidadeSessao) {
        preencherOpcoesResponsavel(entidadeSessao);
        $responsavel.val(entidadeSessao).prop("disabled", true).prop("required", true);
        $rotulo.text("Entidade responsável *");
        $ajuda.text("Definida pela entidade da sessão.");
        preencherDerivacoes($form, entidadeSessao, seleccoes.derivationId, seleccoes.teamId);
        return;
      }
    }

    if (analise.tipo === "indefinido") {
      $responsavel.val("").prop("disabled", true).prop("required", false);
      limparSelect($derivacao, "Sem derivação");
      limparSelect($equipa, "Sem equipa");
      $rotulo.text("Entidade responsável");
      $ajuda.text("Seleccione primeiro o perfil.");
      return;
    }

    if (analise.tipo === "cidadao") {
      $responsavel.val("").prop("disabled", true).prop("required", false);
      limparSelect($derivacao, "Sem derivação");
      limparSelect($equipa, "Sem equipa");
      $rotulo.text("Entidade responsável");
      $ajuda.text("Contas de cidadão não têm vínculo institucional.");
      return;
    }

    if (analise.tipo === "sistema") {
      $responsavel.val("").prop("disabled", true).prop("required", false);
      limparSelect($derivacao, "Sem derivação");
      limparSelect($equipa, "Sem equipa");
      $rotulo.text("Entidade responsável");
      $ajuda.text("Perfis de sistema não têm entidade, derivação nem equipa.");
      return;
    }

    if (analise.tipo === "entidade") {
      preencherOpcoesResponsavel(analise.entityId);
      $responsavel.val(analise.entityId).prop("disabled", true).prop("required", true);
      $rotulo.text("Entidade responsável *");
      $ajuda.text("Definida pelo perfil de entidade selecionado.");
      preencherDerivacoes($form, analise.entityId, seleccoes.derivationId, seleccoes.teamId);
      return;
    }

    /* Perfil global personalizado: entidade opcional. */
    preencherOpcoesResponsavel(seleccoes.responsibleId || "");
    $responsavel.prop("disabled", false).prop("required", false);
    $rotulo.text("Entidade responsável");
    $ajuda.text("Opcional. Sem entidade, o utilizador não tem vínculo institucional.");
    var entidadeSeleccionada = $responsavel.val();
    if (entidadeSeleccionada) {
      preencherDerivacoes($form, entidadeSeleccionada, seleccoes.derivationId, seleccoes.teamId);
    } else {
      limparSelect($derivacao, "Sem derivação");
      limparSelect($equipa, "Sem equipa");
    }
  }

  function nomeRoleUtilizador(user) {
    var role = encontrarRole(user.roleId);
    if (role) return admin.descricaoPerfil(role);
    return user.role || "—";
  }

  function renderizarUtilizadores() {
    var $tbody = $("[data-lista-utilizadores]");
    if (!$tbody.length) return;

    var podeGerir = podeGerirUtilizadores();
    $("[data-novo-utilizador]").prop("hidden", !podeGerir);
    var termo = $.trim($("[data-pesquisa-utilizadores]").val() || "").toLowerCase();
    var ativos = 0;
    var inativos = 0;
    var visiveis = 0;
    $tbody.empty();

    $.each(estado.utilizadores, function (_, user) {
      if (user.active) ativos += 1;
      else inativos += 1;

      var nome = admin.nomeCompleto(user) || user.email || "Utilizador";
      var perfil = nomeRoleUtilizador(user);
      var texto = [
        nome, user.email || "", perfil, user.contact || "",
        user.responsibleName || "", user.derivationName || "", user.teamName || ""
      ].join(" ").toLowerCase();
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

      $linha.append($("<td>").attr("data-label", "Perfil").text(perfil));
      $linha.append($("<td>").attr("data-label", "Entidade").text(user.responsibleName || "—"));
      $linha.append($("<td>").attr("data-label", "Derivação").text(user.derivationName || "—"));
      $linha.append($("<td>").attr("data-label", "Equipa").text(user.teamName || "—"));
      $linha.append($("<td>").attr("data-label", "Contacto").text(user.contact || "—"));

      var $estado = $("<span>")
        .addClass("selo " + (user.active ? "selo--resolvida" : "selo--neutro"))
        .text(user.active ? "Ativo" : "Inativo");
      $linha.append($("<td>").attr("data-label", "Estado").append($estado));

      var $acoes = $("<span>").addClass("flex");
      var sessao = utilizadorSessao();
      if (podeGerir) {
        $acoes.append(admin.botao("Editar", "data-editar-utilizador", user.id, "btn btn--pequeno btn--secundario"));
      }
      if (admin.temPermissao("MANAGE_USERS") || (sessao && Number(sessao.id) === Number(user.id))) {
        $acoes.append(admin.botao("Password", "data-password-utilizador", user.id, "btn btn--pequeno btn--texto"));
      }
      if (podeGerir) {
        $acoes.append(admin.botao("Remover", "data-remover-utilizador", user.id, "btn btn--pequeno btn--texto"));
      }
      $linha.append($("<td>").attr("data-label", "Ações").append($acoes));

      $tbody.append($linha);
    });

    if (!visiveis) {
      admin.linhaMensagem($tbody, termo ? "Nenhum utilizador corresponde à pesquisa." : "Ainda não existem utilizadores.", 8);
    }

    $("[data-total-utilizadores]").text(estado.utilizadores.length);
    $("[data-ativos-utilizadores]").text(ativos);
    $("[data-inativos-utilizadores]").text(inativos);
    $("[data-contagem-utilizadores]").text(visiveis + " de " + estado.utilizadores.length + " utilizadores");
  }

  function abrirDialogoUtilizador(id) {
    var $dialogo = $("#dialogo-utilizador");
    var $form = $dialogo.find("[data-form-utilizador]");
    var user = id ? encontrarUtilizador(id) : null;
    if (!$dialogo.length) return;
    if (!podeGerirUtilizadores()) return;

    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.removeData("utilizador-id");
    $dialogo.find("[data-erro-utilizador]").prop("hidden", true).text("");
    $dialogo.find("#titulo-utilizador").text(user ? "Editar utilizador" : "Novo utilizador");
    $dialogo.find("[data-campo-password]").prop("hidden", Boolean(user));
    $dialogo.find("[name='password']").prop("required", !user);
    $form.find("[name='active']").prop("checked", user ? Boolean(user.active) : true);

    preencherOpcoesRole(user ? user.roleId : "", user ? encontrarRole(user.roleId) : null);
    preencherOpcoesResponsavel(user ? user.responsibleId : "");

    if (user) {
      $dialogo.data("utilizador-id", user.id);
      $form.find("[name='name']").val(user.name || "");
      $form.find("[name='lastname']").val(user.lastname || "");
      $form.find("[name='email']").val(user.email || "");
      $form.find("[name='contact']").val(user.contact || "");
      $form.find("[name='roleId']").val(user.roleId || "");
      $form.find("[name='responsibleId']").val(user.responsibleId || "");
      atualizarCampoResponsavel($form, {
        responsibleId: user.responsibleId,
        derivationId: user.derivationId,
        teamId: user.teamId
      });
    } else {
      atualizarCampoResponsavel($form);
    }

    if (!$dialogo[0].open) $dialogo[0].showModal();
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
    var role = roleSelecionada($form);
    var analise = analiseRole(role);
    var responsibleRaw = $form.find("[name='responsibleId']").val();
    var derivationRaw = $form.find("[name='derivationId']").val();
    var teamRaw = $form.find("[name='teamId']").val();
    var temVinculo = analise.tipo === "entidade" || analise.tipo === "global";
    var responsibleId = null;
    if (analise.tipo === "entidade") responsibleId = Number(analise.entityId);
    else if (analise.tipo === "global" && responsibleRaw) responsibleId = Number(responsibleRaw);

    return {
      name: $.trim($form.find("[name='name']").val()),
      lastname: $.trim($form.find("[name='lastname']").val()),
      email: $.trim($form.find("[name='email']").val()),
      contact: admin.normalizarContacto($form.find("[name='contact']").val()),
      roleId: roleRaw ? Number(roleRaw) : null,
      responsibleId: responsibleId,
      active: $form.find("[name='active']").prop("checked"),
      _organizacao: {
        derivationId: temVinculo && responsibleId && derivationRaw ? Number(derivationRaw) : null,
        teamId: temVinculo && responsibleId && derivationRaw && teamRaw ? Number(teamRaw) : null
      }
    };
  }

  function carregarUtilizadores() {
    estado.carregando = false;
    iniciarUtilizadores();
  }

  $(document).on("change", "#dialogo-utilizador [name='roleId']", function () {
    atualizarCampoResponsavel($(this).closest("form"), {
      responsibleId: "",
      derivationId: "",
      teamId: ""
    });
  });

  $(document).on("change", "#dialogo-utilizador [name='responsibleId']", function () {
    atualizarCampoResponsavel($(this).closest("form"), {
      responsibleId: $(this).val()
    });
  });

  $(document).on("change", "#dialogo-utilizador [name='derivationId']", function () {
    var $form = $(this).closest("form");
    preencherEquipas($form, $(this).val(), "");
  });

  $(document).on("click", "[data-novo-utilizador]", function () {
    abrirDialogoUtilizador(null);
  });

  $(document).on("click", "[data-editar-utilizador]", function () {
    abrirDialogoUtilizador(Number($(this).attr("data-editar-utilizador")));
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
      $erro.text(editando
        ? "Preencha os campos assinalados."
        : "Preencha os campos e uma palavra-passe com pelo menos 8 caracteres.")
        .prop("hidden", false);
      return;
    }

    var dados = dadosUtilizador($form);
    var organizacao = dados._organizacao;
    delete dados._organizacao;
    var original = editando ? encontrarUtilizador(id) : null;
    if (editando && original && Number(dados.roleId) === Number(original.roleId)) {
      delete dados.roleId;
    }
    if (!editando) {
      dados.password = $form.find("[name='password']").val();
      if (dados.responsibleId == null) delete dados.responsibleId;
      if (!organizacao.derivationId) delete dados.derivationId;
      else dados.derivationId = organizacao.derivationId;
      if (!organizacao.teamId) delete dados.teamId;
      else dados.teamId = organizacao.teamId;
    }

    $botao.prop("disabled", true);
    var pedido = editando ? API.atualizarUtilizador(id, dados) : API.criarUtilizador(dados);
    pedido
      .then(function (resultado) {
        if (!editando) return resultado;
        return API.atualizarOrganizacao(id, organizacao);
      })
      .done(function () {
        $dialogo[0].close();
        admin.toast(editando ? "Utilizador actualizado." : "Utilizador criado.");
        carregarUtilizadores();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr) || "Não foi possível guardar o utilizador.")
          .prop("hidden", false);
        if (editando) carregarUtilizadores();
      })
      .always(function () {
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
    API.alterarPasswordUtilizador(id, password)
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
    API.removerUtilizador(id)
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
