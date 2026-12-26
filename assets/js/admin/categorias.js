/* Zela Urbana · administração (categorias)
   CRUD de categorias do catálogo. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var carregandoCategorias = false;
  var categorias = [];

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
    admin.linhaMensagem($tbody, "A carregar categorias…", 3);

    API.pedido("GET", "/categories")
      .done(function (dados) {
        categorias = dados || [];
        renderizarCategorias();
      })
      .fail(function (xhr) {
        admin.linhaMensagem($tbody, API.mensagemErro(xhr), 3);
        admin.toast(API.mensagemErro(xhr), "erro");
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
      $acoes.append(admin.botao("Editar", "data-editar-categoria", categoria.id, "btn btn--pequeno btn--secundario"));
      $acoes.append(admin.botao("Remover", "data-remover-categoria", categoria.id, "btn btn--pequeno btn--texto"));
      $linha.append($("<td>").attr("data-label", "Ações").append($acoes));

      $tbody.append($linha);
    });

    if (!visiveis) {
      admin.linhaMensagem($tbody, termo ? "Nenhuma categoria corresponde à pesquisa." : "Ainda não existem categorias.", 3);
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
      admin.toast(editando ? "Categoria atualizada." : "Categoria criada.");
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
        admin.toast("Categoria removida.");
        carregarCategorias();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("input", "[data-pesquisa-categorias]", renderizarCategorias);

  admin.categorias = {
    iniciar: iniciarCategorias,
    carregar: carregarCategorias,
    renderizar: renderizarCategorias
  };
})(window, jQuery);
