/* Zela Urbana · cliente da API (núcleo)
   Endereço da API, sessão em sessionStorage, pedidos HTTP autenticados,
   mensagens de erro e carregamento de imagens protegidas. Os módulos em
   api/ acrescentam os pedidos de autenticação, ocorrências e catálogo. */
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

  window.ZelaAPI = {
    base: API_BASE,
    token: token,
    utilizador: utilizador,
    sessaoActiva: sessaoActiva,
    guardarSessao: guardarSessao,
    limparSessao: limparSessao,
    pedido: pedido,
    mensagemErro: mensagemErro,
    imagem: imagem
  };
})(window, jQuery);
