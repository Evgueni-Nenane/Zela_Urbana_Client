/* Zela Urbana · administração (router)
   Despacho das rotas do painel administrativo para os módulos de página. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;

  function rotaActual() {
    return (window.location.hash || "").replace(/^#\/?/, "").split("?")[0] || "painel";
  }

  function iniciarRota() {
    if (!admin.sessaoPronta) return;
    var rota = rotaActual();
    if (rota === "painel") {
      admin.painel.iniciar();
    } else if (rota === "utilizadores") {
      admin.utilizadores.iniciar();
    } else if (rota === "categorias") {
      admin.categorias.iniciar();
    } else if (rota === "cidadaos") {
      admin.cidadaos.iniciar();
    } else if (rota === "entidades") {
      admin.entidades.iniciar();
    } else if (rota === "derivacoes") {
      admin.derivacoes.iniciar();
    } else if (rota === "permissoes" || rota === "perfis") {
      admin.perfis.iniciar();
    } else if (rota === "auditoria") {
      if (admin.auditoria && admin.auditoria.iniciar) admin.auditoria.iniciar();
    } else if (rota === "vazio") {
      if (admin.entidades && admin.entidades.iniciarVazio) admin.entidades.iniciarVazio();
    }
  }

  admin.router = {
    rotaActual: rotaActual,
    iniciarRota: iniciarRota
  };
})(window, jQuery);
