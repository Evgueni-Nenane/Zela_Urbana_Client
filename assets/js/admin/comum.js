/* Zela Urbana · administração (comum)
   Namespace, atalhos e helpers partilhados pelos módulos do painel admin. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var admin = ZELA.admin = ZELA.admin || {};
  var dominio = ZELA.dominio;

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

  admin.utilizadorSessaoActual = function () {
    return admin.utilizadorSessao ||
      (admin.api() && admin.api().utilizador ? admin.api().utilizador() : null);
  };

  admin.emModoEntidade = function () {
    return ZELA.app === "entidade";
  };

  admin.ehChefeEntidade = function (entidade) {
    var user = admin.utilizadorSessaoActual();
    return Boolean(user && entidade && entidade.headUserId != null &&
      Number(entidade.headUserId) === Number(user.id));
  };

  admin.permissoes = function (user) {
    var utilizador = user || admin.utilizadorSessaoActual();
    return (utilizador && utilizador.permissions) || [];
  };

  admin.temPermissao = function (nome, user) {
    return admin.permissoes(user).indexOf(nome) !== -1;
  };

  admin.temAlgumaPermissao = function (lista, user) {
    return dominio.temAlgumaPermissao(admin.permissoes(user), lista);
  };

  admin.temAcessoAdmin = function (user) {
    return admin.temAlgumaPermissao(dominio.permissoesGlobais, user);
  };

  admin.perfilUtilizador = function (user) {
    if (!user) return "Cidadão";
    if (admin.temAlgumaPermissao(dominio.permissoesGlobais, user)) {
      return String(user.role || "").toUpperCase() === "ADMIN" ?
        "Administrador global" : (user.role || "Administrador");
    }
    if (admin.temAlgumaPermissao(dominio.permissoesEntidade, user) ||
        user.responsibleId || user.derivationId || user.teamId) {
      return user.role || "Utilizador de entidade";
    }
    return "Cidadão";
  };

  admin.descricaoPerfil = function (role) {
    if (!role) return "Perfil";
    var nome = String(role.name || "");
    if (role.systemRole || ["ADMIN", "CIDADAO"].indexOf(nome.toUpperCase()) !== -1) {
      if (nome.toUpperCase() === "ADMIN") return "Administrador global";
      if (nome.toUpperCase() === "CIDADAO") return "Cidadão";
    }
    return role.entityName ? nome + " · " + role.entityName : (nome || "Perfil");
  };

  admin.rotuloPermissao = function (nome) {
    return dominio.rotularPermissao(nome);
  };

  admin.rotuloEstado = function (status) {
    return dominio.rotularEstado(status);
  };

  admin.rotuloMotivoRecusa = function (motivo) {
    return dominio.rotularMotivoRecusa(motivo);
  };

  admin.rotuloRouting = function (issue) {
    return dominio.rotularRouting(issue);
  };

  admin.escopoTexto = function (scope) {
    if (!scope) return "—";
    var nivel = dominio.rotularNivelEscopo(scope.level);
    var partes = [];
    if (scope.provinceName) partes.push(scope.provinceName);
    if (scope.districtName) partes.push(scope.districtName);
    if (scope.administrativePostName) partes.push(scope.administrativePostName);
    if (scope.neighborhoodName) partes.push(scope.neighborhoodName);
    if (scope.level === "PROVINCE") return nivel + ": " + (scope.provinceName || "—");
    if (scope.level === "DISTRICT") return nivel + ": " + (scope.districtName || "—") +
      (scope.provinceName ? " (" + scope.provinceName + ")" : "");
    if (scope.level === "ADMINISTRATIVE_POST") return nivel + ": " + (scope.administrativePostName || "—") +
      (scope.districtName ? " · " + scope.districtName : "");
    if (scope.level === "NEIGHBORHOOD") return nivel + ": " + (scope.neighborhoodName || "—") +
      (scope.districtName ? " · " + scope.districtName : "");
    return nivel + (partes.length ? ": " + partes.join(" · ") : "");
  };

  admin.sessaoPronta = false;
  admin.utilizadorSessao = null;
})(window, jQuery);
