/* Zela Urbana · domínio
   Fonte única para capacidades, rótulos de estados, motivos de recusa,
   problemas de encaminhamento e níveis de âmbito territorial. */
(function (window) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var dominio = ZELA.dominio = ZELA.dominio || {};

  dominio.permissoesGlobais = [
    "MANAGE_USERS",
    "MANAGE_CATEGORIES",
    "MANAGE_ENTITIES",
    "MANAGE_GLOBAL_ROLES",
    "MANAGE_OCCURRENCES",
    "DISTRIBUTE_OCCURRENCE",
    "VIEW_ALL_OCCURRENCES"
  ];
  dominio.permissoesEntidade = [
    "RESPOND_ASSIGNED_OCCURRENCE",
    "TRIAGE_OCCURRENCE",
    "UPDATE_OCCURRENCE_STATUS",
    "VIEW_TEAM_OCCURRENCES",
    "VIEW_DERIVATION_OCCURRENCES"
  ];
  dominio.rotulosPermissoes = {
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
  dominio.rotulosEstadosApi = {
    PENDING: "Reportada",
    IN_PROGRESS: "Em resolução",
    RESOLVED: "Resolvida",
    REJECTED: "Cancelada"
  };
  dominio.rotulosAtribuicao = {
    PENDING: "Pendente",
    ACCEPTED: "Aceite",
    REFUSED: "Recusada",
    CANCELLED: "Cancelada"
  };
  dominio.rotulosMotivosRecusa = {
    INSUFFICIENT_HUMAN_RESOURCES: "Recursos humanos insuficientes",
    LACK_EQUIPMENT: "Falta de equipamento",
    TECHNICAL_LIMITATION: "Limitação técnica",
    INCOMPATIBLE_COMPETENCIES: "Competências incompatíveis",
    TERRITORIAL_IMPOSSIBILITY: "Impossibilidade territorial",
    OTHER: "Outro motivo"
  };
  dominio.rotulosRouting = {
    NO_COMPATIBLE_DERIVATION: "Sem derivação compatível",
    AMBIGUOUS_DERIVATION: "Derivação ambígua"
  };
  dominio.rotulosNiveisEscopo = {
    PROVINCE: "Província",
    DISTRICT: "Distrito",
    ADMINISTRATIVE_POST: "Posto administrativo",
    NEIGHBORHOOD: "Bairro"
  };

  dominio.temAlgumaPermissao = function (permissoes, lista) {
    var minhas = permissoes || [];
    var candidatas = lista || [];
    for (var i = 0; i < candidatas.length; i += 1) {
      if (minhas.indexOf(candidatas[i]) !== -1) return true;
    }
    return false;
  };

  dominio.temAcessoAdmin = function (user) {
    return dominio.temAlgumaPermissao(
      (user && user.permissions) || [],
      dominio.permissoesGlobais
    );
  };

  dominio.temVinculoEntidade = function (user) {
    if (!user) return false;
    return dominio.temAlgumaPermissao(user.permissions || [], dominio.permissoesEntidade) ||
      Boolean(user.responsibleId || user.derivationId || user.teamId);
  };

  dominio.ehCidadao = function (user) {
    if (!user) return false;
    if (user.responsibleId || user.derivationId || user.teamId) return false;
    return !(user.permissions && user.permissions.length);
  };

  function rotulo(tabela, valor, vazio) {
    if (valor === undefined || valor === null || valor === "") return vazio || "—";
    return tabela[valor] || valor;
  }

  dominio.rotularPermissao = function (nome) {
    return rotulo(dominio.rotulosPermissoes, nome, nome || "—");
  };
  dominio.rotularEstado = function (status) {
    var chave = String(status || "").toUpperCase();
    return rotulo(dominio.rotulosEstadosApi, chave, chave || "—");
  };
  dominio.rotularAtribuicao = function (status) {
    var chave = String(status || "").toUpperCase();
    return rotulo(dominio.rotulosAtribuicao, chave, chave || "—");
  };
  dominio.rotularMotivoRecusa = function (motivo) {
    return rotulo(dominio.rotulosMotivosRecusa, motivo);
  };
  dominio.rotularRouting = function (issue) {
    return rotulo(dominio.rotulosRouting, issue);
  };
  dominio.rotularNivelEscopo = function (nivel) {
    return rotulo(dominio.rotulosNiveisEscopo, nivel, "Âmbito");
  };
})(window);
