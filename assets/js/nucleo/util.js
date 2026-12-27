/* Zela Urbana · utilitários partilhados
   Funções puras de formatação, leitura de URL, sprites e carregamento
   autenticado de imagens usadas por vários módulos. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  function sprite() {
    return ZELA.base + "assets/fa/icones.svg#";
  }

  /* O Live Server injecta um bloco de recarregamento automático no fim de
     cada resposta. Nos fragmentos AJAX esse bloco cai dentro do HTML e
     quebra o parser. Removemos o bloco antes de o inserir na página. */
  function limparResposta(html) {
    return String(html || "").replace(
      /<!--\s*Code injected by live-server\s*-->[\s\S]*?<\/script>/gi,
      ""
    );
  }

  function normalizarTexto(valor) {
    return String(valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function iniciaisNome(nome) {
    var partes = $.trim(nome || "").split(/\s+/);
    if (!partes.length || !partes[0]) return "ZU";
    var primeira = partes[0].charAt(0);
    var ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : "";
    return (primeira + ultima).toUpperCase();
  }

  function chaveCategoria(categoria) {
    var nome = normalizarTexto(categoria && categoria.name);
    var chaves = ZELA.CHAVES_CATEGORIA || {};
    return chaves[nome] || ("cat-" + (categoria && categoria.id));
  }

  function formatarDataOcorrencia(valor, comHora) {
    if (!valor) return "—";
    var texto = String(valor);
    var partes = texto.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (partes) {
      return partes[3] + "/" + partes[2] + "/" + partes[1] +
        (comHora && partes[4] ? " " + partes[4] + ":" + partes[5] : "");
    }
    var data = new Date(texto);
    if (isNaN(data.getTime())) return texto;
    function doisDigitos(n) { return String(n).padStart(2, "0"); }
    return doisDigitos(data.getDate()) + "/" + doisDigitos(data.getMonth() + 1) + "/" + data.getFullYear() +
      (comHora ? " " + doisDigitos(data.getHours()) + ":" + doisDigitos(data.getMinutes()) : "");
  }

  function resolverUrlImagem(url) {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    var api = window.ZelaAPI && window.ZelaAPI.base ? window.ZelaAPI.base : "";
    if (url.charAt(0) === "/" && api) {
      try {
        return new URL(url, api).origin + url;
      } catch (erro) {
        return url;
      }
    }
    return api.replace(/\/$/, "") + "/" + String(url).replace(/^\/+/, "");
  }

  function carregarImagemAutenticada($img, url) {
    if (!url) return;
    $img.attr("data-foto-url", url);
    if (!window.ZelaAPI || typeof window.ZelaAPI.imagem !== "function") {
      $img.attr("src", url);
      return;
    }
    window.ZelaAPI.imagem(url)
      .done(function (endereco) {
        $img.removeClass("foto-indisponivel").attr("src", endereco);
      })
      .fail(function () {
        $img.addClass("foto-indisponivel").removeAttr("src").attr("alt", "Fotografia indisponível");
      });
  }

  var AREAS_PREFIXADAS = { admin: true, entidade: true, cidadao: true };

  function parametros() {
    var partes = (window.location.hash || "").replace(/^#\/?/, "").split("?");
    var dados = {};
    if (partes[1]) {
      $.each(partes[1].split("&"), function (_, par) {
        var parPartes = par.split("=");
        if (parPartes[0]) {
          dados[decodeURIComponent(parPartes[0])] = decodeURIComponent(parPartes[1] || "");
        }
      });
    }
    var segmentos = (partes[0] || "").split("/").filter(Boolean);
    var area = "";
    if (segmentos.length && AREAS_PREFIXADAS[segmentos[0]]) {
      area = segmentos.shift();
    }
    var rota = segmentos.join("/");
    if (!rota) {
      var definicoes = ZELA.areas && ZELA.areas.definicoes;
      rota = area && definicoes && definicoes[area] ?
        definicoes[area].inicial : ZELA.inicial;
    }
    return { area: area, rota: rota, params: dados };
  }

  function hrefRota(rota, params) {
    var prefixo = ZELA.app && ZELA.app !== "publico" ? ZELA.app + "/" : "";
    var destino = "#/" + prefixo + (rota || ZELA.inicial);
    if (params) {
      var pares = [];
      $.each(params, function (chave, valor) {
        if (valor === undefined || valor === null || valor === "") return;
        pares.push(encodeURIComponent(chave) + "=" + encodeURIComponent(String(valor)));
      });
      if (pares.length) destino += "?" + pares.join("&");
    }
    return destino;
  }

  ZELA.util = {
    sprite: sprite,
    limparResposta: limparResposta,
    normalizarTexto: normalizarTexto,
    iniciaisNome: iniciaisNome,
    chaveCategoria: chaveCategoria,
    formatarDataOcorrencia: formatarDataOcorrencia,
    resolverUrlImagem: resolverUrlImagem,
    carregarImagemAutenticada: carregarImagemAutenticada,
    parametros: parametros,
    hrefRota: hrefRota
  };
  ZELA.carregarImagem = carregarImagemAutenticada;
})(window, jQuery);
