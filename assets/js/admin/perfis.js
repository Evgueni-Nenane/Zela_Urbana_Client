/* Zela Urbana · administração (perfis e permissões)
   CRUD de perfis/roles globais e de entidade, com permissões reais do backend. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();

  var estado = {
    perfis: [],
    permissoes: [],
    entidades: [],
    utilizadores: [],
    usersDisponiveis: false,
    filtroEntidade: null,
    carregando: false
  };

  function modoEntidade() {
    return admin.emModoEntidade();
  }

  function utilizadorSessao() {
    return admin.utilizadorSessaoActual();
  }

  function encontrarEntidade(id) {
    return $.grep(estado.entidades, function (entidade) {
      return Number(entidade.id) === Number(id);
    })[0] || null;
  }

  function podeGerirEntidade(entityId) {
    if (!entityId || !modoEntidade()) return false;
    return admin.ehChefeEntidade(encontrarEntidade(entityId));
  }

  function podeCriarPerfil() {
    if (modoEntidade()) {
      var user = utilizadorSessao();
      return Boolean(user && podeGerirEntidade(user.responsibleId));
    }
    return admin.temPermissao("MANAGE_GLOBAL_ROLES");
  }

  function iniciarPermissoes() {
    var $lista = $("[data-lista-perfis]");
    if (!$lista.length || estado.carregando) return;

    var parametros = ZELA.util.parametros().params || {};
    var user = utilizadorSessao();
    estado = {
      perfis: [],
      permissoes: [],
      entidades: [],
      utilizadores: [],
      usersDisponiveis: false,
      filtroEntidade: modoEntidade()
        ? (user && user.responsibleId ? Number(user.responsibleId) : -1)
        : (parametros.entidade ? Number(parametros.entidade) : null),
      carregando: true
    };
    $lista.html('<p class="texto-suave">A carregar perfis…</p>');
    $("[data-catalogo-permissoes]").html('<p class="texto-suave">A carregar permissões…</p>');
    atualizarResumo();

    var pedidos = [];
    var etiquetas = [];
    function pedir(etiqueta, promessa) {
      etiquetas.push(etiqueta);
      pedidos.push(promessa);
    }

    pedir("perfis", API.listarPerfis()
      .done(function (dados) { estado.perfis = $.isArray(dados) ? dados : []; }));
    pedir("permissoes", API.listarPermissoes()
      .done(function (dados) { estado.permissoes = $.isArray(dados) ? dados : []; }));
    pedir("entidades", API.listarEntidades()
      .done(function (dados) { estado.entidades = $.isArray(dados) ? dados : []; }));
    pedir("utilizadores", API.listarUtilizadores()
      .done(function (dados) {
        estado.utilizadores = $.isArray(dados) ? dados : [];
        estado.usersDisponiveis = true;
      })
      .fail(function () {
        estado.utilizadores = [];
        estado.usersDisponiveis = false;
      }));

    var restantes = pedidos.length;
    var erros = [];
    $.each(pedidos, function (indice, promessa) {
      promessa.fail(function (xhr) {
        erros.push({ etiqueta: etiquetas[indice], mensagem: API.mensagemErro(xhr) });
      }).always(function () {
        restantes -= 1;
        if (restantes > 0) return;
        estado.carregando = false;
        renderizarPerfis();
        renderizarCatalogoPermissoes();
        if (erros.length) {
          var erroPerfis = $.grep(erros, function (e) { return e.etiqueta === "perfis"; })[0];
          if (erroPerfis) {
            $lista.html($("<p>").addClass("texto-suave").text(erroPerfis.mensagem));
          }
          admin.toast(erros[0].mensagem, "erro");
        }
      });
    });
  }

  function perfisVisiveis() {
    return $.grep(estado.perfis, function (role) {
      if (modoEntidade() && !podeGerirEntidade(role.entityId)) return false;
      if (!estado.filtroEntidade) return true;
      return Number(role.entityId) === Number(estado.filtroEntidade);
    });
  }

  function encontrarPerfil(id) {
    return $.grep(estado.perfis, function (role) {
      return Number(role.id) === Number(id);
    })[0] || null;
  }

  function contagemUtilizadores(role) {
    if (!estado.usersDisponiveis) return null;
    return $.grep(estado.utilizadores, function (user) {
      return Number(user.roleId) === Number(role.id);
    }).length;
  }

  function podeEditarPerfil(role) {
    if (!role || role.systemRole) return false;
    if (role.entityId) return podeGerirEntidade(role.entityId);
    return !modoEntidade() && admin.temPermissao("MANAGE_GLOBAL_ROLES");
  }

  function atualizarResumo() {
    var perfis = perfisVisiveis();
    var globais = $.grep(perfis, function (role) { return !role.entityId; }).length;
    var entidade = perfis.length - globais;
    $("[data-total-perfis]").text(perfis.length);
    $("[data-total-perfis-globais]").text(globais);
    $("[data-total-perfis-entidade]").text(entidade);
    $("[data-total-permissoes]").text(estado.permissoes.length);

    var podeCriar = podeCriarPerfil();
    $("[data-novo-perfil]").prop("hidden", !podeCriar);
    var $aviso = $("[data-aviso-leitura-perfis]");
    if ($aviso.length) {
      var aviso = modoEntidade()
        ? "Apenas o chefe da entidade pode criar, editar ou remover perfis da entidade."
        : "Os perfis de entidade são geridos pelo chefe da entidade e ficam aqui apenas em leitura." +
          (admin.temPermissao("MANAGE_GLOBAL_ROLES") ? " Os perfis globais continuam a poder ser geridos." : "");
      $aviso.prop("hidden", modoEntidade() && podeCriar).text(aviso);
    }

    var $filtro = $("[data-filtro-entidade-perfis]");
    if (modoEntidade()) {
      $filtro.prop("hidden", true).empty();
    } else if (estado.filtroEntidade) {
      var ent = encontrarEntidade(estado.filtroEntidade);
      $filtro.prop("hidden", false).empty()
        .append($("<span>").text("A mostrar perfis de " +
          (ent ? ent.name : "entidade #" + estado.filtroEntidade) + ". "))
        .append($("<a>").attr("href", ZELA.util.hrefRota("permissoes")).text("Ver todos os perfis"));
    } else {
      $filtro.prop("hidden", true).empty();
    }
  }

  function renderizarPerfis() {
    var $lista = $("[data-lista-perfis]");
    if (!$lista.length) return;
    $lista.empty();
    var perfis = perfisVisiveis();

    $.each(perfis, function (_, role) {
      var quantidade = contagemUtilizadores(role);
      var $cartao = $("<article>").addClass("perfil-admin").attr("data-perfil", role.id);

      var $topo = $("<div>").addClass("perfil-admin__topo");
      var $identidade = $("<div>");
      $identidade.append($("<strong>").text(role.name || "—"));
      $identidade.append($("<span>").text(
        role.systemRole ? "Perfil de sistema" :
          (role.entityName ? "Entidade · " + role.entityName : "Âmbito global")
      ));
      $topo.append($identidade);
      if (quantidade !== null) {
        $topo.append($("<span>").addClass("perfil-admin__contagem").text(quantidade));
      }
      $cartao.append($topo);
      $cartao.append($("<p>").text(role.description || "Sem descrição."));

      var $tags = $("<div>").addClass("escopo-tags");
      $tags.append($("<span>").addClass("chip chip--pequeno").text(
        role.systemRole ? "Sistema" : (role.entityId ? "Entidade" : "Global")
      ));
      $tags.append($("<span>").addClass("chip chip--pequeno").text(
        (role.permissions || []).length + (role.permissions && role.permissions.length === 1 ? " permissão" : " permissões")
      ));
      $cartao.append($tags);

      var $permissoes = $("<div>").addClass("escopo-tags margem-topo");
      if (role.permissions && role.permissions.length) {
        $.each(role.permissions, function (_, permissao) {
          $permissoes.append($("<span>").addClass("chip chip--pequeno")
            .attr("title", permissao.name)
            .text(admin.rotuloPermissao(permissao.name)));
        });
      } else {
        $permissoes.append($("<span>").addClass("texto-suave texto-pequeno").text("Sem permissões atribuídas."));
      }
      $cartao.append($permissoes);

      if (quantidade !== null) {
        var $meta = $("<div>").addClass("perfil-admin__permissoes");
        $meta.append(
          $('<span><svg class="icone" aria-hidden="true"><use href="../assets/fa/icones.svg#fa-users"></use></svg></span>')
            .append(document.createTextNode(" " + quantidade + " utilizador" + (quantidade === 1 ? "" : "es")))
        );
        $cartao.append($meta);
      }

      if (podeEditarPerfil(role)) {
        var $acoes = $("<div>").addClass("acoes margem-topo");
        $acoes.append(admin.botao("Editar", "data-editar-perfil", role.id, "btn btn--pequeno btn--secundario"));
        $acoes.append(admin.botao("Remover", "data-remover-perfil", role.id, "btn btn--pequeno btn--texto"));
        $cartao.append($acoes);
      } else if (role.systemRole) {
        $cartao.append($("<p>").addClass("texto-pequeno texto-suave margem-topo")
          .text("Perfis de sistema não podem ser alterados nem removidos."));
      } else if (role.entityId) {
        $cartao.append($("<p>").addClass("texto-pequeno texto-suave margem-topo")
          .text(modoEntidade()
            ? "Apenas o chefe da entidade pode alterar ou remover este perfil."
            : "Perfil de entidade em leitura: é gerido pelo chefe da entidade."));
      }

      $lista.append($cartao);
    });

    if (!perfis.length) {
      $lista.append($("<p>").addClass("texto-suave").text(
        estado.filtroEntidade ? "Esta entidade ainda não tem perfis próprios." : "Ainda não existem perfis registados."
      ));
    }
    atualizarResumo();
  }

  function renderizarCatalogoPermissoes() {
    var $alvo = $("[data-catalogo-permissoes]");
    if (!$alvo.length) return;
    $alvo.empty();

    if (!estado.permissoes.length) {
      $alvo.html('<p class="texto-suave">Não foi possível carregar o catálogo de permissões.</p>');
      return;
    }

    var globais = $.grep(estado.permissoes, function (p) { return !p.entityAssignable; });
    var entidade = $.grep(estado.permissoes, function (p) { return p.entityAssignable; });

    function cartao(titulo, nota, itens) {
      var $cartao = $("<article>").addClass("cartao");
      var $topo = $("<div>").addClass("cartao__topo");
      $topo.append($("<div>")
        .append($("<h2>").addClass("cartao__titulo").text(titulo))
        .append($("<p>").addClass("cartao__nota").text(nota)));
      $topo.append($("<span>").addClass("selo selo--neutro").text(
        itens.length + (itens.length === 1 ? " permissão" : " permissões")
      ));
      $cartao.append($topo);
      var $lista = $("<div>").addClass("permissao-lista");
      $.each(itens, function (_, permissao) {
        var $item = $("<div>").addClass("permissao-item");
        $item.append($("<span>").text(admin.rotuloPermissao(permissao.name)));
        $item.append($("<b>").text(permissao.name));
        if (permissao.description) {
          $item.attr("title", permissao.description);
        }
        $lista.append($item);
      });
      $cartao.append($lista);
      return $cartao;
    }

    var $grade = $("<div>").addClass("permissoes-grade");
    if (!modoEntidade()) {
      $grade.append(cartao(
        "Permissões globais",
        "Permissões reservadas a perfis globais e a perfis com responsabilidade sobre toda a plataforma.",
        globais
      ));
    }
    $grade.append(cartao(
      "Permissões de entidade",
      "Permissões que podem ser atribuídas a perfis criados por uma entidade responsável.",
      entidade
    ));
    $alvo.append($grade);
  }

  function preencherEntidadesPerfil(selecionada) {
    var $select = $("#dialogo-perfil [name='entityId']");
    $select.empty();
    if (modoEntidade()) {
      var user = utilizadorSessao();
      var id = (user && user.responsibleId) || seleccionada || "";
      var entidade = encontrarEntidade(id);
      $select.append($("<option>").val(id).text(entidade ? entidade.name : "Entidade da sessão"));
      $select.val(id).prop("disabled", true);
      return;
    }
    $select.append($("<option>").val("").text("Âmbito global"));
    $select.val("").prop("disabled", true);
  }

  function permissoesDisponiveis(entidadeId) {
    if (!entidadeId) return estado.permissoes;
    return $.grep(estado.permissoes, function (permissao) {
      return Boolean(permissao.entityAssignable);
    });
  }

  function renderizarPermissoesDialogo(entidadeId, seleccionadas) {
    var $alvo = $("#dialogo-perfil [data-permissoes-perfil]");
    $alvo.empty();
    var disponiveis = permissoesDisponiveis(entidadeId);
    var idsSeleccionados = $.map(seleccionadas || [], function (id) { return Number(id); });
    if (!disponiveis.length) {
      $alvo.append($("<p>").addClass("texto-suave texto-pequeno").text("Sem permissões disponíveis para este âmbito."));
      return;
    }
    $.each(disponiveis, function (_, permissao) {
      var $label = $("<label>").addClass("flex");
      var marcada = idsSeleccionados.indexOf(Number(permissao.id)) !== -1;
      $label.append($("<input>").attr({
        type: "checkbox",
        name: "permissionIds",
        value: permissao.id
      }).prop("checked", marcada));
      $label.append($("<span>").text(
        admin.rotuloPermissao(permissao.name) +
        (permissao.entityAssignable ? "" : " · global")
      ));
      $alvo.append($label);
    });
  }

  function abrirDialogoPerfil(id) {
    var $dialogo = $("#dialogo-perfil");
    var $form = $dialogo.find("[data-form-perfil]");
    var role = id ? encontrarPerfil(id) : null;
    if (id && (!role || !podeEditarPerfil(role))) return;
    if (!id && !podeCriarPerfil()) return;
    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.removeData("perfil-id");
    $dialogo.find("[data-erro-perfil]").prop("hidden", true).text("");
    $dialogo.find("#titulo-perfil").text(role ? "Editar perfil" : "Novo perfil");
    $dialogo.find("[data-form-perfil] button[type='submit']")
      .text(role ? "Guardar alterações" : "Criar perfil");

    var entidadeId = modoEntidade()
      ? ((utilizadorSessao() || {}).responsibleId || "")
      : "";
    preencherEntidadesPerfil(entidadeId);
    $dialogo.find("[data-campo-entidade-perfil]").prop("hidden", true);
    $dialogo.find("[data-ajuda-entidade-perfil]").prop("hidden", true).text("");

    if (role) {
      $dialogo.data("perfil-id", role.id);
      $form.find("[name='name']").val(role.name || "");
      $form.find("[name='description']").val(role.description || "");
    }
    var seleccionadas = role ? $.map(role.permissions || [], function (p) { return p.id; }) : [];
    renderizarPermissoesDialogo(entidadeId, seleccionadas);
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  $(document).on("click", "[data-novo-perfil]", function () {
    abrirDialogoPerfil(null);
  });

  $(document).on("click", "[data-editar-perfil]", function () {
    abrirDialogoPerfil(Number($(this).attr("data-editar-perfil")));
  });

  $(document).on("change", "#dialogo-perfil [name='entityId']", function () {
    var entidadeId = $(this).val();
    var marcadas = $.map($("#dialogo-perfil [name='permissionIds']:checked"), function (el) {
      return Number($(el).val());
    });
    renderizarPermissoesDialogo(entidadeId, marcadas);
  });

  $(document).on("submit", "[data-form-perfil]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var id = $dialogo.data("perfil-id");
    var editando = Boolean(id);
    var $erro = $dialogo.find("[data-erro-perfil]");
    var nome = $.trim($form.find("[name='name']").val());
    var descricao = $.trim($form.find("[name='description']").val());
    $erro.prop("hidden", true).text("");

    if (!nome || !descricao) {
      $form.find("[name='name']").closest(".campo").toggleClass("campo--erro", !nome);
      $form.find("[name='description']").closest(".campo").toggleClass("campo--erro", !descricao);
      $erro.text("Preencha o nome e a descrição do perfil.").prop("hidden", false);
      return;
    }
    $form.find("[name='name'], [name='description']").closest(".campo").removeClass("campo--erro");

    var roleOriginal = editando ? encontrarPerfil(id) : null;
    if (editando && (!roleOriginal || !podeEditarPerfil(roleOriginal))) {
      $erro.text("Não tem permissão para alterar este perfil.").prop("hidden", false);
      return;
    }
    if (!editando && !podeCriarPerfil()) {
      $erro.text("Não tem permissão para criar perfis neste âmbito.").prop("hidden", false);
      return;
    }
    var entidadeId = modoEntidade()
      ? Number((utilizadorSessao() || {}).responsibleId)
      : Number($form.find("[name='entityId']").val());
    var permissionIds = $.map($form.find("[name='permissionIds']:checked"), function (el) {
      return Number($(el).val());
    });
    var dados = {
      name: nome,
      description: descricao,
      permissionIds: permissionIds
    };
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    var pedido;
    if (editando) {
      pedido = API.atualizarPerfil(id, dados);
    } else if (entidadeId) {
      pedido = API.criarPerfilEntidade(entidadeId, dados);
    } else {
      pedido = API.criarPerfil(dados);
    }

    pedido
      .done(function () {
        $dialogo[0].close();
        admin.toast(editando ? "Perfil actualizado." : "Perfil criado.");
        estado.carregando = false;
        iniciarPermissoes();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-remover-perfil]", function () {
    var role = encontrarPerfil(Number($(this).attr("data-remover-perfil")));
    if (!role) return;
    if (!podeEditarPerfil(role)) {
      admin.toast("Não tem permissão para remover este perfil.", "erro");
      return;
    }
    var $dialogo = $("#dialogo-remover-perfil");
    $dialogo.data("perfil-id", role.id);
    $dialogo.find("[data-nome-remover-perfil]").text(role.name || "este perfil");
    $dialogo.find("[data-erro-remocao-perfil]").prop("hidden", true).text("");
    if (!$dialogo[0].open) $dialogo[0].showModal();
  });

  $(document).on("click", "[data-confirmar-remocao-perfil]", function () {
    var $dialogo = $("#dialogo-remover-perfil");
    var id = $dialogo.data("perfil-id");
    var $erro = $dialogo.find("[data-erro-remocao-perfil]");
    var $botao = $(this);
    $botao.prop("disabled", true);
    API.removerPerfil(id)
      .done(function () {
        $dialogo[0].close();
        admin.toast("Perfil removido.");
        estado.carregando = false;
        iniciarPermissoes();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  admin.perfis = {
    iniciar: iniciarPermissoes,
    renderizar: renderizarPerfis
  };
})(window, jQuery);
