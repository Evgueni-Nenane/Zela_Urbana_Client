/* Zela Urbana · dados das ocorrências
   Mapeamento da resposta da API para o modelo de interface, cache em
   ZELA.ocorrencias, histórico real, ordenação e preparação por rota. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;

  var CHAVE_LISTA_PUBLICA = "publico:lista";
  var CHAVE_DETALHE_PUBLICO = "publico:detalhe:";
  var CHAVE_HISTORICO_PUBLICO = "publico:historico:";

  function chaveDetalhePublico(id) {
    return CHAVE_DETALHE_PUBLICO + encodeURIComponent(String(id));
  }

  function chaveHistoricoPublico(id) {
    return CHAVE_HISTORICO_PUBLICO + encodeURIComponent(String(id));
  }

  function resultadoPublico(chave) {
    return ZELA.pedidos && typeof ZELA.pedidos.ultimo === "function" ?
      ZELA.pedidos.ultimo(chave) : null;
  }

  function metodoApi(nome) {
    if (!window.ZelaAPI || typeof window.ZelaAPI[nome] !== "function") {
      throw new Error("ZelaAPI." + nome + " não está disponível.");
    }
    return window.ZelaAPI[nome];
  }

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
    if (ZELA.contexto && typeof ZELA.contexto.valorCampo === "function") {
      var guardado = ZELA.contexto.valorCampo("escopo-select");
      if (guardado !== null && guardado !== undefined) {
        if (guardado === "") return {};
        var derivacaoGuardada = Number(guardado);
        if (isFinite(derivacaoGuardada)) return { derivacaoId: derivacaoGuardada };
      }
    }
    var user = ZELA.sessao && typeof ZELA.sessao.utilizador === "function"
      ? ZELA.sessao.utilizador() : null;
    if (user && user.derivationId) return { derivacaoId: user.derivationId };
    return {};
  }

  function substituirUrlRota(rota, id) {
    var url = util.hrefRota(rota, { id: id });
    if (ZELA.contexto && typeof ZELA.contexto.substituirUrl === "function") {
      ZELA.contexto.substituirUrl(url);
      return;
    }
    if (window.history && typeof window.history.replaceState === "function") {
      window.history.replaceState(null, "", url);
    }
  }

  function carregarListaPublica(contexto) {
    var $pronto = $.Deferred();
    var fabricante = function () {
      return metodoApi("ocorrenciasPublicas")();
    };
    ZELA.pedidos.ler(CHAVE_LISTA_PUBLICA, fabricante, { origem: "publico:lista" })
      .done(function (resultado) {
        if (!contextoActivo(contexto)) {
          $pronto.resolve(resultado);
          return;
        }
        if (resultado.situacao === "sucesso") {
          var mapa = {};
          $.each($.isArray(resultado.dados) ? resultado.dados : [], function (_, item) {
            var ocorrencia = mapearOcorrenciaApi(item, { publico: true });
            if (ocorrencia.id) mapa[ocorrencia.id] = ocorrencia;
          });
          ZELA.ocorrencias = mapa;
        } else if (resultado.situacao === "falha") {
          ZELA.ocorrencias = {};
        }
        $pronto.resolve(resultado);
      });
    return $pronto.promise();
  }

  function carregarHistoricoPublico(id, contexto) {
    if (!id) {
      var $vazio = $.Deferred();
      $vazio.resolve({
        situacao: "sucesso",
        dados: [],
        erro: null,
        origem: "publico:historico",
        geracao: 0
      });
      return $vazio.promise();
    }
    var $pronto = $.Deferred();
    var fabricante = function () {
      return metodoApi("historicoPublico")(id);
    };
    ZELA.pedidos.ler(chaveHistoricoPublico(id), fabricante, { origem: "publico:historico" })
      .done(function (resultado) {
        if (!contextoActivo(contexto)) {
          $pronto.resolve(resultado);
          return;
        }
        var o = (ZELA.ocorrencias || {})[id];
        if (resultado.situacao === "sucesso") {
          var historico = mapearHistorico($.isArray(resultado.dados) ? resultado.dados : [], true);
          if (o) {
            o.historico = historico;
            o.historicoCarregado = true;
          }
        } else if (resultado.situacao === "falha" && o) {
          o.historicoCarregado = false;
        }
        $pronto.resolve(resultado);
        if (resultado.situacao !== "cancelado") {
          $(document).trigger("zela:historico-publico", [id, resultado]);
        }
      });
    return $pronto.promise();
  }

  function carregarDetalhePublico(id, contexto) {
    var $pronto = $.Deferred();
    if (!id) {
      $pronto.resolve(null);
      return $pronto.promise();
    }
    var fabricante = function () {
      return metodoApi("obterOcorrenciaPublica")(id);
    };
    ZELA.pedidos.ler(chaveDetalhePublico(id), fabricante, { origem: "publico:detalhe" })
      .done(function (resultado) {
        if (!contextoActivo(contexto)) {
          $pronto.resolve(resultado);
          return;
        }
        if (resultado.situacao !== "sucesso") {
          $pronto.resolve(resultado);
          return;
        }
        var occ = guardarOcorrenciaApi(resultado.dados, { publico: true });
        if (!occ) {
          if (ZELA.ocorrencias) delete ZELA.ocorrencias[id];
          $pronto.resolve(resultado);
          return;
        }
        /* O detalhe fica disponível de imediato; o histórico actualiza depois. */
        carregarHistoricoPublico(id, contexto);
        $pronto.resolve(resultado);
      });
    return $pronto.promise();
  }

  function contextoActivo(contexto) {
    return !contexto || typeof contexto.activo !== "function" || contexto.activo();
  }

  function estadoListaPublica() {
    return resultadoPublico(CHAVE_LISTA_PUBLICA);
  }

  function estadoDetalhePublico(id) {
    return id ? resultadoPublico(chaveDetalhePublico(id)) : null;
  }

  function estadoHistoricoPublico(id) {
    return id ? resultadoPublico(chaveHistoricoPublico(id)) : null;
  }

  function carregarOcorrenciasApi(rota, contexto) {
    if (ZELA.app === "publico") return carregarListaPublica(contexto);
    var $pronto = $.Deferred();
    var fonte = fonteLista(rota);
    pedirLista(fonte)
      .done(function (dados) {
        if (!contextoActivo(contexto)) {
          $pronto.resolve(ZELA.ocorrencias || {});
          return;
        }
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
        if (!contextoActivo(contexto)) {
          $pronto.resolve(ZELA.ocorrencias || {});
          return;
        }
        if (ZELA.app === "entidade" && ZELA.ocorrenciasTodas) {
          $pronto.resolve(ZELA.ocorrencias || {});
        } else {
          ZELA.ocorrencias = {};
          $pronto.resolve({});
        }
      });
    return $pronto.promise();
  }

  function carregarHistorico(id, publico, contexto) {
    if (publico && ZELA.app === "publico") return carregarHistoricoPublico(id, contexto);
    var $pronto = $.Deferred();
    if (!id || !window.ZelaAPI) return $pronto.resolve([]).promise();
    var metodo = publico ? window.ZelaAPI.historicoPublico : window.ZelaAPI.historico;
    if (typeof metodo !== "function") return $pronto.resolve([]).promise();
    metodo(id)
      .done(function (lista) {
        if (!contextoActivo(contexto)) {
          $pronto.resolve([]);
          return;
        }
        var historico = mapearHistorico(lista, publico);
        var o = (ZELA.ocorrencias || {})[id];
        if (o) {
          o.historico = historico;
          o.historicoCarregado = true;
        }
        $pronto.resolve(historico);
      })
      .fail(function () {
        if (!contextoActivo(contexto)) {
          $pronto.resolve([]);
          return;
        }
        var o = (ZELA.ocorrencias || {})[id];
        if (o) o.historicoCarregado = true;
        $pronto.resolve(o && o.historico ? o.historico : []);
      });
    return $pronto.promise();
  }

  function carregarOcorrenciaApi(id, rota, contexto) {
    if (ZELA.app === "publico") return carregarDetalhePublico(id, contexto);
    var $pronto = $.Deferred();
    if (!id || !window.ZelaAPI) return $pronto.resolve(null).promise();
    var externo = ZELA.app === "publico" || ZELA.app === "cidadao";
    var metodo = externo ? window.ZelaAPI.obterOcorrenciaPublica : window.ZelaAPI.obterOcorrencia;
    if (typeof metodo !== "function") {
      return $pronto.resolve((ZELA.ocorrencias || {})[id] || null).promise();
    }
    metodo(id)
      .done(function (dados) {
        if (!contextoActivo(contexto)) {
          $pronto.resolve(null);
          return;
        }
        var occ = guardarOcorrenciaApi(dados, { publico: externo });
        if (!occ) {
          $pronto.resolve(null);
          return;
        }
        carregarHistorico(id, externo, contexto).always(function () {
          if (!contextoActivo(contexto)) {
            $pronto.resolve(null);
            return;
          }
          $pronto.resolve((ZELA.ocorrencias || {})[id] || occ);
        });
      })
      .fail(function () {
        if (!contextoActivo(contexto)) {
          $pronto.resolve(null);
          return;
        }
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

  function prepararDadosOcorrencias(rota, params, contexto) {
    var id = params && params.id;
    var activo = function () { return contextoActivo(contexto); };
    if (!activo()) return $.Deferred().resolve(null).promise();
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
      return carregarOcorrenciasApi(rota, contexto).then(function () {
        if (!activo()) return null;
        if (id) return carregarOcorrenciaApi(id, rota, contexto);
        var todas = $.map(ZELA.ocorrenciasTodas || ZELA.ocorrencias || {},
          function (o) { return o; });
        var escolhida = escolherOcorrenciaParaDetalhe(todas, rota);
        if (!escolhida) return null;
        if (params) params.id = escolhida.id;
        try {
          substituirUrlRota(rota, escolhida.id);
        } catch (erro) {
          /* o endereço mantém-se; a ocorrência escolhida continua visível */
        }
        return carregarOcorrenciaApi(escolhida.id, rota, contexto);
      });
    }
    if (rotasDetalhe[rota]) {
      if (id) return carregarOcorrenciaApi(id, rota, contexto);
      if (rota === "ocorrencia" && ZELA.app === "publico") {
        return $.Deferred().resolve(null).promise();
      }
      if (!ZELA.sessao.activa()) return $.Deferred().resolve(null).promise();
      return carregarOcorrenciasApi(rota, contexto).then(function () {
        if (!activo()) return null;
        var escolhida = escolherOcorrenciaParaDetalhe(ocorrenciasOrdenadas(), rota);
        if (!escolhida) return null;
        if (params) params.id = escolhida.id;
        try {
          substituirUrlRota(rota, escolhida.id);
        } catch (erro) {
          /* o endereço mantém-se; a ocorrência escolhida continua visível */
        }
        return carregarOcorrenciaApi(escolhida.id, rota, contexto);
      });
    }
    if (rotasLista[rota]) {
      return carregarOcorrenciasApi(rota, contexto);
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
    estadoListaPublica: estadoListaPublica,
    estadoDetalhePublico: estadoDetalhePublico,
    estadoHistoricoPublico: estadoHistoricoPublico,
    aplicarEscopo: aplicarEscopo,
    escolher: escolherOcorrenciaParaDetalhe,
    preparar: prepararDadosOcorrencias
  };
})(window, jQuery);
