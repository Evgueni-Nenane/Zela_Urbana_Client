/* Zela Urbana · administração (comportamentos legados)
   Preparação de diálogos e formulários administrativos que ainda não têm
   endpoint dedicado. Mantidos isolados para substituição incremental. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var ui = ZELA.ui;

  function confirmarFormulario($form, mensagem) {
    ui.toast(mensagem);
    var dialogo = $form.closest("dialog")[0];
    if (dialogo) dialogo.close();
  }

  function preencherPerfil($gatilho) {
    var $dialogo = $("#dialogo-perfil");
    var nome = $gatilho.data("perfil-nome") || "";
    $dialogo.find("#titulo-perfil").text(nome ? "Editar perfil" : "Novo perfil");
    $dialogo.find("[name='nome-perfil']").val(nome);
    $dialogo.find("[name='descricao-perfil']").val($gatilho.data("perfil-descricao") || "");
    $dialogo.find("[data-remover-perfil]").prop("hidden", !nome);
    $dialogo.find("[data-form-perfil] button[type='submit']").text(nome ? "Guardar alterações" : "Criar perfil");
    $dialogo.data("perfil-nome", nome);
  }

  function preencherDerivacao($gatilho) {
    var $dialogo = $("#dialogo-derivacao");
    var nome = $gatilho.data("derivacao-nome") || "";
    var editar = Boolean(nome);
    $dialogo.find("#titulo-derivacao").text(editar ? "Editar derivação" : "Nova derivação");
    $dialogo.find("[name='nome-derivacao']").val(nome);
    $dialogo.find("[name='codigo-derivacao']").val($gatilho.data("derivacao-codigo") || "");
    $dialogo.find("[name='area-derivacao']").val($gatilho.data("derivacao-area") || "");
    $dialogo.find("[name='entidade-derivacao']").val(
      $gatilho.data("derivacao-entidade") ||
      $dialogo.find("[name='entidade-derivacao'] option").first().val() || ""
    );
    $dialogo.find("[name='activa-derivacao']").prop("checked", true);
    $dialogo.find(".campo").removeClass("campo--erro");
    $dialogo.data("derivacao-original", nome);
    $dialogo.find("[data-form-derivacao] button[type='submit'] span")
      .text(editar ? "Guardar alterações" : "Criar derivação");
  }

  function preencherEscopo($gatilho) {
    var $dialogo = $("#dialogo-escopo");
    var nome = $gatilho.data("derivacao-nome") || "";
    $dialogo.find("#titulo-escopo-derivacao").text(nome ? "Escopo · " + nome : "Gerir escopo");
    if (nome) {
      $dialogo.find("[name='derivacao-escopo']").val(nome);
      if (!$dialogo.find("[name='derivacao-escopo']").val()) {
        $dialogo.find("[name='derivacao-escopo']").val($dialogo.find("[name='derivacao-escopo'] option").first().val());
      }
    }
    $dialogo.find("[name='area-escopo']").val($gatilho.data("derivacao-area") || "");
    $dialogo.data("derivacao-nome", nome);
  }

  $(document).on("zela:abrir-dialogo", function (_, dialogo, $gatilho) {
    if (!dialogo) return;
    if ($gatilho.data("utilizador-nome")) {
      $("[data-nome-escopo]").text($gatilho.data("utilizador-nome"));
      $("[data-entidade-escopo]").text($gatilho.data("entidade-nome"));
    }
    if (dialogo.id === "dialogo-perfil") preencherPerfil($gatilho);
    if (dialogo.id === "dialogo-derivacao") preencherDerivacao($gatilho);
    if (dialogo.id === "dialogo-escopo") preencherEscopo($gatilho);
  });

  $(document).on("submit", "[data-form-escopo]", function (evento) {
    evento.preventDefault();
    confirmarFormulario($(this), "Escopo do utilizador actualizado.");
  });

  $(document).on("submit", "[data-form-convite]", function (evento) {
    evento.preventDefault();
    confirmarFormulario($(this), "Convite enviado para o novo utilizador.");
  });

  $(document).on("submit", "[data-form-perfil]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $("#dialogo-perfil");
    var original = $dialogo.data("perfil-nome");
    var novoNome = $.trim($form.find("[name='nome-perfil']").val());
    var novaDescricao = $.trim($form.find("[name='descricao-perfil']").val());
    if (original && novoNome) {
      $(".perfil-admin").filter(function () {
        return $.trim($(this).find("strong").first().text()) === original;
      }).each(function () {
        $(this).find("strong").first().text(novoNome);
        $(this).find("p").first().text(novaDescricao);
      });
    }
    confirmarFormulario($form, original ? "Perfil actualizado." : "Perfil criado.");
  });

  $(document).on("click", "[data-remover-perfil]", function () {
    var nome = $(this).closest("dialog").data("perfil-nome");
    $(this).closest("dialog")[0].close();
    if (nome) {
      $(".perfil-admin").filter(function () {
        return $.trim($(this).find("strong").first().text()) === nome;
      }).remove();
    }
    ui.toast("Perfil " + (nome ? "«" + nome + "» " : "") + "removido. Os utilizadores associados precisam de um novo perfil.");
  });

  $(document).on("submit", "[data-form-email-cidadao]", function (evento) {
    evento.preventDefault();
    var destino = $.trim($("#dialogo-cidadao [data-email-cidadao]").first().text()) || "o cidadão";
    ui.toast("Email enviado para " + destino + ".");
    this.reset();
  });

  function grupoDaDerivacao(entidade) {
    var nomes = { edm: "EDM ·", fipag: "FIPAG", conselho: "Conselho Municipal" };
    return $(".derivacao-grupo").filter(function () {
      return $(this).find(".derivacao-grupo__topo strong").first().text()
        .indexOf(nomes[entidade] || "") !== -1;
    }).first();
  }

  function actualizarLinhaDerivacao(original, dados) {
    var $botao = $('[data-abrir="dialogo-derivacao"]').filter(function () {
      return $(this).attr("data-derivacao-nome") === original;
    }).first();
    var $linha = $botao.closest("tr");
    if (!$linha.length) return;

    $linha.find(".entidade-nome strong").first().text(dados.nome);
    var $descricao = $linha.find(".entidade-nome span").first();
    var partes = $.trim($descricao.text()).split("·");
    $descricao.text($.trim(partes[0] || "Derivação") + " · " + dados.codigo);
    $linha.find('td[data-label="Área"]').text(dados.area);
    $linha.find("[data-derivacao-nome]")
      .attr("data-derivacao-nome", dados.nome)
      .attr("data-derivacao-codigo", dados.codigo)
      .attr("data-derivacao-area", dados.area)
      .attr("data-derivacao-entidade", dados.entidade);

    var $grupo = grupoDaDerivacao(dados.entidade);
    if ($grupo.length && $grupo[0] !== $linha.closest(".derivacao-grupo")[0]) {
      $grupo.find("tbody").first().append($linha);
    }
  }

  function acrescentarLinhaDerivacao(dados) {
    var $grupo = grupoDaDerivacao(dados.entidade);
    var $corpo = $grupo.find("tbody").first();
    if (!$corpo.length) return;

    var $linha = $("<tr>");
    $("<td data-label=\"Derivação\">")
      .append($("<span class=\"entidade-nome\">")
        .append($("<strong>").text(dados.nome))
        .append($("<span>").text("Derivação operacional · " + dados.codigo)))
      .appendTo($linha);
    $("<td data-label=\"Área\">").text(dados.area).appendTo($linha);
    $("<td class=\"num\" data-label=\"Utilizadores\">").text("0").appendTo($linha);
    $("<td class=\"num\" data-label=\"Ocorrências\">").text("0").appendTo($linha);
    $("<td data-label=\"Estado\">").append('<span class="selo selo--resolvida">Activa</span>').appendTo($linha);

    var $editar = $('<button class="btn btn--pequeno btn--secundario" type="button">Editar</button>')
      .attr("data-abrir", "dialogo-derivacao")
      .attr("data-derivacao-nome", dados.nome)
      .attr("data-derivacao-codigo", dados.codigo)
      .attr("data-derivacao-area", dados.area)
      .attr("data-derivacao-entidade", dados.entidade);
    var $escopo = $('<button class="btn btn--pequeno btn--texto" type="button">Escopo</button>')
      .attr("data-abrir", "dialogo-escopo")
      .attr("data-derivacao-nome", dados.nome)
      .attr("data-derivacao-area", dados.area);
    $("<td>").append($('<span class="flex">').append($editar).append($escopo)).appendTo($linha);
    $corpo.append($linha);
  }

  $(document).on("submit", "[data-form-derivacao]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var dados = {
      nome: $.trim($form.find("[name='nome-derivacao']").val()),
      codigo: $.trim($form.find("[name='codigo-derivacao']").val()),
      area: $.trim($form.find("[name='area-derivacao']").val()),
      entidade: $form.find("[name='entidade-derivacao']").val() ||
        $form.find("[name='entidade-derivacao'] option").first().val() || ""
    };
    if (!dados.nome || !dados.codigo || !dados.area) {
      $form.find("[name='nome-derivacao'], [name='codigo-derivacao'], [name='area-derivacao']").each(function () {
        $(this).closest(".campo").toggleClass("campo--erro", !$.trim($(this).val()));
      });
      ui.toast("Faltam dados obrigatórios. Reveja os campos assinalados.", "erro");
      return;
    }

    var $dialogo = $form.closest("dialog");
    var original = $dialogo.length ? ($dialogo.data("derivacao-original") || "") : "";
    if ($dialogo.length) $dialogo[0].close();

    if (original) {
      actualizarLinhaDerivacao(original, dados);
      ui.toast("Derivação actualizada.");
    } else {
      acrescentarLinhaDerivacao(dados);
      ui.toast("Derivação criada. Associe os utilizadores para a tornar visível na fila.");
    }
  });

  $(document).on("submit", "[data-form-escopo-derivacao]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var nome = $form.find("[name='derivacao-escopo']").val() || "";
    var area = $.trim($form.find("[name='area-escopo']").val());
    if (!area) {
      $form.find("[name='area-escopo']").closest(".campo").addClass("campo--erro");
      ui.toast("Indique a área de actuação para guardar.", "erro");
      return;
    }
    if (area && nome) {
      var $linha = $('[data-abrir="dialogo-derivacao"]').filter(function () {
        return $(this).attr("data-derivacao-nome") === nome;
      }).closest("tr");
      $linha.find('td[data-label="Área"]').text(area);
      $linha.find("[data-derivacao-nome]").attr("data-derivacao-area", area);
    }
    var $dialogo = $form.closest("dialog");
    if ($dialogo.length) $dialogo[0].close();
    ui.toast("Escopo de " + (nome || "derivação") + " actualizado.");
  });
})(window, jQuery);
