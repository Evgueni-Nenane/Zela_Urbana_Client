/* Zela Urbana · detalhe da ocorrência
   Preenchimento da ficha de detalhe, histórico real, estados de leitura e
   acções de edição/remoção reservadas a quem pode gerir ocorrências. */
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

  function externoPorApp() {
    return ZELA.app === "publico" || ZELA.app === "cidadao";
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

  function estadoDetalhePara(id) {
    if (!id || !dados) return null;
    var externo = externoPorApp();
    if (externo && typeof dados.estadoDetalhePublico === "function") {
      return dados.estadoDetalhePublico(id);
    }
    if (typeof dados.estadoDetalhe === "function") {
      return dados.estadoDetalhe(id, externo);
    }
    return null;
  }

  function estadoHistoricoPara(id) {
    if (!id || !dados) return null;
    var externo = externoPorApp();
    if (externo && typeof dados.estadoHistoricoPublico === "function") {
      return dados.estadoHistoricoPublico(id);
    }
    if (typeof dados.estadoHistorico === "function") {
      return dados.estadoHistorico(id, externo);
    }
    return null;
  }

  function acaoVoltarDetalhe() {
    if (ZELA.app === "entidade") {
      return {
        rotulo: "Voltar à fila",
        href: util.hrefRota("fila"),
        classe: "btn btn--texto"
      };
    }
    if (ZELA.app === "cidadao") {
      return {
        rotulo: "Voltar às minhas ocorrências",
        href: util.hrefRota("inicio"),
        classe: "btn btn--texto"
      };
    }
    return {
      rotulo: "Voltar ao mapa",
      href: util.hrefRota("mapa"),
      classe: "btn btn--texto"
    };
  }

  function estadoFalhaDetalhe(resultado, prefixo) {
    var erro = (resultado && resultado.erro) || {};
    var acoes = [{ rotulo: "Tentar novamente", atributos: { "data-recarregar": "" } }];
    acoes.push(acaoVoltarDetalhe());
    if (erro.classificacao === "nao-encontrado" || erro.status === 404) {
      return {
        tipo: "nao-encontrado",
        titulo: "Ocorrência não encontrada",
        texto: "O protocolo indicado não existe ou não está acessível à sua conta pública.",
        atributos: { "data-classificacao": "nao-encontrado" },
        acoes: [acaoVoltarDetalhe()]
      };
    }
    if (erro.classificacao === "tempo") {
      return {
        tipo: "erro",
        titulo: "O pedido demorou demasiado",
        texto: "Não foi possível carregar a ocorrência a tempo. Tente novamente.",
        atributos: { "data-classificacao": "tempo" },
        acoes: acoes
      };
    }
    return {
      tipo: "erro",
      titulo: prefixo || "Não foi possível carregar a ocorrência",
      texto: erro.mensagem || "Ocorreu uma falha ao consultar a ocorrência. Tente novamente.",
      atributos: { "data-classificacao": erro.classificacao || "http" },
      acoes: acoes
    };
  }

  function desenharHistorico($historico, o) {
    if (!$historico.length || !o || !o.id) return;
    var externo = externoPorApp();
    var estadoHistorico = estadoHistoricoPara(o.id);
    if (estadoHistorico && estadoHistorico.situacao === "cancelado") return;
    $historico.empty();
    if (!estadoHistorico) {
      $historico.append(ui.criarEstado({
        tipo: "carregando",
        compacto: true,
        titulo: "A carregar histórico",
        texto: "Aguarde enquanto obtemos o histórico da ocorrência."
      }));
      return;
    }
    if (estadoHistorico.situacao === "falha") {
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
      return;
    }
    if (estadoHistorico.situacao !== "sucesso") return;

    var historico = $.isArray(o.historico) ? o.historico : [];
    if (!historico.length) {
      $historico.append(ui.criarEstado({
        tipo: "vazio",
        compacto: true,
        titulo: "Sem alterações de estado registadas",
        texto: "O histórico aparece quando a ocorrência muda de estado.",
        atributos: { "data-classificacao": "vazio" }
      }));
      return;
    }
    var interno = !externo;
    var html = $.map(historico, function (passo, indice) {
      var e = ZELA.estados[passo.estado] || ZELA.estados.reportada;
      var classe = indice === historico.length - 1 ? " timeline__item--atual" : "";
      var partes = [];
      if (interno && passo.nota) partes.push("<p>" + $("<div>").text(passo.nota).html() + "</p>");
      var referencia = passo.data + (interno && passo.autor ? " · " + passo.autor : "");
      return '<div class="timeline__item' + classe + '">' +
        "<strong>" + e.nome + "</strong>" +
        partes.join("") +
        '<span class="timeline__data">' + $("<div>").text(referencia).html() + "</span></div>";
    }).join("");
    $historico.html(html).attr("data-classificacao", "sucesso");
  }

  function ehDistribuicao($detalhe) {
    return $detalhe.attr("data-pagina-distribuicao") !== undefined ||
      $detalhe.is("[data-pagina-distribuicao]");
  }

  function mostrarEstadoDetalhe(opcoes) {
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;
    $("[data-vazio-detalhe]").remove();
    var $estado = ui.criarEstado(opcoes);
    $estado.attr("data-vazio-detalhe", "");
    $.each(opcoes.atributos || {}, function (nome, valor) {
      $estado.attr(nome, valor);
    });
    if (ehDistribuicao($detalhe)) {
      $estado.addClass("distribuicao-vazio");
      $detalhe.find(".distribuicao-ficha, .distribuicao-acoes").prop("hidden", true);
      var $ficha = $detalhe.find(".distribuicao-ficha").first();
      if ($ficha.length) $ficha.before($estado);
      else $detalhe.prepend($estado);
      return;
    }
    $estado.addClass("detalhe-vazio");
    $detalhe.prop("hidden", true);
    $detalhe.before($estado);
  }

  function mostrarCarregamentoDetalhe(titulo, texto) {
    mostrarEstadoDetalhe({
      tipo: "carregando",
      titulo: titulo || "A carregar ocorrência",
      texto: texto || "Aguarde enquanto obtemos os dados da ocorrência."
    });
  }

  function preencherDetalhe(rota, params) {
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length) return;

    var id = (params && params.id) || $detalhe.attr("data-detalhe-id") || "";
    if (!id) return;
    var estadoDetalhe = estadoDetalhePara(id);
    if (!estadoDetalhe) {
      mostrarCarregamentoDetalhe();
      return;
    }
    if (estadoDetalhe.situacao === "cancelado") return;
    if (estadoDetalhe.situacao === "falha") {
      mostrarEstadoDetalhe(estadoFalhaDetalhe(estadoDetalhe, "Não foi possível carregar a ocorrência"));
      return;
    }
    if (estadoDetalhe.situacao !== "sucesso") return;

    var o = (ZELA.ocorrencias || {})[id];
    if (!o) {
      mostrarEstadoDetalhe({
        tipo: "vazio",
        titulo: "Ocorrência sem dados disponíveis",
        texto: "O serviço respondeu sem dados para este protocolo. Tente novamente mais tarde.",
        atributos: { "data-classificacao": "resposta-vazia" },
        acoes: [acaoVoltarDetalhe()]
      });
      return;
    }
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
      mostrarCarregamentoDetalhe();
      return;
    }
    if (resultado.situacao === "falha") {
      mostrarEstadoDetalhe(estadoFalhaDetalhe(resultado, "Não foi possível carregar a ocorrência"));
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
    if (id) return;

    var resultadoLista = dados && typeof dados.estadoLista === "function" ?
      dados.estadoLista(rota) : null;
    if (resultadoLista && resultadoLista.situacao === "cancelado") return;
    if (!resultadoLista) {
      mostrarCarregamentoDetalhe("A carregar ocorrência", "Aguarde enquanto obtemos as ocorrências.");
      return;
    }
    if (resultadoLista.situacao === "falha") {
      mostrarEstadoDetalhe(estadoFalhaDetalhe(resultadoLista, "Não foi possível carregar as ocorrências"));
      return;
    }

    var escopoVazio = Boolean(dados && typeof dados.vazioPorEscopo === "function" &&
      dados.vazioPorEscopo());
    var titulo = "Ocorrência não encontrada";
    var texto = "O protocolo indicado não existe ou não está acessível à sua conta.";
    var href = util.hrefRota(ZELA.app === "entidade" ? "fila" : (ZELA.app === "cidadao" ? "inicio" : "mapa"));
    var acao = ZELA.app === "entidade" ? "Voltar à fila" : (ZELA.app === "cidadao" ? "Voltar às minhas ocorrências" : "Voltar ao mapa");

    if (escopoVazio) {
      titulo = "Sem ocorrências neste âmbito";
      texto = "Não existem ocorrências visíveis para a derivação seleccionada.";
    } else if (rota === "acompanhar" && !id) {
      titulo = "Ainda não há ocorrências para acompanhar";
      texto = "Registe um problema para consultar aqui o estado e o histórico.";
      acao = "Ver as minhas ocorrências";
    } else if (rota === "distribuicao" && !id) {
      titulo = "Seleccione uma ocorrência";
      texto = "Escolha uma ocorrência pendente na lista para atribuir ou redistribuir.";
      href = "";
      acao = "";
    } else if (rota === "detalhe" && !id) {
      titulo = "Sem ocorrências na fila";
      texto = "Quando existirem ocorrências visíveis para a conta, a ficha da ocorrência aparecerá aqui.";
      acao = "Voltar à fila";
    } else if (rota === "ocorrencia" && !id) {
      titulo = "Sem ocorrências públicas";
      texto = "As ocorrências registadas aparecerão aqui e no mapa público.";
      acao = "Voltar ao mapa";
    }

    var acoes = [];
    if (escopoVazio) {
      acoes.push({
        rotulo: "Limpar âmbito",
        classe: "btn btn--secundario",
        atributos: { "data-limpar-escopo": "" }
      });
    }
    if (acao) {
      acoes.push({
        rotulo: acao,
        href: href,
        classe: escopoVazio ? "btn btn--texto" : "btn btn--secundario"
      });
    }
    mostrarEstadoDetalhe({
      tipo: "vazio",
      titulo: titulo,
      texto: texto,
      acoes: acoes
    });
  }

  function injetarAcoesDetalhe() {
    if (!ZELA.sessao.activa() || !podeGerir()) return;
    if (ZELA.app !== "entidade" && ZELA.app !== "admin") return;
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length || $detalhe.prop("hidden")) return;
    if ($("[data-vazio-detalhe]").length) return;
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

  function actualizarHistorico(id, resultado, externo) {
    if (!id) return;
    if (resultado && resultado.situacao === "cancelado") return;
    var actualExterno = externoPorApp();
    if (externo !== undefined && Boolean(externo) !== actualExterno) return;
    var $detalhe = $("#app [data-detalhe]");
    if (!$detalhe.length || $detalhe.prop("hidden")) return;
    if ($("[data-vazio-detalhe]").length) return;
    if (String($detalhe.attr("data-detalhe-id") || "") !== String(id)) return;
    var o = (ZELA.ocorrencias || {})[id];
    if (!o) return;
    desenharHistorico($detalhe.find("[data-historico]"), o);
  }

  $(document).on("zela:historico", function (_, id, resultado, externo) {
    actualizarHistorico(id, resultado, externo);
  });

  $(document).on("zela:historico-publico", function (_, id, resultado) {
    actualizarHistorico(id, resultado, true);
  });

  ZELA.detalhe = {
    preencher: preencherDetalhe,
    mostrarVazio: mostrarDetalheVazio,
    injetarAcoes: injetarAcoesDetalhe
  };
})(window, jQuery);
