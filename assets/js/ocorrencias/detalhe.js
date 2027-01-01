/* Zela Urbana · detalhe da ocorrência
   Preenchimento da ficha de detalhe, histórico real, estado vazio e acções
   de edição/remoção reservadas a quem pode gerir ocorrências. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var ui = ZELA.ui;
  var dados = ZELA.dadosOcorrencias;

  function podeGerir() {
    return Boolean(ZELA.sessao && ZELA.sessao.temPermissao &&
      ZELA.sessao.temPermissao("MANAGE_OCCURRENCES"));
  }

  function podeActualizarEstado(o) {
    if (podeGerir()) return true;
    if (!ZELA.sessao || !ZELA.sessao.temPermissao) return false;
    var user = ZELA.sessao.utilizador() || {};
    if (!ZELA.sessao.temPermissao("UPDATE_OCCURRENCE_STATUS")) return false;
    if (!user.derivationId || !o || o.derivationId == null) return false;
    return Number(user.derivationId) === Number(o.derivationId);
  }

  function podeReencaminhar(o) {
    return Boolean(ZELA.encaminhamento &&
      typeof ZELA.encaminhamento.podeReencaminhar === "function" &&
      ZELA.encaminhamento.podeReencaminhar(o));
  }

  function valorCampo(o, chave) {
    if (chave === "entidade") return o.entidade || "—";
    if (chave === "derivacao") return o.derivacao || "—";
    if (chave === "derivacaoContacto") return o.derivacaoContacto || "—";
    if (chave === "routing" || chave === "routingIssue") {
      return ZELA.dominio.rotularRouting(o.routingIssue);
    }
    if (chave === "district") return [o.district, o.districtType].filter(Boolean).join(" · ") || "—";
    if (chave === "bairro") return o.bairro || "—";
    if (chave === "actualizacao") return o.actualizacao || "—";
    if (chave === "data") return o.data || "—";
    if (chave === "diasAberto") return o.diasAberto === undefined || o.diasAberto === null ? "—" : o.diasAberto;
    if (chave === "estadoNome") return o.estadoNome || "—";
    var valor = o[chave];
    return valor === undefined || valor === null || valor === "" ? "—" : valor;
  }

  function desenharHistorico($historico, o) {
    if (!$historico.length) return;
    var publico = ZELA.app === "publico";
    var estadoHistorico = publico && dados && typeof dados.estadoHistoricoPublico === "function" ?
      dados.estadoHistoricoPublico(o.id) : null;
    if (publico) {
      if (estadoHistorico && estadoHistorico.situacao === "cancelado") return;
      if (!estadoHistorico || estadoHistorico.situacao === "falha") {
        $historico.empty();
        if (!estadoHistorico) {
          $historico.append(ui.criarEstado({
            tipo: "carregando",
            compacto: true,
            titulo: "A carregar histórico",
            texto: "Aguarde enquanto obtemos o histórico público."
          }));
        } else {
          var erroHistorico = estadoHistorico.erro || {};
          var tituloHistorico = erroHistorico.classificacao === "tempo" ?
            "O pedido demorou demasiado" : "Não foi possível carregar o histórico";
          $historico.append(ui.criarEstado({
            tipo: "erro",
            compacto: true,
            titulo: tituloHistorico,
            texto: erroHistorico.mensagem || "Tente novamente dentro de momentos.",
            recarregar: true
          }).attr("data-classificacao", erroHistorico.classificacao || "http"));
        }
        return;
      }
    }
    var interno = ZELA.app === "entidade" || ZELA.app === "admin";
    if (!o.historicoCarregado) {
      $historico.html('<p class="texto-suave texto-pequeno">A carregar histórico…</p>');
      return;
    }
    if (!o.historico || !o.historico.length) {
      $historico.html('<p class="texto-suave texto-pequeno">Sem alterações de estado registadas.</p>');
      return;
    }
    var html = $.map(o.historico, function (passo, indice) {
      var e = ZELA.estados[passo.estado] || ZELA.estados.reportada;
      var classe = indice === o.historico.length - 1 ? " timeline__item--atual" : "";
      var partes = [];
      if (interno && passo.nota) partes.push("<p>" + $("<div>").text(passo.nota).html() + "</p>");
      var referencia = passo.data + (interno && passo.autor ? " · " + passo.autor : "");
      return '<div class="timeline__item' + classe + '">' +
        "<strong>" + e.nome + "</strong>" +
        partes.join("") +
        '<span class="timeline__data">' + $("<div>").text(referencia).html() + "</span></div>";
    }).join("");
    $historico.html(html);
  }

  function preencherDetalhe(rota, params) {
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;

    var id = (params && params.id) || $detalhe.attr("data-detalhe-id") || "";
    var o = id ? (ZELA.ocorrencias || {})[id] : null;
    if (ZELA.app === "publico" && rota === "ocorrencia" && id) {
      var estadoDetalhe = dados && typeof dados.estadoDetalhePublico === "function" ?
        dados.estadoDetalhePublico(id) : null;
      if (!estadoDetalhe) {
        /* Não mostrar dados antigos enquanto o detalhe público está a carregar. */
        mostrarEstadoDetalhe({
          tipo: "carregando",
          titulo: "A carregar ocorrência",
          texto: "Aguarde enquanto obtemos os dados da ocorrência."
        });
        return;
      }
      if (estadoDetalhe.situacao !== "sucesso") return;
    }
    if (!o) return;
    $detalhe.attr("data-detalhe-id", o.id || id);
    $detalhe.prop("hidden", false);
    $detalhe.find(".distribuicao-ficha, .distribuicao-acoes").prop("hidden", false);
    $("[data-vazio-detalhe]").remove();

    $detalhe.find("[data-campo]").each(function () {
      var $campo = $(this);
      var chave = $campo.data("campo");
      if (chave === "estado") {
        $campo.html(ui.selo(o.estado));
        return;
      }
      if (chave === "categoria") {
        $campo.text((ZELA.categorias[o.categoria] || {}).nome || o.categoriaNome || o.categoria || "—");
        return;
      }
      if (chave === "icone-categoria") {
        $campo.attr("href", util.sprite() + "fa-" + ((ZELA.categorias[o.categoria] || {}).icone || "location-dot"));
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
      if (chave === "link-acompanhar" || chave === "link-actualizar") {
        $campo.attr("href", util.hrefRota("acompanhar", { id: o.id }));
        return;
      }
      if (chave === "link-ficha") {
        $campo.attr("href", util.hrefRota("detalhe", { id: o.id }));
        return;
      }
      $campo.text(valorCampo(o, chave));
    });

    $detalhe.find("[data-localizacao-linha]").each(function () {
      var $linha = $(this);
      var $rotulo = $linha.find("[data-localizacao-rotulo]").first();
      var $valor = $linha.find("[data-localizacao-valor]").first();
      var bairro = $.trim(o.neighborhood || "");
      var posto = $.trim(o.administrativePost || "");
      if (bairro) {
        $rotulo.text("Bairro");
        $valor.text(bairro);
      } else {
        $rotulo.text("Posto administrativo");
        $valor.text(posto || "—");
      }
      $linha.prop("hidden", false);
    });

    desenharHistorico($detalhe.find("[data-historico]"), o);

    var $selectEstado = $detalhe.find("[data-select-estado]");
    if ($selectEstado.length) $selectEstado.val(o.estado);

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
    if ($protocolo.length) $protocolo.text(o.id);

    var $galeria = $detalhe.find("[data-galeria-detalhe]");
    if ($galeria.length) {
      var fotos = $.isArray(o.fotografias) ? o.fotografias : [];
      $galeria.empty();
      if (!fotos.length) {
        $galeria.append($("<p>").addClass("galeria__vazio").text("Sem fotografias enviadas."));
      } else {
        $.each(fotos, function (indice, url) {
          var $fotoGaleria = $("<img>").attr({ alt: "", loading: "lazy" });
          util.carregarImagemAutenticada($fotoGaleria, url);
          var $botao = $("<button>").attr({
            type: "button",
            class: "galeria__item",
            "data-abrir-lightbox": "",
            "data-protocolo": o.id,
            "data-indice": indice,
            "aria-label": "Ampliar fotografia " + (indice + 1) + " de " + fotos.length
          });
          $botao.append($fotoGaleria);
          $botao.append('<span class="galeria__ampliar" aria-hidden="true"><svg class="icone"><use href="' + util.sprite() + 'fa-magnifying-glass"></use></svg></span>');
          $galeria.append($botao);
        });
      }
      var contagem = fotos.length === 1 ? "1 fotografia" : fotos.length + " fotografias";
      $detalhe.find("[data-galeria-contagem]").text(fotos.length ? contagem : "Sem fotografias");
    }

    $detalhe.find("[data-form-resposta]").prop("hidden", true);
    aplicarPermissoesDetalhe($detalhe, o);
    if (ZELA.whatsapp && typeof ZELA.whatsapp.preparar === "function") {
      ZELA.whatsapp.preparar(o);
    }
  }

  function aplicarPermissoesDetalhe($detalhe, o) {
    $detalhe.find("[data-form-estado]").each(function () {
      $(this).prop("hidden", !podeActualizarEstado(o));
    });
    $detalhe.find("[data-link-reencaminhar]").each(function () {
      $(this).prop("hidden", !podeReencaminhar(o));
    });
    $detalhe.find("[data-acoes-reencaminhar]").each(function () {
      $(this).prop("hidden", !podeReencaminhar(o));
    });
    $detalhe.find("[data-acao-exige-permissao]").each(function () {
      var permissao = $(this).attr("data-acao-exige-permissao");
      var permitido = ZELA.sessao && ZELA.sessao.temPermissao &&
        ZELA.sessao.temPermissao(permissao);
      $(this).prop("hidden", !permitido);
    });
    if (!o) return;
    $detalhe.find("[data-form-resposta]").each(function () {
      if (!ZELA.sessao || !ZELA.sessao.temPermissao) {
        $(this).prop("hidden", true);
      }
    });
  }

  function mostrarEstadoDetalhe(opcoes) {
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;
    $("[data-vazio-detalhe]").remove();
    var $estado = ui.criarEstado(opcoes);
    $estado.addClass("detalhe-vazio").attr("data-vazio-detalhe", "");
    $.each(opcoes.atributos || {}, function (nome, valor) {
      $estado.attr(nome, valor);
    });
    $detalhe.prop("hidden", true);
    $detalhe.before($estado);
  }

  function mostrarDetalhePublicoVazio(rota, params) {
    var id = params && params.id;
    if (!id) {
      mostrarEstadoDetalhe({
        tipo: "vazio",
        titulo: "Sem ocorrências públicas",
        texto: "As ocorrências registadas aparecerão aqui e no mapa público.",
        acao: { rotulo: "Voltar ao mapa", href: util.hrefRota("mapa") }
      });
      return;
    }
    var resultado = dados && typeof dados.estadoDetalhePublico === "function" ?
      dados.estadoDetalhePublico(id) : null;
    if (resultado && resultado.situacao === "cancelado") return;
    if (!resultado) {
      mostrarEstadoDetalhe({
        tipo: "carregando",
        titulo: "A carregar ocorrência",
        texto: "Aguarde enquanto obtemos os dados da ocorrência."
      });
      return;
    }
    if (resultado.situacao === "falha") {
      var erro = resultado.erro || {};
      var acoes = [{ rotulo: "Tentar novamente", atributos: { "data-recarregar": "" } }];
      acoes.push({
        rotulo: "Voltar ao mapa",
        href: util.hrefRota("mapa"),
        classe: "btn btn--texto"
      });
      if (erro.classificacao === "nao-encontrado" || erro.status === 404) {
        mostrarEstadoDetalhe({
          tipo: "nao-encontrado",
          titulo: "Ocorrência não encontrada",
          texto: "O protocolo indicado não existe ou não está acessível publicamente.",
          atributos: { "data-classificacao": "nao-encontrado" },
          acoes: [{ rotulo: "Voltar ao mapa", href: util.hrefRota("mapa") }]
        });
        return;
      }
      if (erro.classificacao === "tempo") {
        mostrarEstadoDetalhe({
          tipo: "erro",
          titulo: "O pedido demorou demasiado",
          texto: "Não foi possível carregar a ocorrência a tempo. Tente novamente.",
          atributos: { "data-classificacao": "tempo" },
          acoes: acoes
        });
        return;
      }
      mostrarEstadoDetalhe({
        tipo: "erro",
        titulo: "Não foi possível carregar a ocorrência",
        texto: erro.mensagem || "Ocorreu uma falha ao consultar a ocorrência. Tente novamente.",
        atributos: { "data-classificacao": erro.classificacao || "http" },
        acoes: acoes
      });
      return;
    }
    if (resultado.situacao === "sucesso") {
      var o = (ZELA.ocorrencias || {})[id];
      if (o) return;
      mostrarEstadoDetalhe({
        tipo: "vazio",
        titulo: "Ocorrência sem dados disponíveis",
        texto: "O serviço respondeu sem dados para este protocolo. Tente novamente mais tarde.",
        atributos: { "data-classificacao": "resposta-vazia" },
        acoes: [{ rotulo: "Voltar ao mapa", href: util.hrefRota("mapa") }]
      });
    }
  }

  function mostrarDetalheVazio(rota, params) {
    if (!{ ocorrencia: true, acompanhar: true, detalhe: true, distribuicao: true }[rota]) return;
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;
    if (ZELA.app === "publico" && rota === "ocorrencia") {
      mostrarDetalhePublicoVazio(rota, params);
      return;
    }
    var id = params && params.id;
    var o = id ? (ZELA.ocorrencias || {})[id] : null;
    if (o) return;

    $("[data-vazio-detalhe]").remove();
    var semId = !id;
    var titulo = "Ocorrência não encontrada";
    var texto = "O protocolo indicado não existe ou não está acessível à sua conta.";
    var href = util.hrefRota(ZELA.app === "entidade" ? "fila" : (ZELA.app === "cidadao" ? "inicio" : "mapa"));
    var acao = ZELA.app === "entidade" ? "Voltar à fila" : (ZELA.app === "cidadao" ? "Voltar às minhas ocorrências" : "Voltar ao mapa");

    if (rota === "acompanhar" && semId) {
      titulo = "Ainda não há ocorrências para acompanhar";
      texto = "Registe um problema para consultar aqui o estado e o histórico.";
      acao = "Ver as minhas ocorrências";
    } else if (rota === "distribuicao" && semId) {
      titulo = "Seleccione uma ocorrência";
      texto = "Escolha uma ocorrência pendente na lista para atribuir ou redistribuir.";
      href = "";
      acao = "";
    } else if (rota === "detalhe" && semId) {
      titulo = "Sem ocorrências na fila";
      texto = "Quando existirem ocorrências visíveis para a conta, a ficha da ocorrência aparecerá aqui.";
      acao = "Voltar à fila";
    } else if (rota === "ocorrencia" && semId) {
      titulo = "Sem ocorrências públicas";
      texto = "As ocorrências registadas aparecerão aqui e no mapa público.";
      acao = "Voltar ao mapa";
    }

    var $vazio = $("<div>").addClass("vazio detalhe-vazio").attr("data-vazio-detalhe", "");
    $vazio.append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-circle-info"></use></svg>');
    $vazio.append($("<h2>").text(titulo));
    $vazio.append($("<p>").text(texto));
    if (acao) $vazio.append($("<a>").addClass("btn btn--secundario").attr("href", href).text(acao));

    if (rota === "distribuicao") {
      var $ficha = $detalhe.find(".distribuicao-ficha");
      $detalhe.find(".distribuicao-acoes").prop("hidden", true);
      $ficha.prop("hidden", true);
      $ficha.before($vazio.addClass("distribuicao-vazio"));
      return;
    }

    $detalhe.prop("hidden", true);
    $detalhe.before($vazio);
  }

  function injetarAcoesDetalhe() {
    if (!ZELA.sessao.activa() || !podeGerir()) return;
    if (ZELA.app !== "entidade" && ZELA.app !== "admin") return;
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;
    var id = $detalhe.attr("data-detalhe-id") || "";
    if (!id) return;
    $detalhe.find("[data-editar-ocorrencia], [data-remover-ocorrencia], [data-acoes-ocorrencia]").remove();

    var $editar = $("<button>").attr({
      type: "button",
      class: "btn btn--secundario",
      "data-editar-ocorrencia": id
    }).append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-pen-to-square"></use></svg>')
      .append($("<span>").text("Editar ocorrência"));
    var $remover = $("<button>").attr({
      type: "button",
      class: "btn btn--texto",
      "data-remover-ocorrencia": id
    }).append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-trash"></use></svg>')
      .append($("<span>").text("Remover"));

    var $acoes = $detalhe.find("[data-form-estado] .acoes").first();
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

  function actualizarHistoricoPublico(id, resultado) {
    if (ZELA.app !== "publico" || !id) return;
    if (resultado && resultado.situacao === "cancelado") return;
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length || $detalhe.prop("hidden")) return;
    if (String($detalhe.attr("data-detalhe-id") || "") !== String(id)) return;
    var o = (ZELA.ocorrencias || {})[id];
    if (!o) return;
    desenharHistorico($detalhe.find("[data-historico]"), o);
  }

  $(document).on("zela:historico-publico", function (_, id, resultado) {
    actualizarHistoricoPublico(id, resultado);
  });

  ZELA.detalhe = {
    preencher: preencherDetalhe,
    mostrarVazio: mostrarDetalheVazio,
    injetarAcoes: injetarAcoesDetalhe
  };
})(window, jQuery);
