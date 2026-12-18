/* Zela Urbana · aplicação
   Router por hash, carregamento AJAX dos fragmentos e interacções pequenas.
   Tudo o que mexe no documento passa por jQuery. */
(function ($) {
  "use strict";

  var ZELA = window.ZELA || { ocorrencias: {}, estados: {}, categorias: {} };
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
      ocorrencia: { arquivo: "publico/detalhe", titulo: "Detalhe da ocorrência" }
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

  var GALERIAS = {
    iluminacao: ["ocorrencia-poste-1.svg", "ocorrencia-poste-2.svg"],
    agua: ["ocorrencia-agua-1.svg", "ocorrencia-local-1.svg"],
    drenagem: ["ocorrencia-drenagem-1.svg", "ocorrencia-local-1.svg"],
    vias: ["ocorrencia-via-1.svg", "ocorrencia-local-1.svg"],
    residuos: ["ocorrencia-residuos-1.svg", "ocorrencia-local-1.svg"]
  };

  /* Entrada e criação de conta são páginas autónomas, sem cabeçalho nem
     rodapé do site. As rotas antigas continuam a funcionar por redirección. */
  var PAGINAS_AUTH = {
    entrar: "entrar.html",
    "criar-conta": "criar-conta.html"
  };

  function sessaoActiva() {
    return Boolean(window.ZelaAPI && window.ZelaAPI.sessaoActiva());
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

  function preencherSelectsCategoria() {
    if (!categoriasApi) return;
    $("[data-select-categoria]").each(function () {
      var $select = $(this);
      var actual = $select.val();
      $select.empty().append($("<option>").val("").text("Escolher categoria"));
      $.each(categoriasApi, function (_, categoria) {
        $("<option>")
          .val(chaveCategoria(categoria))
          .text(categoria.name || ("Categoria " + categoria.id))
          .appendTo($select);
      });
      if (actual) $select.val(actual);
    });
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

  function carregarCategoriasApi() {
    if (categoriasApi || !sessaoActiva() || !window.ZelaAPI.categorias) return;
    window.ZelaAPI.categorias()
      .done(aplicarCategoriasApi)
      .fail(function () {
        /* mantém as opções estáticas como fallback */
      });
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

  function ocorrenciaNova() {
    var guardada = "";
    try {
      guardada = window.sessionStorage.getItem("zela-ocorrencia-nova") || "";
    } catch (erro) {
      guardada = "";
    }
    var dados = {};
    try {
      dados = guardada ? JSON.parse(guardada) : {};
    } catch (erro) {
      dados = {};
    }
    return $.extend({
      id: "MPT-2026-000128",
      titulo: "Ocorrência registada",
      categoria: "vias",
      rua: "Maputo",
      bairro: "Polana Cimento",
      estado: "reportada",
      data: "09/12/2026",
      actualizacao: "09/12/2026",
      descricao: "Ocorrência recebida pelo Zela Urbana e a aguardar encaminhamento para a entidade responsável.",
      lat: -25.9662,
      lng: 32.5981,
      entidade: "A atribuir",
      derivacao: "—",
      prazo: "14/12/2026",
      diasAberto: 0,
      publico: true,
      historico: [
        { estado: "reportada", data: "09/12/2026 09:00", nota: "Ocorrência registada pelo cidadão." }
      ]
    }, dados);
  }

  function preencherDetalhe(rota, params) {
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;

    var id = (params && params.id) || $detalhe.data("detalhe-id") || "MPT-2026-000127";
    var o = (ZELA.ocorrencias || {})[id];
    if (!o && id === "MPT-2026-000128") o = ocorrenciaNova();
    if (!o) o = (ZELA.ocorrencias || {})["MPT-2026-000127"];
    if (!o) return;
    $detalhe.attr("data-detalhe-id", o.id);

    $detalhe.find("[data-campo]").each(function () {
      var $campo = $(this);
      var chave = $campo.data("campo");
      if (chave === "estado") {
        $campo.html(selo(o.estado));
        return;
      }
      if (chave === "categoria") {
        $campo.text((ZELA.categorias[o.categoria] || {}).nome || o.categoria);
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
      if (chave === "link-acompanhar") {
        $campo.attr("href", "#/acompanhar?id=" + encodeURIComponent(o.id));
        return;
      }
      if (o[chave] !== undefined) {
        $campo.text(o[chave]);
      }
    });

    var $historico = $detalhe.find("[data-historico]");
    if ($historico.length && o.historico) {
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
    }

    var $foraPrazo = $detalhe.find("[data-prazo-badge]");
    if ($foraPrazo.length) {
      var partesPrazo = String(o.prazo || "").split("/");
      var limite = new Date(partesPrazo[2], Number(partesPrazo[1]) - 1, partesPrazo[0]);
      var referencia = new Date(2026, 11, 9);
      var atrasada = o.estado !== "resolvida" && o.estado !== "cancelada" && limite < referencia;
      $foraPrazo.prop("hidden", !atrasada);
    }

    var $prazoInput = $detalhe.find("[data-prazo-input]");
    if ($prazoInput.length) {
      $prazoInput.val(o.prazo);
    }

    var $reencaminhar = $detalhe.find('[data-campo="link-reencaminhar"]');
    if ($reencaminhar.length) {
      $reencaminhar.attr("href", "#/triagem?id=" + encodeURIComponent(o.id));
    }

    var $selectEstado = $detalhe.find("[data-select-estado]");
    if ($selectEstado.length) {
      $selectEstado.val(o.estado);
    }

    var $mapa = $detalhe.find("[data-mapa-detalhe]");
    if ($mapa.length) {
      $mapa.attr("data-lat", o.lat).attr("data-lng", o.lng).attr("data-titulo", o.titulo);
    }

    var $protocolo = $("#app [data-protocolo-detalhe]");
    if ($protocolo.length) {
      $protocolo.text(o.id);
    }

    var $galeria = $detalhe.find("[data-galeria-detalhe]");
    if ($galeria.length) {
      var fotos = GALERIAS[o.categoria] || GALERIAS.iluminacao;
      $galeria.find("[data-galeria-img]").each(function (indice) {
        var ficheiro = fotos[indice] || fotos[0];
        $(this)
          .attr("src", base + "assets/img/ocorrencias/" + ficheiro)
          .attr("alt", "Fotografia da ocorrência " + o.id);
      });
      $detalhe.find("[data-galeria-contagem]").text(fotos.length + " fotografias");
    }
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
    $alvo.text(guardado || "MPT-2026-000128");
    $("#app [data-protocolo-copia]").attr("data-copiar", "#app [data-protocolo-novo]");
  }

  /* Detalhe rápido das ocorrências do mapa público, com fotografias. */
  function criarBotoesDetalhe() {
    $("[data-ocorrencia-item]").each(function () {
      var $item = $(this);
      if ($item.find("[data-detalhe-publico]").length) return;
      var id = $item.attr("data-protocolo") || $item.data("protocolo") || "";
      if (!id) return;
      $('<button class="btn btn--texto btn--pequeno ocorrencia-item__detalhe" type="button"></button>')
        .attr("data-detalhe-publico", id)
        .append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-magnifying-glass"></use></svg>')
        .append("<span>Ver detalhes e fotografias</span>")
        .appendTo($item);
    });
  }

  function dialogoDetalhePublico() {
    var $dialogo = $("#dialogo-detalhe-publico");
    if ($dialogo.length) return $dialogo;
    $dialogo = $(
      '<dialog class="dialogo dialogo--largo" id="dialogo-detalhe-publico" aria-labelledby="titulo-detalhe-publico">' +
        '<div class="dialogo__conteudo">' +
          '<div class="dialogo__topo">' +
            '<div>' +
              '<span class="rotulo">Ocorrência pública</span>' +
              '<h2 id="titulo-detalhe-publico"></h2>' +
              '<p class="texto-pequeno texto-suave mono" data-detalhe-protocolo></p>' +
            '</div>' +
            '<button class="botao-icone" type="button" aria-label="Fechar" data-fechar>' +
              '<svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-xmark"></use></svg>' +
            '</button>' +
          '</div>' +
          '<div class="flex flex--entre" data-detalhe-selo></div>' +
          '<div class="galeria margem-topo" data-detalhe-galeria></div>' +
          '<div class="detalhe-meta margem-topo" data-detalhe-meta></div>' +
          '<p class="detalhe-descricao margem-topo" data-detalhe-descricao></p>' +
          '<div class="acoes margem-topo">' +
            '<a class="btn" data-detalhe-link>Abrir página da ocorrência</a>' +
            '<button class="btn btn--secundario" type="button" data-fechar>Fechar</button>' +
          '</div>' +
        '</div>' +
      "</dialog>"
    ).appendTo("body");
    return $dialogo;
  }

  function abrirDetalhePublico(id) {
    var o = (ZELA.ocorrencias || {})[id];
    if (!o) return;
    var $dialogo = dialogoDetalhePublico();

    $dialogo.find("#titulo-detalhe-publico").text(o.titulo);
    $dialogo.find("[data-detalhe-protocolo]").text(o.id);
    $dialogo.find("[data-detalhe-selo]").html(selo(o.estado));
    $dialogo.find("[data-detalhe-descricao]").text(o.descricao);

    var categoria = (ZELA.categorias[o.categoria] || {}).nome || o.categoria;
    var meta = [
      ["fa-" + ((ZELA.categorias[o.categoria] || {}).icone || "location-dot"), categoria],
      ["fa-road", o.rua],
      ["fa-location-dot", o.bairro],
      ["fa-calendar-days", o.data]
    ];
    var $meta = $dialogo.find("[data-detalhe-meta]").empty();
    $.each(meta, function (_, linha) {
      if (!linha[1]) return;
      $("<span>")
        .append('<svg class="icone" aria-hidden="true"><use href="' + sprite() + linha[0] + '"></use></svg>')
        .append($("<span>").text(linha[1]))
        .appendTo($meta);
    });

    var fotos = GALERIAS[o.categoria] || GALERIAS.iluminacao;
    var $galeria = $dialogo.find("[data-detalhe-galeria]").empty();
    $.each(fotos, function (indice, ficheiro) {
      var legenda = indice === 0 ? "Vista geral do local" : "Detalhe do problema";
      $("<figure class=\"galeria__item\">")
        .append($("<img>")
          .attr("src", base + "assets/img/ocorrencias/" + ficheiro)
          .attr("alt", "Fotografia da ocorrência " + o.id)
          .attr("loading", "lazy"))
        .append($("<figcaption>").text(legenda + " · " + o.data))
        .appendTo($galeria);
    });

    $dialogo.find("[data-detalhe-link]").attr("href",
      app === "cidadao" ?
        "#/acompanhar?id=" + encodeURIComponent(o.id) :
        "#/ocorrencia?id=" + encodeURIComponent(o.id));

    $dialogo[0].showModal();
  }

  function carregar(rota, params, opcoes) {
    $("#dialogo-detalhe-publico").each(function () {
      if (this.open) this.close();
    });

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
      toast("Página não encontrada. A abrir o início.", "erro");
    }
    if (!def) return;

    if (app === "publico" && rota === "reportar" && !sessaoActiva()) {
      toast("Entre ou crie conta para registar uma ocorrência.", "erro");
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

    function mostrarErroPagina() {
      $app.html('<div class="vazio"><svg class="icone" aria-hidden="true"><use href="' + sprite() + 'fa-triangle-exclamation"></use></svg><h2>Não foi possível abrir a página</h2><p>Verifique se está a servir a pasta por HTTP e tente outra vez.</p><button class="btn btn--secundario" type="button" data-recarregar>Recarregar</button></div>');
    }

    $.ajax({
      url: base + "paginas/" + def.arquivo + ".html",
      dataType: "html",
      cache: false
    }).done(function (html) {
      var conteudo = String(html || "");
      if (!$.trim(conteudo) || /^\s*(?:<!doctype|<html[\s>])/i.test(conteudo)) {
        mostrarErroPagina();
        return;
      }

      var nos;
      try {
        /* Os fragmentos não têm scripts; não deixar o jQuery avaliar HTML inesperado. */
        nos = $.parseHTML(conteudo, document, false);
      } catch (erro) {
        nos = null;
      }
      if (!nos || !nos.length) {
        mostrarErroPagina();
        return;
      }

      $app.empty().append(nos).data("carregado", true);
      document.title = def.titulo + " · Zela Urbana";
      $("[data-titulo-pagina]").text(def.titulo);
      definirPagina(rota);
      preencherDetalhe(rota, params);
      preencherProtocolo();
      criarBotoesDetalhe();
      preencherSelectsCategoria();
      if (utilizadorSessao) preencherSessao(utilizadorSessao);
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
    }).fail(function () {
      mostrarErroPagina();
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
    $dialogo.find("[name='entidade-derivacao']").val($gatilho.data("derivacao-entidade") || "edm");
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

  $(document).on("click", "[data-detalhe-publico]", function (evento) {
    evento.preventDefault();
    abrirDetalhePublico(String($(this).attr("data-detalhe-publico") || ""));
  });

  $(document).on("close", "dialog", function () {
    if (this.id !== "dialogo-reportar") return;
    var $form = $(this).find("[data-form-reportar]");
    if ($form.length) {
      $form[0].reset();
      $form.prop("hidden", false);
      $form.find(".campo--erro").removeClass("campo--erro");
    }
    $(this).find("[data-reportar-sucesso]").prop("hidden", true);
    $(this).find("[data-foto-preview]").prop("hidden", true).empty();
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
    var total = $(this).data("total") || 842;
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
    toast("Página " + numero + ".");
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
  $(document).on("submit", "[data-form-reportar]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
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
      toast("Preencha os campos assinalados.", "erro");
      return;
    }

    var valores = {};
    $form.serializeArray().forEach(function (campo) {
      valores[campo.name] = campo.value;
    });

    var nova = {
      id: "MPT-2026-000128",
      titulo: valores.titulo || "Ocorrência registada",
      categoria: valores.categoria || "vias",
      rua: valores.rua || "Maputo",
      bairro: valores.bairro || "Polana Cimento",
      descricao: valores.descricao || "Ocorrência recebida pelo Zela Urbana.",
      lat: Number(valores.lat) || -25.9662,
      lng: Number(valores.lng) || 32.5981,
      estado: "reportada",
      data: "09/12/2026",
      actualizacao: "09/12/2026",
      entidade: "A atribuir",
      derivacao: "—",
      prazo: "14/12/2026",
      diasAberto: 0,
      publico: true,
      historico: [
        { estado: "reportada", data: "09/12/2026 09:00", nota: "Ocorrência registada pelo cidadão." }
      ]
    };

    try {
      window.sessionStorage.setItem("zela-protocolo", "MPT-2026-000128");
      window.sessionStorage.setItem("zela-ocorrencia-nova", JSON.stringify(nova));
    } catch (erro) {
      /* sem sessionStorage, a confirmação mostra o protocolo por omissão */
    }

    var $botao = $form.find('button[type="submit"]');
    var $dialogoReportar = $form.closest("#dialogo-reportar");

    if ($dialogoReportar.length) {
      $form.prop("hidden", true);
      var $sucesso = $dialogoReportar.find("[data-reportar-sucesso]");
      $sucesso.find("[data-reportar-protocolo]").text(nova.id);
      $sucesso.prop("hidden", false);
      toast("Ocorrência registada com o protocolo " + nova.id + ".");
      return;
    }

    var textoOriginal = $.trim($botao.text()) || "Enviar ocorrência";
    $botao.prop("disabled", true).text("A enviar…");
    window.setTimeout(function () {
      $botao.prop("disabled", false).text(textoOriginal);
      window.location.hash = "#/confirmacao";
    }, 500);
  });

  $(document).on("change", "[data-form-reportar] input[type='file']", function () {
    var ficheiro = this.files && this.files[0];
    var $preview = $(this).closest("form").find("[data-foto-preview]");
    if (!ficheiro || !$preview.length) return;
    var url = window.URL.createObjectURL(ficheiro);
    $preview.empty().append($("<img>").attr("src", url).attr("alt", "Pré-visualização da fotografia"));
    $preview.prop("hidden", false);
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

  $(document).on("click", "[data-terminar-sessao]", function () {
    if (window.ZelaAPI && window.ZelaAPI.sessaoActiva()) {
      window.ZelaAPI.logout();
    } else {
      limparSessao();
    }
  });

  $(document).on("submit", "[data-form-recuperar]", function (evento) {
    evento.preventDefault();
    $(this).find("[data-recuperar-ok]").prop("hidden", false);
    toast("Ligação de recuperação enviada. Verifique o email.");
  });

  /* Actualização de estado na entidade */
  $(document).on("submit", "[data-form-estado]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var novo = $form.find("[data-select-estado]").val();
    var e = ZELA.estados[novo] || ZELA.estados.reportada;
    $("[data-campo='estado']").first().html(selo(novo));
    toast("Estado actualizado para " + e.nome + ".");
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
      entidade: $form.find("[name='entidade-derivacao']").val() || "edm"
    };
    if (!dados.nome || !dados.codigo || !dados.area) {
      $form.find("[name='nome-derivacao'], [name='codigo-derivacao'], [name='area-derivacao']").each(function () {
        $(this).closest(".campo").toggleClass("campo--erro", !$.trim($(this).val()));
      });
      toast("Preencha os campos assinalados.", "erro");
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
      toast("Descreva a área de actuação antes de guardar.", "erro");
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
    toast("Ocorrência encaminhada para a entidade responsável.");
    window.location.hash = "#/fila";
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
    if (!texto) return;

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(texto).then(function () {
        toast("Protocolo copiado.");
      }).catch(function () {
        toast("Não foi possível copiar. Selecione o texto.", "erro");
      });
      return;
    }

    var $temporario = $("<textarea>").val(texto).css({ position: "fixed", top: "-1000px" }).appendTo("body");
    $temporario[0].select();
    try {
      document.execCommand("copy");
      toast("Protocolo copiado.");
    } catch (erro) {
      toast("Não foi possível copiar. Selecione o texto.", "erro");
    }
    $temporario.remove();
  });

  /* Arranque: com scripts defer o documento já tem o shell parseado quando
     este ficheiro executa. Arrancar de imediato evita esperar por mapa.js,
     graficos.js e pelo evento DOMContentLoaded. */
  function arrancarAplicacao() {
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
