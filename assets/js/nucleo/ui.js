/* Zela Urbana · interface comum
   Selos de estado, avisos temporários, acções genéricas de interface e cópia
   de protocolo. Não conhece páginas nem domínios específicos. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var util = ZELA.util;

  function selo(estado) {
    var e = ZELA.estados[estado] || ZELA.estados.reportada;
    return '<span class="selo selo--' + e.classe + '">' +
      '<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + "fa-" + e.icone + '"></use></svg>' +
      e.nome + "</span>";
  }

  function toast(mensagem, tipo) {
    var classe = tipo === "erro" ? " toast--erro" : "";
    var icone = tipo === "erro" ? "triangle-exclamation" : "circle-check";
    var $toast = $('<div class="toast' + classe + '" role="status"></div>');
    $toast.append('<svg class="icone" aria-hidden="true"><use href="' + util.sprite() + "fa-" + icone + '"></use></svg>');
    $toast.append($("<span>").text(mensagem));
    $("#toasts").append($toast);
    window.setTimeout(function () {
      $toast.fadeOut(220, function () { $toast.remove(); });
    }, 3600);
  }

  function adicionarAcaoEstado($acoes, acao) {
    if (!acao || !acao.rotulo) return;
    var $elemento = acao.href ? $("<a>") : $("<button>").attr("type", "button");
    if (acao.href) $elemento.attr("href", acao.href);
    $elemento.addClass(acao.classe || "btn btn--secundario").text(acao.rotulo);
    $.each(acao.atributos || {}, function (nome, valor) {
      $elemento.attr(nome, valor);
    });
    $acoes.append($elemento);
  }

  function criarEstado(opcoes) {
    opcoes = opcoes || {};
    var tipo = opcoes.tipo || "vazio";
    var icone = opcoes.icone || (tipo === "erro" ? "triangle-exclamation" :
      (tipo === "carregando" ? "clock" : "circle-info"));
    var $estado = $("<div>")
      .addClass("estado-leitura estado-leitura--" + tipo)
      .attr({
        "data-estado-leitura": tipo,
        role: tipo === "erro" ? "alert" : "status"
      });
    if (tipo === "carregando") $estado.attr("aria-busy", "true");
    if (opcoes.compacto) $estado.addClass("estado-leitura--compacto");
    else $estado.addClass("vazio");

    if (tipo === "carregando") {
      $estado.append('<span class="estado-leitura__spinner" aria-hidden="true"></span>');
    } else {
      $estado.append('<svg class="icone" aria-hidden="true"><use href="' +
        util.sprite() + "fa-" + icone + '"></use></svg>');
    }
    if (opcoes.titulo) $estado.append($("<h2>").text(opcoes.titulo));
    if (opcoes.texto) $estado.append($("<p>").text(opcoes.texto));

    var acoes = [];
    if (opcoes.recarregar) {
      acoes.push({ rotulo: "Tentar novamente", atributos: { "data-recarregar": "" } });
    }
    if (opcoes.acao) acoes.push(opcoes.acao);
    if (opcoes.acoes) acoes = acoes.concat(opcoes.acoes);
    if (acoes.length) {
      var $acoes = $("<div>").addClass("estado-leitura__acoes");
      $.each(acoes, function (_, acao) { adicionarAcaoEstado($acoes, acao); });
      $estado.append($acoes);
    }
    return $estado;
  }

  ZELA.ui = {
    selo: selo,
    toast: toast,
    criarEstado: criarEstado
  };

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
})(window, jQuery);
