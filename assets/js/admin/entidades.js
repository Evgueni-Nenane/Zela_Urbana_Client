/* Zela Urbana · administração (entidades responsáveis)
   Listagem de entidades responsáveis registadas na plataforma. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var entidadesLista = [];

  function iniciarEntidades() {
    var $tbody = $("[data-lista-entidades]");
    if (!$tbody.length) return;
    admin.linhaMensagem($tbody, "A carregar entidades…", 4);

    API.pedido("GET", "/responsible-entities")
      .done(function (dados) {
        entidadesLista = dados || [];
        renderizarEntidades();
      })
      .fail(function (xhr) {
        admin.linhaMensagem($tbody, API.mensagemErro(xhr), 4);
        admin.toast(API.mensagemErro(xhr), "erro");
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
      admin.linhaMensagem($tbody, "Ainda não existem entidades registadas.", 4);
    }
    $("[data-total-entidades]").text(entidadesLista.length);
  }

  admin.entidades = {
    iniciar: iniciarEntidades,
    renderizar: renderizarEntidades
  };
})(window, jQuery);
