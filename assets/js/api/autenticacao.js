/* Zela Urbana · API de autenticação
   Login, registo, recuperação de acesso e sessão do utilizador actual. */
(function (window, $) {
  "use strict";

  var api = window.ZelaAPI = window.ZelaAPI || {};

  function login(email, password) {
    return $.ajax({
      url: api.base + "/auth/login",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      dataType: "json",
      data: JSON.stringify({ email: email, password: password })
    }).then(function (resposta) {
      api.guardarSessao(resposta);
      return resposta;
    });
  }

  function registar(dados) {
    return $.ajax({
      url: api.base + "/auth/register",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      dataType: "json",
      data: JSON.stringify(dados)
    }).then(function (resposta) {
      api.guardarSessao(resposta);
      return resposta;
    });
  }

  function recuperacao_email(email) {
    return $.ajax({
      url: api.base + "/auth/recover",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      data: JSON.stringify({ email: email })
    }).then(function (resposta) {
      return resposta;
    });
  }

  function verificar_codigo(email, codigo) {
    return $.ajax({
      url: api.base + "/auth/recover/verify",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      data: JSON.stringify({ email: email, code: codigo })
    });
  }

  function redefinir_palavra_passe(email, codigo, novaPassword) {
    return $.ajax({
      url: api.base + "/auth/recover/reset-password",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      data: JSON.stringify({ email: email, code: codigo, newPassword: novaPassword })
    });
  }

  function logout() {
    if (!api.sessaoActiva()) {
      api.limparSessao();
      return $.Deferred().resolve().promise();
    }

    var tokenActual = api.token();
    api.limparSessao();

    return $.ajax({
      url: api.base + "/auth/logout",
      method: "POST",
      dataType: "json",
      headers: { Authorization: "Bearer " + tokenActual }
    });
  }

  function utilizadorActual() {
    if (!api.sessaoActiva()) {
      return $.Deferred().reject({ status: 401 }).promise();
    }
    return api.pedido("GET", "/auth/me").then(function (user) {
      try {
        window.sessionStorage.setItem("zela-user", JSON.stringify(user));
      } catch (erro) {
        /* sem sessionStorage a sessão dura apenas a navegação actual */
      }
      return user;
    });
  }

  api.login = login;
  api.registar = registar;
  api.recuperacao_email = recuperacao_email;
  api.verificar_codigo = verificar_codigo;
  api.redefinir_palavra_passe = redefinir_palavra_passe;
  api.logout = logout;
  api.utilizadorActual = utilizadorActual;
})(window, jQuery);
