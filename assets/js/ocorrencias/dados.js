/* Zela Urbana · dados das ocorrências
   Mapeamento da resposta da API para o modelo de interface, cache em
   ZELA.ocorrencias, ordenação e preparação dos dados de cada rota. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;

  function mapearOcorrenciaApi(dados) {
    dados = dados || {};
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
      prazo: "—",
      diasAberto: isFinite(dias) ? dias : "—",
      entidade: "",
      derivacao: "",
      fotos: fotografias,
      fotografias: fotografias,
      lat: Number(dados.latitude),
      lng: Number(dados.longitude),
      publico: true,
      historico: [{
        estado: estado,
        data: actualizacao,
        nota: "Estado actual da ocorrência."
      }]
    };
  }

  function guardarOcorrenciaApi(dados) {
    var ocorrencia = mapearOcorrenciaApi(dados);
    if (!ocorrencia.id) return null;
    if (!ZELA.ocorrencias) ZELA.ocorrencias = {};
    ZELA.ocorrencias[ocorrencia.id] = ocorrencia;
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

  function carregarOcorrenciasApi() {
    var $pronto = $.Deferred();
    if (!ZELA.sessao.activa() || !window.ZelaAPI ||
        typeof window.ZelaAPI.listarOcorrencias !== "function") {
      return $pronto.resolve(ZELA.ocorrencias || {}).promise();
    }
    window.ZelaAPI.listarOcorrencias()
      .done(function (dados) {
        var mapa = {};
        $.each(dados || [], function (_, item) {
          var ocorrencia = mapearOcorrenciaApi(item);
          if (ocorrencia.id) mapa[ocorrencia.id] = ocorrencia;
        });
        ZELA.ocorrencias = mapa;
        $pronto.resolve(mapa);
      })
      .fail(function () {
        $pronto.resolve(ZELA.ocorrencias || {});
      });
    return $pronto.promise();
  }

  function carregarOcorrenciaApi(id) {
    var $pronto = $.Deferred();
    if (!id || !ZELA.sessao.activa() || !window.ZelaAPI ||
        typeof window.ZelaAPI.obterOcorrencia !== "function") {
      return $pronto.resolve(null).promise();
    }
    window.ZelaAPI.obterOcorrencia(id)
      .done(function (dados) {
        $pronto.resolve(guardarOcorrenciaApi(dados));
      })
      .fail(function () {
        $pronto.resolve((ZELA.ocorrencias || {})[id] || null);
      });
    return $pronto.promise();
  }

  function escolherOcorrenciaParaDetalhe(lista, rota) {
    if (!lista || !lista.length) return null;
    if (rota === "triagem" || rota === "detalhe") {
      var pendente = null;
      $.each(lista, function (_, o) {
        if (!pendente && (o.estado === "reportada" || o.estado === "analise")) pendente = o;
      });
      if (pendente) return pendente;
    }
    return lista[0];
  }

  function prepararDadosOcorrencias(rota, params) {
    var id = params && params.id;
    var rotasDetalhe = { ocorrencia: true, acompanhar: true, detalhe: true, triagem: true };
    var rotasLista = {
      inicio: ZELA.app === "publico" || ZELA.app === "cidadao",
      mapa: true,
      transparencia: ZELA.app === "publico",
      painel: ZELA.app === "entidade" || ZELA.app === "admin" || ZELA.app === "cidadao",
      "painel-todas": true,
      fila: true
    };
    if (rotasDetalhe[rota]) {
      if (id) return carregarOcorrenciaApi(id);
      if (!ZELA.sessao.activa()) return $.Deferred().resolve(null).promise();
      return carregarOcorrenciasApi().then(function () {
        var escolhida = escolherOcorrenciaParaDetalhe(ocorrenciasOrdenadas(), rota);
        if (!escolhida) return null;
        if (params) params.id = escolhida.id;
        try {
          if (window.history && typeof window.history.replaceState === "function") {
            window.history.replaceState(null, "", "#/" + rota + "?id=" + encodeURIComponent(escolhida.id));
          }
        } catch (erro) {
          /* o endereço mantém-se; a ocorrência escolhida continua visível */
        }
        return escolhida;
      });
    }
    if (rotasLista[rota]) {
      return carregarOcorrenciasApi();
    }
    return $.Deferred().resolve(null).promise();
  }

  ZELA.dadosOcorrencias = {
    mapear: mapearOcorrenciaApi,
    guardar: guardarOcorrenciaApi,
    ordenadas: ocorrenciasOrdenadas,
    carregar: carregarOcorrenciasApi,
    carregarUma: carregarOcorrenciaApi,
    escolher: escolherOcorrenciaParaDetalhe,
    preparar: prepararDadosOcorrencias
  };
})(window, jQuery);
