/* Zela Urbana · dados das ocorrências
   Mapeamento da resposta da API para o modelo de interface, cache em
   ZELA.ocorrencias, histórico real, ordenação e preparação por rota. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;

  function textoOuVazio(valor) {
    return valor === null || valor === undefined ? "" : String(valor);
  }

  function mapearOcorrenciaApi(dados, opcoes) {
    dados = dados || {};
    opcoes = opcoes || {};
    var status = String(dados.status || "PENDING").toUpperCase();
    var estado = ZELA.ESTADO_API_PARA_UI[status] || "reportada";
    var categoriaNome = dados.categoryName || "";
    var categoria = categoriaNome
      ? util.chaveCategoria({ name: categoriaNome, id: dados.categoryId })
      : "cat-" + dados.categoryId;
    if (!categoriaNome && ZELA.categorias[categoria]) categoriaNome = ZELA.categorias[categoria].nome || "";
    var registo = dados.registrationDate || "";
    var ultima = dados.lastUpdateDate || registo;
    var registoMs = registo ? new Date(registo).getTime() : NaN;
    var ultimaMs = ultima ? new Date(ultima).getTime() : registoMs;
    var dias = NaN;
    if (isFinite(registoMs)) {
      var fim = /^(RESOLVED|REJECTED)$/.test(status) && isFinite(ultimaMs) ? ultimaMs : Date.now();
      dias = Math.max(0, Math.floor((fim - registoMs) / 86400000));
    }
    var fotografias = $.map(dados.urls || [], function (url) {
      var resolvida = util.resolverUrlImagem(url);
      return resolvida || null;
    });
    var actualizacao = util.formatarDataOcorrencia(ultima, true);
    var neighborhood = dados.neighborhoodName || "";
    var administrativePost = dados.administrativePostName || "";
    var districtType = String(dados.districtType || "").toUpperCase();
    return {
      id: dados.occurrenceId || "",
      occurrenceId: dados.occurrenceId || "",
      titulo: dados.title || "",
      descricao: dados.description || "",
      rua: dados.street || "",
      bairro: neighborhood || administrativePost,
      neighborhood: neighborhood,
      administrativePost: administrativePost,
      provinceId: dados.provinceId == null ? null : dados.provinceId,
      districtId: dados.districtId == null ? null : dados.districtId,
      administrativePostId: dados.administrativePostId == null ? null : dados.administrativePostId,
      neighborhoodId: dados.neighborhoodId == null ? null : dados.neighborhoodId,
      district: dados.districtName || "",
      districtType: districtType === "MUNICIPAL_DISTRICT" ? "Municipal" :
        (districtType === "DISTRICT" ? "Não municipal" : ""),
      province: dados.provinceName || "",
      categoria: categoria,
      categoriaNome: categoriaNome || "—",
      categoryId: dados.categoryId,
      status: status,
      estado: estado,
      estadoNome: (ZELA.estados[estado] || {}).nome || estado,
      data: util.formatarDataOcorrencia(registo, false),
      actualizacao: actualizacao,
      registoMs: registoMs,
      actualizacaoMs: ultimaMs,
      diasAberto: isFinite(dias) ? dias : "—",
      entidade: textoOuVazio(dados.responsibleEntityName),
      derivacao: textoOuVazio(dados.derivationName),
      derivacaoContacto: textoOuVazio(dados.derivationContact),
      derivacaoActiva: dados.derivationActive == null ? true : Boolean(dados.derivationActive),
      responsibleEntityId: dados.responsibleEntityId == null ? null : dados.responsibleEntityId,
      derivationId: dados.derivationId == null ? null : dados.derivationId,
      routingIssue: textoOuVazio(dados.routingIssue),
      fotos: fotografias,
      fotografias: fotografias,
      lat: Number(dados.latitude),
      lng: Number(dados.longitude),
      publico: opcoes.publico !== false,
      historico: [],
      historicoCarregado: false
    };
  }

  function mapearHistorico(lista, publico) {
    return $.map(lista || [], function (item) {
      item = item || {};
      var status = String(item.newStatus || "PENDING").toUpperCase();
      var estado = ZELA.ESTADO_API_PARA_UI[status] || "reportada";
      return {
        estado: estado,
        estadoNome: (ZELA.estados[estado] || {}).nome || estado,
        data: util.formatarDataOcorrencia(item.changeDate, true),
        nota: publico ? "" : textoOuVazio(item.reason),
        autor: publico ? "" : textoOuVazio(item.changedByName)
      };
    });
  }

  function guardarOcorrenciaApi(dados, opcoes) {
    var ocorrencia = mapearOcorrenciaApi(dados, opcoes);
    if (!ocorrencia.id) return null;
    if (!ZELA.ocorrencias) ZELA.ocorrencias = {};
    var anterior = ZELA.ocorrencias[ocorrencia.id];
    if (anterior && anterior.historicoCarregado) {
      ocorrencia.historico = anterior.historico;
      ocorrencia.historicoCarregado = true;
    }
    ZELA.ocorrencias[ocorrencia.id] = ocorrencia;
    if (ZELA.app === "entidade" && ZELA.ocorrenciasTodas) {
      ZELA.ocorrenciasTodas[ocorrencia.id] = ocorrencia;
    }
    return ocorrencia;
  }

  function ocorrenciasOrdenadas() {
    return $.map(ZELA.ocorrencias || {}, function (o) { return o; })
      .sort(function (a, b) {
        var referenciaA = Math.max(Number(a.actualizacaoMs) || 0, Number(a.registoMs) || 0);
        var referenciaB = Math.max(Number(b.actualizacaoMs) || 0, Number(b.registoMs) || 0);
        var diferenca = referenciaB - referenciaA;
        return diferenca !== 0 ? diferenca : String(b.id).localeCompare(String(a.id));
      });
  }

  function aplicarEscopo(filtro) {
    if (ZELA.app !== "entidade") return ZELA.ocorrencias || {};
    filtro = filtro || {};
    ZELA.filtroEscopoEntidade = {
      derivacaoId: filtro.derivacaoId == null || filtro.derivacaoId === "" ? null : Number(filtro.derivacaoId),
      derivacao: filtro.derivacao || ""
    };
    var escopo = ZELA.filtroEscopoEntidade;
    var todos = ZELA.ocorrenciasTodas || {};
    var mapa = {};
    $.each(todos, function (id, o) {
      if (escopo.derivacaoId !== null && Number(o.derivationId) !== escopo.derivacaoId) return;
      if (escopo.derivacao && o.derivacao !== escopo.derivacao) return;
      mapa[id] = o;
    });
    ZELA.ocorrencias = mapa;
    return mapa;
  }

  function fonteLista(rota) {
    if (ZELA.app === "publico") return "publica";
    if (ZELA.app === "cidadao") return rota === "mapa" ? "publica" : "minhas";
    if (window.ZelaAPI && window.ZelaAPI.sessaoActiva && window.ZelaAPI.sessaoActiva()) return "interna";
    return "publica";
  }

  function pedirLista(fonte) {
    if (!window.ZelaAPI) return $.Deferred().reject().promise();
    if (fonte === "minhas" && typeof window.ZelaAPI.minhasOcorrencias === "function") {
      return window.ZelaAPI.minhasOcorrencias();
    }
    if (fonte === "publica" && typeof window.ZelaAPI.ocorrenciasPublicas === "function") {
      return window.ZelaAPI.ocorrenciasPublicas();
    }
    if (fonte === "interna" && typeof window.ZelaAPI.listarOcorrencias === "function") {
      return window.ZelaAPI.listarOcorrencias();
    }
    return $.Deferred().reject().promise();
  }

  function escopoPadrao(rota) {
    if (rota === "painel-todas") return {};
    var user = ZELA.sessao && typeof ZELA.sessao.utilizador === "function"
      ? ZELA.sessao.utilizador() : null;
    if (user && user.derivationId) return { derivacaoId: user.derivationId };
    return {};
  }

  function carregarOcorrenciasApi(rota) {
    var $pronto = $.Deferred();
    var fonte = fonteLista(rota);
    pedirLista(fonte)
      .done(function (dados) {
        var mapa = {};
        $.each(dados || [], function (_, item) {
          var ocorrencia = mapearOcorrenciaApi(item, { publico: fonte !== "interna" });
          if (ocorrencia.id) mapa[ocorrencia.id] = ocorrencia;
        });
        if (ZELA.app === "entidade") {
          ZELA.ocorrenciasTodas = mapa;
          ZELA.filtroEscopoEntidade = escopoPadrao(rota);
          ZELA.ocorrencias = aplicarEscopo(ZELA.filtroEscopoEntidade);
        } else {
          ZELA.ocorrencias = mapa;
        }
        $pronto.resolve(ZELA.ocorrencias);
      })
      .fail(function () {
        if (ZELA.app === "entidade" && ZELA.ocorrenciasTodas) {
          $pronto.resolve(ZELA.ocorrencias || {});
        } else {
          ZELA.ocorrencias = {};
          $pronto.resolve({});
        }
      });
    return $pronto.promise();
  }

  function carregarHistorico(id, publico) {
    var $pronto = $.Deferred();
    if (!id || !window.ZelaAPI) return $pronto.resolve([]).promise();
    var metodo = publico ? window.ZelaAPI.historicoPublico : window.ZelaAPI.historico;
    if (typeof metodo !== "function") return $pronto.resolve([]).promise();
    metodo(id)
      .done(function (lista) {
        var historico = mapearHistorico(lista, publico);
        var o = (ZELA.ocorrencias || {})[id];
        if (o) {
          o.historico = historico;
          o.historicoCarregado = true;
        }
        $pronto.resolve(historico);
      })
      .fail(function () {
        var o = (ZELA.ocorrencias || {})[id];
        if (o) o.historicoCarregado = true;
        $pronto.resolve(o && o.historico ? o.historico : []);
      });
    return $pronto.promise();
  }

  function carregarOcorrenciaApi(id, rota) {
    var $pronto = $.Deferred();
    if (!id || !window.ZelaAPI) return $pronto.resolve(null).promise();
    var externo = ZELA.app === "publico" || ZELA.app === "cidadao";
    var metodo = externo ? window.ZelaAPI.obterOcorrenciaPublica : window.ZelaAPI.obterOcorrencia;
    if (typeof metodo !== "function") {
      return $pronto.resolve((ZELA.ocorrencias || {})[id] || null).promise();
    }
    metodo(id)
      .done(function (dados) {
        var occ = guardarOcorrenciaApi(dados, { publico: externo });
        if (!occ) {
          $pronto.resolve(null);
          return;
        }
        carregarHistorico(id, externo).always(function () {
          $pronto.resolve((ZELA.ocorrencias || {})[id] || occ);
        });
      })
      .fail(function () {
        $pronto.resolve((ZELA.ocorrencias || {})[id] || null);
      });
    return $pronto.promise();
  }

  function ordenarPendentesDistribuicao(lista) {
    return $.grep(lista || [], function (o) {
      return o.estado === "reportada" && !o.responsibleEntityId;
    }).sort(function (a, b) {
      var registoA = Number(a.registoMs);
      var registoB = Number(b.registoMs);
      if (!isFinite(registoA)) registoA = 0;
      if (!isFinite(registoB)) registoB = 0;
      if (registoA !== registoB) return registoA - registoB;
      return String(a.id).localeCompare(String(b.id));
    });
  }

  function escolherOcorrenciaParaDetalhe(lista, rota) {
    if (!lista || !lista.length) return null;
    if (rota === "distribuicao") {
      return ordenarPendentesDistribuicao(lista)[0] || null;
    }
    if (rota === "detalhe") {
      var pendente = null;
      $.each(lista, function (_, o) {
        if (!pendente && o.estado === "reportada") pendente = o;
      });
      if (pendente) return pendente;
    }
    return lista[0];
  }

  function prepararDadosOcorrencias(rota, params) {
    var id = params && params.id;
    var rotasDetalhe = { ocorrencia: true, acompanhar: true, detalhe: true, distribuicao: true };
    var rotasLista = {
      inicio: ZELA.app === "publico" || ZELA.app === "cidadao",
      mapa: true,
      transparencia: ZELA.app === "publico",
      painel: ZELA.app === "entidade" || ZELA.app === "admin" || ZELA.app === "cidadao",
      "painel-todas": true,
      fila: true
    };
    if (rota === "distribuicao") {
      if (!ZELA.sessao.activa()) return $.Deferred().resolve(null).promise();
      return carregarOcorrenciasApi(rota).then(function () {
        if (id) return carregarOcorrenciaApi(id, rota);
        var todas = $.map(ZELA.ocorrenciasTodas || ZELA.ocorrencias || {},
          function (o) { return o; });
        var escolhida = escolherOcorrenciaParaDetalhe(todas, rota);
        if (!escolhida) return null;
        if (params) params.id = escolhida.id;
        try {
          if (window.history && typeof window.history.replaceState === "function") {
            window.history.replaceState(null, "", util.hrefRota(rota, { id: escolhida.id }));
          }
        } catch (erro) {
          /* o endereço mantém-se; a ocorrência escolhida continua visível */
        }
        return carregarOcorrenciaApi(escolhida.id, rota);
      });
    }
    if (rotasDetalhe[rota]) {
      if (id) return carregarOcorrenciaApi(id, rota);
      if (rota === "ocorrencia" && ZELA.app === "publico") {
        return $.Deferred().resolve(null).promise();
      }
      if (!ZELA.sessao.activa()) return $.Deferred().resolve(null).promise();
      return carregarOcorrenciasApi(rota).then(function () {
        var escolhida = escolherOcorrenciaParaDetalhe(ocorrenciasOrdenadas(), rota);
        if (!escolhida) return null;
        if (params) params.id = escolhida.id;
        try {
          if (window.history && typeof window.history.replaceState === "function") {
            window.history.replaceState(null, "", util.hrefRota(rota, { id: escolhida.id }));
          }
        } catch (erro) {
          /* o endereço mantém-se; a ocorrência escolhida continua visível */
        }
        return carregarOcorrenciaApi(escolhida.id, rota);
      });
    }
    if (rotasLista[rota]) {
      return carregarOcorrenciasApi(rota);
    }
    return $.Deferred().resolve(null).promise();
  }

  ZELA.dadosOcorrencias = {
    mapear: mapearOcorrenciaApi,
    guardar: guardarOcorrenciaApi,
    ordenadas: ocorrenciasOrdenadas,
    carregar: carregarOcorrenciasApi,
    carregarUma: carregarOcorrenciaApi,
    carregarHistorico: carregarHistorico,
    aplicarEscopo: aplicarEscopo,
    escolher: escolherOcorrenciaParaDetalhe,
    preparar: prepararDadosOcorrencias
  };
})(window, jQuery);
