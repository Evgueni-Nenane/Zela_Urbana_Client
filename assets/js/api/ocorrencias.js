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
  api.enviarImagens = enviarImagens;
})(window, jQuery);
