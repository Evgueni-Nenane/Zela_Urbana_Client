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

  admin.PERMISSOES_GLOBAIS = [
    "MANAGE_USERS", "MANAGE_CATEGORIES", "MANAGE_ENTITIES",
    "MANAGE_GLOBAL_ROLES", "MANAGE_OCCURRENCES", "DISTRIBUTE_OCCURRENCE",
    "VIEW_ALL_OCCURRENCES"
  ];
  admin.PERMISSOES_ENTIDADE = [
    "RESPOND_ASSIGNED_OCCURRENCE", "TRIAGE_OCCURRENCE",
    "UPDATE_OCCURRENCE_STATUS", "VIEW_TEAM_OCCURRENCES",
    "VIEW_DERIVATION_OCCURRENCES"
  ];
  admin.LABEL_PERMISSOES = {
    MANAGE_USERS: "Gerir utilizadores",
    MANAGE_CATEGORIES: "Gerir categorias",
    MANAGE_ENTITIES: "Gerir entidades e estrutura",
    MANAGE_GLOBAL_ROLES: "Gerir perfis globais",
    MANAGE_OCCURRENCES: "Gerir ocorrências",
    DISTRIBUTE_OCCURRENCE: "Distribuir ocorrências",
    VIEW_ALL_OCCURRENCES: "Consultar todas as ocorrências",
    RESPOND_ASSIGNED_OCCURRENCE: "Responder a atribuições",
    TRIAGE_OCCURRENCE: "Fazer triagem na derivação",
    UPDATE_OCCURRENCE_STATUS: "Actualizar estado da equipa",
    VIEW_TEAM_OCCURRENCES: "Consultar ocorrências da equipa",
    VIEW_DERIVATION_OCCURRENCES: "Consultar ocorrências da derivação"
  };
  admin.LABEL_ESTADOS_API = {
    PENDING: "Reportada",
    IN_PROGRESS: "Em resolução",
    RESOLVED: "Resolvida",
    REJECTED: "Cancelada"
  };
  admin.LABEL_MOTIVOS_RECUSA = {
    INSUFFICIENT_HUMAN_RESOURCES: "Recursos humanos insuficientes",
    LACK_EQUIPMENT: "Falta de equipamento",
    TECHNICAL_LIMITATION: "Limitação técnica",
    INCOMPATIBLE_COMPETENCIES: "Competências incompatíveis",
    TERRITORIAL_IMPOSSIBILITY: "Impossibilidade territorial",
    OTHER: "Outro motivo"
  };
  admin.LABEL_ROUTING = {
    NO_COMPATIBLE_DERIVATION: "Sem derivação compatível",
    AMBIGUOUS_DERIVATION: "Derivação ambígua"
  };
  admin.LABEL_NIVEIS_ESCOPO = {
    PROVINCE: "Província",
    DISTRICT: "Distrito",
    ADMINISTRATIVE_POST: "Posto administrativo",
    NEIGHBORHOOD: "Bairro"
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
    var permissoes = admin.permissoes(user);
    return $.grep(lista || [], function (nome) {
      return permissoes.indexOf(nome) !== -1;
    }).length > 0;
  };

  admin.temAcessoAdmin = function (user) {
    return admin.temAlgumaPermissao(admin.PERMISSOES_GLOBAIS, user);
  };

  admin.perfilUtilizador = function (user) {
    if (!user) return "Cidadão";
    if (admin.temAlgumaPermissao(admin.PERMISSOES_GLOBAIS, user)) {
      return String(user.role || "").toUpperCase() === "ADMIN" ?
        "Administrador global" : (user.role || "Administrador");
    }
    if (admin.temAlgumaPermissao(admin.PERMISSOES_ENTIDADE, user) ||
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
    return admin.LABEL_PERMISSOES[nome] || nome;
  };

  admin.rotuloEstado = function (status) {
    return admin.LABEL_ESTADOS_API[String(status || "").toUpperCase()] || status || "—";
  };

  admin.rotuloMotivoRecusa = function (motivo) {
    return admin.LABEL_MOTIVOS_RECUSA[motivo] || motivo || "—";
  };

  admin.rotuloRouting = function (issue) {
    return admin.LABEL_ROUTING[issue] || issue || "—";
  };

  admin.escopoTexto = function (scope) {
    if (!scope) return "—";
    var nivel = admin.LABEL_NIVEIS_ESCOPO[scope.level] || scope.level || "Âmbito";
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
