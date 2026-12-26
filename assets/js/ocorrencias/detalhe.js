/* Zela Urbana · detalhe da ocorrência
   Preenchimento da ficha de detalhe, estado vazio e acções de edição/remoção
   injectadas no detalhe para utilizadores autenticados. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
  var ui = ZELA.ui;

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
      if (chave === "district") {
        $campo.text([o.district, o.districtType].filter(Boolean).join(" · ") || "—");
        return;
      }
      if (o[chave] !== undefined) {
        var valor = o[chave];
        $campo.text(valor === "" || valor === null ? "—" : valor);
      }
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
        var nota = (ZELA.app === "publico" || ZELA.app === "cidadao") ?
          (notasPublicas[passo.estado] || "Estado actualizado.") : passo.nota;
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
    var href = ZELA.app === "entidade" ? "#/fila" : (ZELA.app === "cidadao" ? "#/inicio" : "#/mapa");
    var acao = ZELA.app === "entidade" ? "Voltar à fila" : (ZELA.app === "cidadao" ? "Voltar às minhas ocorrências" : "Voltar ao mapa");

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
    $vazio.append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-circle-info"></use></svg>');
    $vazio.append($("<h2>").text(titulo));
    $vazio.append($("<p>").text(texto));
    $vazio.append($("<a>").addClass("btn btn--secundario").attr("href", href).text(acao));
    $detalhe.before($vazio);
  }

  function injetarAcoesDetalhe() {
    if (!ZELA.sessao.activa() || (ZELA.app !== "entidade" && ZELA.app !== "cidadao")) return;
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

  ZELA.detalhe = {
    preencher: preencherDetalhe,
    mostrarVazio: mostrarDetalheVazio,
    injetarAcoes: injetarAcoesDetalhe
  };
})(window, jQuery);
