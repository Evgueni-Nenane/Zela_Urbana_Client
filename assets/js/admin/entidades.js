/* Zela Urbana · administração (entidades responsáveis)
   CRUD de entidades, chefe, categorias e âmbitos territoriais. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var carregando = false;
  var entidadesLista = [];
  var categorias = [];
  var candidatosChefe = [];

  function iniciarEntidades() {
    var $tbody = $("[data-lista-entidades]");
    if (!$tbody.length || carregando) return;
    carregando = true;
    admin.linhaMensagem($tbody, "A carregar entidades…", 6);

    var pedidoEntidades = API.listarEntidades();
    var pedidoCategorias = API.categorias();
    var pedidoUtilizadores = API.listarUtilizadores().then(
      function (dados) { return { lista: $.isArray(dados) ? dados : [] }; },
      function () { return { lista: [] }; }
    );

    $.when(pedidoEntidades, pedidoCategorias, pedidoUtilizadores)
      .done(function (rEntidades, rCategorias, rUsers) {
        entidadesLista = $.isArray(rEntidades[0]) ? rEntidades[0] : [];
        categorias = $.isArray(rCategorias[0]) ? rCategorias[0] : [];
        var utilizadores = rUsers && $.isArray(rUsers.lista) ? rUsers.lista : [];
        candidatosChefe = $.grep(utilizadores, function (user) {
          var perfil = String(user.role || "").toUpperCase();
          return user.active && !user.responsibleId &&
            perfil !== "ADMIN" && perfil !== "CIDADAO";
        });
        renderizarEntidades();
        preencherCategorias();
      }).fail(function (xhr) {
      admin.linhaMensagem($tbody, API.mensagemErro(xhr), 6);
      admin.toast(API.mensagemErro(xhr), "erro");
    }).always(function () {
      carregando = false;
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

      var $contacto = $("<span>").addClass("entidade-nome");
      $contacto.append($("<strong>").text(entidade.contact || "—"));
      $contacto.append($("<span>").text(entidade.email || "—"));
      $linha.append($("<td>").attr("data-label", "Contacto").append($contacto));

      $linha.append($("<td>").attr("data-label", "Chefe").text(entidade.headUserName || "—"));

      var categoriasTexto = $.map(entidade.categories || [], function (c) { return c.name; }).join(", ");
      $linha.append($("<td>").attr("data-label", "Categorias").text(categoriasTexto || "—"));

      var $escopos = $("<div>").addClass("escopo-tags");
      admin.escopos.lista($escopos, entidade.scopes || [], { vazio: "Sem âmbitos" });
      $linha.append($("<td>").attr("data-label", "Âmbitos").append($escopos));

      var $acoes = $("<span>").addClass("flex");
      $acoes.append(admin.botao("Editar", "data-editar-entidade", entidade.id, "btn btn--pequeno btn--secundario"));
      $acoes.append(admin.botao("Âmbitos", "data-escopos-entidade", entidade.id, "btn btn--pequeno btn--texto"));
      $acoes.append($("<a>").addClass("btn btn--pequeno btn--texto")
        .attr("href", ZELA.util.hrefRota("derivacoes", { entidade: entidade.id })).text("Derivações"));
      $acoes.append($("<a>").addClass("btn btn--pequeno btn--texto")
        .attr("href", ZELA.util.hrefRota("permissoes", { entidade: entidade.id })).text("Perfis"));
      $linha.append($("<td>").attr("data-label", "Ações").append($acoes));

      $tbody.append($linha);
    });

    if (!entidadesLista.length) {
      admin.linhaMensagem($tbody, "Ainda não existem entidades registadas.", 6);
    }
    $("[data-total-entidades]").text(entidadesLista.length);
  }

  function encontrarEntidade(id) {
    return $.grep(entidadesLista, function (e) { return Number(e.id) === Number(id); })[0] || null;
  }

  function preencherCategorias(seleccionadas) {
    var $alvo = $("[data-categorias-entidade]");
    if (!$alvo.length) return;
    $alvo.empty();
    $.each(categorias, function (_, categoria) {
      var marcada = (seleccionadas || []).indexOf(Number(categoria.id)) !== -1;
      var $label = $("<label>").addClass("flex").append(
        $("<input>").attr({ type: "checkbox", name: "categoryIds", value: categoria.id }).prop("checked", marcada)
      ).append($("<span>").text(categoria.name));
      $alvo.append($label);
    });
  }

  function preencherChefes(seleccionado) {
    var $select = $("#dialogo-entidade [name='headUserId']");
    $select.empty().append($("<option>").val("").text(
      candidatosChefe.length ? "Escolher utilizador" : "Sem candidatos disponíveis"
    ));
    $.each(candidatosChefe, function (_, user) {
      $select.append($("<option>").val(user.id).text(
        admin.nomeCompleto(user) + " · " + (user.role || "—") + " · " + user.email
      ));
    });
    if (seleccionado) $select.val(seleccionado);
    $select.prop("disabled", !candidatosChefe.length);
  }

  function abrirDialogoEntidade(id) {
    var $dialogo = $("#dialogo-entidade");
    var $form = $dialogo.find("[data-form-entidade]");
    var entidade = id ? encontrarEntidade(id) : null;
    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.removeData("entidade-id");
    $dialogo.find("[data-erro-entidade]").prop("hidden", true).text("");
    $dialogo.find("#titulo-entidade").text(entidade ? "Editar entidade" : "Nova entidade");
    $dialogo.find("[data-form-entidade] button[type='submit']")
      .text(entidade ? "Guardar alterações" : "Guardar entidade");

    var $blocoChefe = $dialogo.find("[data-bloco-chefe]");
    var $chefeActual = $dialogo.find("[data-chefe-actual]");
    if (entidade) {
      $dialogo.data("entidade-id", entidade.id);
      $form.find("[name='name']").val(entidade.name || "");
      $form.find("[name='contact']").val(entidade.contact || "");
      $form.find("[name='email']").val(entidade.email || "");
      $blocoChefe.prop("hidden", true);
      $chefeActual.prop("hidden", false).text(
        "Chefe da entidade: " + (entidade.headUserName || "não definido") +
        ". O chefe é definido na criação da entidade."
      );
      preencherCategorias($.map(entidade.categories || [], function (c) { return Number(c.id); }));
    } else {
      $blocoChefe.prop("hidden", false);
      $chefeActual.prop("hidden", true).text("");
      preencherChefes("");
      preencherCategorias([]);
    }
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  function abrirDialogoEscopo(id) {
    var entidade = encontrarEntidade(id);
    if (!entidade) return;
    var $dialogo = $("#dialogo-escopo-entidade");
    $dialogo.data("entidade-id", entidade.id);
    $dialogo.find("[data-nome-escopo-entidade]").text(entidade.name || "—");
    $dialogo.find("[data-erro-escopo-entidade]").prop("hidden", true).text("");
    admin.escopos.montar($dialogo.find("[data-escopo-territorio-container]"), {
      existentes: entidade.scopes || []
    });
    renderizarEscoposDialogo(entidade);
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  function renderizarEscoposDialogo(entidade) {
    var $lista = $("#dialogo-escopo-entidade [data-escopos-actuais]");
    admin.escopos.lista($lista, entidade.scopes || [], {
      removerAtributo: "data-remover-escopo-entidade",
      removerEntidade: entidade.id
    });
  }

  function dadosEntidade($form) {
    var categoryIds = $.map($form.find("[name='categoryIds']:checked"), function (el) {
      return Number($(el).val());
    });
    return {
      name: $.trim($form.find("[name='name']").val()),
      contact: admin.normalizarContacto($form.find("[name='contact']").val()),
      email: $.trim($form.find("[name='email']").val()),
      categoryIds: categoryIds
    };
  }

  function validarEntidade($form, novo) {
    var valido = true;
    $form.find("[name='name'], [name='contact'], [name='email']").each(function () {
      var preenchido = Boolean($.trim($(this).val()));
      $(this).closest(".campo").toggleClass("campo--erro", !preenchido);
      if (!preenchido) valido = false;
    });
    if (!$.map($form.find("[name='categoryIds']:checked"), function () { return true; }).length) {
      $form.find("[data-categorias-entidade]").closest(".campo").addClass("campo--erro");
      valido = false;
    } else {
      $form.find("[data-categorias-entidade]").closest(".campo").removeClass("campo--erro");
    }
    if (novo) {
      var head = $form.find("[name='headUserId']").val();
      if (!head) {
        $form.find("[data-bloco-chefe] .campo").addClass("campo--erro");
        valido = false;
      } else {
        $form.find("[data-bloco-chefe] .campo").removeClass("campo--erro");
      }
    }
    return valido;
  }

  function recarregarEntidades() {
    entidadesLista = [];
    iniciarEntidades();
  }

  $(document).on("click", "[data-nova-entidade]", function () {
    abrirDialogoEntidade(null);
  });

  $(document).on("click", "[data-editar-entidade]", function () {
    abrirDialogoEntidade($(this).attr("data-editar-entidade"));
  });

  $(document).on("submit", "[data-form-entidade]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var id = $dialogo.data("entidade-id");
    var editando = Boolean(id);
    var $erro = $dialogo.find("[data-erro-entidade]");
    var $botao = $form.find("button[type='submit']");
    $erro.prop("hidden", true).text("");
    if (!validarEntidade($form, !editando)) {
      $erro.text("Preencha os campos obrigatórios e escolha pelo menos uma categoria.").prop("hidden", false);
      return;
    }
    var dados = dadosEntidade($form);
    if (!editando) dados.headUserId = Number($form.find("[name='headUserId']").val());
    $botao.prop("disabled", true);
    var pedido = editando ? API.atualizarEntidade(id, dados) : API.criarEntidade(dados);
    pedido.done(function () {
      $dialogo[0].close();
      admin.toast(editando ? "Entidade actualizada." : "Entidade criada.");
      recarregarEntidades();
    }).fail(function (xhr) {
      $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
    }).always(function () {
      $botao.prop("disabled", false);
    });
  });

  $(document).on("click", "[data-escopos-entidade]", function () {
    abrirDialogoEscopo($(this).attr("data-escopos-entidade"));
  });

  $(document).on("submit", "[data-form-escopo-entidade]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var id = $dialogo.data("entidade-id");
    var $erro = $dialogo.find("[data-erro-escopo-entidade]");
    var $bloco = $form.find("[data-escopo-territorio-container]");
    var payload = admin.escopos.ler($bloco);
    $erro.prop("hidden", true).text("");
    if (!payload || !payload.length) {
      $bloco.addClass("campo--erro");
      $erro.text("Seleccione pelo menos um âmbito territorial.").prop("hidden", false);
      return;
    }
    $bloco.removeClass("campo--erro");
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    API.adicionarEscoposEntidade(id, payload)
      .done(function (resultado) {
        if (resultado.conflicts && resultado.conflicts.length) {
          admin.escopos.marcarConflitos($bloco, resultado.conflicts);
          $erro.text(admin.escopos.mensagemConflitos(resultado.conflicts)).prop("hidden", false);
          return;
        }
        var actualizada = resultado.entity;
        var idx = $.map(entidadesLista, function (e, i) { return Number(e.id) === Number(id) ? i : null; })[0];
        if (idx !== undefined && idx !== null) entidadesLista[idx] = actualizada;
        renderizarEntidades();
        renderizarEscoposDialogo(actualizada);
        admin.escopos.montar($bloco, { existentes: actualizada.scopes || [] });
        admin.toast(resultado.added === 1
          ? "Âmbito adicionado."
          : resultado.added + " âmbitos adicionados.");
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-remover-escopo-entidade]", function () {
    var scopeId = $(this).attr("data-remover-escopo-entidade");
    var entidadeId = $(this).attr("data-entidade-escopo");
    var $botao = $(this);
    $botao.prop("disabled", true);
    API.removerEscopoEntidade(entidadeId, scopeId)
      .done(function (actualizada) {
        var idx = $.map(entidadesLista, function (e, i) { return Number(e.id) === Number(entidadeId) ? i : null; })[0];
        if (idx !== undefined && idx !== null) entidadesLista[idx] = actualizada;
        renderizarEntidades();
        var $dialogo = $("#dialogo-escopo-entidade");
        if ($dialogo.length && $dialogo[0].open) {
          $dialogo.data("entidade-id", actualizada.id);
          renderizarEscoposDialogo(actualizada);
          admin.escopos.montar($dialogo.find("[data-escopo-territorio-container]"), {
            existentes: actualizada.scopes || []
          });
        }
        admin.toast("Âmbito removido.");
      })
      .fail(function (xhr) {
        admin.toast(API.mensagemErro(xhr), "erro");
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  function iniciarVazio() {
    var $lista = $("[data-vazio-lista]");
    if (!$lista.length) return;
    $lista.html($("<p>").addClass("texto-suave").text("A carregar entidades…"));
    API.listarEntidades()
      .done(function (entidades) {
        var lista = $.isArray(entidades) ? entidades : [];
        if (!lista.length) {
          $lista.html($("<p>").addClass("texto-suave").text("Ainda não existem entidades registadas."));
          return;
        }
        var derivacoesPorEntidade = {};
        var pedidos = [];
        $.each(lista, function (_, entidade) {
          derivacoesPorEntidade[entidade.id] = null;
          var pedido = API.derivacoesEntidade(entidade.id)
            .done(function (derivacoes) {
              derivacoesPorEntidade[entidade.id] = $.isArray(derivacoes) ? derivacoes : [];
            })
            .fail(function () {
              derivacoesPorEntidade[entidade.id] = [];
            });
          pedidos.push(pedido);
        });
        var restantes = pedidos.length;
        function terminar() {
          restantes -= 1;
          if (restantes > 0) return;
          var semDerivacoes = $.grep(lista, function (entidade) {
            return (derivacoesPorEntidade[entidade.id] || []).length === 0;
          });
          $lista.empty();
          if (!semDerivacoes.length) {
            $lista.html($("<p>").addClass("texto-suave")
              .text("Todas as entidades já têm pelo menos uma derivação configurada."));
            return;
          }
          $.each(semDerivacoes, function (_, entidade) {
            var $item = $("<div>").addClass("flex flex--entre cartao");
            $item.append($("<span>").addClass("entidade-nome")
              .append($("<strong>").text(entidade.name || "—"))
              .append($("<span>").text("Sem derivações configuradas")));
            $item.append($("<a>").addClass("btn btn--pequeno")
              .attr("href", ZELA.util.hrefRota("derivacoes", { entidade: entidade.id }))
              .text("Configurar derivações"));
            $lista.append($item);
          });
        }
        $.each(pedidos, function (_, pedido) { pedido.always(terminar); });
      })
      .fail(function (xhr) {
        $lista.html($("<p>").addClass("texto-suave").text(API.mensagemErro(xhr)));
      });
  }

  admin.entidades = {
    iniciar: iniciarEntidades,
    iniciarVazio: iniciarVazio,
    renderizar: renderizarEntidades
  };
})(window, jQuery);
