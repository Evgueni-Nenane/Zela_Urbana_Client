/* Zela Urbana · diálogos genéricos
   Abertura/fecho de <dialog>, preenchimento por módulos interessados através
   do evento zela:abrir-dialogo e recarregamento da rota actual. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  function bloqueado(dialogo) {
    return Boolean(ZELA.formularios && typeof ZELA.formularios.dialogoBloqueado === "function" &&
      ZELA.formularios.dialogoBloqueado(dialogo));
  }

  function fechar(dialogo) {
    if (ZELA.formularios && typeof ZELA.formularios.fecharDialogo === "function") {
      return ZELA.formularios.fecharDialogo(dialogo);
    }
    if (dialogo && dialogo.open) dialogo.close();
    return true;
  }

  function garantirRetornoFoco(dialogo) {
    if (!dialogo || dialogo.__zelaRetornoFoco || typeof dialogo.addEventListener !== "function") return;
    dialogo.__zelaRetornoFoco = true;
    dialogo.addEventListener("close", function () {
      var gatilho = dialogo.__zelaGatilho;
      dialogo.__zelaGatilho = null;
      if (!gatilho || !gatilho.isConnected) return;
      if (gatilho.disabled || (gatilho.getAttribute && gatilho.getAttribute("aria-disabled") === "true")) {
        return;
      }
      window.setTimeout(function () {
        if (!gatilho.isConnected) return;
        try {
          gatilho.focus({ preventScroll: true });
        } catch (erro) {
          try { gatilho.focus(); } catch (falha) { /* sem foco programático */ }
        }
      }, 0);
    });
  }

  $(document).on("click", "[data-abrir]", function (evento) {
    evento.preventDefault();
    var $gatilho = $(this);
    var dialogo = document.getElementById($gatilho.data("abrir"));
    if (!dialogo) return;

    garantirRetornoFoco(dialogo);
    dialogo.__zelaGatilho = this;
    $(document).trigger("zela:abrir-dialogo", [dialogo, $gatilho]);
    if (typeof dialogo.showModal === "function") {
      if (!dialogo.open) dialogo.showModal();
    } else {
      dialogo.setAttribute("open", "");
    }
    window.setTimeout(function () {
      $(document).trigger("zela:redimensionar");
      if (dialogo.id === "dialogo-cidadao") {
        $(document).trigger("zela:ficha-cidadao", [{
          nome: $gatilho.data("nome-cidadao") || "",
          bairro: $gatilho.data("bairro-cidadao") || ""
        }]);
      }
    }, 90);
  });

  $(document).on("click", "dialog", function (evento) {
    if (evento.target !== this) return;
    if (bloqueado(this)) return;
    fechar(this);
  });

  $(document).on("click", "[data-fechar]", function (evento) {
    var $dialogo = $(this).closest("dialog");
    if (!$dialogo.length) return;
    var $link = $(this).is("a[href]");
    if (bloqueado($dialogo[0])) {
      if ($link) evento.preventDefault();
      return;
    }
    if (!fechar($dialogo[0])) {
      if ($link) evento.preventDefault();
    }
  });

  $(document).on("click", "[data-recarregar]", function () {
    if (ZELA.router && typeof ZELA.router.recarregar === "function") {
      ZELA.router.recarregar();
      return;
    }
    var alvo = ZELA.util.parametros();
    ZELA.router.carregar(alvo.rota, alvo.params);
  });
})(window, jQuery);
