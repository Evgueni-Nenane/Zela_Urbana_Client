/* Zela Urbana · API de ocorrências
   Listagem, consulta, criação, actualização, remoção e envio de fotografias. */
(function (window, $) {
  "use strict";

  var api = window.ZelaAPI = window.ZelaAPI || {};

  function listarOcorrencias() {
    return api.pedido("GET", "/occurrences");
  }

  function obterOcorrencia(id) {
    return api.pedido("GET", "/occurrences/" + encodeURIComponent(id));
  }

  function criarOcorrencia(dados) {
    return api.pedido("POST", "/occurrences", dados);
  }

  function atualizarOcorrencia(id, dados) {
    return api.pedido("PUT", "/occurrences/" + encodeURIComponent(id), dados);
  }

  function removerOcorrencia(id) {
    return api.pedido("DELETE", "/occurrences/" + encodeURIComponent(id));
  }

  function atualizarEstadoOcorrencia(id, status, reason) {
    return api.pedido("PUT", "/occurrences/" + encodeURIComponent(id) + "/status", {
      status: status,
      reason: reason
    });
  }

  function responderEntidade(id, dados) {
    return api.pedido("POST", "/occurrences/" + encodeURIComponent(id) + "/entity-response", dados);
  }

  function selecionarEntidade(id, responsibleEntityId) {
    return api.pedido("POST", "/occurrences/" + encodeURIComponent(id) + "/entity-selection", {
      responsibleEntityId: responsibleEntityId
    });
  }

  function redistribuir(id) {
    return api.pedido("POST", "/occurrences/" + encodeURIComponent(id) + "/redistribute");
  }

  function entidadesElegiveis(id) {
    return api.pedido("GET", "/occurrences/" + encodeURIComponent(id) + "/eligible-entities");
  }

  function selecionarEquipa(id, teamId) {
    return api.pedido("POST", "/occurrences/" + encodeURIComponent(id) + "/team-selection", {
      teamId: teamId
    });
  }

  function atribuicoes(id) {
    return api.pedido("GET", "/occurrences/" + encodeURIComponent(id) + "/assignments");
  }

  function atribuicoesEquipa(id) {
    return api.pedido("GET", "/occurrences/" + encodeURIComponent(id) + "/team-assignments");
  }

  function historico(id) {
    return api.pedido("GET", "/occurrences/" + encodeURIComponent(id) + "/history");
  }

  function minhasOcorrencias() {
    return api.pedido("GET", "/occurrences/mine");
  }

  function ocorrenciasPublicas() {
    return api.pedido("GET", "/public/occurrences");
  }

  function obterOcorrenciaPublica(id) {
    return api.pedido("GET", "/public/occurrences/" + encodeURIComponent(id));
  }

  function historicoPublico(id) {
    return api.pedido("GET", "/public/occurrences/" + encodeURIComponent(id) + "/history");
  }

  function enviarImagens(occurrenceId, imagens) {
    var formData = new window.FormData();
    var ficheiros = $.isArray(imagens) ? imagens : (imagens ? [imagens] : []);
    $.each(ficheiros, function (_, ficheiro) {
      formData.append("images", ficheiro);
    });

    var opcoes = {
      url: api.base + "/occurrences/" + encodeURIComponent(occurrenceId) + "/images",
      method: "POST",
      dataType: "json",
      processData: false,
      contentType: false,
      data: formData,
      headers: {}
    };
    if (api.token()) {
      opcoes.headers.Authorization = "Bearer " + api.token();
    }
    return $.ajax(opcoes);
  }

  api.listarOcorrencias = listarOcorrencias;
  api.obterOcorrencia = obterOcorrencia;
  api.criarOcorrencia = criarOcorrencia;
  api.atualizarOcorrencia = atualizarOcorrencia;
  api.removerOcorrencia = removerOcorrencia;
  api.atualizarEstadoOcorrencia = atualizarEstadoOcorrencia;
  api.responderEntidade = responderEntidade;
  api.selecionarEntidade = selecionarEntidade;
  api.redistribuir = redistribuir;
  api.entidadesElegiveis = entidadesElegiveis;
  api.selecionarEquipa = selecionarEquipa;
  api.atribuicoes = atribuicoes;
  api.atribuicoesEquipa = atribuicoesEquipa;
  api.historico = historico;
  api.enviarImagens = enviarImagens;
  api.minhasOcorrencias = minhasOcorrencias;
  api.ocorrenciasPublicas = ocorrenciasPublicas;
  api.obterOcorrenciaPublica = obterOcorrenciaPublica;
  api.historicoPublico = historicoPublico;
})(window, jQuery);
