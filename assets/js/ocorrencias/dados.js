/* Zela Urbana · dados das ocorrências
   Mapeamento da resposta da API para o modelo de interface, leituras
   normalizadas por fonte, histórico real, ordenação e preparação por rota. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;

  var CHAVE_LISTA_PUBLICA = "publico:lista";
  var CHAVE_LISTA_MINHAS = "cidadao:minhas";
  var CHAVE_LISTA_INTERNA = "interna:lista";
  var CHAVE_DETALHE_PUBLICO = "publico:detalhe:";
  var CHAVE_DETALHE_INTERNA = "interna:detalhe:";
  var CHAVE_HISTORICO_PUBLICO = "publico:historico:";
  var CHAVE_HISTORICO_INTERNA = "interna:historico:";
  var CHAVE_ATRIBUICOES = "interna:atribuicoes:";
  var CHAVE_ELEGIVEIS = "interna:elegiveis:";

  var ultimaFonteLista = null;

  function chaveDetalhePublico(id) {
    return CHAVE_DETALHE_PUBLICO + encodeURIComponent(String(id));
  }

  function chaveHistoricoPublico(id) {
    return CHAVE_HISTORICO_PUBLICO + encodeURIComponent(String(id));
  }

  function chaveDetalheInterna(id) {
    return CHAVE_DETALHE_INTERNA + encodeURIComponent(String(id));
  }

  function chaveHistoricoInterna(id) {
    return CHAVE_HISTORICO_INTERNA + encodeURIComponent(String(id));
  }

  function chaveAtribuicoes(id) {
    return CHAVE_ATRIBUICOES + encodeURIComponent(String(id));
  }

  function chaveElegiveis(id) {
    return CHAVE_ELEGIVEIS + encodeURIComponent(String(id));
  }

  function resultadoPorChave(chave) {
    return ZELA.pedidos && typeof ZELA.pedidos.ultimo === "function" ?
      ZELA.pedidos.ultimo(chave) : null;
  }

  function resultadoVazio(origem) {
    return {
      situacao: "sucesso",
      dados: [],
      erro: null,
      origem: origem || "",
      geracao: 0
    };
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

  function rotaActual() {
    if (util && typeof util.parametros === "function") {
      try {
        return util.parametros().rota || "";
      } catch (erro) {
        return "";
      }
    }
    return "";
  }

  function fonteLista(rota) {
    if (ZELA.app === "publico") return "publica";
    if (ZELA.app === "cidadao") return rota === "mapa" ? "publica" : "minhas";
    if (window.ZelaAPI && window.ZelaAPI.sessaoActiva && window.ZelaAPI.sessaoActiva()) return "interna";
    return "publica";
  }

  function chaveListaParaFonte(fonte) {
    if (fonte === "minhas") return CHAVE_LISTA_MINHAS;
    if (fonte === "interna") return CHAVE_LISTA_INTERNA;
    return CHAVE_LISTA_PUBLICA;
  }

  function chaveListaParaRota(rota) {
    return chaveListaParaFonte(fonteLista(rota || rotaActual()));
  }

  function estadoLista(rota) {
    return resultadoPorChave(chaveListaParaRota(rota));
  }

  function estadoListaPublica() {
    return resultadoPorChave(CHAVE_LISTA_PUBLICA);
  }

  function estadoListaMinhas() {
    return resultadoPorChave(CHAVE_LISTA_MINHAS);
  }

  function estadoListaInterna() {
    return resultadoPorChave(CHAVE_LISTA_INTERNA);
  }

  function escopoPadrao(rota) {
    if (ZELA.contexto && typeof ZELA.contexto.valorCampo === "function") {
      var guardado = ZELA.contexto.valorCampo("escopo-select");
      if (guardado !== null && guardado !== undefined) {
        if (guardado === "") return {};
        var derivacaoGuardada = Number(guardado);
        if (isFinite(derivacaoGuardada)) return { derivacaoId: derivacaoGuardada };
      }
    }
    if (rota === "painel-todas") return {};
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

  function contextoActivo(contexto) {
    return !contexto || typeof contexto.activo !== "function" || contexto.activo();
  }

  function fabricanteLista(fonte) {
    return function () {
      if (fonte === "minhas") return metodoApi("minhasOcorrencias")();
      if (fonte === "interna") return metodoApi("listarOcorrencias")();
      return metodoApi("ocorrenciasPublicas")();
    };
  }

  function carregarListaFonte(fonte, rota, contexto) {
    var chave = chaveListaParaFonte(fonte);
    return ZELA.pedidos.ler(chave, fabricanteLista(fonte), {
      origem: "lista:" + fonte
    }).done(function (resultado) {
      if (!contextoActivo(contexto)) return;
      if (!resultado || resultado.situacao === "cancelado") return;
      if (resultado.situacao === "sucesso") {
        var lista = $.isArray(resultado.dados) ? resultado.dados : [];
        var mapa = {};
        var publico = fonte !== "interna";
        $.each(lista, function (_, item) {
          var ocorrencia = mapearOcorrenciaApi(item, { publico: publico });
          if (ocorrencia.id) mapa[ocorrencia.id] = ocorrencia;
        });
        if (ZELA.app === "entidade") {
          ZELA.ocorrenciasTodas = mapa;
          ZELA.ocorrencias = aplicarEscopo(escopoPadrao(rota));
        } else {
          ZELA.ocorrencias = mapa;
        }
        ultimaFonteLista = fonte;
        return;
      }
      if (resultado.situacao === "falha") {
        if (ultimaFonteLista !== fonte) {
          if (ZELA.app === "entidade" || ZELA.app === "admin") {
            ZELA.ocorrenciasTodas = {};
            ZELA.filtroEscopoEntidade = escopoPadrao(rota);
          }
          ZELA.ocorrencias = {};
        }
        ultimaFonteLista = fonte;
      }
    });
  }

  function carregarOcorrenciasApi(rota, contexto) {
    var fonte = fonteLista(rota);
    return carregarListaFonte(fonte, rota, contexto);
  }

  function externoParaApp() {
    return ZELA.app === "publico" || ZELA.app === "cidadao";
  }

  function estadoDetalhe(id, externo) {
    if (!id) return null;
    if (externo === undefined) externo = externoParaApp();
    return resultadoPorChave(externo ? chaveDetalhePublico(id) : chaveDetalheInterna(id));
  }

  function estadoDetalhePublico(id) {
    return id ? resultadoPorChave(chaveDetalhePublico(id)) : null;
  }

  function estadoHistorico(id, externo) {
    if (!id) return null;
    if (externo === undefined) externo = externoParaApp();
    return resultadoPorChave(externo ? chaveHistoricoPublico(id) : chaveHistoricoInterna(id));
  }

  function estadoHistoricoPublico(id) {
    return id ? resultadoPorChave(chaveHistoricoPublico(id)) : null;
  }

  function estadoAtribuicoes(id) {
    return id ? resultadoPorChave(chaveAtribuicoes(id)) : null;
  }

  function estadoElegiveis(id) {
    return id ? resultadoPorChave(chaveElegiveis(id)) : null;
  }

  function estadoCategorias() {
    if (ZELA.categoriasApi && typeof ZELA.categoriasApi.estado === "function") {
      return ZELA.categoriasApi.estado();
    }
    return resultadoPorChave("catalogo:categorias");
  }

  function carregarHistorico(id, externo, contexto) {
    if (!id) {
      var $vazio = $.Deferred();
      $vazio.resolve(resultadoVazio(externo ? "historico:publico" : "historico:interno"));
      return $vazio.promise();
    }
    var chave = externo ? chaveHistoricoPublico(id) : chaveHistoricoInterna(id);
    var fabricante = function () {
      return metodoApi(externo ? "historicoPublico" : "historico")(id);
    };
    return ZELA.pedidos.ler(chave, fabricante, {
      origem: externo ? "historico:publico" : "historico:interno"
    }).done(function (resultado) {
      if (!contextoActivo(contexto)) return;
      if (!resultado || resultado.situacao === "cancelado") return;
      var o = (ZELA.ocorrencias || {})[id];
      if (resultado.situacao === "sucesso") {
        var historico = mapearHistorico($.isArray(resultado.dados) ? resultado.dados : [], externo);
        if (o) {
          o.historico = historico;
          o.historicoCarregado = true;
        }
      } else if (resultado.situacao === "falha" && o) {
        o.historicoCarregado = false;
      }
      $(document).trigger("zela:historico", [id, resultado, externo]);
      if (externo) {
        $(document).trigger("zela:historico-publico", [id, resultado]);
      }
    });
  }

  function carregarDetalhe(id, externo, contexto) {
    if (!id) {
      var $semId = $.Deferred();
      $semId.resolve(resultadoVazio(externo ? "detalhe:publico" : "detalhe:interno"));
      return $semId.promise();
    }
    var chave = externo ? chaveDetalhePublico(id) : chaveDetalheInterna(id);
    var fabricante = function () {
      return metodoApi(externo ? "obterOcorrenciaPublica" : "obterOcorrencia")(id);
    };
    return ZELA.pedidos.ler(chave, fabricante, {
      origem: externo ? "detalhe:publico" : "detalhe:interno"
    }).done(function (resultado) {
      if (!contextoActivo(contexto)) return;
      if (!resultado || resultado.situacao === "cancelado") return;
      if (resultado.situacao !== "sucesso") return;
      var occ = guardarOcorrenciaApi(resultado.dados, { publico: externo });
      if (!occ) {
        if (ZELA.ocorrencias) delete ZELA.ocorrencias[id];
        return;
      }
      /* O detalhe fica disponível de imediato; o histórico actualiza depois. */
      carregarHistorico(id, externo, contexto);
    });
  }

  function carregarOcorrenciaApi(id, rota, contexto) {
    if (!id) return $.Deferred().resolve(null).promise();
    var externo = externoParaApp();
    return carregarDetalhe(id, externo, contexto).then(function (resultado) {
      if (resultado && resultado.situacao === "sucesso") {
        return (ZELA.ocorrencias || {})[id] || null;
      }
      return null;
    });
  }

  function carregarAtribuicoes(id, contexto, forcar) {
    if (!id) {
      var $semId = $.Deferred();
      $semId.resolve(resultadoVazio("atribuicoes"));
      return $semId.promise();
    }
    var fabricante = function () {
      return metodoApi("atribuicoes")(id);
    };
    return ZELA.pedidos.ler(chaveAtribuicoes(id), fabricante, {
      origem: "atribuicoes",
      forcar: Boolean(forcar)
    }).done(function (resultado) {
      if (!contextoActivo(contexto)) return;
      if (!resultado || resultado.situacao === "cancelado") return;
      $(document).trigger("zela:atribuicoes", [id, resultado]);
    });
  }

  function carregarElegiveis(id, contexto, forcar) {
    if (!id) {
      var $semId = $.Deferred();
      $semId.resolve(resultadoVazio("elegiveis"));
      return $semId.promise();
    }
    var fabricante = function () {
      return metodoApi("entidadesElegiveis")(id);
    };
    return ZELA.pedidos.ler(chaveElegiveis(id), fabricante, {
      origem: "elegiveis",
      forcar: Boolean(forcar)
    }).done(function (resultado) {
      if (!contextoActivo(contexto)) return;
      if (!resultado || resultado.situacao === "cancelado") return;
      $(document).trigger("zela:elegiveis", [id, resultado]);
    });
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

  function rotaUsaLista(rota, app) {
    app = app || ZELA.app;
    var rotas = {
      inicio: app === "publico" || app === "cidadao",
      mapa: true,
      transparencia: app === "publico",
      painel: app === "entidade" || app === "admin" || app === "cidadao",
      "painel-todas": true,
      fila: true
    };
    return Boolean(rotas[rota]);
  }

  function recarregarListaActual() {
    var rota = rotaActual();
    if (!rota || !rotaUsaLista(rota)) return $.Deferred().resolve(null).promise();
    return carregarOcorrenciasApi(rota, null);
  }

  function invalidarDadosAfectados(id) {
    var chaves = [CHAVE_LISTA_PUBLICA, CHAVE_LISTA_MINHAS, CHAVE_LISTA_INTERNA];
    if (id) {
      chaves.push(
        chaveDetalhePublico(id),
        chaveHistoricoPublico(id),
        chaveDetalheInterna(id),
        chaveHistoricoInterna(id),
        chaveAtribuicoes(id),
        chaveElegiveis(id),
        "ocorrencia:verificar:" + id
      );
    }
    if (!ZELA.pedidos || typeof ZELA.pedidos.invalidar !== "function") return;
    $.each(chaves, function (_, chave) {
      ZELA.pedidos.invalidar(chave);
    });
  }

  function vazioPorEscopo() {
    if (ZELA.app !== "entidade" && ZELA.app !== "admin") return false;
    var escopo = ZELA.filtroEscopoEntidade || {};
    if (escopo.derivacaoId === null || escopo.derivacaoId === undefined) {
      if (!escopo.derivacao) return false;
    }
    var todos = ZELA.ocorrenciasTodas || {};
    if (!Object.keys(todos).length) return false;
    return Object.keys(ZELA.ocorrencias || {}).length === 0;
  }

  function prepararDadosOcorrencias(rota, params, contexto) {
    var id = params && params.id;
    var activo = function () { return contextoActivo(contexto); };
    if (!activo()) return $.Deferred().resolve(null).promise();
    var rotasDetalhe = { ocorrencia: true, acompanhar: true, detalhe: true, distribuicao: true };
    if (rota === "distribuicao") {
      if (!ZELA.sessao.activa()) return $.Deferred().resolve(null).promise();
      return carregarOcorrenciasApi(rota, contexto).then(function () {
        if (!activo()) return null;
        if (id) return carregarOcorrenciaApi(id, rota, contexto);
        var estado = estadoLista(rota);
        if (!estado || estado.situacao !== "sucesso") return null;
        var todas = ocorrenciasOrdenadas();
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
        var estado = estadoLista(rota);
        if (!estado || estado.situacao !== "sucesso") return null;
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
    if (rotaUsaLista(rota)) {
      return carregarOcorrenciasApi(rota, contexto);
    }
    return $.Deferred().resolve(null).promise();
  }

  ZELA.dadosOcorrencias = {
    mapear: mapearOcorrenciaApi,
    guardar: guardarOcorrenciaApi,
    ordenadas: ocorrenciasOrdenadas,
    carregar: carregarOcorrenciasApi,
    recarregarListaActual: recarregarListaActual,
    carregarUma: carregarOcorrenciaApi,
    carregarHistorico: carregarHistorico,
    carregarAtribuicoes: carregarAtribuicoes,
    carregarElegiveis: carregarElegiveis,
    estadoLista: estadoLista,
    estadoListaPublica: estadoListaPublica,
    estadoListaMinhas: estadoListaMinhas,
    estadoListaInterna: estadoListaInterna,
    estadoDetalhe: estadoDetalhe,
    estadoDetalhePublico: estadoDetalhePublico,
    estadoHistorico: estadoHistorico,
    estadoHistoricoPublico: estadoHistoricoPublico,
    estadoAtribuicoes: estadoAtribuicoes,
    estadoElegiveis: estadoElegiveis,
    estadoCategorias: estadoCategorias,
    vazioPorEscopo: vazioPorEscopo,
    invalidarDadosAfectados: invalidarDadosAfectados,
    aplicarEscopo: aplicarEscopo,
    escolher: escolherOcorrenciaParaDetalhe,
    preparar: prepararDadosOcorrencias
  };
})(window, jQuery);
