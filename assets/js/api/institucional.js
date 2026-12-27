/* Zela Urbana · API institucional
   Perfis e permissões, entidades responsáveis, derivações, equipas,
   utilizadores e geografia administrativa. */
(function (window, $) {
  "use strict";

  var api = window.ZelaAPI = window.ZelaAPI || {};

  function enc(id) {
    return encodeURIComponent(id);
  }

  /* Perfis e permissões */
  function listarPerfis() { return api.pedido("GET", "/roles"); }
  function criarPerfil(dados) { return api.pedido("POST", "/roles", dados); }
  function atualizarPerfil(id, dados) { return api.pedido("PUT", "/roles/" + enc(id), dados); }
  function removerPerfil(id) { return api.pedido("DELETE", "/roles/" + enc(id)); }
  function listarPermissoes() { return api.pedido("GET", "/permissions"); }

  /* Entidades responsáveis */
  function listarEntidades() { return api.pedido("GET", "/responsible-entities"); }
  function obterEntidade(id) { return api.pedido("GET", "/responsible-entities/" + enc(id)); }
  function criarEntidade(dados) { return api.pedido("POST", "/responsible-entities", dados); }
  function atualizarEntidade(id, dados) { return api.pedido("PUT", "/responsible-entities/" + enc(id), dados); }
  function adicionarEscopoEntidade(id, dados) {
    return api.pedido("POST", "/responsible-entities/" + enc(id) + "/scopes", dados);
  }
  function removerEscopoEntidade(id, scopeId) {
    return api.pedido("DELETE", "/responsible-entities/" + enc(id) + "/scopes/" + enc(scopeId));
  }
  function derivacoesEntidade(id) {
    return api.pedido("GET", "/responsible-entities/" + enc(id) + "/derivations");
  }
  function criarDerivacaoEntidade(id, dados) {
    return api.pedido("POST", "/responsible-entities/" + enc(id) + "/derivations", dados);
  }
  function criarPerfilEntidade(id, dados) {
    return api.pedido("POST", "/responsible-entities/" + enc(id) + "/roles", dados);
  }

  /* Derivações */
  function atualizarDerivacao(id, dados) { return api.pedido("PUT", "/derivations/" + enc(id), dados); }
  function removerDerivacao(id) { return api.pedido("DELETE", "/derivations/" + enc(id)); }
  function adicionarEscopoDerivacao(id, dados) {
    return api.pedido("POST", "/derivations/" + enc(id) + "/scopes", dados);
  }
  function removerEscopoDerivacao(id, scopeId) {
    return api.pedido("DELETE", "/derivations/" + enc(id) + "/scopes/" + enc(scopeId));
  }
  function equipasDerivacao(id) { return api.pedido("GET", "/derivations/" + enc(id) + "/teams"); }
  function criarEquipa(id, dados) {
    return api.pedido("POST", "/derivations/" + enc(id) + "/teams", dados);
  }

  /* Equipas */
  function atualizarEquipa(id, dados) { return api.pedido("PUT", "/teams/" + enc(id), dados); }
  function removerEquipa(id) { return api.pedido("DELETE", "/teams/" + enc(id)); }
  function definirLiderEquipa(id, userId) {
    return api.pedido("PUT", "/teams/" + enc(id) + "/leader", { userId: userId });
  }

  /* Utilizadores */
  function listarUtilizadores() { return api.pedido("GET", "/users"); }
  function obterUtilizador(id) { return api.pedido("GET", "/users/" + enc(id)); }
  function criarUtilizador(dados) { return api.pedido("POST", "/users", dados); }
  function atualizarUtilizador(id, dados) { return api.pedido("PUT", "/users/" + enc(id), dados); }
  function atualizarOrganizacao(id, dados) {
    return api.pedido("PUT", "/users/" + enc(id) + "/organization", dados);
  }
  function alterarPasswordUtilizador(id, newPassword) {
    return api.pedido("PUT", "/users/" + enc(id) + "/password", { newPassword: newPassword });
  }
  function removerUtilizador(id) { return api.pedido("DELETE", "/users/" + enc(id)); }

  /* Geografia administrativa */
  function provincias() { return api.pedido("GET", "/territories/provinces"); }
  function distritos(provinceId) {
    return api.pedido("GET", "/territories/districts" +
      (provinceId ? "?provinceId=" + enc(provinceId) : ""));
  }
  function postosAdministrativos(districtId) {
    return api.pedido("GET", "/territories/administrative-posts" +
      (districtId ? "?districtId=" + enc(districtId) : ""));
  }
  function bairros(districtId, administrativePostId) {
    var partes = [];
    if (districtId) partes.push("districtId=" + enc(districtId));
    if (administrativePostId) partes.push("administrativePostId=" + enc(administrativePostId));
    return api.pedido("GET", "/territories/neighborhoods" + (partes.length ? "?" + partes.join("&") : ""));
  }

  api.listarPerfis = listarPerfis;
  api.criarPerfil = criarPerfil;
  api.atualizarPerfil = atualizarPerfil;
  api.removerPerfil = removerPerfil;
  api.listarPermissoes = listarPermissoes;
  api.listarEntidades = listarEntidades;
  api.obterEntidade = obterEntidade;
  api.criarEntidade = criarEntidade;
  api.atualizarEntidade = atualizarEntidade;
  api.adicionarEscopoEntidade = adicionarEscopoEntidade;
  api.removerEscopoEntidade = removerEscopoEntidade;
  api.derivacoesEntidade = derivacoesEntidade;
  api.criarDerivacaoEntidade = criarDerivacaoEntidade;
  api.criarPerfilEntidade = criarPerfilEntidade;
  api.atualizarDerivacao = atualizarDerivacao;
  api.removerDerivacao = removerDerivacao;
  api.adicionarEscopoDerivacao = adicionarEscopoDerivacao;
  api.removerEscopoDerivacao = removerEscopoDerivacao;
  api.equipasDerivacao = equipasDerivacao;
  api.criarEquipa = criarEquipa;
  api.atualizarEquipa = atualizarEquipa;
  api.removerEquipa = removerEquipa;
  api.definirLiderEquipa = definirLiderEquipa;
  api.listarUtilizadores = listarUtilizadores;
  api.obterUtilizador = obterUtilizador;
  api.criarUtilizador = criarUtilizador;
  api.atualizarUtilizador = atualizarUtilizador;
  api.atualizarOrganizacao = atualizarOrganizacao;
  api.alterarPasswordUtilizador = alterarPasswordUtilizador;
  api.removerUtilizador = removerUtilizador;
  api.provincias = provincias;
  api.distritos = distritos;
  api.postosAdministrativos = postosAdministrativos;
  api.bairros = bairros;
})(window, jQuery);
