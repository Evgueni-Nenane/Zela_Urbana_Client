/* Zela Urbana · cliente da API
   Centraliza o endereço da API, o token de sessão e o tratamento de erros.
   O token é guardado em sessionStorage e enviado em Authorization: Bearer. */
(function (window, $) {
  "use strict";

  var API_BASE = window.ZELA_API || "http://localhost:8080/api";
  var TOKEN_KEY = "zela-token";
  var USER_KEY = "zela-user";
  var SESSION_KEY = "zela-sessao";

  function ler(chave) {
    try {
      return window.sessionStorage.getItem(chave) || "";
    } catch (erro) {
      return "";
    }
  }

  function escrever(chave, valor) {
    try {
      window.sessionStorage.setItem(chave, valor);
    } catch (erro) {
      /* sem sessionStorage a sessão dura apenas a navegação actual */
    }
  }

  function apagar(chave) {
    try {
      window.sessionStorage.removeItem(chave);
    } catch (erro) {
      /* nada a remover */
    }
  }

  function token() {
    return ler(TOKEN_KEY);
  }

  function utilizador() {
    var bruto = ler(USER_KEY);
    if (!bruto) return null;
    try {
      return JSON.parse(bruto);
    } catch (erro) {
      return null;
    }
  }

  function sessaoActiva() {
    return Boolean(token());
  }

  function guardarSessao(resposta) {
    escrever(TOKEN_KEY, resposta.token);
    escrever(USER_KEY, JSON.stringify(resposta.user));
    escrever(SESSION_KEY, "autenticado");
  }

  function limparSessao() {
    apagar(TOKEN_KEY);
    apagar(USER_KEY);
    apagar(SESSION_KEY);
  }

  function pedido(metodo, caminho, dados) {
    var opcoes = {
      url: API_BASE + caminho,
      method: metodo,
      dataType: "json",
      headers: {}
    };

    if (token()) {
      opcoes.headers.Authorization = "Bearer " + token();
    }
    if (dados !== undefined) {
      opcoes.contentType = "application/json; charset=UTF-8";
      opcoes.data = JSON.stringify(dados);
    }

    return $.ajax(opcoes);
  }

  function mensagemErro(xhr) {
    if (xhr && xhr.responseJSON && xhr.responseJSON.msg) {
      return xhr.responseJSON.msg;
    }
    if (xhr && xhr.status === 401) {
      return "Sessão inválida ou expirada.";
    }
    if (xhr && xhr.status === 403) {
      return "Sem permissão para esta operação.";
    }
    if (xhr && xhr.status === 0) {
      return "Não foi possível contactar a API. Confirme que o backend está em execução.";
    }
    if (xhr && xhr.status) {
      return "Erro " + xhr.status + ".";
    }
    return "Ocorreu um erro inesperado.";
  }

  function login(email, password) {
    return $.ajax({
      url: API_BASE + "/auth/login",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      dataType: "json",
      data: JSON.stringify({ email: email, password: password })
    }).then(function (resposta) {
      guardarSessao(resposta);
      return resposta;
    });
  }

  function registar(dados) {
    return $.ajax({
      url: API_BASE + "/auth/register",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      dataType: "json",
      data: JSON.stringify(dados)
    }).then(function (resposta) {
      guardarSessao(resposta);
      return resposta;
    });
  }

  function logout() {
    if (!sessaoActiva()) {
      limparSessao();
      return $.Deferred().resolve().promise();
    }

    var tokenActual = token();
    limparSessao();

    return $.ajax({
      url: API_BASE + "/auth/logout",
      method: "POST",
      dataType: "json",
      headers: { Authorization: "Bearer " + tokenActual }
    });
  }

  function utilizadorActual() {
    if (!sessaoActiva()) {
      return $.Deferred().reject({ status: 401 }).promise();
    }
    return pedido("GET", "/auth/me").then(function (user) {
      escrever(USER_KEY, JSON.stringify(user));
      return user;
    });
  }

  function categorias() {
    return pedido("GET", "/categories");
  }

  window.ZelaAPI = {
    base: API_BASE,
    token: token,
    utilizador: utilizador,
    sessaoActiva: sessaoActiva,
    guardarSessao: guardarSessao,
    limparSessao: limparSessao,
    pedido: pedido,
    login: login,
    registar: registar,
    logout: logout,
    utilizadorActual: utilizadorActual,
    categorias: categorias,
    mensagemErro: mensagemErro
  };
})(window, jQuery);
