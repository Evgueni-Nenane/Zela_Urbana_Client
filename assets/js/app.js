/* Zela Urbana · aplicação
   Router por hash, carregamento AJAX dos fragmentos e interacções pequenas.
   Tudo o que mexe no documento passa por jQuery. */
(function ($) {
  "use strict";

  if (!window.ZELA) window.ZELA = {};
  var ZELA = window.ZELA;
  if (!ZELA.ocorrencias) ZELA.ocorrencias = {};
  if (!ZELA.estados) ZELA.estados = {};
  if (!ZELA.categorias) ZELA.categorias = {};
  $.each({
    reportada: { nome: "Reportada", classe: "reportada", icone: "flag" },
    analise: { nome: "Em análise", classe: "analise", icone: "magnifying-glass" },
    resolucao: { nome: "Em resolução", classe: "resolucao", icone: "wrench" },
    resolvida: { nome: "Resolvida", classe: "resolvida", icone: "circle-check" },
    cancelada: { nome: "Cancelada", classe: "cancelada", icone: "ban" },
    fora: { nome: "Fora do prazo", classe: "fora", icone: "triangle-exclamation" }
  }, function (chave, estado) {
    if (!ZELA.estados[chave]) ZELA.estados[chave] = estado;
  });
  $.each({
    iluminacao: { nome: "Iluminação", icone: "lightbulb" },
    agua: { nome: "Água", icone: "droplet" },
    drenagem: { nome: "Drenagem", icone: "water" },
    vias: { nome: "Vias", icone: "road" },
    residuos: { nome: "Resíduos", icone: "trash" }
  }, function (chave, categoria) {
    if (!ZELA.categorias[chave]) ZELA.categorias[chave] = categoria;
  });
  var $corpo = $("body");
  var app = $corpo.data("app") || "publico";
  var base = $corpo.data("base") || "./";
  var inicial = $corpo.data("rota-inicial") || "inicio";

  var ROTAS = {
    publico: {
      inicio: { arquivo: "publico/inicio", titulo: "Início" },
      mapa: { arquivo: "publico/mapa", titulo: "Mapa público" },
      transparencia: { arquivo: "publico/transparencia", titulo: "Transparência" },
      reportar: { arquivo: "publico/reportar", titulo: "Reportar problema" },
      confirmacao: { arquivo: "publico/confirmacao", titulo: "Ocorrência registada" },
      ocorrencia: { arquivo: "publico/detalhe", titulo: "Detalhe da ocorrência" },
      recuperar: { arquivo: "publico/recuperar", titulo: "Recuperar acesso" }
    },
    cidadao: {
      inicio: { arquivo: "cidadao/minhas", titulo: "As minhas ocorrências" },
      acompanhar: { arquivo: "cidadao/acompanhar", titulo: "Acompanhar ocorrência" },
      mapa: { arquivo: "cidadao/mapa", titulo: "Mapa público" }
    },
    entidade: {
      painel: { arquivo: "entidade/painel", titulo: "Painel da entidade" },
      "painel-todas": { arquivo: "entidade/painel-todas", titulo: "Painel da entidade" },
      fila: { arquivo: "entidade/fila", titulo: "Ocorrências" },
      detalhe: { arquivo: "entidade/detalhe", titulo: "Detalhe da ocorrência" },
      triagem: { arquivo: "entidade/triagem", titulo: "Triagem e encaminhamento" },
      mapa: { arquivo: "entidade/mapa", titulo: "Mapa público" }
    },
    admin: {
      painel: { arquivo: "admin/painel", titulo: "Painel do administrador" },
      entidades: { arquivo: "admin/entidades", titulo: "Entidades" },
      derivacoes: { arquivo: "admin/derivacoes", titulo: "Derivações e escopo" },
      utilizadores: { arquivo: "admin/utilizadores", titulo: "Utilizadores e derivações" },
      permissoes: { arquivo: "admin/permissoes", titulo: "Perfis e permissões" },
      vazio: { arquivo: "admin/vazio", titulo: "Entidade sem derivações" },
      categorias: { arquivo: "admin/categorias", titulo: "Categorias" },
      cidadaos: { arquivo: "admin/cidadaos", titulo: "Cidadãos" },
      perfis: { arquivo: "admin/permissoes", titulo: "Perfis e permissões" },
      auditoria: { arquivo: "admin/auditoria", titulo: "Auditoria" }
    }
  };

  var NAV = {
    publico: {
      inicio: "inicio",
      mapa: "mapa",
      ocorrencia: "mapa",
      transparencia: "transparencia"
    },
    cidadao: {
      inicio: "inicio",
      acompanhar: "acompanhar",
      mapa: "mapa"
    },
    entidade: {
      painel: "painel",
      "painel-todas": "painel",
      fila: "fila",
      detalhe: "fila",
      triagem: "triagem",
      mapa: "mapa"
    },
    admin: {
      painel: "painel",
      entidades: "entidades",
      derivacoes: "derivacoes",
      utilizadores: "utilizadores",
      permissoes: "permissoes",
      vazio: "entidades",
      categorias: "categorias",
      cidadaos: "cidadaos",
      perfis: "permissoes",
      auditoria: "auditoria"
    }
  };

  /* Entrada e criação de conta são páginas autónomas, sem cabeçalho nem
     rodapé do site. As rotas antigas continuam a funcionar por redirección. */
  var PAGINAS_AUTH = {
    entrar: "entrar.html",
    "criar-conta": "criar-conta.html",
    recuperar: "recuperar.html"
  };

  function sessaoActiva() {
    return Boolean(window.ZelaAPI && window.ZelaAPI.sessaoActiva());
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

  var utilizadorSessao = null;
  var categoriasApi = null;
  var ICONES_CATEGORIA = {
    iluminacao: "lightbulb",
    agua: "droplet",
    drenagem: "water",
    vias: "road",
    residuos: "trash",
    administracao: "building"
  };
  var CHAVES_CATEGORIA = {
    iluminacao: "iluminacao",
    agua: "agua",
    drenagem: "drenagem",
    vias: "vias",
    residuos: "residuos",
    administracao: "administracao",
    "administracao municipal": "administracao"
  };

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
    return CHAVES_CATEGORIA[nome] || ("cat-" + (categoria && categoria.id));
  }

  var ESTADO_API_PARA_UI = {
    PENDING: "reportada",
    IN_PROGRESS: "resolucao",
    RESOLVED: "resolvida",
    REJECTED: "cancelada"
  };
  var ESTADO_UI_PARA_API = {
    reportada: "PENDING",
    analise: "IN_PROGRESS",
    resolucao: "IN_PROGRESS",
    resolvida: "RESOLVED",
    cancelada: "REJECTED"
  };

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

  ZELA.carregarImagem = carregarImagemAutenticada;

  function mapearOcorrenciaApi(dados) {
    dados = dados || {};
    var status = String(dados.status || "PENDING").toUpperCase();
    var estado = ESTADO_API_PARA_UI[status] || "reportada";
    var categoriaNome = dados.categoryName || "";
    var categoria = categoriaNome
      ? chaveCategoria({ name: categoriaNome, id: dados.categoryId })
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
      var resolvida = resolverUrlImagem(url);
      return resolvida || null;
    });
    var actualizacao = formatarDataOcorrencia(ultima, true);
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
      data: formatarDataOcorrencia(registo, false),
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
    if (!sessaoActiva() || !window.ZelaAPI || typeof window.ZelaAPI.listarOcorrencias !== "function") {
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
    if (!id || !sessaoActiva() || !window.ZelaAPI || typeof window.ZelaAPI.obterOcorrencia !== "function") {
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
      inicio: app === "publico" || app === "cidadao",
      mapa: true,
      transparencia: app === "publico",
      painel: app === "entidade" || app === "admin" || app === "cidadao",
      "painel-todas": true,
      fila: true
    };
    if (rotasDetalhe[rota]) {
      if (id) return carregarOcorrenciaApi(id);
      if (!sessaoActiva()) return $.Deferred().resolve(null).promise();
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

  function elementoMetaOcorrencia(icone, texto) {
    return $("<span>")
      .append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + "fa-" + icone + '"></use></svg>')
      .append(document.createTextNode(texto));
  }

  function iconeCategoriaOcorrencia(o) {
    var registada = ZELA.categorias[o.categoria] || {};
    return registada.icone ||
      ICONES_CATEGORIA[normalizarTexto(o.categoriaNome)] ||
      ICONES_CATEGORIA[o.categoria] ||
      "location-dot";
  }

  function estadoVazioOcorrencias(titulo, texto, mostrarReportar) {
    var $vazio = $("<div>").addClass("vazio");
    $vazio.append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-circle-info"></use></svg>');
    $vazio.append($("<h2>").text(titulo));
    $vazio.append($("<p>").text(texto));
    if (mostrarReportar) {
      $("<a>").addClass("btn").attr("href", "#/inicio").attr("data-abrir", "dialogo-reportar")
        .text("Reportar problema").appendTo($vazio);
    }
    return $vazio;
  }

  function criarItemMapaOcorrencia(o) {
    var rota = app === "cidadao" ? "acompanhar" : (app === "entidade" ? "detalhe" : "ocorrencia");
    var href = "#/" + rota + "?id=" + encodeURIComponent(o.id);
    var temFoto = Boolean(o.fotografias && o.fotografias[0]);
    var $item = $("<article>").addClass("ocorrencia-item").attr({
      "data-ocorrencia-item": "",
      "data-protocolo": o.id,
      "data-titulo": o.titulo,
      "data-categoria": o.categoria,
      "data-categoria-nome": o.categoriaNome,
      "data-estado": o.estado,
      "data-estado-nome": o.estadoNome,
      "data-lat": isFinite(o.lat) ? o.lat : "",
      "data-lng": isFinite(o.lng) ? o.lng : "",
      "data-descricao": o.descricao,
      "data-rua": o.rua,
      "data-bairro": o.bairro,
      "data-foto-url": temFoto ? o.fotografias[0] : ""
    });
    if (temFoto) {
      $item.addClass("ocorrencia-item--com-foto");
      var $fotoMapa = $("<img>").attr({ alt: "", loading: "lazy" });
      carregarImagemAutenticada($fotoMapa, o.fotografias[0]);
      $("<button>").attr({
        type: "button",
        class: "ocorrencia-item__foto",
        "data-abrir-lightbox": "",
        "data-protocolo": o.id,
        "data-indice": 0,
        "aria-label": "Ampliar fotografia da ocorrência " + (o.titulo || o.id)
      }).append($fotoMapa).appendTo($item);
    }
    var $corpo = $("<div>").addClass("ocorrencia-item__corpo").appendTo($item);
    $("<a>").addClass("ocorrencia-item__titulo").attr("href", href).attr("data-ocorrencia", "")
      .text(o.titulo || "Ocorrência sem título").appendTo($corpo);
    $("<p>").addClass("ocorrencia-item__meta")
      .append(elementoMetaOcorrencia(iconeCategoriaOcorrencia(o), o.categoriaNome))
      .append(elementoMetaOcorrencia("road", o.rua || "—"))
      .append(elementoMetaOcorrencia("calendar-days", o.data))
      .appendTo($corpo);
    $("<p>").addClass("ocorrencia-item__descricao").text(o.descricao).appendTo($corpo);
    $("<div>").addClass("ocorrencia-item__rodape")
      .append($(selo(o.estado)))
      .append($("<span>").addClass("ocorrencia-item__data").text(o.data))
      .appendTo($corpo);
    $("<a>").addClass("btn btn--texto btn--pequeno ocorrencia-item__detalhe")
      .attr("href", href)
      .attr("data-detalhe-publico", o.id)
      .append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-magnifying-glass"></use></svg>')
      .append("<span>Ver detalhes</span>")
      .appendTo($corpo);
    return $item;
  }

  function renderizarListaMapa() {
    var $lista = $(".mapa-pagina__lista");
    if (!$lista.length) return;
    var lista = ocorrenciasOrdenadas();
    var rota = app === "cidadao" ? "acompanhar" : (app === "entidade" ? "detalhe" : "ocorrencia");
    $lista.empty();
    if (!lista.length) {
      $lista.append($("<div>").addClass("vazio")
        .append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-circle-info"></use></svg>')
        .append($("<h2>").text("Sem ocorrências para mostrar"))
        .append($("<p>").text("As ocorrências registadas aparecerão aqui e no mapa.")));
    } else {
      $.each(lista, function (_, o) { $lista.append(criarItemMapaOcorrencia(o, rota)); });
    }
    $("[data-contagem-mapa]").text(lista.length + (lista.length === 1 ? " ocorrência" : " ocorrências"));
  }

  function renderizarMinhasOcorrencias() {
    var $lista = $(".ocorrencias-cidadao");
    if (!$lista.length) return;
    var lista = ocorrenciasOrdenadas();
    var total = lista.length;
    var acompanhamento = 0;
    var resolvidas = 0;
    var triagem = 0;
    $.each(lista, function (_, o) {
      if (o.estado === "resolvida") resolvidas += 1;
      else if (o.estado === "reportada") triagem += 1;
      else if (o.estado === "analise" || o.estado === "resolucao") acompanhamento += 1;
    });
    var $resumo = $(".cidadao-resumo > div strong");
    $resumo.eq(0).text(total);
    $resumo.eq(1).text(acompanhamento);
    $resumo.eq(2).text(resolvidas);
    $resumo.eq(3).text(triagem);

    $lista.empty();
    if (!lista.length) {
      $lista.append(estadoVazioOcorrencias(
        "Ainda não registou ocorrências",
        "As ocorrências que registar aparecerão aqui e no mapa pessoal.",
        true
      ));
      return;
    }

    var passos = ["Registada", "Triagem", "Resolução", "Encerrada"];
    var indiceActual = { reportada: 1, analise: 1, resolucao: 2, resolvida: 3, cancelada: 3 };
    $.each(lista, function (_, o) {
      var href = "#/acompanhar?id=" + encodeURIComponent(o.id);
      var $cartao = $("<article>")
        .addClass("ocorrencia-cidadao ocorrencia-cidadao--" + o.estado)
        .attr({
          "data-cidadao-item": "",
          "data-protocolo": o.id,
          "data-titulo": o.titulo,
          "data-categoria": o.categoria,
          "data-categoria-nome": o.categoriaNome,
          "data-estado": o.estado,
          "data-estado-nome": o.estadoNome,
          "data-lat": isFinite(o.lat) ? o.lat : "",
          "data-lng": isFinite(o.lng) ? o.lng : "",
          "data-rua": o.rua,
          "data-bairro": o.bairro,
          "data-data": o.data,
          "data-prazo": o.prazo,
          "data-entidade": o.entidade,
          "data-derivacao": o.derivacao,
          "data-descricao": o.descricao
        });
      var $topo = $("<div>").addClass("ocorrencia-cidadao__topo");
      var $identidade = $("<div>");
      $("<a>").addClass("ocorrencia-cidadao__titulo").attr("href", href)
        .text(o.titulo || "Ocorrência sem título").appendTo($identidade);
      $("<span>").addClass("ocorrencia-cidadao__protocolo").text(o.id).appendTo($identidade);
      $topo.append($identidade).append($(selo(o.estado)));
      $cartao.append($topo);
      $cartao.append($("<div>").addClass("ocorrencia-cidadao__meta")
        .append(elementoMetaOcorrencia(iconeCategoriaOcorrencia(o), o.categoriaNome))
        .append(elementoMetaOcorrencia("road", o.rua || "—"))
        .append(elementoMetaOcorrencia("calendar-days", o.data)));

      var $trilho = $("<div>").addClass("trilho-estados").attr("aria-label", "Progresso da ocorrência");
      var actual = indiceActual[o.estado];
      if (actual === undefined) actual = 1;
      $.each(passos, function (indice, passo) {
        var classe = "trilho-estados__passo";
        if (indice < actual) classe += " feito";
        else if (indice === actual) classe += " atual";
        $("<span>").addClass(classe).text(passo).appendTo($trilho);
      });
      $cartao.append($trilho);

      $("<div>").addClass("ocorrencia-cidadao__rodape")
        .append($("<span>").addClass("texto-fraco texto-pequeno").text("Actualizada em " + o.actualizacao))
        .append($("<a>").attr("href", href)
          .text(o.estado === "resolvida" ? "Ver histórico" : "Acompanhar ocorrência")
          .append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-arrow-right"></use></svg>'))
        .appendTo($cartao);
      $lista.append($cartao);
    });
  }

  function renderizarFilaEntidade(rota) {
    var $corpos = $(".fila-cartao tbody");
    if (!$corpos.length) return;
    var todas = ocorrenciasOrdenadas();
    $("[data-contagem-fila]").text(todas.length + (todas.length === 1 ? " ocorrência" : " ocorrências"));
    $(".escopo__nota").text(todas.length + (todas.length === 1 ? " ocorrência" : " ocorrências"));
    $corpos.each(function () {
      var $tbody = $(this);
      var lista = rota === "fila" ? todas : todas.slice(0, 5);
      $tbody.empty();
      if (!lista.length) {
        $tbody.append($("<tr>").append($("<td>").attr("colspan", 6).addClass("texto-suave")
          .text("Sem ocorrências para mostrar.")));
        return;
      }
      $.each(lista, function (_, o) {
        var $linha = $("<tr>").attr({
          "data-linha-fila": "",
          "data-categoria": o.categoria,
          "data-estado": o.estado
        });
        var $identidade = $("<span>").addClass("fila-identidade");
        if (o.fotografias && o.fotografias[0]) {
          var $miniatura = $("<img>").addClass("fila-miniatura")
            .attr({ alt: "", loading: "lazy" });
          carregarImagemAutenticada($miniatura, o.fotografias[0]);
          $("<button>").attr({
            type: "button",
            class: "fila-miniatura-botao",
            "data-abrir-lightbox": "",
            "data-protocolo": o.id,
            "data-indice": 0,
            "aria-label": "Ampliar fotografia da ocorrência " + o.id
          }).append($miniatura).appendTo($identidade);
        }
        var $texto = $("<span>").addClass("fila-identidade__texto")
          .append($("<span>").addClass("mono").text(o.id))
          .append($("<span>").addClass("sub").text(o.titulo || "—"));
        $identidade.append($texto);
        $linha.append($("<td>").attr("data-label", "Ocorrência").append($identidade));
        $linha.append($("<td>").attr("data-label", "Bairro").text(o.bairro || "—"));
        $linha.append($("<td>").attr("data-label", "Estado").append($(selo(o.estado))));
        $linha.append($("<td>").addClass("num").attr("data-label", "Dias")
          .append($("<strong>").text(o.diasAberto)));
        $linha.append($("<td>").attr("data-label", "Prazo").text(o.prazo || "—"));
        $linha.append($("<td>").append(
          $("<span>").addClass("flex")
            .append($("<a>").addClass("btn btn--pequeno btn--texto")
              .attr("href", "#/triagem?id=" + encodeURIComponent(o.id)).text("Triagem"))
            .append($("<a>").addClass("btn btn--pequeno btn--secundario")
              .attr("href", "#/detalhe?id=" + encodeURIComponent(o.id)).text("Abrir"))
        ));
        $tbody.append($linha);
      });
    });
  }

  function renderizarPaginaOcorrencias(rota, params) {
    renderizarListaMapa();
    renderizarMinhasOcorrencias();
    renderizarFilaEntidade(rota);
    if (app === "publico" && rota === "inicio") {
      var total = ocorrenciasOrdenadas().length;
      $(".hero__rodape-mapa span").first().text(
        total + (total === 1 ? " ocorrência visível no mapa" : " ocorrências visíveis no mapa")
      );
    }
    preencherDetalhe(rota, params);
    mostrarDetalheVazio(rota, params);
    prepararTriagem();
    criarBotoesDetalhe();
    injetarAcoesDetalhe();
  }

  function preencherSessao(user) {
    if (!user) return;
    var nome = $.trim((user.name || "") + " " + (user.lastname || "")) || user.email || "Utilizador";
    var perfil = String(user.role || "").toUpperCase();
    var perfilNome = perfil === "ADMIN" ? "Administrador" :
      (perfil === "OFFICER" ? "Utilizador de entidade" : "Cidadão");
    var entidade = user.responsibleName || "—";
    var hora = new Date().getHours();
    var saudacao = hora < 12 ? "Bom dia" : (hora < 19 ? "Boa tarde" : "Boa noite");

    $("[data-sessao-nome]").text(nome);
    $("[data-sessao-iniciais]").text(iniciaisNome(nome));
    $("[data-sessao-email]").text(user.email || "");
    $("[data-sessao-perfil]").text(perfilNome);
    $("[data-sessao-entidade]").text(entidade);
    $("[data-sessao-primeiro-nome]").text(user.name || nome);
    $("[data-sessao-saudacao]").text(saudacao);
  }

  function preencherFiltrosCategoria() {
    if (!categoriasApi) return;
    $("[data-filtro-categoria], [data-filtro-fila='categoria']").each(function () {
      var $select = $(this);
      var actual = $select.val() || "todas";
      $select.empty().append($("<option>").val("todas").text("Todas as categorias"));
      $.each(categoriasApi, function (_, categoria) {
        $("<option>")
          .val(chaveCategoria(categoria))
          .text(categoria.name || ("Categoria " + categoria.id))
          .appendTo($select);
      });
      if ($select.find("option").filter(function () { return $(this).val() === actual; }).length) {
        $select.val(actual);
      } else {
        $select.val("todas");
      }
    });
  }

  function preencherSelectsCategoria() {
    if (!categoriasApi) return;
    $("[data-select-categoria]").each(function () {
      var $select = $(this);
      var actual = $select.val();
      $select.empty().append($("<option>").val("").text("Escolher categoria"));
      $.each(categoriasApi, function (_, categoria) {
        $("<option>")
          .val(chaveCategoria(categoria))
          .attr("data-category-id", categoria.id)
          .text(categoria.name || ("Categoria " + categoria.id))
          .appendTo($select);
      });
      if (actual && $select.find("option").filter(function () { return $(this).val() === actual; }).length) {
        $select.val(actual);
      }
    });
    preencherFiltrosCategoria();
  }

  function aplicarCategoriasApi(dados) {
    categoriasApi = dados || [];
    if (!window.ZELA) window.ZELA = { ocorrencias: {}, estados: {}, categorias: {} };
    if (!window.ZELA.categorias) window.ZELA.categorias = {};
    $.each(categoriasApi, function (_, categoria) {
      var chave = chaveCategoria(categoria);
      var icone = ICONES_CATEGORIA[normalizarTexto(categoria.name)] || "location-dot";
      window.ZELA.categorias[chave] = { nome: categoria.name || chave, icone: icone };
    });
    preencherSelectsCategoria();
  }

  function garantirCategoriasApi() {
    var $pronto = $.Deferred();
    if (categoriasApi && categoriasApi.length) {
      return $pronto.resolve().promise();
    }
    if (!sessaoActiva() || !window.ZelaAPI || typeof window.ZelaAPI.categorias !== "function") {
      return $pronto.reject().promise();
    }
    window.ZelaAPI.categorias()
      .done(function (dados) {
        aplicarCategoriasApi(dados);
        if (categoriasApi && categoriasApi.length) {
          $pronto.resolve();
        } else {
          $pronto.reject();
        }
      })
      .fail(function () {
        $pronto.reject();
      });
    return $pronto.promise();
  }

  function carregarCategoriasApi() {
    if ((categoriasApi && categoriasApi.length) || !sessaoActiva() || !window.ZelaAPI.categorias) return;
    garantirCategoriasApi();
  }

  var tentativasSessao = 0;

  function mostrarUtilizadorEmCache() {
    if (app !== "cidadao" && app !== "entidade") return false;
    if (!window.ZelaAPI || typeof window.ZelaAPI.utilizador !== "function") return false;
    var cache = window.ZelaAPI.utilizador();
    if (!cache) return false;
    utilizadorSessao = cache;
    preencherSessao(cache);
    return true;
  }

  function carregarSessaoDinamica() {
    if (app !== "cidadao" && app !== "entidade") {
      carregarCategoriasApi();
      return;
    }
    if (!sessaoActiva()) {
      window.location.replace(base + "entrar.html");
      return;
    }
    mostrarUtilizadorEmCache();
    tentativasSessao += 1;
    window.ZelaAPI.utilizadorActual()
      .done(function (user) {
        tentativasSessao = 0;
        utilizadorSessao = user;
        preencherSessao(user);
        carregarCategoriasApi();
      })
      .fail(function (xhr) {
        var status = xhr && xhr.status;
        if (status === 401 || status === 403) {
          if (window.ZelaAPI) window.ZelaAPI.limparSessao();
          window.location.replace(base + "entrar.html");
          return;
        }
        /* Falha transitória (rede/5xx): mantém a sessão em cache e tenta novamente. */
        if (tentativasSessao < 3) {
          window.setTimeout(carregarSessaoDinamica, tentativasSessao * 2000);
        }
      });
  }

  function limparSessao() {
    if (window.ZelaAPI) {
      window.ZelaAPI.limparSessao();
    }
  }

  function paginaProtegida() {
    return app === "cidadao" || app === "entidade" || app === "admin";
  }

  function sairDaConta() {
    var terminar = function () {
      limparSessao();
      window.location.replace(base + "entrar.html");
    };
    if (window.ZelaAPI && window.ZelaAPI.sessaoActiva()) {
      window.ZelaAPI.logout().always(terminar);
    } else {
      terminar();
    }
  }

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
    return { rota: partes[0] || inicial, params: dados };
  }

  function definirPagina(rota) {
    var grupo = (NAV[app] || {})[rota] || "";
    $("[data-nav]").each(function () {
      var $item = $(this);
      if (grupo && $item.data("nav") === grupo) {
        $item.attr("aria-current", "page");
      } else {
        $item.removeAttr("aria-current");
      }
    });
  }

  function sprite() {
    return base + "assets/fa/icones.svg#";
  }

  function selo(estado) {
    var e = ZELA.estados[estado] || ZELA.estados.reportada;
    return '<span class="selo selo--' + e.classe + '">' +
      '<svg class="icone" aria-hidden="true"><use href="' + sprite() + "fa-" + e.icone + '"></use></svg>' +
      e.nome + "</span>";
  }

  function toast(mensagem, tipo) {
    var classe = tipo === "erro" ? " toast--erro" : "";
    var icone = tipo === "erro" ? "triangle-exclamation" : "circle-check";
    var $toast = $('<div class="toast' + classe + '" role="status"></div>');
    $toast.append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + "fa-" + icone + '"></use></svg>');
    $toast.append($("<span>").text(mensagem));
    $("#toasts").append($toast);
    window.setTimeout(function () {
      $toast.fadeOut(220, function () { $toast.remove(); });
    }, 3600);
  }

  var lightboxEstado = { protocolo: "", titulo: "", fotos: [], indice: 0 };

  function garantirLightbox() {
    var $lb = $("#lightbox-fotos");
    if ($lb.length) return $lb;
    $lb = $(
      '<dialog class="lightbox" id="lightbox-fotos" aria-label="Visualização de fotografias">' +
        '<div class="lightbox__conteudo">' +
          '<div class="lightbox__barra">' +
            '<div class="lightbox__info">' +
              '<span class="lightbox__rotulo">Fotografias da ocorrência</span>' +
              '<strong class="lightbox__titulo" data-lightbox-titulo>—</strong>' +
            '</div>' +
            '<div class="lightbox__controlos">' +
              '<span class="lightbox__contador" data-lightbox-contador>1 / 1</span>' +
              '<button class="lightbox__fechar" type="button" aria-label="Fechar visualização" data-fechar>' +
                '<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-xmark"></use></svg>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="lightbox__palco">' +
            '<button class="lightbox__nav lightbox__nav--anterior" type="button" aria-label="Fotografia anterior" data-lightbox-anterior>' +
              '<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-chevron-left"></use></svg>' +
            '</button>' +
            '<figure class="lightbox__figura">' +
              '<img class="lightbox__imagem" alt="" data-lightbox-imagem>' +
              '<figcaption class="lightbox__legenda" data-lightbox-legenda></figcaption>' +
            '</figure>' +
            '<button class="lightbox__nav lightbox__nav--seguinte" type="button" aria-label="Fotografia seguinte" data-lightbox-seguinte>' +
              '<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-chevron-right"></use></svg>' +
            '</button>' +
          '</div>' +
          '<div class="lightbox__tira" data-lightbox-tira hidden></div>' +
        '</div>' +
      '</dialog>'
    );
    $lb.appendTo("body");
    return $lb;
  }

  function actualizarLightbox() {
    var $lb = $("#lightbox-fotos");
    if (!$lb.length) return;
    var fotos = lightboxEstado.fotos;
    var total = fotos.length;
    if (!total) return;
    var indice = ((lightboxEstado.indice % total) + total) % total;
    lightboxEstado.indice = indice;

    var $imagem = $lb.find("[data-lightbox-imagem]");
    $imagem.removeAttr("src").removeClass("foto-indisponivel")
      .attr("alt", "Fotografia " + (indice + 1) + " de " + total + " da ocorrência " + lightboxEstado.protocolo);
    carregarImagemAutenticada($imagem, fotos[indice]);

    $lb.find("[data-lightbox-titulo]").text(lightboxEstado.titulo || lightboxEstado.protocolo || "Ocorrência");
    $lb.find("[data-lightbox-contador]").text((indice + 1) + " / " + total);
    $lb.find("[data-lightbox-legenda]").text("Fotografia " + (indice + 1) + " de " + total);

    var multiplas = total > 1;
    $lb.find("[data-lightbox-anterior], [data-lightbox-seguinte]").prop("hidden", !multiplas);
    var $tira = $lb.find("[data-lightbox-tira]");
    $tira.empty().prop("hidden", !multiplas);
    if (multiplas) {
      $.each(fotos, function (i, url) {
        var $botao = $("<button>").attr({
          type: "button",
          class: "lightbox__miniatura" + (i === indice ? " lightbox__miniatura--ativa" : ""),
          "data-lightbox-indice": i,
          "aria-label": "Ver fotografia " + (i + 1)
        });
        if (i === indice) $botao.attr("aria-current", "true");
        var $mini = $("<img>").attr({ alt: "", loading: "lazy" });
        carregarImagemAutenticada($mini, url);
        $botao.append($mini).appendTo($tira);
      });
    }
  }

  function abrirLightbox(protocolo, indice, fotosAlternativas, tituloAlternativo) {
    var o = protocolo ? (ZELA.ocorrencias || {})[protocolo] : null;
    var fotos = o && $.isArray(o.fotografias) && o.fotografias.length ?
      o.fotografias : ($.isArray(fotosAlternativas) ? fotosAlternativas : []);
    if (!fotos.length) return;
    lightboxEstado = {
      protocolo: protocolo || "",
      titulo: o ? (o.titulo || o.id) : (tituloAlternativo || ""),
      fotos: fotos,
      indice: Number(indice) || 0
    };
    var $lb = garantirLightbox();
    actualizarLightbox();
    if (typeof $lb[0].showModal === "function") {
      if (!$lb[0].open) $lb[0].showModal();
    } else {
      $lb.attr("open", "");
    }
    $(document).trigger("zela:redimensionar");
  }

  ZELA.abrirLightbox = abrirLightbox;

  $(document).on("click", "[data-abrir-lightbox]", function (evento) {
    evento.preventDefault();
    evento.stopPropagation();
    var $gatilho = $(this);
    var protocolo = $gatilho.attr("data-protocolo") || $gatilho.data("protocolo") || "";
    var indice = Number($gatilho.attr("data-indice") || $gatilho.data("indice")) || 0;
    var alternativas = $gatilho.attr("data-foto-url") ? [$gatilho.attr("data-foto-url")] : [];
    var titulo = $gatilho.attr("data-foto-titulo") || "";
    abrirLightbox(protocolo, indice, alternativas, titulo);
  });

  $(document).on("click", "[data-lightbox-anterior]", function (evento) {
    evento.preventDefault();
    lightboxEstado.indice -= 1;
    actualizarLightbox();
  });

  $(document).on("click", "[data-lightbox-seguinte]", function (evento) {
    evento.preventDefault();
    lightboxEstado.indice += 1;
    actualizarLightbox();
  });

  $(document).on("click", "[data-lightbox-indice]", function (evento) {
    evento.preventDefault();
    lightboxEstado.indice = Number($(this).attr("data-lightbox-indice")) || 0;
    actualizarLightbox();
  });

  $(document).on("click", "#lightbox-fotos", function (evento) {
    var $alvo = $(evento.target);
    if ($alvo.is(".lightbox__conteudo, .lightbox__palco, .lightbox__figura")) {
      this.close();
    }
  });

  $(document).on("keydown", function (evento) {
    var $lb = $("#lightbox-fotos");
    if (!$lb.length || !$lb[0].open) return;
    if (evento.key === "ArrowLeft") {
      evento.preventDefault();
      lightboxEstado.indice -= 1;
      actualizarLightbox();
    } else if (evento.key === "ArrowRight") {
      evento.preventDefault();
      lightboxEstado.indice += 1;
      actualizarLightbox();
    }
  });

  function preencherDetalhe(rota, params) {
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;

    var id = (params && params.id) || $detalhe.attr("data-detalhe-id") || "";
    var o = id ? (ZELA.ocorrencias || {})[id] : null;
    if (!o) return;
    $detalhe.attr("data-detalhe-id", o.id || id);
    $detalhe.prop("hidden", false);
    $("[data-vazio-detalhe]").remove();

    $detalhe.find("[data-campo]").each(function () {
      var $campo = $(this);
      var chave = $campo.data("campo");
      if (chave === "estado") {
        $campo.html(selo(o.estado));
        return;
      }
      if (chave === "categoria") {
        $campo.text((ZELA.categorias[o.categoria] || {}).nome || o.categoriaNome || o.categoria || "—");
        return;
      }
      if (chave === "icone-categoria") {
        $campo.attr("href", sprite() + "fa-" + ((ZELA.categorias[o.categoria] || {}).icone || "location-dot"));
        return;
      }
      if (chave === "protocolo") {
        $campo.text(o.id);
        return;
      }
      if (chave === "coordenadas") {
        var latCampo = Number(o.lat);
        var lngCampo = Number(o.lng);
        $campo.text(isFinite(latCampo) && isFinite(lngCampo) ?
          latCampo.toFixed(4) + ", " + lngCampo.toFixed(4) : "—");
        return;
      }
      if (chave === "link-acompanhar") {
        $campo.attr("href", "#/acompanhar?id=" + encodeURIComponent(o.id));
        return;
      }
      if (chave === "link-actualizar") {
        $campo.attr("href", "#/acompanhar?id=" + encodeURIComponent(o.id));
        return;
      }
      if (chave === "link-reencaminhar") {
        $campo.attr("href", "#/triagem?id=" + encodeURIComponent(o.id));
        return;
      }
      if (o[chave] !== undefined) {
        var valor = o[chave];
        $campo.text(valor === "" || valor === null ? "—" : valor);
      }
    });

    var $historico = $detalhe.find("[data-historico]");
    if ($historico.length && o.historico && o.historico.length) {
      var notasPublicas = {
        reportada: "Ocorrência registada.",
        analise: "Ocorrência em análise pela equipa responsável.",
        resolucao: "Intervenção em curso no local.",
        resolvida: "Ocorrência resolvida e encerrada.",
        cancelada: "Ocorrência cancelada após verificação."
      };
      var html = $.map(o.historico, function (passo, indice) {
        var e = ZELA.estados[passo.estado] || ZELA.estados.reportada;
        var classe = indice === o.historico.length - 1 ? " timeline__item--atual" : "";
        var nota = (app === "publico" || app === "cidadao") ? (notasPublicas[passo.estado] || "Estado actualizado.") : passo.nota;
        return '<div class="timeline__item' + classe + '">' +
          "<strong>" + e.nome + "</strong>" +
          "<p>" + nota + "</p>" +
          '<span class="timeline__data">' + passo.data + "</span></div>";
      }).join("");
      $historico.html(html);
    } else if ($historico.length) {
      $historico.html('<p class="texto-suave texto-pequeno">Sem histórico disponível.</p>');
    }

    var $foraPrazo = $detalhe.find("[data-prazo-badge]");
    if ($foraPrazo.length) {
      var partesPrazo = String(o.prazo || "").split("/");
      var limite = new Date(partesPrazo[2], Number(partesPrazo[1]) - 1, partesPrazo[0]);
      var referencia = new Date();
      var atrasada = isFinite(limite.getTime()) && o.estado !== "resolvida" &&
        o.estado !== "cancelada" && limite < referencia;
      $foraPrazo.prop("hidden", !atrasada);
    }

    var $prazoInput = $detalhe.find("[data-prazo-input]");
    if ($prazoInput.length) {
      $prazoInput.val(o.prazo && o.prazo !== "—" ? o.prazo : "");
    }

    var $selectEstado = $detalhe.find("[data-select-estado]");
    if ($selectEstado.length) {
      $selectEstado.val(o.estado);
    }

    var $mapa = $detalhe.find("[data-mapa-detalhe]");
    if ($mapa.length) {
      var latMapa = Number(o.lat);
      var lngMapa = Number(o.lng);
      $mapa.removeAttr("data-lat").removeAttr("data-lng")
        .removeAttr("data-titulo").removeAttr("data-categoria").removeAttr("data-categoria-nome")
        .removeAttr("data-estado").removeAttr("data-estado-nome").removeAttr("data-rua").removeAttr("data-bairro");
      if (isFinite(latMapa) && isFinite(lngMapa)) {
        $mapa.attr("data-lat", latMapa).attr("data-lng", lngMapa);
      }
      $mapa.attr({
        "data-titulo": o.titulo || "",
        "data-categoria": o.categoria || "",
        "data-categoria-nome": o.categoriaNome || "",
        "data-estado": o.estado || "reportada",
        "data-estado-nome": o.estadoNome || "",
        "data-rua": o.rua || "",
        "data-bairro": o.bairro || ""
      });
    }

    var $protocolo = $("#app [data-protocolo-detalhe]");
    if ($protocolo.length) {
      $protocolo.text(o.id);
    }

    var $galeria = $detalhe.find("[data-galeria-detalhe]");
    if ($galeria.length) {
      var fotos = $.isArray(o.fotografias) ? o.fotografias : [];
      $galeria.empty();
      if (!fotos.length) {
        $galeria.append($("<p>").addClass("galeria__vazio").text("Sem fotografias enviadas."));
      } else {
        $.each(fotos, function (indice, url) {
          var $fotoGaleria = $("<img>").attr({
            alt: "",
            loading: "lazy"
          });
          carregarImagemAutenticada($fotoGaleria, url);
          var $botao = $("<button>").attr({
            type: "button",
            class: "galeria__item",
            "data-abrir-lightbox": "",
            "data-protocolo": o.id,
            "data-indice": indice,
            "aria-label": "Ampliar fotografia " + (indice + 1) + " de " + fotos.length
          });
          $botao.append($fotoGaleria);
          $botao.append('<span class="galeria__ampliar" aria-hidden="true"><svg class="icone"><use href="' + sprite() + 'fa-magnifying-glass"></use></svg></span>');
          $galeria.append($botao);
        });
      }
      var contagem = fotos.length === 1 ? "1 fotografia" : fotos.length + " fotografias";
      $detalhe.find("[data-galeria-contagem]").text(fotos.length ? contagem : "Sem fotografias");
    }
  }

  function mostrarDetalheVazio(rota, params) {
    if (!{ ocorrencia: true, acompanhar: true, detalhe: true, triagem: true }[rota]) return;
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;
    var id = params && params.id;
    var o = id ? (ZELA.ocorrencias || {})[id] : null;
    if (o) return;

    $detalhe.prop("hidden", true);
    $("[data-vazio-detalhe]").remove();
    var semId = !id;
    var titulo = "Ocorrência não encontrada";
    var texto = "O protocolo indicado não existe ou já não está disponível.";
    var href = app === "entidade" ? "#/fila" : (app === "cidadao" ? "#/inicio" : "#/mapa");
    var acao = app === "entidade" ? "Voltar à fila" : (app === "cidadao" ? "Voltar às minhas ocorrências" : "Voltar ao mapa");

    if (rota === "acompanhar" && semId) {
      titulo = "Ainda não há ocorrências para acompanhar";
      texto = "Registe um problema ou abra uma ocorrência na sua área para consultar o estado e o histórico.";
      acao = "Ver as minhas ocorrências";
    } else if (rota === "triagem" && semId) {
      titulo = "Sem ocorrências para triagem";
      texto = "As ocorrências registadas aparecerão aqui para confirmação da categoria e encaminhamento.";
      acao = "Voltar à fila";
    } else if ((rota === "detalhe" || rota === "triagem") && semId) {
      titulo = "Sem ocorrências na fila";
      texto = "Quando existirem ocorrências registadas, a ficha operacional aparecerá aqui.";
      acao = "Voltar à fila";
    } else if (rota === "ocorrencia" && semId) {
      titulo = "Sem ocorrências públicas";
      texto = "As ocorrências registadas aparecerão aqui e no mapa público.";
      acao = "Voltar ao mapa";
    }

    var $vazio = $("<div>").addClass("vazio detalhe-vazio").attr("data-vazio-detalhe", "");
    $vazio.append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-circle-info"></use></svg>');
    $vazio.append($("<h2>").text(titulo));
    $vazio.append($("<p>").text(texto));
    $vazio.append($("<a>").addClass("btn btn--secundario").attr("href", href).text(acao));
    $detalhe.before($vazio);
  }

  function prepararTriagem() {
    var $form = $("#app [data-form-triagem]");
    if (!$form.length) return;

    var $indisponivel = $form.find("[data-triagem-indisponivel]");
    var $submeter = $form.find('button[type="submit"]');
    var disponivel = !(typeof window.ZelaAPI === "undefined" ||
      typeof window.ZelaAPI.encaminharOcorrencia !== "function");
    $indisponivel.prop("hidden", disponivel);
    $submeter.prop("disabled", !disponivel)
      .attr("aria-disabled", String(!disponivel));
    if (!disponivel) {
      $submeter.attr("title", "O encaminhamento ainda não está disponível neste serviço.");
    } else {
      $submeter.removeAttr("title");
    }

    var $selectEntidade = $form.find("[data-select-entidade-triagem]");
    var $ajudaEntidade = $form.find("[data-ajuda-entidade-triagem]");
    var $selectDerivacao = $form.find("[data-select-derivacao-triagem]");
    var $ajudaDerivacao = $form.find("[data-ajuda-derivacao-triagem]");

    $selectDerivacao.empty()
      .append($("<option>").val("").text("Sem derivações disponíveis"))
      .prop("disabled", true);
    $ajudaDerivacao.text("A API ainda não disponibiliza derivações. A lista aparecerá aqui quando estiver configurada.");

    if (!window.ZelaAPI || typeof window.ZelaAPI.entidadesResponsaveis !== "function") {
      $selectEntidade.empty().append($("<option>").val("").text("Entidades indisponíveis"));
      $ajudaEntidade.text("Não foi possível consultar as entidades responsáveis neste serviço.");
      return;
    }

    if (entidadesTriagemCache) {
      preencherSelectEntidadesTriagem($selectEntidade, $ajudaEntidade, entidadesTriagemCache);
      return;
    }

    $selectEntidade.empty().append($("<option>").val("").text("A carregar entidades…")).prop("disabled", true);
    $ajudaEntidade.text("A carregar entidades responsáveis…");
    window.ZelaAPI.entidadesResponsaveis()
      .done(function (dados) {
        entidadesTriagemCache = $.isArray(dados) ? dados : [];
        if (!$selectEntidade.closest("body").length) return;
        preencherSelectEntidadesTriagem($selectEntidade, $ajudaEntidade, entidadesTriagemCache);
      })
      .fail(function (xhr) {
        if (!$selectEntidade.closest("body").length) return;
        $selectEntidade.empty().append($("<option>").val("").text("Entidades indisponíveis")).prop("disabled", true);
        var status = xhr && xhr.status;
        if (status === 403) {
          $ajudaEntidade.text("A lista de entidades está restrita a administradores neste serviço.");
        } else {
          $ajudaEntidade.text("Não foi possível carregar as entidades responsáveis. Tente novamente.");
        }
      });
  }

  var entidadesTriagemCache = null;

  function preencherSelectEntidadesTriagem($select, $ajuda, entidades) {
    $select.empty().append($("<option>").val("").text(entidades.length ? "Escolher entidade" : "Sem entidades registadas"));
    $.each(entidades, function (_, entidade) {
      $("<option>")
        .val(entidade.id)
        .text(entidade.name || ("Entidade " + entidade.id))
        .appendTo($select);
    });
    $select.prop("disabled", !entidades.length);
    $ajuda.text(entidades.length ?
      entidades.length + (entidades.length === 1 ? " entidade disponível." : " entidades disponíveis.") :
      "Ainda não existem entidades responsáveis registadas.");
  }

  function injetarAcoesDetalhe() {
    if (!sessaoActiva() || (app !== "entidade" && app !== "cidadao")) return;
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;
    var id = $detalhe.attr("data-detalhe-id") || "";
    if (!id) return;
    $detalhe.find("[data-editar-ocorrencia], [data-remover-ocorrencia], [data-acoes-ocorrencia]").remove();

    var $editar = $("<button>").attr({
      type: "button",
      class: "btn btn--secundario",
      "data-editar-ocorrencia": id
    }).append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-pen-to-square"></use></svg>')
      .append($("<span>").text("Editar ocorrência"));
    var $remover = $("<button>").attr({
      type: "button",
      class: "btn btn--texto",
      "data-remover-ocorrencia": id
    }).append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-trash"></use></svg>')
      .append($("<span>").text("Remover"));

    var $acoes = $detalhe.find(".actualizacao .acoes").first();
    if ($acoes.length) {
      $acoes.append($editar).append($remover);
      return;
    }
    var $principal = $detalhe.find(".acompanhar-principal").first();
    if (!$principal.length) $principal = $detalhe.find(".detalhe-entidade__principal").first();
    if (!$principal.length) return;
    $("<div>").addClass("flex margem-topo").attr("data-acoes-ocorrencia", "")
      .append($editar).append($remover).appendTo($principal);
  }

  function garantirDialogoEdicaoOcorrencia() {
    var $dialogo = $("#dialogo-editar-ocorrencia");
    if ($dialogo.length) return $dialogo;
    $dialogo = $(
      '<dialog class="dialogo" id="dialogo-editar-ocorrencia" aria-labelledby="titulo-editar-ocorrencia">' +
        '<div class="dialogo__conteudo">' +
          '<div class="dialogo__topo">' +
            '<div>' +
              '<span class="rotulo">Ocorrência</span>' +
              '<h2 id="titulo-editar-ocorrencia">Editar ocorrência</h2>' +
              '<p class="texto-pequeno texto-suave">Actualize os dados registados da ocorrência.</p>' +
            '</div>' +
            '<button class="botao-icone" type="button" aria-label="Fechar" data-fechar>' +
              '<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-xmark"></use></svg>' +
            '</button>' +
          '</div>' +
          '<form class="formulario" data-form-editar-ocorrencia>' +
            '<label class="campo">' +
              '<span class="campo__rotulo">Título</span>' +
              '<input class="input" name="titulo" type="text" maxlength="150">' +
            '</label>' +
            '<label class="campo">' +
              '<span class="campo__rotulo">Descrição</span>' +
              '<textarea class="textarea" name="descricao" rows="4"></textarea>' +
            '</label>' +
            '<label class="campo">' +
              '<span class="campo__rotulo">Rua ou avenida <span class="texto-fraco">(automático)</span></span>' +
              '<input class="input" name="rua" type="text" maxlength="150" placeholder="Preenchida pelo ponto no mapa" readonly aria-readonly="true">' +
              '<span class="campo__ajuda" data-rua-estado>A rua ou avenida é identificada automaticamente a partir do ponto marcado no mapa.</span>' +
            '</label>' +
            '<label class="campo">' +
              '<span class="campo__rotulo">Categoria</span>' +
              '<select class="select" name="categoria" data-select-categoria></select>' +
            '</label>' +
            '<div class="campo" data-campo-localizacao>' +
              '<span class="campo__rotulo">Localização no mapa</span>' +
              '<div class="mapa mapa--form mapa--edicao" data-mapa-edicao role="application" aria-label="Mapa para ajustar a localização da ocorrência"></div>' +
              '<button class="btn btn--secundario btn--pequeno botao-localizacao" type="button" data-usar-localizacao>' +
                '<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-location-crosshairs"></use></svg>' +
                'Usar a minha localização' +
              '</button>' +
              '<span class="campo__ajuda" data-form-coordenadas role="status" aria-live="polite">Clique no mapa para marcar o local.</span>' +
              '<span class="campo__ajuda">Clique noutro ponto ou arraste o marcador para ajustar. Se não alterar, mantém-se a localização actual.</span>' +
              '<input type="hidden" name="lat" value="">' +
              '<input type="hidden" name="lng" value="">' +
            '</div>' +
            '<p class="aviso aviso--erro" data-erro-ocorrencia hidden></p>' +
            '<div class="acoes">' +
              '<button class="btn" type="submit">Guardar alterações</button>' +
              '<button class="btn btn--texto" type="button" data-fechar>Cancelar</button>' +
            '</div>' +
          '</form>' +
        '</div>' +
      '</dialog>'
    );
    $dialogo.appendTo("body");
    $dialogo.on("close", function () {
      var $form = $dialogo.find("[data-form-editar-ocorrencia]").first();
      var cancelarGeocodificacao = $form.data("cancelar-geocodificacao");
      if (typeof cancelarGeocodificacao === "function") cancelarGeocodificacao();
    });
    return $dialogo;
  }

  function garantirDialogoRemocaoOcorrencia() {
    var $dialogo = $("#dialogo-remover-ocorrencia");
    if ($dialogo.length) return $dialogo;
    $dialogo = $(
      '<dialog class="dialogo" id="dialogo-remover-ocorrencia" aria-labelledby="titulo-remover-ocorrencia">' +
        '<div class="dialogo__conteudo">' +
          '<div class="dialogo__topo">' +
            '<div>' +
              '<span class="rotulo">Ocorrência</span>' +
              '<h2 id="titulo-remover-ocorrencia">Remover ocorrência</h2>' +
              '<p class="texto-pequeno texto-suave">Esta acção elimina a ocorrência e as suas evidências.</p>' +
            '</div>' +
            '<button class="botao-icone" type="button" aria-label="Fechar" data-fechar>' +
              '<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-xmark"></use></svg>' +
            '</button>' +
          '</div>' +
          '<div class="aviso aviso--erro">' +
            '<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-triangle-exclamation"></use></svg>' +
            '<span>Vai remover <strong data-nome-remover-ocorrencia>esta ocorrência</strong>.</span>' +
          '</div>' +
          '<p class="aviso aviso--erro" data-erro-remocao-ocorrencia hidden></p>' +
          '<div class="acoes">' +
            '<button class="btn" type="button" data-confirmar-remocao-ocorrencia>Remover ocorrência</button>' +
            '<button class="btn btn--texto" type="button" data-fechar>Cancelar</button>' +
          '</div>' +
        '</div>' +
      '</dialog>'
    );
    $dialogo.appendTo("body");
    return $dialogo;
  }

  function temCoordenadasOcorrencia(o) {
    if (!o || o.lat === null || o.lat === undefined || o.lat === "" ||
        o.lng === null || o.lng === undefined || o.lng === "") return false;
    return isFinite(Number(o.lat)) && isFinite(Number(o.lng));
  }

  function prepararMapaEdicaoOcorrencia($dialogo, o) {
    var $mapa = $dialogo.find("[data-mapa-edicao]").first();
    var mapaApi = window.ZELA && window.ZELA.mapas;
    if (!$mapa.length || !mapaApi || typeof mapaApi.iniciarMarcadorFormulario !== "function") return;
    var temCoordenadas = temCoordenadasOcorrencia(o);
    var textoInicial = temCoordenadas ?
      "Localização actual marcada no mapa. Clique noutro ponto ou arraste o marcador para corrigir." :
      "Esta ocorrência ainda não tem localização. Clique no mapa para indicar o local.";
    $dialogo.find("[data-form-coordenadas]").first().text(textoInicial);
    mapaApi.iniciarMarcadorFormulario($mapa, {
      $form: $dialogo.find("[data-form-editar-ocorrencia]").first(),
      categoria: o && o.categoria ? o.categoria : "iluminacao",
      estado: o && o.estado ? o.estado : "reportada",
      zoom: temCoordenadas ? 16 : 13,
      mostrarCoordenadas: false,
      notaInicial: textoInicial,
      notaVazia: "Esta ocorrência ainda não tem localização. Clique no mapa para indicar o local.",
      notaMarcada: "Localização seleccionada no mapa."
    });
  }

  function abrirDialogoEdicaoOcorrencia(id) {
    var o = (ZELA.ocorrencias || {})[id];
    if (!o) return;
    var $dialogo = garantirDialogoEdicaoOcorrencia();
    var $form = $dialogo.find("[data-form-editar-ocorrencia]");
    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.find("[data-erro-ocorrencia]").prop("hidden", true).text("");
    $dialogo.data("ocorrencia-id", id);
    $form.find("[name='titulo']").val(o.titulo || "");
    $form.find("[name='descricao']").val(o.descricao || "");
    $form.find("[name='rua']").val(o.rua || "");
    $form.find("[data-rua-estado]").text(o.rua ?
      "Rua actual da ocorrência. Arraste o marcador ou clique noutro ponto para actualizar automaticamente." :
      "A rua ou avenida é identificada automaticamente a partir do ponto marcado no mapa.");
    var temCoordenadas = temCoordenadasOcorrencia(o);
    $form.find("[name='lat']").val(temCoordenadas ? o.lat : "");
    $form.find("[name='lng']").val(temCoordenadas ? o.lng : "");
    $form.find("[name='categoria']").val(o.categoria || "");

    function mostrar() {
      garantirCategoriasApi().always(function () {
        if (categoriasApi && categoriasApi.length) preencherSelectsCategoria();
        var $select = $form.find("[name='categoria']");
        if (o.categoria && !$select.find("option").filter(function () {
          return $(this).val() === o.categoria;
        }).length) {
          $select.append($("<option>")
            .val(o.categoria)
            .attr("data-category-id", o.categoryId == null ? "" : o.categoryId)
            .text(o.categoriaNome || "Categoria"));
        }
        $select.val(o.categoria);
        if (!$dialogo[0].open) $dialogo[0].showModal();
        prepararMapaEdicaoOcorrencia($dialogo, o);
        window.setTimeout(function () {
          $(document).trigger("zela:redimensionar");
        }, 90);
      });
    }
    mostrar();
  }

  function abrirDialogoRemocaoOcorrencia(id) {
    var o = (ZELA.ocorrencias || {})[id];
    var $dialogo = garantirDialogoRemocaoOcorrencia();
    $dialogo.data("ocorrencia-id", id);
    $dialogo.find("[data-nome-remover-ocorrencia]").text(o ? (o.titulo || o.id) : id);
    $dialogo.find("[data-erro-remocao-ocorrencia]").prop("hidden", true).text("");
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  function recarregarPagina() {
    var actual = parametros();
    if (!actual.params.id) {
      var $detalhe = $("#app [data-detalhe][data-detalhe-id]");
      if ($detalhe.length) actual.params.id = $detalhe.attr("data-detalhe-id");
    }
    carregar(actual.rota, actual.params, { rolar: false });
  }

  function sincronizarPaginaOcorrencias() {
    var actual = parametros();
    renderizarPaginaOcorrencias(actual.rota, actual.params);
    $(document).trigger("app:pagina", [{ rota: actual.rota, params: actual.params, app: app }]);
  }

  function preencherProtocolo() {
    var $alvo = $("#app [data-protocolo-novo]");
    if (!$alvo.length) return;
    var guardado = "";
    try {
      guardado = window.sessionStorage.getItem("zela-protocolo") || "";
    } catch (erro) {
      guardado = "";
    }
    $alvo.text(guardado || "Por atribuir");
    $("#app [data-protocolo-copia]").attr("data-copiar", "#app [data-protocolo-novo]");
  }

  /* Cada ocorrência da lista abre a página pública de detalhe. */
  function criarBotoesDetalhe() {
    $("[data-ocorrencia-item]").each(function () {
      var $item = $(this);
      if ($item.find("[data-detalhe-publico]").length) return;
      var id = $item.attr("data-protocolo") || $item.data("protocolo") || "";
      if (!id) return;
      var rota = app === "cidadao" ? "acompanhar" : (app === "entidade" ? "detalhe" : "ocorrencia");
      $('<a class="btn btn--texto btn--pequeno ocorrencia-item__detalhe"></a>')
        .attr("href", "#/" + rota + "?id=" + encodeURIComponent(id))
        .attr("data-detalhe-publico", id)
        .append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-magnifying-glass"></use></svg>')
        .append("<span>Ver detalhes</span>")
        .appendTo($item);
    });
  }

  function carregar(rota, params, opcoes) {
    var destino = (params && params.destino) || "";
    if (app === "publico" && PAGINAS_AUTH[rota]) {
      window.location.replace(base + PAGINAS_AUTH[rota] +
        (destino ? "?destino=" + encodeURIComponent(destino) : ""));
      return;
    }

    if (app === "admin" && rota === "derivacao-form") {
      window.location.replace("#/derivacoes?nova=1");
      return;
    }

    var definicoes = ROTAS[app] || {};
    var def = definicoes[rota];
    if (!def) {
      def = definicoes[inicial];
      toast("Essa página não existe. Voltámos ao início.", "erro");
    }
    if (!def) return;

    if (app === "publico" && rota === "reportar" && !sessaoActiva()) {
      toast("Para registar uma ocorrência, entre ou crie conta.", "erro");
      window.location.href = base + "entrar.html?destino=reportar";
      return;
    }

    var primeira = !$("#app").data("carregado");
    var $app = $("#app");
    if (primeira) {
      $app.html('<div class="carregando-pagina"><div class="esqueleto"></div><div class="esqueleto"></div><div class="esqueleto"></div></div>');
    }

    $("#barra-carregamento").prop("hidden", false);
    $app.attr("aria-busy", "true");
    var carga = (window.__zelaCarga || 0) + 1;
    window.__zelaCarga = carga;

    $.ajax({
      url: base + "paginas/" + def.arquivo + ".html",
      dataType: "html",
      cache: false
    }).done(function (html) {
      html = limparResposta(html);
      $app.html(html).data("carregado", true);
      document.title = def.titulo + " · Zela Urbana";
      $("[data-titulo-pagina]").text(def.titulo);
      definirPagina(rota);
      preencherDetalhe(rota, params);
      preencherProtocolo();
      criarBotoesDetalhe();
      preencherSelectsCategoria();
      if (utilizadorSessao) preencherSessao(utilizadorSessao);

      prepararDadosOcorrencias(rota, params).always(function () {
        if (window.__zelaCarga !== carga) return;
        renderizarPaginaOcorrencias(rota, params);
        if (app === "admin" && rota === "derivacoes" && params && params.nova === "1") {
          window.setTimeout(function () {
            $("[data-abrir='dialogo-derivacao']").first().trigger("click");
          }, 120);
        }
        if (app === "admin" && rota === "derivacoes" && params && params.editar) {
          window.setTimeout(function () {
            $("[data-abrir='dialogo-derivacao']").filter(function () {
              return $(this).attr("data-derivacao-nome") === params.editar;
            }).first().trigger("click");
          }, 120);
        }
        $(document).trigger("app:pagina", [{ rota: rota, params: params, app: app }]);
        $app.attr("tabindex", "-1").trigger("focus");
        if (!opcoes || opcoes.rolar !== false) {
          window.scrollTo(0, 0);
        }
      });
    }).fail(function () {
      $app.html('<div class="vazio"><svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-triangle-exclamation"></use></svg><h2>Esta página não abriu</h2><p>Não foi possível carregar o conteúdo. Tente novamente dentro de momentos.</p><button class="btn btn--secundario" type="button" data-recarregar>Tentar novamente</button></div>');
    }).always(function () {
      $("#barra-carregamento").prop("hidden", true);
      $app.attr("aria-busy", "false");
    });
  }

  /* Navegação e gaveta */
  $(document).on("click", "[data-menu]", function () {
    var $botao = $(this);
    var aberto = !$("#gaveta").hasClass("aberta");
    $("#gaveta").toggleClass("aberta", aberto);
    $("body").toggleClass("sem-rolagem", aberto);
    $botao.attr("aria-expanded", String(aberto));
    if (aberto) $("#gaveta [data-fechar-gaveta]").trigger("focus");
  });

  $(document).on("click", "[data-fechar-gaveta], #gaveta [data-nav]", function () {
    $("#gaveta").removeClass("aberta");
    $("body").removeClass("sem-rolagem");
    $("[data-menu]").attr("aria-expanded", "false");
  });

  $(document).on("keydown", function (evento) {
    if (evento.key === "Escape") {
      $("#gaveta").removeClass("aberta");
      $("body").removeClass("sem-rolagem");
      $("[data-menu]").attr("aria-expanded", "false");
    }
  });

  /* Diálogos e recarregar */
  function preencherPerfil($gatilho) {
    var $dialogo = $("#dialogo-perfil");
    var nome = $gatilho.data("perfil-nome") || "";
    $dialogo.find("#titulo-perfil").text(nome ? "Editar perfil" : "Novo perfil");
    $dialogo.find("[name='nome-perfil']").val(nome);
    $dialogo.find("[name='descricao-perfil']").val($gatilho.data("perfil-descricao") || "");
    $dialogo.find("[data-remover-perfil]").prop("hidden", !nome);
    $dialogo.find("[data-form-perfil] button[type='submit']").text(nome ? "Guardar alterações" : "Criar perfil");
    $dialogo.data("perfil-nome", nome);
  }

  function preencherDerivacao($gatilho) {
    var $dialogo = $("#dialogo-derivacao");
    var nome = $gatilho.data("derivacao-nome") || "";
    var editar = Boolean(nome);
    $dialogo.find("#titulo-derivacao").text(editar ? "Editar derivação" : "Nova derivação");
    $dialogo.find("[name='nome-derivacao']").val(nome);
    $dialogo.find("[name='codigo-derivacao']").val($gatilho.data("derivacao-codigo") || "");
    $dialogo.find("[name='area-derivacao']").val($gatilho.data("derivacao-area") || "");
    $dialogo.find("[name='entidade-derivacao']").val(
      $gatilho.data("derivacao-entidade") ||
      $dialogo.find("[name='entidade-derivacao'] option").first().val() || ""
    );
    $dialogo.find("[name='bairros']").prop("checked", false);
    $dialogo.find("[name='activa-derivacao']").prop("checked", true);
    $dialogo.find(".campo").removeClass("campo--erro");
    $dialogo.data("derivacao-original", nome);
    $dialogo.find("[data-form-derivacao] button[type='submit'] span")
      .text(editar ? "Guardar alterações" : "Criar derivação");
  }

  function preencherEscopo($gatilho) {
    var $dialogo = $("#dialogo-escopo");
    var nome = $gatilho.data("derivacao-nome") || "";
    $dialogo.find("#titulo-escopo-derivacao").text(nome ? "Escopo · " + nome : "Gerir escopo");
    if (nome) {
      $dialogo.find("[name='derivacao-escopo']").val(nome);
      if (!$dialogo.find("[name='derivacao-escopo']").val()) {
        $dialogo.find("[name='derivacao-escopo']").val($dialogo.find("[name='derivacao-escopo'] option").first().val());
      }
    }
    $dialogo.find("[name='area-escopo']").val($gatilho.data("derivacao-area") || "");
    $dialogo.find("[name='bairros-escopo']").prop("checked", false);
    $dialogo.data("derivacao-nome", nome);
  }

  $(document).on("click", "[data-abrir]", function (evento) {
    evento.preventDefault();
    var $gatilho = $(this);
    var dialogo = document.getElementById($gatilho.data("abrir"));
    if ($gatilho.data("nome-cidadao")) {
      $("#dialogo-cidadao [data-nome-cidadao]").text($gatilho.data("nome-cidadao"));
      $("#dialogo-cidadao [data-contacto-cidadao]").text($gatilho.data("contacto-cidadao"));
      $("#dialogo-cidadao [data-email-cidadao]").text($gatilho.data("email-cidadao") || "");
      $("#dialogo-cidadao [data-bairro-cidadao]").text($gatilho.data("bairro-cidadao") || "");
      $("#dialogo-cidadao [data-registo-cidadao]").text($gatilho.data("registo-cidadao") || "");
      $("#dialogo-cidadao [data-estado-cidadao]").text($gatilho.data("estado-cidadao") || "—");
    }
    if ($gatilho.data("utilizador-nome")) {
      $("[data-nome-escopo]").text($gatilho.data("utilizador-nome"));
      $("[data-entidade-escopo]").text($gatilho.data("entidade-nome"));
    }
    if (dialogo && dialogo.id === "dialogo-perfil") {
      preencherPerfil($gatilho);
    }
    if (dialogo && dialogo.id === "dialogo-derivacao") {
      preencherDerivacao($gatilho);
    }
    if (dialogo && dialogo.id === "dialogo-escopo") {
      preencherEscopo($gatilho);
    }
    if (dialogo) {
      dialogo.showModal();
      window.setTimeout(function () {
        $(document).trigger("zela:redimensionar");
        if (dialogo.id === "dialogo-cidadao") {
          $(document).trigger("zela:ficha-cidadao", [{
            nome: $gatilho.data("nome-cidadao") || "",
            bairro: $gatilho.data("bairro-cidadao") || ""
          }]);
        }
      }, 90);
    }
  });

  $(document).on("click", "dialog", function (evento) {
    if (evento.target === this) this.close();
  });

  $(document).on("click", "[data-fechar]", function () {
    var $dialogo = $(this).closest("dialog");
    if ($dialogo.length) $dialogo[0].close();
  });

  $("#dialogo-reportar").on("close", function () {
    var $dialogo = $(this);
    var $form = $dialogo.find("[data-form-reportar]");
    if ($form.length) {
      $form[0].reset();
      $form.prop("hidden", false);
      $form.find(".campo--erro").removeClass("campo--erro");
      limparFotosReporte($form);
      $form.find("[data-rua-estado]").text("A rua ou avenida é identificada automaticamente a partir do ponto marcado no mapa.");
    }
    if ($form.length) {
      var cancelarGeocodificacao = $form.data("cancelar-geocodificacao");
      if (typeof cancelarGeocodificacao === "function") cancelarGeocodificacao();
    }
    $dialogo.find("[data-reportar-sucesso]").prop("hidden", true);
    $dialogo.find("[data-reportar-protocolo]").text("Por atribuir");
  });

  $(document).on("click", "[data-recarregar]", function () {
    var alvo = parametros();
    carregar(alvo.rota, alvo.params);
  });

  /* Filtros do mapa público */
  function aplicarFiltroMapa() {
    var categoria = $("[data-filtro-categoria]").val() || "todas";
    var estado = $("[data-filtro-estado]").val() || "todos";
    var visiveis = 0;
    $("[data-ocorrencia-item]").each(function () {
      var $item = $(this);
      var mostra = (categoria === "todas" || $item.data("categoria") === categoria) &&
        (estado === "todos" || $item.data("estado") === estado);
      $item.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    $("[data-contagem-mapa]").text(visiveis + (visiveis === 1 ? " ocorrência" : " ocorrências"));
    $(document).trigger("zela:filtro-mapa", [categoria, estado]);
  }

  $(document).on("change", "[data-filtro-categoria], [data-filtro-estado]", aplicarFiltroMapa);

  $(document).on("click", "[data-vista-botao]", function () {
    var vista = $(this).data("vista-botao");
    $("[data-mapa-pagina]").attr("data-vista", vista);
    $("[data-vista-botao]").each(function () {
      $(this).attr("aria-pressed", String($(this).data("vista-botao") === vista));
    });
    $(document).trigger("zela:redimensionar");
  });

  /* Filtros da fila da entidade */
  $(document).on("change", "[data-filtro-fila]", function () {
    var categoria = $('[data-filtro-fila="categoria"]').val() || "todas";
    var estado = $('[data-filtro-fila="estado"]').val() || "todos";
    var visiveis = 0;
    $("[data-linha-fila]").each(function () {
      var $linha = $(this);
      var mostra = (categoria === "todas" || $linha.data("categoria") === categoria) &&
        (estado === "todos" || $linha.data("estado") === estado);
      $linha.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    $("[data-contagem-fila]").text(visiveis + (visiveis === 1 ? " ocorrência" : " ocorrências"));
  });

  /* Auditoria */
  function aplicarFiltroAuditoria() {
    var nivel = $("[data-filtro-auditoria]").val() || "todos";
    var modulo = $("[data-filtro-auditoria-modulo]").val() || "todos";
    var visiveis = 0;
    $("[data-nivel]").each(function () {
      var $linha = $(this);
      var mostra = (nivel === "todos" || $linha.data("nivel") === nivel) &&
        (modulo === "todos" || $linha.data("modulo") === modulo);
      $linha.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    $("[data-contagem-auditoria]").text(visiveis + (visiveis === 1 ? " registo visível" : " registos visíveis"));
  }

  $(document).on("change", "[data-filtro-auditoria], [data-filtro-auditoria-modulo]", aplicarFiltroAuditoria);

  /* Pesquisa de cidadãos */
  $(document).on("input", "[data-pesquisa-cidadaos]", function () {
    var termo = $.trim($(this).val()).toLowerCase();
    var total = Number($(this).data("total")) || 0;
    var visiveis = 0;
    $("[data-cidadao]").each(function () {
      var $linha = $(this);
      var mostra = !termo || $linha.text().toLowerCase().indexOf(termo) !== -1;
      $linha.prop("hidden", !mostra);
      if (mostra) visiveis += 1;
    });
    $("[data-contagem-cidadaos]").text(visiveis + " de " + total + " cidadãos");
  });

  /* Acções de interface */
  $(document).on("click", "[data-acao-aviso]", function () {
    toast(String($(this).data("acaoAviso")));
  });

  $(document).on("zela:aviso", function (_, mensagem, tipo) {
    if (mensagem) toast(mensagem, tipo === "erro" ? "erro" : "ok");
  });

  $(document).on("click", ".paginacao__botao:not([disabled])", function () {
    var $botao = $(this);
    var numero = $.trim($botao.text());
    if (!numero) return;
    $botao.closest(".paginacao__botoes").find(".paginacao__botao")
      .removeClass("paginacao__botao--atual")
      .removeAttr("aria-current");
    $botao.addClass("paginacao__botao--atual").attr("aria-current", "page");
    toast("A mostrar a página " + numero + ".");
  });

  function confirmarFormulario($form, mensagem) {
    toast(mensagem);
    var dialogo = $form.closest("dialog")[0];
    if (dialogo) dialogo.close();
  }

  $(document).on("submit", "[data-form-escopo]", function (evento) {
    evento.preventDefault();
    confirmarFormulario($(this), "Escopo do utilizador actualizado.");
  });

  $(document).on("submit", "[data-form-convite]", function (evento) {
    evento.preventDefault();
    confirmarFormulario($(this), "Convite enviado para o novo utilizador.");
  });

  $(document).on("submit", "[data-form-perfil]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $("#dialogo-perfil");
    var original = $dialogo.data("perfil-nome");
    var novoNome = $.trim($form.find("[name='nome-perfil']").val());
    var novaDescricao = $.trim($form.find("[name='descricao-perfil']").val());
    if (original && novoNome) {
      $(".perfil-admin").filter(function () {
        return $.trim($(this).find("strong").first().text()) === original;
      }).each(function () {
        $(this).find("strong").first().text(novoNome);
        $(this).find("p").first().text(novaDescricao);
      });
    }
    confirmarFormulario($form, original ? "Perfil actualizado." : "Perfil criado.");
  });

  $(document).on("click", "[data-remover-perfil]", function () {
    var nome = $(this).closest("dialog").data("perfil-nome");
    $(this).closest("dialog")[0].close();
    if (nome) {
      $(".perfil-admin").filter(function () {
        return $.trim($(this).find("strong").first().text()) === nome;
      }).remove();
    }
    toast("Perfil " + (nome ? "«" + nome + "» " : "") + "removido. Os utilizadores associados precisam de um novo perfil.");
  });

  $(document).on("submit", "[data-form-email-cidadao]", function (evento) {
    evento.preventDefault();
    var destino = $.trim($("#dialogo-cidadao [data-email-cidadao]").first().text()) || "o cidadão";
    toast("Email enviado para " + destino + ".");
    this.reset();
  });

  /* Formulário de reporte */
  var LIMITE_FOTO = 5 * 1024 * 1024;
  var LIMITE_TOTAL_FOTOS = 15 * 1024 * 1024;
  var MAX_FOTOS = 4;

  function formatoFotoValido(ficheiro) {
    if (!ficheiro) return false;
    var tipo = String(ficheiro.type || "").toLowerCase();
    if (tipo) return tipo === "image/png" || tipo === "image/jpeg" || tipo === "image/jpg";
    return /\.(png|jpe?g)$/i.test(String(ficheiro.name || ""));
  }

  function validarFotosReporte(fotos) {
    if (!fotos || !fotos.length) return "";
    if (fotos.length > MAX_FOTOS) {
      return "Pode adicionar no máximo " + MAX_FOTOS + " fotografias.";
    }
    var total = 0;
    for (var i = 0; i < fotos.length; i += 1) {
      var ficheiro = fotos[i];
      if (!formatoFotoValido(ficheiro)) {
        return "As fotografias devem ser ficheiros JPG ou PNG.";
      }
      if (ficheiro.size > LIMITE_FOTO) {
        return "Cada fotografia não pode exceder 5 MB.";
      }
      total += Number(ficheiro.size) || 0;
    }
    if (total > LIMITE_TOTAL_FOTOS) {
      return "O conjunto de fotografias não pode exceder 15 MB.";
    }
    return "";
  }

  function fotosReporte($form) {
    var guardadas = $form.data("fotosReporte");
    if ($.isArray(guardadas)) return guardadas;
    var input = $form.find("input[type='file'][name='fotos']")[0];
    return input && input.files ? Array.prototype.slice.call(input.files) : [];
  }

  function revogarPreviewsReporte($form) {
    var urls = $form.data("previewUrls");
    if (!$.isArray(urls) || !window.URL || typeof window.URL.revokeObjectURL !== "function") return;
    $.each(urls, function (_, url) {
      try { window.URL.revokeObjectURL(url); } catch (erro) { /* ignorar */ }
    });
    $form.removeData("previewUrls");
  }

  function renderizarPreviewsReporte($form) {
    var $preview = $form.find("[data-foto-preview]");
    if (!$preview.length) return;
    revogarPreviewsReporte($form);
    var fotos = fotosReporte($form);
    $preview.empty().prop("hidden", !fotos.length);
    if (!fotos.length) return;

    var urls = [];
    $.each(fotos, function (indice, ficheiro) {
      var url = window.URL && typeof window.URL.createObjectURL === "function" ?
        window.URL.createObjectURL(ficheiro) : "";
      if (url) urls.push(url);
      var $item = $("<figure>").addClass("foto-preview__item");
      if (url) {
        $item.append($("<img>").attr({
          src: url,
          alt: "Pré-visualização da fotografia " + (indice + 1)
        }));
      }
      $item.append($("<figcaption>").text(ficheiro.name || ("Fotografia " + (indice + 1))));
      var $remover = $("<button>").attr({
        type: "button",
        class: "foto-preview__remover",
        "data-remover-foto": indice,
        "aria-label": "Remover fotografia " + (indice + 1)
      });
      $remover.append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-xmark"></use></svg>');
      $item.append($remover);
      $preview.append($item);
    });
    $form.data("previewUrls", urls);
  }

  function sincronizarInputFotos($form, fotos) {
    var input = $form.find("input[type='file'][name='fotos']")[0];
    if (!input) return;
    try {
      if (typeof window.DataTransfer === "function") {
        var transferencia = new window.DataTransfer();
        $.each(fotos, function (_, ficheiro) { transferencia.items.add(ficheiro); });
        input.files = transferencia.files;
      } else if (!fotos.length) {
        input.value = "";
      }
    } catch (erro) {
      if (!fotos.length) input.value = "";
    }
  }

  function definirFotosReporte($form, fotos) {
    $form.data("fotosReporte", fotos || []);
    sincronizarInputFotos($form, fotos || []);
    renderizarPreviewsReporte($form);
  }

  function limparFotosReporte($form) {
    if (!$form || !$form.length) return;
    revogarPreviewsReporte($form);
    $form.removeData("fotosReporte");
    var input = $form.find("input[type='file'][name='fotos']")[0];
    if (input) input.value = "";
    $form.find("[data-foto-preview]").prop("hidden", true).empty();
  }

  function idCategoriaSeleccionada($select) {
    var valor = $select.val();
    if (!valor) return null;

    var idOpcao = $select.find("option:selected").attr("data-category-id");
    if (idOpcao !== undefined && idOpcao !== "") return Number(idOpcao);

    var encontrado = null;
    $.each(categoriasApi || [], function (_, categoria) {
      if (chaveCategoria(categoria) === valor) {
        encontrado = Number(categoria.id);
        return false;
      }
    });
    return isFinite(encontrado) ? encontrado : null;
  }

  function mostrarSucessoReporte($form, protocolo) {
    var $dialogoReportar = $form.closest("#dialogo-reportar");
    if ($dialogoReportar.length) {
      $form.prop("hidden", true);
      var $sucesso = $dialogoReportar.find("[data-reportar-sucesso]");
      $sucesso.find("[data-reportar-protocolo]").text(protocolo || "Por atribuir");
      $sucesso.prop("hidden", false);
      return;
    }

    try {
      window.sessionStorage.setItem("zela-protocolo", protocolo || "");
    } catch (erro) {
      /* a confirmação fica sem protocolo se a sessão não estiver disponível */
    }
    window.location.hash = "#/confirmacao";
  }

  $(document).on("submit", "[data-form-reportar]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    if ($form.data("a-submeter")) return;
    var valido = true;

    $form.find("[required]").each(function () {
      var $campo = $(this);
      var $caixa = $campo.closest(".campo");
      var preenchido = $campo.is(":checkbox, :radio") ?
        $campo.prop("checked") : Boolean($.trim($campo.val()));
      if (!preenchido) {
        $caixa.addClass("campo--erro");
        valido = false;
      } else {
        $caixa.removeClass("campo--erro");
      }
    });

    if (!valido) {
      toast("Faltam dados obrigatórios. Reveja os campos assinalados.", "erro");
      return;
    }

    var latitude = Number($.trim($form.find("[name='lat']").val()));
    var longitude = Number($.trim($form.find("[name='lng']").val()));
    if (!$form.find("[name='lat']").val() || !$form.find("[name='lng']").val() ||
        !isFinite(latitude) || !isFinite(longitude)) {
      toast("Marque o local da ocorrência no mapa.", "erro");
      return;
    }

    if (!window.ZelaAPI || typeof window.ZelaAPI.criarOcorrencia !== "function") {
      toast("Não foi possível enviar a ocorrência. Tente novamente.", "erro");
      return;
    }

    var fotografias = fotosReporte($form);
    var erroFotos = validarFotosReporte(fotografias);
    if (erroFotos) {
      toast(erroFotos, "erro");
      return;
    }

    var $botao = $form.find('button[type="submit"]');
    var htmlBotao = $botao.html();
    $form.data("a-submeter", true);
    $botao.prop("disabled", true).attr("aria-busy", "true").text("A enviar…");

    function finalizar() {
      $form.removeData("a-submeter");
      $botao.prop("disabled", false).removeAttr("aria-busy").html(htmlBotao);
    }

    garantirCategoriasApi()
      .done(function () {
        var categoryId = idCategoriaSeleccionada($form.find("[name='categoria']"));
        if (!categoryId) {
          finalizar();
          toast("Não foi possível identificar a categoria. Escolha novamente a categoria.", "erro");
          return;
        }

        var dados = {
          title: $.trim($form.find("[name='titulo']").val()),
          description: $.trim($form.find("[name='descricao']").val()),
          categoryId: categoryId,
          latitude: latitude,
          longitude: longitude
        };
        var rua = $.trim($form.find("[name='rua']").val());
        if (rua) dados.street = rua;

        window.ZelaAPI.criarOcorrencia(dados)
          .done(function (resposta) {
            var protocolo = (resposta && (resposta.occurrenceId || resposta.id)) || "";
            if (!protocolo) {
              finalizar();
              toast("A ocorrência foi enviada, mas o protocolo não foi devolvido.", "erro");
              return;
            }
            guardarOcorrenciaApi(resposta);

            var concluir = function () {
              finalizar();
              limparFotosReporte($form);
              mostrarSucessoReporte($form, protocolo);
              sincronizarPaginaOcorrencias();
              toast("Ocorrência recebida.");
            };

            if (!fotografias.length || typeof window.ZelaAPI.enviarImagens !== "function") {
              concluir();
              return;
            }

            window.ZelaAPI.enviarImagens(protocolo, fotografias)
              .done(function (respostaImagem) {
                if (respostaImagem && respostaImagem.occurrenceId) {
                  guardarOcorrenciaApi(respostaImagem);
                }
                concluir();
              })
              .fail(function (xhr) {
                finalizar();
                limparFotosReporte($form);
                mostrarSucessoReporte($form, protocolo);
                sincronizarPaginaOcorrencias();
                var motivo = window.ZelaAPI.mensagemErro ? window.ZelaAPI.mensagemErro(xhr) : "";
                toast("Ocorrência registada, mas as fotografias não foram enviadas." +
                  (motivo ? " " + motivo : ""), "erro");
              });
          })
          .fail(function (xhr) {
            finalizar();
            var mensagem = window.ZelaAPI && window.ZelaAPI.mensagemErro ?
              window.ZelaAPI.mensagemErro(xhr) : "Não foi possível enviar a ocorrência. Tente novamente.";
            toast(mensagem, "erro");
          });
      })
      .fail(function () {
        finalizar();
        toast("Não foi possível carregar as categorias. Tente novamente.", "erro");
      });
  });

  $(document).on("change", "[data-form-reportar] input[type='file']", function () {
    var $input = $(this);
    var $form = $input.closest("form");
    var ficheiros = this.files ? Array.prototype.slice.call(this.files) : [];
    if (!ficheiros.length) return;
    var erro = validarFotosReporte(ficheiros);
    if (erro) {
      this.value = "";
      toast(erro, "erro");
      return;
    }
    definirFotosReporte($form, ficheiros);
  });

  $(document).on("click", "[data-remover-foto]", function (evento) {
    evento.preventDefault();
    var $botao = $(this);
    var $form = $botao.closest("form");
    var indice = Number($botao.attr("data-remover-foto"));
    var fotos = fotosReporte($form).slice();
    if (!isFinite(indice) || indice < 0 || indice >= fotos.length) return;
    fotos.splice(indice, 1);
    definirFotosReporte($form, fotos);
  });

  $(document).on("input change", ".campo [required]", function () {
    $(this).closest(".campo").removeClass("campo--erro");
  });

  /* Autenticação */
  $(document).on("click", "a[href*='destino=reportar']", function (evento) {
    if (!sessaoActiva()) return;
    evento.preventDefault();
    window.location.hash = "#/reportar";
  });

  $(document).on("click", "[data-terminar-sessao]", function (evento) {
    evento.preventDefault();
    sairDaConta();
  });

  $(document).on("submit", "[data-form-recuperar]", function (evento) {
    evento.preventDefault();
    $(this).find("[data-recuperar-ok]").prop("hidden", false);
    toast("Enviámos as instruções de recuperação para o contacto indicado.");
  });

  /* Actualização de estado e CRUD de ocorrências */
  $(document).on("submit", "[data-form-estado]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $detalhe = $form.closest("[data-detalhe]");
    var id = $detalhe.attr("data-detalhe-id") || "";
    var novo = $form.find("[data-select-estado]").val();
    var status = ESTADO_UI_PARA_API[novo];
    if (!id || !status || !window.ZelaAPI || typeof window.ZelaAPI.atualizarOcorrencia !== "function") {
      toast("Não foi possível actualizar a ocorrência.", "erro");
      return;
    }
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    window.ZelaAPI.atualizarOcorrencia(id, { status: status })
      .done(function (resposta) {
        var actualizada = guardarOcorrenciaApi(resposta);
        var estadoFinal = actualizada ? actualizada.estado : novo;
        preencherDetalhe(parametros().rota, { id: id });
        injetarAcoesDetalhe();
        var $selectActual = $form.find("[data-select-estado]");
        if ($selectActual.length && estadoFinal) $selectActual.val(estadoFinal);
        var e = ZELA.estados[estadoFinal] || ZELA.estados.reportada;
        toast("Estado actualizado para " + e.nome + ".");
        $(document).trigger("app:pagina", [{ rota: parametros().rota, params: { id: id }, app: app }]);
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível actualizar a ocorrência.";
        toast(mensagem, "erro");
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-editar-ocorrencia]", function (evento) {
    evento.preventDefault();
    var id = $(this).attr("data-editar-ocorrencia") || "";
    if (id) abrirDialogoEdicaoOcorrencia(id);
  });

  $(document).on("submit", "[data-form-editar-ocorrencia]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var $erro = $dialogo.find("[data-erro-ocorrencia]");
    var id = $dialogo.data("ocorrencia-id");
    if (!id || !window.ZelaAPI || typeof window.ZelaAPI.atualizarOcorrencia !== "function") {
      $erro.text("Não foi possível actualizar a ocorrência.").prop("hidden", false);
      return;
    }

    var dados = {
      title: $.trim($form.find("[name='titulo']").val()),
      description: $.trim($form.find("[name='descricao']").val()),
      street: $.trim($form.find("[name='rua']").val()) || null
    };
    var categoryId = idCategoriaSeleccionada($form.find("[name='categoria']"));
    if (categoryId !== null) dados.categoryId = categoryId;
    var latValor = $.trim($form.find("[name='lat']").val() || "");
    var lngValor = $.trim($form.find("[name='lng']").val() || "");
    if (latValor !== "" && lngValor !== "") {
      var latitude = Number(latValor);
      var longitude = Number(lngValor);
      if (isFinite(latitude) && isFinite(longitude)) {
        dados.latitude = latitude;
        dados.longitude = longitude;
      }
    }

    var $botao = $form.find("button[type='submit']");
    $erro.prop("hidden", true).text("");
    $botao.prop("disabled", true);
    window.ZelaAPI.atualizarOcorrencia(id, dados)
      .done(function (resposta) {
        guardarOcorrenciaApi(resposta);
        $dialogo[0].close();
        toast("Ocorrência actualizada.");
        recarregarPagina();
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível actualizar a ocorrência.";
        $erro.text(mensagem).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-remover-ocorrencia]", function (evento) {
    evento.preventDefault();
    var id = $(this).attr("data-remover-ocorrencia") || "";
    if (id) abrirDialogoRemocaoOcorrencia(id);
  });

  $(document).on("click", "[data-confirmar-remocao-ocorrencia]", function () {
    var $dialogo = $(this).closest("dialog");
    var $erro = $dialogo.find("[data-erro-remocao-ocorrencia]");
    var id = $dialogo.data("ocorrencia-id");
    var $botao = $(this);
    if (!id || !window.ZelaAPI || typeof window.ZelaAPI.removerOcorrencia !== "function") {
      $erro.text("Não foi possível remover a ocorrência.").prop("hidden", false);
      return;
    }

    $erro.prop("hidden", true).text("");
    $botao.prop("disabled", true);
    window.ZelaAPI.removerOcorrencia(id)
      .done(function () {
        if (ZELA.ocorrencias) delete ZELA.ocorrencias[id];
        $dialogo[0].close();
        toast("Ocorrência removida.");
        var rotaActual = parametros().rota;
        if (rotaActual === "detalhe" || rotaActual === "acompanhar" ||
            rotaActual === "ocorrencia" || rotaActual === "triagem") {
          window.location.hash = app === "entidade" ? "#/fila" :
            (app === "cidadao" ? "#/inicio" : "#/mapa");
        } else {
          recarregarPagina();
        }
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível remover a ocorrência.";
        $erro.text(mensagem).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  /* Formulários do administrador */
  function grupoDaDerivacao(entidade) {
    var nomes = { edm: "EDM ·", fipag: "FIPAG", conselho: "Conselho Municipal" };
    return $(".derivacao-grupo").filter(function () {
      return $(this).find(".derivacao-grupo__topo strong").first().text()
        .indexOf(nomes[entidade] || "") !== -1;
    }).first();
  }

  function actualizarLinhaDerivacao(original, dados) {
    var $botao = $('[data-abrir="dialogo-derivacao"]').filter(function () {
      return $(this).attr("data-derivacao-nome") === original;
    }).first();
    var $linha = $botao.closest("tr");
    if (!$linha.length) return;

    $linha.find(".entidade-nome strong").first().text(dados.nome);
    var $descricao = $linha.find(".entidade-nome span").first();
    var partes = $.trim($descricao.text()).split("·");
    $descricao.text($.trim(partes[0] || "Derivação") + " · " + dados.codigo);
    $linha.find('td[data-label="Área"]').text(dados.area);
    $linha.find("[data-derivacao-nome]")
      .attr("data-derivacao-nome", dados.nome)
      .attr("data-derivacao-codigo", dados.codigo)
      .attr("data-derivacao-area", dados.area)
      .attr("data-derivacao-entidade", dados.entidade);

    var $grupo = grupoDaDerivacao(dados.entidade);
    if ($grupo.length && $grupo[0] !== $linha.closest(".derivacao-grupo")[0]) {
      $grupo.find("tbody").first().append($linha);
    }
  }

  function acrescentarLinhaDerivacao(dados) {
    var $grupo = grupoDaDerivacao(dados.entidade);
    var $corpo = $grupo.find("tbody").first();
    if (!$corpo.length) return;

    var $linha = $("<tr>");
    $("<td data-label=\"Derivação\">")
      .append($("<span class=\"entidade-nome\">")
        .append($("<strong>").text(dados.nome))
        .append($("<span>").text("Derivação operacional · " + dados.codigo)))
      .appendTo($linha);
    $("<td data-label=\"Área\">").text(dados.area).appendTo($linha);
    $("<td class=\"num\" data-label=\"Utilizadores\">").text("0").appendTo($linha);
    $("<td class=\"num\" data-label=\"Ocorrências\">").text("0").appendTo($linha);
    $("<td data-label=\"Estado\">").append('<span class="selo selo--resolvida">Activa</span>').appendTo($linha);

    var $editar = $('<button class="btn btn--pequeno btn--secundario" type="button">Editar</button>')
      .attr("data-abrir", "dialogo-derivacao")
      .attr("data-derivacao-nome", dados.nome)
      .attr("data-derivacao-codigo", dados.codigo)
      .attr("data-derivacao-area", dados.area)
      .attr("data-derivacao-entidade", dados.entidade);
    var $escopo = $('<button class="btn btn--pequeno btn--texto" type="button">Escopo</button>')
      .attr("data-abrir", "dialogo-escopo")
      .attr("data-derivacao-nome", dados.nome)
      .attr("data-derivacao-area", dados.area);
    $("<td>").append($('<span class="flex">').append($editar).append($escopo)).appendTo($linha);
    $corpo.append($linha);
  }

  $(document).on("submit", "[data-form-derivacao]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var dados = {
      nome: $.trim($form.find("[name='nome-derivacao']").val()),
      codigo: $.trim($form.find("[name='codigo-derivacao']").val()),
      area: $.trim($form.find("[name='area-derivacao']").val()),
      entidade: $form.find("[name='entidade-derivacao']").val() ||
        $form.find("[name='entidade-derivacao'] option").first().val() || ""
    };
    if (!dados.nome || !dados.codigo || !dados.area) {
      $form.find("[name='nome-derivacao'], [name='codigo-derivacao'], [name='area-derivacao']").each(function () {
        $(this).closest(".campo").toggleClass("campo--erro", !$.trim($(this).val()));
      });
      toast("Faltam dados obrigatórios. Reveja os campos assinalados.", "erro");
      return;
    }

    var $dialogo = $form.closest("dialog");
    var original = $dialogo.length ? ($dialogo.data("derivacao-original") || "") : "";
    if ($dialogo.length) $dialogo[0].close();

    if (original) {
      actualizarLinhaDerivacao(original, dados);
      toast("Derivação actualizada.");
    } else {
      acrescentarLinhaDerivacao(dados);
      toast("Derivação criada. Associe os utilizadores para a tornar visível na fila.");
    }
  });

  $(document).on("submit", "[data-form-escopo-derivacao]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var nome = $form.find("[name='derivacao-escopo']").val() || "";
    var area = $.trim($form.find("[name='area-escopo']").val());
    if (!area) {
      $form.find("[name='area-escopo']").closest(".campo").addClass("campo--erro");
      toast("Indique a área de actuação para guardar.", "erro");
      return;
    }
    if (area && nome) {
      var $linha = $('[data-abrir="dialogo-derivacao"]').filter(function () {
        return $(this).attr("data-derivacao-nome") === nome;
      }).closest("tr");
      $linha.find('td[data-label="Área"]').text(area);
      $linha.find("[data-derivacao-nome]").attr("data-derivacao-area", area);
    }
    var $dialogo = $form.closest("dialog");
    if ($dialogo.length) $dialogo[0].close();
    toast("Escopo de " + (nome || "derivação") + " actualizado.");
  });

  $(document).on("submit", "[data-form-triagem]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $detalhe = $form.closest("[data-detalhe]");
    var id = $detalhe.attr("data-detalhe-id") || "";
    if (!id) {
      toast("Seleccione uma ocorrência para encaminhar.", "erro");
      return;
    }
    if (!window.ZelaAPI || typeof window.ZelaAPI.encaminharOcorrencia !== "function") {
      $form.find("[data-triagem-indisponivel]").prop("hidden", false);
      toast("O encaminhamento ainda não está disponível no serviço.", "erro");
      return;
    }

    var entidade = $form.find("[name='entidade']").val();
    var derivacao = $form.find("[name='derivacao']").val();
    var $campoEntidade = $form.find("[name='entidade']").closest(".campo");
    var $campoDerivacao = $form.find("[name='derivacao']").closest(".campo");
    $campoEntidade.removeClass("campo--erro");
    $campoDerivacao.removeClass("campo--erro");
    if (!entidade) {
      $campoEntidade.addClass("campo--erro");
      toast("Escolha a entidade responsável.", "erro");
      return;
    }
    if (!derivacao) {
      $campoDerivacao.addClass("campo--erro");
      toast("Escolha a derivação responsável.", "erro");
      return;
    }

    var $botao = $form.find('button[type="submit"]');
    $botao.prop("disabled", true).attr("aria-busy", "true");
    window.ZelaAPI.encaminharOcorrencia(id, {
      responsibleEntityId: Number(entidade),
      derivationId: derivacao,
      priority: $form.find("[name='prioridade']").val(),
      deadlineDays: Number($form.find("[name='prazo']").val()),
      note: $.trim($form.find("[name='nota_triagem']").val())
    })
      .done(function (resposta) {
        if (resposta) guardarOcorrenciaApi(resposta);
        toast("Ocorrência encaminhada para a entidade responsável.");
        window.location.hash = "#/fila";
      })
      .fail(function (xhr) {
        var mensagem = window.ZelaAPI.mensagemErro ?
          window.ZelaAPI.mensagemErro(xhr) : "Não foi possível encaminhar a ocorrência.";
        toast(mensagem, "erro");
      })
      .always(function () {
        $botao.prop("disabled", false).removeAttr("aria-busy");
      });
  });

  /* Escopo da entidade */
  $(document).on("change", "[data-escopo-select]", function () {
    window.location.hash = "#/" + $(this).val();
  });

  /* Copiar protocolo */
  $(document).on("click", "[data-copiar]", function () {
    var seletor = $(this).data("copiar");
    var texto = seletor ? $(seletor).text() : "";
    texto = $.trim(texto);
    if (!texto || texto === "Por atribuir") return;

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(texto).then(function () {
        toast("Protocolo copiado.");
      }).catch(function () {
        toast("Não foi possível copiar. Seleccione o protocolo e copie-o manualmente.", "erro");
      });
      return;
    }

    var $temporario = $("<textarea>").val(texto).css({ position: "fixed", top: "-1000px" }).appendTo("body");
    $temporario[0].select();
    try {
      document.execCommand("copy");
      toast("Protocolo copiado.");
    } catch (erro) {
      toast("Não foi possível copiar. Seleccione o protocolo e copie-o manualmente.", "erro");
    }
    $temporario.remove();
  });

  /* Arranque: com scripts defer o documento já tem o shell parseado quando
     este ficheiro executa. Arrancar de imediato evita esperar por mapa.js,
     graficos.js e pelo evento DOMContentLoaded. */
  function arrancarAplicacao() {
    if (paginaProtegida()) {
      /* Voltar atrás depois de terminar sessão não pode mostrar o painel
         guardado no histórico ou na cache do navegador. */
      $(window).on("pageshow", function (evento) {
        if (!sessaoActiva()) {
          window.location.replace(base + "entrar.html");
          return;
        }
        if (evento.originalEvent && evento.originalEvent.persisted) {
          window.location.reload();
        }
      });
      $(window).on("popstate", function () {
        if (!sessaoActiva()) {
          window.location.replace(base + "entrar.html");
        }
      });
    }

    carregarSessaoDinamica();
    var alvo = parametros();
    var temRota = (window.location.hash || "").indexOf("#/") === 0;
    carregar(temRota ? alvo.rota : inicial, temRota ? alvo.params : {});

    $(window).on("hashchange", function () {
      if ((window.location.hash || "").indexOf("#/") !== 0) return;
      var novo = parametros();
      carregar(novo.rota, novo.params);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrancarAplicacao);
  } else {
    arrancarAplicacao();
  }
})(jQuery);
