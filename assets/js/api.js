/* Zela Urbana · cliente da API
   Centraliza o endereço da API, o token de sessão e o tratamento de erros.
   O token é guardado em sessionStorage e enviado em Authorization: Bearer. */
(function (window, $) {
  "use strict";

  var API_BASE = window.ZELA_API || "http://localhost:8080/api";
  var TOKEN_KEY = "zela-token";
  var USER_KEY = "zela-user";
  var SESSION_KEY = "zela-sessao";
  var imagensCache = {};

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
      return "A sessão terminou. Entre novamente na sua conta.";
    }
    if (xhr && xhr.status === 403) {
      return "Não tem acesso a esta operação.";
    }
    if (xhr && xhr.status === 0) {
      return "Não foi possível ligar ao serviço. Verifique a ligação e tente novamente.";
    }
    if (xhr && xhr.status >= 500) {
      return "O serviço não respondeu. Tente novamente dentro de momentos.";
    }
    if (xhr && xhr.status) {
      return "O pedido não foi aceite. Tente novamente.";
    }
    return "Algo não correu como esperado. Tente novamente.";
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

  function recuperacao_email(email) {
    return $.ajax({
      url: API_BASE + "/auth/recover",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      data: JSON.stringify({email: email})
    }).then(function (resposta) {
      return resposta;
    });
  }

  function verificar_codigo(email, codigo) {
    return $.ajax({
      url: API_BASE + "/auth/recover/verify",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      data: JSON.stringify({ email: email, code: codigo })
    });
  }

  function redefinir_palavra_passe(email, codigo, novaPassword) {
    return $.ajax({
      url: API_BASE + "/auth/recover/reset-password",
      method: "POST",
      contentType: "application/json; charset=UTF-8",
      data: JSON.stringify({ email: email, code: codigo, newPassword: novaPassword })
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

  function listarOcorrencias() {
    return pedido("GET", "/occurrences");
  }

  function entidadesResponsaveis() {
    return pedido("GET", "/responsible-entities");
  }

  function obterOcorrencia(id) {
    return pedido("GET", "/occurrences/" + encodeURIComponent(id));
  }

  function criarOcorrencia(dados) {
    return pedido("POST", "/occurrences", dados);
  }

  function atualizarOcorrencia(id, dados) {
    return pedido("PUT", "/occurrences/" + encodeURIComponent(id), dados);
  }

  function removerOcorrencia(id) {
    return pedido("DELETE", "/occurrences/" + encodeURIComponent(id));
  }

  function imagem(url) {
    var $resultado = $.Deferred();
    if (!url) {
      return $resultado.reject().promise();
    }
    if (imagensCache[url]) return imagensCache[url];
    if (typeof window.fetch !== "function") {
      return $resultado.reject().promise();
    }

    var opcoes = { method: "GET", headers: {} };
    if (token()) {
      opcoes.headers.Authorization = "Bearer " + token();
    }

    window.fetch(url, opcoes)
      .then(function (resposta) {
        if (!resposta.ok) throw new Error("image request failed");
        return resposta.blob();
      })
      .then(function (blob) {
        $resultado.resolve(window.URL.createObjectURL(blob));
      })
      .catch(function () {
        delete imagensCache[url];
        $resultado.reject();
      });

    imagensCache[url] = $resultado.promise();
    return imagensCache[url];
  }

  function enviarImagens(occurrenceId, imagens) {
    var formData = new window.FormData();
    var ficheiros = $.isArray(imagens) ? imagens : (imagens ? [imagens] : []);
    $.each(ficheiros, function (_, ficheiro) {
      formData.append("images", ficheiro);
    });

    var opcoes = {
      url: API_BASE + "/occurrences/" + encodeURIComponent(occurrenceId) + "/images",
      method: "POST",
      dataType: "json",
      processData: false,
      contentType: false,
      data: formData,
      headers: {}
    };
    if (token()) {
      opcoes.headers.Authorization = "Bearer " + token();
    }
    return $.ajax(opcoes);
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
    recuperacao_email: recuperacao_email,
    verificar_codigo: verificar_codigo,
    redefinir_palavra_passe: redefinir_palavra_passe,
    logout: logout,
    utilizadorActual: utilizadorActual,
    categorias: categorias,
    listarOcorrencias: listarOcorrencias,
    entidadesResponsaveis: entidadesResponsaveis,
    obterOcorrencia: obterOcorrencia,
    criarOcorrencia: criarOcorrencia,
    atualizarOcorrencia: atualizarOcorrencia,
    removerOcorrencia: removerOcorrencia,
    imagem: imagem,
    enviarImagens: enviarImagens,
    mensagemErro: mensagemErro
  };
})(window, jQuery);
