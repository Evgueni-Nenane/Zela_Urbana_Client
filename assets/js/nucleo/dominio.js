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
    "VIEW_ALL_OCCURRENCES"
  ];
  dominio.permissoesEntidade = [
    "RESPOND_ASSIGNED_OCCURRENCE",
    "UPDATE_OCCURRENCE_STATUS",
    "VIEW_DERIVATION_OCCURRENCES",
    "DISTRIBUTE_OCCURRENCE",
    "FORWARD_OCCURRENCE"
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
    UPDATE_OCCURRENCE_STATUS: "Acompanhar estado da ocorrência",
    VIEW_DERIVATION_OCCURRENCES: "Consultar ocorrências da derivação",
    FORWARD_OCCURRENCE: "Reencaminhar ocorrências"
  };
  dominio.rotulosEstadosApi = {
    PENDING: "Recebida",
    IN_PROGRESS: "Em acompanhamento",
    RESOLVED: "Resolvida",
    REJECTED: "Recusada"
  };
  dominio.rotulosAtribuicao = {
    PENDING: "Pendente",
    ACCEPTED: "Aceite",
    REFUSED: "Recusada",
    CANCELLED: "Cancelada"
  };
  dominio.rotulosMotivosRecusa = {
    OUTSIDE_COMPETENCE: "Fora da competência da entidade",
    TERRITORIAL_IMPOSSIBILITY: "Impossibilidade territorial",
    DUPLICATE_OCCURRENCE: "Ocorrência duplicada",
    INSUFFICIENT_INFORMATION: "Informação insuficiente",
    OTHER: "Outro motivo",
    /* Valores legados, mantidos para leitura até à migração do backend. */
    INSUFFICIENT_HUMAN_RESOURCES: "Sem capacidade de resposta",
    LACK_EQUIPMENT: "Meios técnicos insuficientes",
    TECHNICAL_LIMITATION: "Limitação técnica",
    INCOMPATIBLE_COMPETENCIES: "Fora da competência da entidade"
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
      Boolean(user.responsibleId || user.derivationId);
  };

  dominio.ehCidadao = function (user) {
    if (!user) return false;
    if (user.responsibleId || user.derivationId) return false;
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
