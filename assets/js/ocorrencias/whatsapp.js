/* Zela Urbana · partilha por WhatsApp
   Gera o link wa.me com os dados da ocorrência e o contacto institucional da
   derivação activa. A confirmação de envio é manual e não é persistida. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  function limparTelefone(contacto) {
    var digitos = String(contacto || "").replace(/\D/g, "");
    if (!digitos) return "";
    if (digitos.indexOf("00") === 0) digitos = digitos.slice(2);
    if (digitos.length === 9 && /^[289]/.test(digitos)) digitos = "258" + digitos;
    return digitos.length >= 7 ? digitos : "";
  }

  function linkOcorrencia(id) {
    var base = (ZELA.base || "./");
    var url;
    try {
      url = new window.URL(base + "index.html", window.location.href).href;
    } catch (erro) {
      url = window.location.href.split("#")[0];
    }
    return url + "#/ocorrencia?id=" + encodeURIComponent(id || "");
  }

  function localizacaoAdministrativa(o) {
    var partes = [];
    $.each([o.province, o.district, o.administrativePost, o.neighborhood || o.bairro], function (_, parte) {
      parte = $.trim(parte || "");
      if (parte && partes.indexOf(parte) === -1) partes.push(parte);
    });
    return partes.join(", ");
  }

  function construirMensagem(o) {
    var linhas = [
      "Ocorrência Zela Urbana · " + (o.id || "—"),
      "Categoria: " + (o.categoriaNome || o.categoria || "—")
    ];
    if (o.titulo) linhas.push("Título: " + o.titulo);
    if (o.descricao) linhas.push("Descrição: " + o.descricao);
    var local = localizacaoAdministrativa(o);
    if (local) linhas.push("Localização administrativa: " + local);
    if (o.rua) linhas.push("Rua: " + o.rua);
    var lat = Number(o.lat);
    var lng = Number(o.lng);
    if (isFinite(lat) && isFinite(lng)) {
      linhas.push("Mapa: https://www.google.com/maps?q=" + lat + "," + lng);
    }
    linhas.push("Ocorrência: " + linkOcorrencia(o.id));
    return linhas.join("\n");
  }

  function linkWhatsApp(contacto, o) {
    var telefone = limparTelefone(contacto);
    if (!telefone) return "";
    return "https://wa.me/" + telefone + "?text=" + encodeURIComponent(construirMensagem(o));
  }

  function prepararWhatsApp(o) {
    var $cartao = $("#app [data-whatsapp-partilha]");
    if (!$cartao.length) return;

    var contacto = o && o.derivacaoContacto ? $.trim(o.derivacaoContacto) : "";
    var activa = !o || o.derivacaoActiva !== false;
    var url = o && contacto && activa ? linkWhatsApp(contacto, o) : "";

    $cartao.find("[data-whatsapp-confirmacao]").prop("hidden", true);
    $cartao.find("[data-whatsapp-estado]").prop("hidden", true).text("");
    $cartao.find("[data-confirmar-whatsapp]").prop("disabled", false).text("Confirmo que enviei a mensagem");

    if (!o || !contacto || !activa) {
      $cartao.prop("hidden", true);
      return;
    }

    $cartao.prop("hidden", false);
    $cartao.find("[data-whatsapp-destino]").text(
      (o.derivacao ? "Derivação " + o.derivacao : "Derivação activa") + " · " + contacto
    );

    var $link = $cartao.find("[data-whatsapp-link]");
    var $invalido = $cartao.find("[data-whatsapp-invalido]");
    if (!url) {
      $link.prop("hidden", true).removeAttr("href");
      $invalido.prop("hidden", false)
        .text("O contacto da derivação não contém um número de telefone válido para WhatsApp.");
      return;
    }

    $invalido.prop("hidden", true).text("");
    $link.prop("hidden", false).attr("href", url);
  }

  $(document).on("click", "[data-whatsapp-link]", function () {
    var $cartao = $(this).closest("[data-whatsapp-partilha]");
    if ($cartao.length) {
      $cartao.find("[data-whatsapp-confirmacao]").prop("hidden", false);
    }
  });

  $(document).on("click", "[data-confirmar-whatsapp]", function () {
    var $cartao = $(this).closest("[data-whatsapp-partilha]");
    var $botao = $(this);
    $botao.prop("disabled", true);
    $cartao.find("[data-whatsapp-confirmacao]").prop("hidden", true);
    $cartao.find("[data-whatsapp-estado]")
      .prop("hidden", false)
      .text("Partilha confirmada manualmente. Nenhum registo é guardado no sistema.");
  });

  ZELA.whatsapp = {
    preparar: prepararWhatsApp,
    limparTelefone: limparTelefone,
    construirMensagem: construirMensagem,
    link: linkWhatsApp
  };
})(window, jQuery);
