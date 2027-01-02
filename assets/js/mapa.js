/* Zela Urbana · mapas
   Leaflet é carregado localmente. Os mapas vivem dentro de fragmentos que
   entram por AJAX, por isso cada página nova destrói os anteriores e volta a
   criar apenas os que existem no documento. */
(function (window, $) {
  "use strict";

  function hrefRota(rota, params) {
    if (window.ZELA && window.ZELA.util && window.ZELA.util.hrefRota) {
      return window.ZELA.util.hrefRota(rota, params);
    }
    return "#/" + rota;
  }

  var registos = [];
  var promessaCarto = null;
  var cacheNominatim = {};
  var NOMINATIM_URL = "https://nominatim.openstreetmap.org/reverse";
  var PLACEHOLDER_RUA = "Preenchida pelo ponto no mapa";
  var PLACEHOLDER_RUA_CARREGANDO = "A identificar a rua ou avenida…";
  var PLACEHOLDER_RUA_FALHA = "Não foi possível identificar a rua ou avenida";

  function extrairRuaNominatim(resposta) {
    var endereco = (resposta && resposta.address) || {};
    var campos = [
      "road",
      "street",
      "avenue",
      "pedestrian",
      "footway",
      "path",
      "cycleway",
      "service",
      "residential",
      "unclassified"
    ];
    for (var i = 0; i < campos.length; i += 1) {
      var valor = endereco[campos[i]];
      if (valor && $.trim(valor)) return $.trim(valor);
    }
    return "";
  }

  var MOSAICOS = {
    url: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
    atribuicao: "© OpenStreetMap contributors © CARTO",
    recurso: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    atribuicaoRecurso: "© OpenStreetMap contributors"
  };

  var ICONE_CATEGORIA = {
    iluminacao: "lightbulb",
    agua: "droplet",
    drenagem: "water",
    vias: "road",
    residuos: "trash",
    administracao: "building"
  };

  var ICONE_ESTADO = {
    reportada: "flag",
    resolucao: "wrench",
    resolvida: "circle-check",
    cancelada: "ban"
  };

  function sprites() {
    var base = $("body").data("base") || "./";
    return base + "assets/fa/icones.svg#";
  }

  function escapar(texto) {
    return $("<div>").text(texto == null ? "" : String(texto)).html();
  }

  function escaparAtributo(texto) {
    return escapar(texto).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function disponivel() {
    return typeof window.L !== "undefined";
  }

  function criarMapa(elemento, opcoes) {
    var mapa = L.map(elemento, $.extend({
      center: [-25.9692, 32.5732],
      zoom: 13,
      minZoom: 11,
      maxZoom: 19,
      zoomSnap: 1,
      scrollWheelZoom: true
    }, opcoes || {}));
    registos.push({ mapa: mapa, elemento: elemento, marcadores: [], grupo: null });
    return mapa;
  }

  function destruirMapa(mapa) {
    if (!mapa) return;
    /* Impede o callback diferido da transição de zoom de correr depois de o
       mapa sair do DOM (o Leaflet 1.9 mantém o temporizador de 250 ms). */
    mapa._animatingZoom = false;
    if (typeof mapa._stop === "function") mapa._stop();
    mapa.off();
    mapa.remove();
  }

  function cartoDisponivel() {
    if (promessaCarto) return promessaCarto;
    promessaCarto = new Promise(function (resolver) {
      var imagem = new Image();
      imagem.crossOrigin = "anonymous";
      imagem.onload = function () {
        try {
          var tela = document.createElement("canvas");
          tela.width = imagem.naturalWidth;
          tela.height = imagem.naturalHeight;
          var contexto = tela.getContext("2d");
          contexto.drawImage(imagem, 0, 0);
          var dados = contexto.getImageData(0, 0, tela.width, tela.height).data;
          var cores = {};
          var total = 0;
          for (var i = 0; i < dados.length; i += 4) {
            var chave = (dados[i] << 16) | (dados[i + 1] << 8) | dados[i + 2];
            if (!cores[chave]) {
              cores[chave] = true;
              total += 1;
            }
          }
          resolver(total > 100);
        } catch (erro) {
          resolver(true);
        }
      };
      imagem.onerror = function () { resolver(false); };
      imagem.src = MOSAICOS.url
        .replace("{s}", "a")
        .replace("{z}", "13")
        .replace("{x}", "4837")
        .replace("{y}", "4708")
        .replace("{r}", "");
    });
    return promessaCarto;
  }

  function mosaicos(mapa) {
    var erros = 0;
    var trocado = false;

    function alternativa() {
      if (trocado || !mapa._container || !mapa._panes) return;
      var pane = mapa.getPane && mapa.getPane("tilePane");
      if (!pane || !pane.parentNode) return;
      trocado = true;
      if (mapa.hasLayer(carto)) mapa.removeLayer(carto);
      L.tileLayer(MOSAICOS.recurso, {
        maxZoom: 19,
        attribution: MOSAICOS.atribuicaoRecurso
      }).addTo(mapa);
    }

    var carto = L.tileLayer(MOSAICOS.url, {
      subdomains: "abcd",
      maxZoom: 19,
      detectRetina: true,
      attribution: MOSAICOS.atribuicao
    }).addTo(mapa);

    carto.on("tileerror", function () {
      erros += 1;
      if (erros >= 3) alternativa();
    });

    cartoDisponivel().then(function (ok) {
      if (!ok) alternativa();
    });
  }

  function htmlMarcador(categoria, estado) {
    var icone = ICONE_CATEGORIA[categoria] || ICONE_ESTADO[estado] || "location-dot";
    var classes = "marcador marcador--" + (estado || "reportada");
    return '<span class="' + classes + '"><svg class="icone" aria-hidden="true"><use href="' +
      sprites() + "fa-" + icone + '"></use></svg></span>';
  }

  function iconeMarcador(categoria, estado) {
    return L.divIcon({
      className: "",
      html: htmlMarcador(categoria, estado),
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -14]
    });
  }

  function ligacaoMapa() {
    var rota = (window.ZELA && window.ZELA.app === "admin") ? "painel" : "mapa";
    return '<a class="btn btn--texto" href="' + hrefRota(rota) + '">Ver no mapa público</a>';
  }

  function popup(item, opcoes) {
    opcoes = opcoes || {};
    var estado = item.estado || "reportada";
    var icone = ICONE_ESTADO[estado] || "flag";
    var entidade = "";
    if (opcoes.mostrarEntidade && item.entidade) {
      entidade = "<p><strong>" + escapar(item.entidade) +
        (item.derivacao ? " · " + escapar(item.derivacao) : "") + "</strong></p>";
    }
    var descricao = "";
    if (!opcoes.semDescricao && item.descricao) {
      descricao = '<p class="mapa-popup__descricao">' + escapar(item.descricao) + "</p>";
    }
    var foto = "";
    var urlFoto = item.foto || (item.fotos && item.fotos[0]) || "";
    if (!opcoes.semFoto && urlFoto) {
      foto = '<button type="button" class="mapa-popup__foto" data-abrir-lightbox ' +
        'data-protocolo="' + escaparAtributo(item.id || "") + '" data-indice="0" ' +
        'data-foto-url="' + escaparAtributo(urlFoto) + '" aria-label="Ampliar fotografia">' +
        '<img alt="" data-popup-foto data-foto-url="' + escaparAtributo(urlFoto) + '">' +
        "</button>";
    }
    var ligacao = "";
    var rota = opcoes.rota || "ocorrencia";
    if (!opcoes.semLink) {
      ligacao = item.id
        ? '<p><a class="btn btn--texto" href="' + hrefRota(rota, { id: item.id }) + '">Abrir ocorrência</a></p>'
        : "<p>" + ligacaoMapa() + "</p>";
    }
    var meta = $.map([item.categoriaNome, item.rua, item.bairro], function (parte) {
      return parte ? escapar(parte) : null;
    }).join(" · ");
    return '<div class="mapa-popup">' +
      foto +
      "<h3>" + escapar(item.titulo) + "</h3>" +
      (meta ? '<p class="mapa-popup__meta">' + meta + "</p>" : "") +
      descricao +
      entidade +
      '<p><span class="selo selo--' + estado + '"><svg class="icone" aria-hidden="true"><use href="' +
      sprites() + "fa-" + icone + '"></use></svg>' + escapar(item.estadoNome || "") + "</span></p>" +
      ligacao +
      "</div>";
  }

  function lerItem(elemento) {
    var $item = $(elemento);
    return {
      id: $item.data("protocolo") || $item.data("id") || "",
      titulo: $item.data("titulo") || $.trim($item.find("[data-ocorrencia]").first().text()),
      categoria: $item.data("categoria") || "",
      categoriaNome: $item.data("categoriaNome") || "",
      estado: $item.data("estado") || "reportada",
      estadoNome: $item.data("estadoNome") || "",
      rua: $item.data("rua") || "",
      bairro: $item.data("bairro") || "",
      descricao: $item.data("descricao") || "",
      foto: $item.attr("data-foto-url") || $item.data("fotoUrl") || "",
      lat: Number($item.data("lat")),
      lng: Number($item.data("lng"))
    };
  }

  function itemDeDados(o) {
    var categorias = (window.ZELA && window.ZELA.categorias) || {};
    var estados = (window.ZELA && window.ZELA.estados) || {};
    return {
      id: o.id,
      titulo: o.titulo,
      categoria: o.categoria,
      categoriaNome: (categorias[o.categoria] || {}).nome || "",
      estado: o.estado,
      estadoNome: (estados[o.estado] || {}).nome || "",
      rua: o.rua,
      bairro: o.bairro,
      entidade: o.entidade || "",
      derivacao: o.derivacao || "",
      descricao: o.descricao || "",
      fotos: $.isArray(o.fotografias) ? o.fotografias : (o.fotos || []),
      foto: (o.fotografias && o.fotografias[0]) || o.foto || "",
      lat: Number(o.lat),
      lng: Number(o.lng)
    };
  }

  function lerItemCidadao($item) {
    return {
      id: $item.data("protocolo") || "",
      titulo: $item.data("titulo") || "",
      categoria: $item.data("categoria") || "",
      categoriaNome: $item.data("categoriaNome") || "",
      estado: $item.data("estado") || "reportada",
      estadoNome: $item.data("estadoNome") || "",
      rua: $item.data("rua") || "",
      bairro: $item.data("bairro") || "",
      data: $item.data("data") || "",
      actualizacao: $item.data("actualizacao") || "",
      entidade: $item.data("entidade") || "",
      derivacao: $item.data("derivacao") || "",
      descricao: $item.data("descricao") || "",
      lat: Number($item.data("lat")),
      lng: Number($item.data("lng"))
    };
  }

  function adicionarMarcador(mapa, item, grupo, opcoes) {
    opcoes = opcoes || {};
    if (!isFinite(item.lat) || !isFinite(item.lng)) return null;
    var marcador = L.marker([item.lat, item.lng], {
      icon: iconeMarcador(item.categoria, item.estado),
      title: item.titulo,
      keyboard: true
    }).bindPopup(popup(item, opcoes));
    marcador.on("popupopen", function (eventoPopup) {
      var $conteudo = $(eventoPopup.popup.getElement());
      var $foto = $conteudo.find("[data-popup-foto]");
      if ($foto.length && window.ZELA && typeof window.ZELA.carregarImagem === "function") {
        window.ZELA.carregarImagem($foto, $foto.attr("data-foto-url"));
      }
      var $gatilho = $conteudo.find("[data-abrir-lightbox]");
      if ($gatilho.length && window.ZELA && typeof window.ZELA.abrirLightbox === "function") {
        var fotos = $.isArray(item.fotos) && item.fotos.length ? item.fotos : (item.foto ? [item.foto] : []);
        $gatilho.off("click.zelaLightbox").on("click.zelaLightbox", function (eventoClick) {
          eventoClick.preventDefault();
          eventoClick.stopPropagation();
          window.ZELA.abrirLightbox(item.id || "", 0, fotos, item.titulo || "");
        });
      }
    });
    grupo.addLayer(marcador);
    return marcador;
  }

  function grupoDeMarcadores(mapa) {
    if (typeof L.markerClusterGroup === "function") {
      return L.markerClusterGroup({
        disableClusteringAtZoom: 16,
        animate: false,
        showCoverageOnHover: false,
        spiderfyOnMaxZoom: true
      }).addTo(mapa);
    }
    return L.layerGroup().addTo(mapa);
  }

  function invalidar(mapas) {
    $.each(mapas || registos, function (_, registo) {
      window.setTimeout(function () {
        if (registo.mapa && registo.elemento && $.contains(document.documentElement, registo.elemento)) {
          registo.mapa.invalidateSize();
        }
      }, 60);
    });
  }

  function resultadoListaDeMapa($elemento) {
    if (!window.ZELA || !window.ZELA.dadosOcorrencias) return null;
    var dados = window.ZELA.dadosOcorrencias;
    if (ZELA.app === "publico") {
      return typeof dados.estadoListaPublica === "function" ? dados.estadoListaPublica() : null;
    }
    if (ZELA.app === "cidadao" && $elemento && $elemento.is("[data-mapa-cidadao]")) {
      if (typeof dados.estadoListaMinhas === "function") return dados.estadoListaMinhas();
      return typeof dados.estadoLista === "function" ? dados.estadoLista("inicio") : null;
    }
    return typeof dados.estadoLista === "function" ? dados.estadoLista("mapa") : null;
  }

  function vazioPorEscopoDeMapa() {
    return Boolean(window.ZELA && window.ZELA.dadosOcorrencias &&
      typeof window.ZELA.dadosOcorrencias.vazioPorEscopo === "function" &&
      window.ZELA.dadosOcorrencias.vazioPorEscopo());
  }

  function ocorrenciasDoMapa() {
    var mapa = (window.ZELA && window.ZELA.ocorrencias) || {};
    var lista = [];
    $.each(mapa, function (_, o) {
      if (!o) return;
      if (window.ZELA.app === "publico" && !o.publico) return;
      lista.push(o);
    });
    return lista;
  }

  function limparEstadoMapa($elemento) {
    destruirMapaDoElemento($elemento[0]);
    $elemento.removeClass("mapa--estado").empty();
    $elemento.removeAttr("aria-busy").attr("data-estado-mapa", "sucesso");
  }

  function mostrarEstadoMapa($elemento, opcoes) {
    opcoes = opcoes || {};
    destruirMapaDoElemento($elemento[0]);
    $elemento.addClass("mapa--estado").empty();
    $elemento.attr("data-estado-mapa", opcoes.estado || opcoes.tipo || "vazio");
    if (opcoes.tipo === "carregando") {
      $elemento.attr("aria-busy", "true");
    } else {
      $elemento.removeAttr("aria-busy");
    }
    var ui = window.ZELA && window.ZELA.ui;
    if (ui && typeof ui.criarEstado === "function") {
      var $estado = ui.criarEstado($.extend({ compacto: true }, opcoes));
      if (opcoes.classificacao) {
        $estado.attr("data-classificacao", opcoes.classificacao);
      }
      $elemento.append($estado);
      return $estado;
    }
    var $texto = $("<p>").text(opcoes.texto || "");
    $elemento.append($texto);
    return $texto;
  }

  function mostrarCarregandoMapa($elemento, texto) {
    mostrarEstadoMapa($elemento, {
      tipo: "carregando",
      estado: "carregando",
      titulo: "A carregar ocorrências",
      texto: texto || "Aguarde enquanto obtemos as ocorrências."
    });
  }

  function mostrarFalhaMapa($elemento, resultado) {
    var erro = resultado && resultado.erro ? resultado.erro : {};
    mostrarEstadoMapa($elemento, {
      tipo: "erro",
      estado: "erro",
      titulo: erro.classificacao === "tempo" ?
        "O pedido demorou demasiado" : "Não foi possível carregar o mapa",
      texto: erro.mensagem || "Não foi possível obter as ocorrências. Tente novamente.",
      recarregar: true,
      classificacao: erro.classificacao || "http"
    });
  }

  function mostrarVazioMapa($elemento, escopoVazio) {
    if (escopoVazio) {
      mostrarEstadoMapa($elemento, {
        tipo: "vazio",
        estado: "vazio-escopo",
        titulo: "Sem ocorrências neste âmbito",
        texto: "Não existem ocorrências visíveis para a derivação seleccionada.",
        acoes: [{
          rotulo: "Limpar âmbito",
          classe: "btn btn--secundario",
          atributos: { "data-limpar-escopo": "" }
        }]
      });
      return;
    }
    mostrarEstadoMapa($elemento, {
      tipo: "vazio",
      estado: "vazio",
      titulo: "Sem ocorrências para mostrar",
      texto: "As ocorrências registadas aparecerão aqui e no mapa."
    });
  }

  function prepararEstadoMapa($elemento, opcoes) {
    opcoes = opcoes || {};
    if (!window.ZELA) return false;
    var resultado = Object.prototype.hasOwnProperty.call(opcoes, "resultado") ?
      opcoes.resultado : resultadoListaDeMapa($elemento);
    if (!resultado) {
      mostrarCarregandoMapa($elemento, opcoes.textoCarregando);
      return false;
    }
    if (resultado.situacao === "cancelado") return false;
    if (resultado.situacao === "falha") {
      mostrarFalhaMapa($elemento, resultado);
      return false;
    }
    if (resultado.situacao !== "sucesso") return false;
    if (!ocorrenciasDoMapa().length) {
      mostrarVazioMapa($elemento, vazioPorEscopoDeMapa());
      return false;
    }
    limparEstadoMapa($elemento);
    return true;
  }

  function iniciarHero($elemento) {
    if (!prepararEstadoMapa($elemento, {
      textoCarregando: "Aguarde enquanto obtemos as ocorrências públicas."
    })) return;
    var mapa = criarMapa($elemento[0], { zoom: 13, dragging: true });
    mosaicos(mapa);
    mapa.zoomControl.remove();

    var grupo = grupoDeMarcadores(mapa);
    var dados = (window.ZELA && window.ZELA.ocorrencias) || {};
    var pontos = [];

    $.each(dados, function (_, o) {
      if (!o.publico) return;
      var item = itemDeDados(o);
      adicionarMarcador(mapa, item, grupo);
      pontos.push([item.lat, item.lng]);
    });

    if (pontos.length) {
      mapa.fitBounds(pontos, { padding: [34, 34], maxZoom: 14 });
    }

    mapa.on("click", function (evento) {
      if ($(evento.originalEvent.target).closest(".leaflet-marker-icon, .leaflet-popup").length) return;
      window.location.hash = hrefRota("mapa");
    });

    invalidar([{ mapa: mapa, elemento: $elemento[0] }]);
  }

  function iniciarPublico($elemento) {
    if (!prepararEstadoMapa($elemento, {
      textoCarregando: "Aguarde enquanto obtemos as ocorrências."
    })) return;
    var mapa = criarMapa($elemento[0], { zoom: 13 });
    mosaicos(mapa);
    var registo = registos[registos.length - 1];
    var grupo = grupoDeMarcadores(mapa);
    var rota = $elemento.data("rota") || "ocorrencia";
    registo.grupo = grupo;

    var pontos = [];
    $("[data-ocorrencia-item]").each(function () {
      var item = lerItem(this);
      var marcador = adicionarMarcador(mapa, item, grupo, { rota: rota });
      if (marcador) {
        registo.marcadores.push({ elemento: this, marcador: marcador, categoria: item.categoria, estado: item.estado });
        pontos.push([item.lat, item.lng]);
      }

      $(this).find("[data-ocorrencia]").on("click", function () {
        window.setTimeout(function () {
          if (!$.contains(document.documentElement, $elemento[0])) return;
          mapa.invalidateSize();
          mapa.flyTo([item.lat, item.lng], 16);
          if (marcador) marcador.openPopup();
        }, 120);
      });
    });

    if (pontos.length) {
      mapa.fitBounds(pontos, { padding: [40, 40], maxZoom: 14 });
    }

    invalidar([registo]);
  }

  function iniciarCidade($elemento) {
    if (!prepararEstadoMapa($elemento, {
      textoCarregando: "Aguarde enquanto obtemos as ocorrências públicas."
    })) return;
    if (!window.ZELA || !window.ZELA.ocorrencias) return;
    var mapa = criarMapa($elemento[0], { zoom: 12 });
    mosaicos(mapa);
    var grupo = grupoDeMarcadores(mapa);
    var pontos = [];

    $.each(window.ZELA.ocorrencias, function (_, o) {
      if (!o.publico) return;
      var item = itemDeDados(o);
      var marcador = adicionarMarcador(mapa, item, grupo);
      if (marcador) pontos.push([item.lat, item.lng]);
    });

    if (pontos.length) {
      mapa.fitBounds(pontos, { padding: [40, 40], maxZoom: 13 });
    }

    invalidar([{ mapa: mapa, elemento: $elemento[0] }]);
  }

  function iniciarAdmin($elemento) {
    if (!window.ZELA || !window.ZELA.ocorrencias) return;
    var mapa = criarMapa($elemento[0], { zoom: 12 });
    mosaicos(mapa);
    var grupo = grupoDeMarcadores(mapa);
    var pontos = [];

    $.each(window.ZELA.ocorrencias, function (_, o) {
      var item = itemDeDados(o);
      var marcador = adicionarMarcador(mapa, item, grupo, {
        semLink: true,
        mostrarEntidade: true
      });
      if (marcador) pontos.push([item.lat, item.lng]);
    });

    if (pontos.length) {
      mapa.fitBounds(pontos, { padding: [40, 40], maxZoom: 13 });
    }

    invalidar([{ mapa: mapa, elemento: $elemento[0] }]);
  }

  function iniciarCidadao($elemento) {
    var $painel = $("[data-painel-cidadao]").first();
    if (!$painel.length) return;
    var $leitura = $painel.find("[data-painel-leitura]").first();
    var $conteudo = $painel.find("[data-painel-conteudo]").first();
    var $vazio = $painel.find("[data-painel-vazio]").first();
    var ui = window.ZELA && window.ZELA.ui;

    function mostrarLeitura(opcoes) {
      $conteudo.prop("hidden", true);
      $vazio.prop("hidden", true);
      if (!$leitura.length || !ui || typeof ui.criarEstado !== "function") return;
      $leitura.prop("hidden", false).empty().append(ui.criarEstado(
        $.extend({ compacto: true }, opcoes)
      ));
    }

    function esconderLeitura() {
      if (!$leitura.length) return;
      $leitura.prop("hidden", true).empty();
    }

    function mostrarVazio() {
      esconderLeitura();
      $conteudo.prop("hidden", true);
      $vazio.prop("hidden", false);
    }

    function estadoCidadao() {
      var resultado = resultadoListaDeMapa($elemento);
      if (!resultado) {
        mostrarCarregandoMapa($elemento, "Aguarde enquanto obtemos as suas ocorrências.");
        $("[data-cidadao-contagem-mapa]").text("A carregar…");
        mostrarLeitura({
          tipo: "carregando",
          titulo: "A carregar ocorrências",
          texto: "Aguarde enquanto obtemos as ocorrências registadas na sua conta."
        });
        return null;
      }
      if (resultado.situacao === "cancelado") return null;
      if (resultado.situacao === "falha") {
        var erro = resultado.erro || {};
        mostrarFalhaMapa($elemento, resultado);
        $("[data-cidadao-contagem-mapa]").text("Indisponível");
        mostrarLeitura({
          tipo: "erro",
          titulo: erro.classificacao === "tempo" ?
            "O pedido demorou demasiado" : "Não foi possível carregar as suas ocorrências",
          texto: erro.mensagem || "Tente novamente dentro de momentos.",
          recarregar: true,
          classificacao: erro.classificacao || "http"
        });
        return null;
      }
      if (resultado.situacao !== "sucesso") return null;
      if (!ocorrenciasDoMapa().length) {
        mostrarVazioMapa($elemento, vazioPorEscopoDeMapa());
        $("[data-cidadao-contagem-mapa]").text("0 ocorrências activas");
        mostrarVazio();
        return null;
      }
      limparEstadoMapa($elemento);
      esconderLeitura();
      return resultado;
    }

    var resultado = estadoCidadao();
    if (!resultado) return;

    var mapa = criarMapa($elemento[0], { center: [-25.958, 32.58], zoom: 13 });
    mosaicos(mapa);
    var grupo = L.layerGroup().addTo(mapa);
    var entradas = [];
    var pontos = [];
    var ativo = null;

    function selo(estado) {
      var e = (window.ZELA && window.ZELA.estados && window.ZELA.estados[estado]) || {
        nome: "Recebida", classe: "reportada", icone: "flag"
      };
      return '<span class="selo selo--' + e.classe + '">' +
        '<svg class="icone" aria-hidden="true"><use href="' + sprites() + "fa-" + e.icone + '"></use></svg>' +
        e.nome + "</span>";
    }

    function actualizarPainel(item) {
      esconderLeitura();
      $conteudo.prop("hidden", false);
      $vazio.prop("hidden", true);
      $painel.find("[data-painel-protocolo]").text(item.id);
      $painel.find("[data-painel-estado]").html(selo(item.estado));
      $painel.find("[data-painel-titulo]").text(item.titulo);
      $painel.find("[data-painel-descricao]").text(item.descricao);
      $painel.find("[data-painel-categoria]").text(item.categoriaNome || "—");
      $painel.find("[data-painel-local]").text([item.rua, item.bairro].filter(Boolean).join(" · ") || "—");
      $painel.find("[data-painel-data]").text(item.data || "—");
      $painel.find("[data-painel-actualizacao]").text(item.actualizacao || item.data || "—");
      $painel.find("[data-painel-entidade]").text(
        [item.entidade, item.derivacao].filter(Boolean).join(" · ") || "—"
      );

      var $link = $painel.find("[data-painel-link]");
      $link.attr("href", hrefRota("acompanhar", { id: item.id }));
      $link.text(item.estado === "resolvida" ? "Ver histórico" : "Acompanhar ocorrência");

      var encerrada = item.estado === "resolvida" || item.estado === "cancelada";
      $painel.find("[data-painel-manter]").prop("hidden", encerrada);
    }

    function marcarAtivo(entrada) {
      $.each(entradas, function (_, e) {
        var $cartao = $(e.elemento);
        var selecionado = e === entrada;
        $cartao.toggleClass("ocorrencia-cidadao--selecionada", selecionado);
        if (selecionado) {
          $cartao.attr("aria-current", "true");
        } else {
          $cartao.removeAttr("aria-current");
        }
        var elemento = e.marcador.getElement();
        if (elemento) {
          $(elemento).find(".marcador").toggleClass("marcador--ativo", selecionado);
        }
      });
      if (entrada) {
        var elementoAtivo = entrada.marcador.getElement();
        if (elementoAtivo) {
          $(elementoAtivo).find(".marcador").addClass("marcador--ativo");
        }
      }
    }

    function selecionar(id, mover) {
      var entrada = null;
      $.each(entradas, function (_, e) {
        if (e.id === id) entrada = e;
      });
      if (!entrada) return;
      ativo = entrada;
      actualizarPainel(entrada.item);
      marcarAtivo(entrada);
      if (mover) {
        mapa.flyTo([entrada.item.lat, entrada.item.lng], Math.max(mapa.getZoom(), 15), { duration: 0.35 });
      }
    }

    function actualizarContagem() {
      $("[data-cidadao-contagem-mapa]").text(
        entradas.length + (entradas.length === 1 ? " ocorrência activa" : " ocorrências activas")
      );
    }

    $("[data-cidadao-item]").each(function () {
      var $item = $(this);
      var item = lerItemCidadao($item);
      if (!isFinite(item.lat) || !isFinite(item.lng)) return;

      var marcador = L.marker([item.lat, item.lng], {
        icon: iconeMarcador(item.categoria, item.estado),
        title: item.titulo,
        keyboard: true
      }).addTo(grupo);

      $item.off("click.zelaCidadao").on("click.zelaCidadao", function (evento) {
        if ($(evento.target).closest("a, button").length) return;
        selecionar(item.id, true);
      });

      marcador.on("click", function () {
        selecionar(item.id, true);
      });

      entradas.push({
        id: item.id,
        item: item,
        elemento: this,
        marcador: marcador
      });
      pontos.push([item.lat, item.lng]);
    });

    if (pontos.length) {
      mapa.fitBounds(pontos, { padding: [36, 36], maxZoom: 14 });
    }

    $painel.off("click.zelaCidadaoManter").on("click.zelaCidadaoManter", "[data-painel-manter]", function () {
      if (!ativo) return;
      $(document).trigger("zela:aviso", [
        "A manter o acompanhamento de " + ativo.item.id + ". Vai ser avisado quando o estado mudar.",
        "ok"
      ]);
    });

    actualizarContagem();
    if (entradas.length) {
      selecionar(entradas[0].id, false);
    } else {
      mostrarVazio();
    }

    invalidar([{ mapa: mapa, elemento: $elemento[0] }]);
  }

  function iniciarDetalhe($elemento) {
    var lat = Number($elemento.data("lat"));
    var lng = Number($elemento.data("lng"));
    var temCoordenadas = isFinite(lat) && isFinite(lng);
    var mapa = criarMapa($elemento[0], temCoordenadas ?
      { center: [lat, lng], zoom: 16 } :
      { zoom: 12 });
    mosaicos(mapa);
    mapa.zoomControl.remove();

    if (temCoordenadas) {
      var item = {
        titulo: $elemento.data("titulo") || "",
        categoria: $elemento.data("categoria") || "",
        categoriaNome: $elemento.data("categoria-nome") || "",
        estado: $elemento.data("estado") || "reportada",
        estadoNome: $elemento.data("estado-nome") || "",
        rua: $elemento.data("rua") || "",
        bairro: $elemento.data("bairro") || ""
      };
      var marcador = L.marker([lat, lng], { icon: iconeMarcador(item.categoria, item.estado) })
        .addTo(mapa)
        .bindPopup(popup(item, { semLink: true, semFoto: true, semDescricao: true }));

      if (window.matchMedia("(min-width: 768px)").matches) {
        marcador.openPopup();
      }
    }

    invalidar([{ mapa: mapa, elemento: $elemento[0] }]);
  }

  function destruirMapaDoElemento(elemento) {
    registos = $.grep(registos, function (registo) {
      if (registo.elemento !== elemento) return true;
      destruirMapa(registo.mapa);
      return false;
    });
  }

  function usarLocalizacaoAtual(mapa, $nota, $botaoLocalizacao, colocar) {
    function avisar(mensagem, tipo) {
      $(document).trigger("zela:aviso", [mensagem, tipo]);
    }

    if (!navigator.geolocation) {
      avisar("Este dispositivo não permite obter a localização actual. Marque o ponto no mapa.", "erro");
      return;
    }

    var textoAnterior = $nota.length ? $nota.text() : "";
    $botaoLocalizacao.prop("disabled", true).attr("aria-busy", "true");
    $nota.text("A obter a sua localização…");

    navigator.geolocation.getCurrentPosition(
      function (posicao) {
        var latlng = L.latLng(posicao.coords.latitude, posicao.coords.longitude);
        mapa.invalidateSize();
        mapa.setView(latlng, 16);
        colocar(latlng);
        $botaoLocalizacao.prop("disabled", false).removeAttr("aria-busy");
        avisar("Localização seleccionada no mapa.");
      },
      function (erro) {
        if ($nota.length) $nota.text(textoAnterior);
        $botaoLocalizacao.prop("disabled", false).removeAttr("aria-busy");
        if (erro && erro.code === 1) {
          avisar("Não foi possível aceder à localização. Permita o acesso no navegador ou marque o ponto no mapa.", "erro");
        } else {
          avisar("Não foi possível obter a sua localização. Marque o ponto no mapa.", "erro");
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  function iniciarMarcadorFormulario($elemento, opcoes) {
    opcoes = opcoes || {};
    destruirMapaDoElemento($elemento[0]);

    var $form = opcoes.$form && opcoes.$form.length ? opcoes.$form :
      $elemento.closest("[data-form-reportar], [data-form-editar-ocorrencia]");
    if (!$form.length) $form = $("[data-form-reportar]").first();
    var $ambito = $elemento.closest(".reportar-mapa, .campo");
    if (!$ambito.length) $ambito = $form.length ? $form : $elemento.parent();
    var $campos = $form.length ? $form : $elemento.parent();
    var $lat = $campos.find("[name='lat']").first();
    var $lng = $campos.find("[name='lng']").first();
    var $rua = $campos.find("[name='rua']").first();
    var $nota = $ambito.find("[data-form-coordenadas]").first();
    var $botaoLocalizacao = $ambito.find("[data-usar-localizacao]").first();
    var pedidoRua = null;
    var temporizadorRua = null;
    var geracaoRua = 0;
    var ultimaChaveRua = "";
    var placeholderRuaInicial = opcoes.placeholderRua || PLACEHOLDER_RUA;
    var textoNotaVazia = opcoes.notaVazia ||
      (opcoes.mostrarCoordenadas === false ? "Localização seleccionada no mapa." : "Seleccione um ponto no mapa.");
    if ($rua.length) {
      $rua.attr("placeholder", placeholderRuaInicial).removeClass("input--aviso");
    }

    var cancelarAnterior = $form.data("cancelar-geocodificacao");
    if (typeof cancelarAnterior === "function") cancelarAnterior();

    function cancelarGeocodificacao() {
      if (temporizadorRua) {
        window.clearTimeout(temporizadorRua);
        temporizadorRua = null;
      }
      if (pedidoRua && typeof pedidoRua.abort === "function") {
        pedidoRua.abort();
        pedidoRua = null;
      }
      geracaoRua += 1;
    }
    $form.data("cancelar-geocodificacao", cancelarGeocodificacao);

    function interacaoBloqueada() {
      if ($elemento.attr("data-operacao-bloqueado") !== undefined) return true;
      var op = $form.length ? $form.data("zelaOperacao") : null;
      return Boolean(op && (op.estado === "pendente" || op.estado === "incerto"));
    }

    var latValor = $.trim($lat.val() || "");
    var lngValor = $.trim($lng.val() || "");
    var latInicial = Number(latValor);
    var lngInicial = Number(lngValor);
    var temInicial = latValor !== "" && lngValor !== "" &&
      isFinite(latInicial) && isFinite(lngInicial);

    var opcoesMapa = {
      zoom: temInicial ? (opcoes.zoomInicial || 16) : (opcoes.zoom || 14)
    };
    if (temInicial) opcoesMapa.center = [latInicial, lngInicial];

    var mapa = criarMapa($elemento[0], opcoesMapa);
    mosaicos(mapa);

    var icone = iconeMarcador(opcoes.categoria || "iluminacao", opcoes.estado || "reportada");
    var marcador = null;

    function actualizarNota(latlng) {
      if (!$nota.length) return;
      if (opcoes.mostrarCoordenadas === false) {
        $nota.text(opcoes.notaMarcada || "Localização seleccionada no mapa.");
      } else {
        $nota.text("Ponto marcado: " + latlng.lat.toFixed(5) + ", " + latlng.lng.toFixed(5));
      }
      $nota.addClass("texto-suave");
    }

    function escreverCampos(latlng) {
      $lat.val(latlng.lat.toFixed(6));
      $lng.val(latlng.lng.toFixed(6));
    }

    function definirPlaceholderRua(texto, falha) {
      if (!$rua.length) return;
      $rua.attr("placeholder", texto || PLACEHOLDER_RUA)
        .toggleClass("input--aviso", Boolean(falha));
    }

    function aplicarRua(rua, chave) {
      if (chave !== ultimaChaveRua) return;
      if ($rua.length) $rua.val(rua || "");
      if (rua) {
        definirPlaceholderRua(PLACEHOLDER_RUA, false);
      } else {
        definirPlaceholderRua(PLACEHOLDER_RUA_FALHA, true);
      }
    }

    function actualizarRua(latlng) {
      if (!$rua.length) return;
      if (temporizadorRua) {
        window.clearTimeout(temporizadorRua);
        temporizadorRua = null;
      }
      if (pedidoRua && typeof pedidoRua.abort === "function") {
        pedidoRua.abort();
        pedidoRua = null;
      }
      var chave = latlng.lat.toFixed(5) + "," + latlng.lng.toFixed(5);
      ultimaChaveRua = chave;
      var geracao = ++geracaoRua;
      if (Object.prototype.hasOwnProperty.call(cacheNominatim, chave)) {
        aplicarRua(cacheNominatim[chave], chave);
        return;
      }
      if ($rua.length) $rua.val("");
      definirPlaceholderRua(PLACEHOLDER_RUA_CARREGANDO, false);
      temporizadorRua = window.setTimeout(function () {
        temporizadorRua = null;
        var url = NOMINATIM_URL +
          "?format=jsonv2&lat=" + encodeURIComponent(latlng.lat.toFixed(6)) +
          "&lon=" + encodeURIComponent(latlng.lng.toFixed(6)) +
          "&addressdetails=1&accept-language=pt";
        pedidoRua = $.ajax({
          url: url,
          method: "GET",
          dataType: "json",
          timeout: 8000
        }).done(function (resposta) {
          if (geracao !== geracaoRua) return;
          var rua = extrairRuaNominatim(resposta);
          if (rua) cacheNominatim[chave] = rua;
          aplicarRua(rua, chave);
        }).fail(function (xhr, estado) {
          if (estado === "abort" || geracao !== geracaoRua) return;
          aplicarRua("", chave);
        }).always(function () {
          if (geracao === geracaoRua) pedidoRua = null;
        });
      }, 300);
    }

    function garantirMarcador(latlng) {
      if (marcador) return marcador;
      marcador = L.marker(latlng, { icon: icone, draggable: true }).addTo(mapa);
      marcador.on("dragend", function () {
        if (interacaoBloqueada()) {
          var latActual = $.trim($lat.val() || "");
          var lngActual = $.trim($lng.val() || "");
          if (latActual !== "" && lngActual !== "" &&
              isFinite(Number(latActual)) && isFinite(Number(lngActual))) {
            marcador.setLatLng(L.latLng(Number(latActual), Number(lngActual)));
          }
          return;
        }
        var ponto = marcador.getLatLng();
        escreverCampos(ponto);
        actualizarNota(ponto);
        actualizarRua(ponto);
      });
      return marcador;
    }

    function colocar(latlng) {
      if (interacaoBloqueada()) return;
      garantirMarcador(latlng).setLatLng(latlng);
      escreverCampos(latlng);
      actualizarNota(latlng);
      actualizarRua(latlng);
    }

    function limparMarcadorFormulario() {
      cancelarGeocodificacao();
      ultimaChaveRua = "";
      if (marcador) {
        try { mapa.removeLayer(marcador); } catch (erro) { /* mapa já destruído */ }
        marcador = null;
      }
      $lat.val("");
      $lng.val("");
      if ($rua.length) {
        $rua.val("").attr("placeholder", placeholderRuaInicial).removeClass("input--aviso");
      }
      if ($nota.length) {
        $nota.text(textoNotaVazia).removeClass("texto-suave");
      }
    }
    if ($form.length) $form.data("limpar-marcador-formulario", limparMarcadorFormulario);

    if (temInicial) {
      garantirMarcador(L.latLng(latInicial, lngInicial));
      if ($nota.length) {
        if (opcoes.notaInicial) {
          $nota.text(opcoes.notaInicial).addClass("texto-suave");
        } else if (opcoes.mostrarCoordenadas !== false) {
          $nota.text("Ponto marcado: " + latInicial.toFixed(5) + ", " + lngInicial.toFixed(5));
          $nota.addClass("texto-suave");
        }
      }
    } else if ($nota.length && opcoes.notaVazia) {
      $nota.text(opcoes.notaVazia);
    }

    $botaoLocalizacao
      .off("click.localizacao")
      .on("click.localizacao", function (evento) {
        evento.preventDefault();
        usarLocalizacaoAtual(mapa, $nota, $botaoLocalizacao, colocar);
      });

    mapa.on("click", function (evento) {
      if (interacaoBloqueada()) return;
      colocar(evento.latlng);
    });
    invalidar([{ mapa: mapa, elemento: $elemento[0] }]);
  }

  function iniciarFormulario($elemento) {
    iniciarMarcadorFormulario($elemento, { mostrarCoordenadas: true, zoom: 14 });
  }

  function iniciarEntidade($elemento) {
    if (!window.ZELA) return;
    var $contagem = $("[data-mapa-entidade-contagem]");
    var resultado = resultadoListaDeMapa($elemento);
    if (!prepararEstadoMapa($elemento, {
      resultado: resultado,
      textoCarregando: "Aguarde enquanto obtemos as ocorrências da entidade."
    })) {
      if (!resultado) {
        if ($contagem.length) $contagem.text("A carregar…");
      } else if (resultado.situacao === "falha") {
        if ($contagem.length) $contagem.text("Indisponível");
      } else if (resultado.situacao === "sucesso") {
        if ($contagem.length) $contagem.text("0 ocorrências visíveis no mapa");
      }
      return;
    }
    var mapa = criarMapa($elemento[0], { zoom: 12 });
    mosaicos(mapa);
    var grupo = grupoDeMarcadores(mapa);
    var pontos = [];

    $.each(window.ZELA.ocorrencias, function (_, o) {
      var item = itemDeDados(o);
      var marcador = adicionarMarcador(mapa, item, grupo, { mostrarEntidade: true, rota: "detalhe" });
      if (marcador) {
        pontos.push([item.lat, item.lng]);
        marcador.on("click", function () {
          if (item.id) window.location.hash = hrefRota("detalhe", { id: item.id });
        });
      }
    });

    if (pontos.length) {
      mapa.fitBounds(pontos, { padding: [40, 40], maxZoom: 14 });
    }

    if ($contagem.length) {
      $contagem.text(pontos.length + (pontos.length === 1 ?
        " ocorrência visível no mapa" : " ocorrências visíveis no mapa"));
    }

    invalidar([{ mapa: mapa, elemento: $elemento[0] }]);
  }

  function iniciarFichaCidadao($elemento, opcoes) {
    if (!window.ZELA || !window.ZELA.ocorrencias) return;
    opcoes = opcoes || {};
    var nome = opcoes.nome || "";
    var bairro = opcoes.bairro || "";
    var mapaAnterior = registos.length;
    var mapa = criarMapa($elemento[0], { zoom: 12 });
    mosaicos(mapa);
    var grupo = grupoDeMarcadores(mapa);
    var pontos = [];

    $.each(window.ZELA.ocorrencias, function (_, o) {
      if (!o.publico) return;
      if (nome && o.reportadoPor && o.reportadoPor !== nome) return;
      if (!o.reportadoPor && bairro && o.bairro !== bairro) return;
      var item = itemDeDados(o);
      var marcador = adicionarMarcador(mapa, item, grupo, { semLink: true });
      if (marcador) pontos.push([item.lat, item.lng]);
    });

    if (!pontos.length) {
      $.each(window.ZELA.ocorrencias, function (_, o) {
        if (!o.publico) return;
        var item = itemDeDados(o);
        var marcador = adicionarMarcador(mapa, item, grupo, { semLink: true });
        if (marcador) pontos.push([item.lat, item.lng]);
      });
    }

    if (pontos.length) {
      mapa.fitBounds(pontos, { padding: [28, 28], maxZoom: 14 });
    }

    // Remove qualquer mapa antigo que já não pertença ao diálogo.
    $.each(registos.slice(0, mapaAnterior), function (_, registo) {
      destruirMapa(registo.mapa);
    });
    registos = registos.slice(mapaAnterior);

    invalidar([{ mapa: mapa, elemento: $elemento[0] }]);
  }

  function mostrarCarregamentoPainelCidadao() {
    var $painel = $("[data-painel-cidadao]").first();
    if (!$painel.length) return;
    $painel.find("[data-painel-conteudo], [data-painel-vazio]").prop("hidden", true);
    var $leitura = $painel.find("[data-painel-leitura]").first();
    var ui = window.ZELA && window.ZELA.ui;
    if ($leitura.length && ui && typeof ui.criarEstado === "function") {
      $leitura.prop("hidden", false).empty().append(ui.criarEstado({
        tipo: "carregando",
        compacto: true,
        titulo: "A carregar ocorrências",
        texto: "Aguarde enquanto obtemos as ocorrências registadas na sua conta."
      }));
    }
  }

  function mostrarCarregamento() {
    if (!window.ZELA) return;
    $("[data-mapa-hero], [data-mapa-cidade], [data-mapa-publico], [data-mapa-cidadao], [data-mapa-entidade]").each(function () {
      var $mapa = $(this);
      mostrarCarregandoMapa($mapa, $mapa.is("[data-mapa-cidadao]") ?
        "Aguarde enquanto obtemos as suas ocorrências." :
        "Aguarde enquanto obtemos as ocorrências.");
    });
    $("[data-cidadao-contagem-mapa]").text("A carregar…");
    $("[data-mapa-entidade-contagem]").text("A carregar…");
    mostrarCarregamentoPainelCidadao();
  }

  function limpar() {
    if (temporizadorMapas) {
      window.clearTimeout(temporizadorMapas);
      temporizadorMapas = null;
    }
    $.each(registos, function (_, registo) {
      destruirMapa(registo.mapa);
    });
    registos = [];
  }

  function iniciarTudo() {
    if (!disponivel()) return;
    $("[data-mapa-hero]").each(function () { iniciarHero($(this)); });
    $("[data-mapa-cidade]").each(function () { iniciarCidade($(this)); });
    $("[data-mapa-admin]").each(function () { iniciarAdmin($(this)); });
    $("[data-mapa-cidadao]").each(function () { iniciarCidadao($(this)); });
    $("[data-mapa-publico]").each(function () { iniciarPublico($(this)); });
    $("[data-mapa-entidade]").each(function () { iniciarEntidade($(this)); });
    $("[data-mapa-detalhe]").each(function () { iniciarDetalhe($(this)); });
    $("[data-mapa-form]").each(function () { iniciarFormulario($(this)); });

    $("[data-ocorrencia-item]").on("mouseenter focusin", function () {
      var $item = $(this);
      var id = $item.data("protocolo");
      $.each(registos, function (_, registo) {
        $.each(registo.marcadores, function (_, entrada) {
          if (entrada.elemento === $item[0]) {
            entrada.marcador.setZIndexOffset(1000);
          } else if (registo.mapa && entrada.marcador) {
            entrada.marcador.setZIndexOffset(0);
          }
        });
      });
      $item.attr("data-em-foco", id || "sim");
    });
  }

  var temporizadorMapas = null;

  function refrescarMapas() {
    if (temporizadorMapas) window.clearTimeout(temporizadorMapas);
    limpar();
    temporizadorMapas = window.setTimeout(function () {
      temporizadorMapas = null;
      iniciarTudo();
      invalidar();
    }, 40);
  }

  $(document).on("app:antes-pagina", limpar);
  $(document).on("app:pagina", refrescarMapas);

  /* Se a página já foi carregada por app.js antes deste ficheiro executar,
     inicializa os mapas assim que o DOM estiver pronto. */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      if ($("#app").data("carregado")) refrescarMapas();
    });
  } else {
    window.setTimeout(function () {
      if ($("#app").data("carregado")) refrescarMapas();
    }, 0);
  }

  $(document).on("zela:filtro-mapa", function (_, categoria, estado) {
    $.each(registos, function (_, registo) {
      if (!registo.grupo || !registo.marcadores.length) return;
      $.each(registo.marcadores, function (_, entrada) {
        var mostra = (categoria === "todas" || entrada.categoria === categoria) &&
          (estado === "todos" || entrada.estado === estado);
        if (mostra) {
          registo.grupo.addLayer(entrada.marcador);
        } else {
          registo.grupo.removeLayer(entrada.marcador);
        }
      });
    });
  });

  $(document).on("zela:ficha-cidadao", function (_, opcoes) {
    var $mapa = $("#dialogo-cidadao [data-mapa-ficha]");
    if (!$mapa.length) return;
    iniciarFichaCidadao($mapa, opcoes || {});
  });

  $(document).on("zela:redimensionar", function () { invalidar(); });
  $(window).on("resize orientationchange", function () { invalidar(); });

  $(window).on("load", function () { invalidar(); });

  window.ZELA = window.ZELA || {};
  window.ZELA.mapas = window.ZELA.mapas || {};
  window.ZELA.mapas.mostrarCarregamento = mostrarCarregamento;
  window.ZELA.mapas.iniciarMarcadorFormulario = function ($elemento, opcoes) {
    if (!disponivel() || !$elemento || !$elemento.length) return;
    iniciarMarcadorFormulario($elemento, opcoes);
  };
  window.ZELA.mapas.limparMarcadorFormulario = function (alvo) {
    var $alvo = alvo && alvo.jquery ? alvo : $(alvo);
    if (!$alvo || !$alvo.length) return;
    var $form = $alvo.is("form") ? $alvo : $alvo.closest("form");
    if (!$form.length) $form = $alvo;
    var limpar = $form.data("limpar-marcador-formulario");
    if (typeof limpar === "function") {
      limpar();
      return;
    }
    $form.find("[name='lat'], [name='lng']").val("");
  };
})(window, jQuery);
