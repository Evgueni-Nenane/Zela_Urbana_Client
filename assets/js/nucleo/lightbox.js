/* Zela Urbana · lightbox de fotografias
   Visualizador modal de fotografias das ocorrências, com navegação por
   teclado, miniaturas e carregamento autenticado das imagens. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;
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
                '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-xmark"></use></svg>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="lightbox__palco">' +
            '<button class="lightbox__nav lightbox__nav--anterior" type="button" aria-label="Fotografia anterior" data-lightbox-anterior>' +
              '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-chevron-left"></use></svg>' +
            '</button>' +
            '<figure class="lightbox__figura">' +
              '<img class="lightbox__imagem" alt="" data-lightbox-imagem>' +
              '<figcaption class="lightbox__legenda" data-lightbox-legenda></figcaption>' +
            '</figure>' +
            '<button class="lightbox__nav lightbox__nav--seguinte" type="button" aria-label="Fotografia seguinte" data-lightbox-seguinte>' +
              '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + 'fa-chevron-right"></use></svg>' +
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
    util.carregarImagemAutenticada($imagem, fotos[indice]);

    $lb.find("[data-lightbox-titulo]").text(lightboxEstado.titulo || lightboxEstado.protocolo || "Ocorrência");
    $lb.find("[data-lightbox-contador]").text((indice + 1) + " / " + total);
    $lb.find("[data-lightbox-legenda]").text("Fotografia " + (indice + 1) + " de " + total);

    var multiplas = total > 1;
    $lb.toggleClass("lightbox--unica", !multiplas);
    $lb.find("[data-lightbox-anterior], [data-lightbox-seguinte]").prop("hidden", !multiplas);
    $lb.find("[data-lightbox-contador], [data-lightbox-legenda]").prop("hidden", !multiplas);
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
        util.carregarImagemAutenticada($mini, url);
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
})(window, jQuery);
