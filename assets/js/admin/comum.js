/* Zela Urbana · administração (comum)
   Namespace, atalhos e helpers partilhados pelos módulos do painel admin. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var admin = ZELA.admin = ZELA.admin || {};

  admin.api = function () { return window.ZelaAPI; };

  admin.toast = function (mensagem, tipo) {
    $(document).trigger("zela:aviso", [mensagem, tipo === "erro" ? "erro" : "ok"]);
  };

  admin.iniciais = function (nome) {
    var partes = $.trim(nome || "").split(/\s+/);
    if (!partes.length || !partes[0]) return "AD";
    var primeira = partes[0].charAt(0);
    var ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : "";
    return (primeira + ultima).toUpperCase();
  };

  admin.nomeCompleto = function (user) {
    return $.trim((user.name || "") + " " + (user.lastname || ""));
  };

  admin.normalizarContacto = function (valor) {
    return $.trim(valor || "").replace(/\s+/g, "");
  };

  admin.linhaMensagem = function ($tbody, texto, colunas) {
    $tbody.html($("<tr>").append(
      $("<td>").attr("colspan", colunas).addClass("texto-suave").text(texto)
    ));
  };

  admin.botao = function (texto, atributo, valor, classe) {
    return $("<button>")
      .attr("type", "button")
      .attr(atributo, valor)
      .addClass(classe)
      .text(texto);
  };

  admin.descricaoPerfil = function (role) {
    var nome = String((role && role.name) || "").toUpperCase();
    if (nome === "ADMIN") return "Administrador global";
    if (nome === "OFFICER") return "Utilizador de entidade";
    if (nome === "CIDADAO") return "Cidadão";
    return role && role.name ? role.name : "Perfil";
  };

  admin.sessaoPronta = false;
  admin.utilizadorSessao = null;
})(window, jQuery);
