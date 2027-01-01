/* Zela Urbana · estado de formulários
   Operação pendente, bloqueio de controlos e diálogo, feedback persistente
   junto da acção e protecção nativa de descarga. As acções de recuperação
   (nova tentativa explícita) são fornecidas pelo módulo consumidor. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var operacoesActivas = [];
  var sequencia = 0;

  function dialogoBloqueado(dialogo) {
    return Boolean(dialogo && dialogo.getAttribute &&
      dialogo.getAttribute("data-operacao-pendente") === "true");
  }

  function garantirCancelBloqueado(dialogo) {
    if (!dialogo || dialogo.__zelaCancelBloqueado || typeof dialogo.addEventListener !== "function") return;
    dialogo.__zelaCancelBloqueado = true;
    dialogo.addEventListener("cancel", function (evento) {
      if (!dialogoBloqueado(dialogo)) return;
      evento.preventDefault();
    });
  }

  function bloquearDialogo(dialogo) {
    if (!dialogo) return;
    garantirCancelBloqueado(dialogo);
    if (!dialogo.hasAttribute("data-operacao-closedby")) {
      dialogo.__zelaClosedby = dialogo.hasAttribute("closedby") ? dialogo.getAttribute("closedby") : null;
      dialogo.setAttribute("data-operacao-closedby", "");
    }
    /* Em navegadores recentes o pedido de fecho nativo (Escape) pode emitir
       cancel não cancelável; closedby="none" impede esse fecho enquanto a
       operação está pendente. O listener de cancel cobre os restantes. */
    dialogo.setAttribute("closedby", "none");
    dialogo.setAttribute("data-operacao-pendente", "true");
    dialogo.setAttribute("aria-busy", "true");
  }

  function libertarDialogo(dialogo) {
    if (!dialogo) return;
    if (dialogo.hasAttribute("data-operacao-closedby")) {
      if (dialogo.__zelaClosedby === null || dialogo.__zelaClosedby === undefined) {
        dialogo.removeAttribute("closedby");
      } else {
        dialogo.setAttribute("closedby", dialogo.__zelaClosedby);
      }
      dialogo.removeAttribute("data-operacao-closedby");
      dialogo.__zelaClosedby = null;
    }
    dialogo.removeAttribute("data-operacao-pendente");
    dialogo.removeAttribute("aria-busy");
  }

  function temOperacaoActiva() {
    for (var i = 0; i < operacoesActivas.length; i += 1) {
      var estado = operacoesActivas[i].estado;
      if (estado === "pendente" || estado === "incerto") return true;
    }
    return false;
  }

  if (window.addEventListener) {
    window.addEventListener("beforeunload", function (evento) {
      if (!temOperacaoActiva()) return;
      evento.preventDefault();
      evento.returnValue = "";
      return "";
    });
  }

  if (window.document && typeof window.document.addEventListener === "function") {
    window.document.addEventListener("click", function (evento) {
      var alvo = evento.target && typeof evento.target.closest === "function" ?
        evento.target.closest("[data-operacao-bloqueado]") : null;
      if (!alvo) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
    }, true);
  }

  function normalizarSelecao(alvo) {
    if (!alvo) return $();
    if (alvo && alvo.jquery) return alvo;
    return $(alvo);
  }

  function focarElemento($alvo) {
    if (!$alvo || !$alvo.length) return;
    var elemento = $alvo[0];
    if (!elemento || typeof elemento.focus !== "function") return;
    try {
      elemento.focus({ preventScroll: true });
    } catch (erro) {
      try { elemento.focus(); } catch (falha) { /* sem foco programático */ }
    }
  }

  function feedbackFormulario($form) {
    var $feedback = $form.find("[data-operacao-feedback]").first();
    if ($feedback.length) return $feedback;
    $feedback = $("<div>").addClass("operacao-feedback").attr({
      "data-operacao-feedback": "",
      hidden: ""
    });
    var $acoes = $form.find(".acoes").first();
    if ($acoes.length) {
      $feedback.insertBefore($acoes);
      return $feedback;
    }
    var $submit = $form.find('button[type="submit"]').first();
    if ($submit.length) {
      $feedback.insertBefore($submit);
      return $feedback;
    }
    $form.append($feedback);
    return $feedback;
  }

  function iconeFeedback(tipo) {
    var nome = tipo === "erro" ? "triangle-exclamation" :
      (tipo === "sucesso" ? "circle-check" :
        (tipo === "incerto" ? "circle-info" : "circle-info"));
    var sprite = ZELA.util && typeof ZELA.util.sprite === "function" ?
      ZELA.util.sprite() : "assets/fa/icones.svg#";
    return '<svg class="icone" aria-hidden="true"><use href="' + sprite + "fa-" + nome + '"></use></svg>';
  }

  function escreverFeedback($alvo, opcoes) {
    $alvo = normalizarSelecao($alvo);
    if (!$alvo.length) return $alvo;
    opcoes = opcoes || {};
    var tipo = opcoes.tipo || "info";
    var alerta = tipo === "erro" || tipo === "incerto";
    $alvo.removeClass("operacao-feedback--info operacao-feedback--carregando " +
      "operacao-feedback--erro operacao-feedback--incerto operacao-feedback--sucesso")
      .addClass("operacao-feedback operacao-feedback--" + tipo)
      .attr({
        "data-tipo": tipo,
        role: alerta ? "alert" : "status",
        "aria-live": alerta ? "assertive" : "polite"
      })
      .prop("hidden", false)
      .removeAttr("hidden")
      .empty();
    if (opcoes.classificacao) {
      $alvo.attr("data-classificacao", opcoes.classificacao);
    } else {
      $alvo.removeAttr("data-classificacao");
    }

    if (tipo === "carregando") {
      $alvo.append('<span class="operacao-feedback__spinner" aria-hidden="true"></span>');
    } else {
      $alvo.append(iconeFeedback(tipo));
    }

    var $corpo = $("<div>").addClass("operacao-feedback__corpo").appendTo($alvo);
    if (opcoes.titulo) $corpo.append($("<strong>").text(opcoes.titulo));
    if (opcoes.mensagem) $corpo.append($("<p>").text(opcoes.mensagem));

    if ($.isArray(opcoes.acoes) && opcoes.acoes.length) {
      var $acoes = $("<div>").addClass("operacao-feedback__acoes").appendTo($corpo);
      $.each(opcoes.acoes, function (_, acao) {
        if (!acao || !acao.rotulo) return;
        var $elemento = acao.href ? $("<a>") : $("<button>").attr("type", "button");
        $elemento.addClass(acao.classe || "btn btn--pequeno btn--secundario")
          .text(acao.rotulo);
        if (acao.href) $elemento.attr("href", acao.href);
        $.each(acao.atributos || {}, function (nome, valor) {
          $elemento.attr(nome, valor);
        });
        if (typeof acao.onClick === "function") {
          $elemento.on("click", function (evento) {
            if (!$elemento.is("button")) evento.preventDefault();
            acao.onClick.call(this, evento);
          });
        }
        $acoes.append($elemento);
      });
    }

    $alvo.attr("tabindex", "-1");
    if (opcoes.focar) focarElemento($alvo);
    return $alvo;
  }

  function limparFeedback($alvo) {
    $alvo = normalizarSelecao($alvo);
    if (!$alvo.length) return $alvo;
    $alvo.empty()
      .removeClass("operacao-feedback--info operacao-feedback--carregando " +
        "operacao-feedback--erro operacao-feedback--incerto operacao-feedback--sucesso")
      .removeAttr("data-tipo data-classificacao role aria-live tabindex")
      .prop("hidden", true)
      .attr("hidden", "");
    return $alvo;
  }

  function controloInteractivo(el) {
    if (!el || el.nodeType !== 1) return false;
    var nome = String(el.tagName || "").toUpperCase();
    if (nome === "INPUT" || nome === "SELECT" || nome === "TEXTAREA" || nome === "BUTTON") {
      return true;
    }
    if (nome === "A" && el.hasAttribute && el.hasAttribute("href")) return true;
    return Boolean(el.hasAttribute && el.hasAttribute("data-mapa-form"));
  }

  function guardarAtributo(el, nome) {
    return el.hasAttribute && el.hasAttribute(nome) ? el.getAttribute(nome) : null;
  }

  function restaurarAtributo(el, nome, valor) {
    if (!el || typeof el.removeAttribute !== "function") return;
    if (valor === null || valor === undefined) {
      el.removeAttribute(nome);
    } else {
      el.setAttribute(nome, valor);
    }
  }

  function bloquearElemento(op, el) {
    if (!controloInteractivo(el)) return;
    for (var i = 0; i < op.controlos.length; i += 1) {
      if (op.controlos[i].el === el) return;
    }
    var registo = {
      el: el,
      disabled: "disabled" in el ? Boolean(el.disabled) : undefined,
      ariaDisabled: guardarAtributo(el, "aria-disabled"),
      tabindex: guardarAtributo(el, "tabindex"),
      bloqueado: guardarAtributo(el, "data-operacao-bloqueado"),
      ariaBusy: guardarAtributo(el, "aria-busy")
    };
    if ("disabled" in el) el.disabled = true;
    el.setAttribute("aria-disabled", "true");
    el.setAttribute("data-operacao-bloqueado", "");
    if (String(el.tagName || "").toUpperCase() === "A") el.setAttribute("tabindex", "-1");
    op.controlos.push(registo);
  }

  function bloquearEscopo(op, $escopo) {
    $escopo = normalizarSelecao($escopo);
    if (!$escopo.length) return;
    var seletor = "input, select, textarea, button, a[href], [data-mapa-form]";
    $escopo.find(seletor).add($escopo.filter(seletor)).each(function () {
      bloquearElemento(op, this);
    });
  }

  function restaurarControlos(op) {
    $.each(op.controlos, function (_, registo) {
      var el = registo.el;
      if (!el) return;
      if (registo.disabled !== undefined) el.disabled = registo.disabled;
      restaurarAtributo(el, "aria-disabled", registo.ariaDisabled);
      restaurarAtributo(el, "tabindex", registo.tabindex);
      restaurarAtributo(el, "data-operacao-bloqueado", registo.bloqueado);
      restaurarAtributo(el, "aria-busy", registo.ariaBusy);
    });
    op.controlos = [];
  }

  function removerOperacaoActiva(op) {
    for (var i = operacoesActivas.length - 1; i >= 0; i -= 1) {
      if (operacoesActivas[i] === op) operacoesActivas.splice(i, 1);
    }
  }

  function restaurarBotao(op) {
    if (!op.botao || !op.botao.length) return;
    op.botao.html(op.botaoHtml);
    restaurarAtributo(op.botao[0], "aria-busy", op.botaoAriaBusy);
  }

  function restaurarInterface(op) {
    restaurarControlos(op);
    op.$form.removeAttr("aria-busy");
    if (op.$form.data("zelaOperacao") === op) op.$form.removeData("zelaOperacao");
    restaurarBotao(op);
    if (op.dialogo) libertarDialogo(op.dialogo);
  }

  /* O resultado incerto já não está a ser carregado: os controlos continuam
     bloqueados, mas o anúncio deixa de estar oculto por aria-busy para que o
     aviso e as acções de recuperação sejam lidos pelas tecnologias de apoio. */
  function prepararInterfaceIncerta(op) {
    op.$form.removeAttr("aria-busy");
    if (op.dialogo) op.dialogo.removeAttribute("aria-busy");
    restaurarBotao(op);
  }

  function iniciar(form, opcoes) {
    var $form = normalizarSelecao(form);
    if (!$form.length) return null;
    if (estaOcupado($form)) return null;
    opcoes = opcoes || {};

    var $escopo = opcoes.escopo ? normalizarSelecao(opcoes.escopo) : $form;
    var dialogo = opcoes.dialogo ?
      (opcoes.dialogo.jquery ? opcoes.dialogo[0] : opcoes.dialogo) :
      (function () {
        var encontrado = $form.closest("dialog");
        return encontrado.length ? encontrado[0] : null;
      })();

    var op = {
      id: ++sequencia,
      estado: "pendente",
      $form: $form,
      dialogo: dialogo,
      $feedback: opcoes.feedback ? normalizarSelecao(opcoes.feedback) : feedbackFormulario($form),
      controlos: [],
      botao: null,
      botaoHtml: "",
      botaoAriaBusy: null
    };

    op.bloquear = function (escopo) {
      if (op.estado === "pendente") bloquearEscopo(op, escopo);
      return op;
    };
    op.definirFeedback = function (alvo) {
      op.$feedback = normalizarSelecao(alvo);
      return op;
    };
    op.mensagem = function (tipo, mensagem, extras) {
      extras = extras || {};
      escreverFeedback(op.$feedback, $.extend({
        tipo: tipo || "carregando",
        mensagem: mensagem
      }, extras));
      return op;
    };
    op.concluir = function (fim) {
      fim = fim || {};
      if (op.estado === "concluida") return op;
      restaurarInterface(op);
      op.estado = "concluida";
      removerOperacaoActiva(op);
      if (fim.limparFeedback !== false) limparFeedback(op.$feedback);
      return op;
    };
    op.falhar = function (dados) {
      dados = dados || {};
      restaurarInterface(op);
      op.estado = "falha";
      removerOperacaoActiva(op);
      escreverFeedback(op.$feedback, {
        tipo: dados.tipo || "erro",
        titulo: dados.titulo || "Não foi possível concluir a operação",
        mensagem: dados.mensagem || "",
        classificacao: dados.classificacao,
        acoes: dados.acoes,
        focar: dados.focar !== false
      });
      return op;
    };
    op.incerto = function (dados) {
      dados = dados || {};
      op.estado = "incerto";
      prepararInterfaceIncerta(op);
      escreverFeedback(op.$feedback, {
        tipo: "incerto",
        titulo: dados.titulo || "Não foi possível confirmar se a operação foi concluída",
        mensagem: dados.mensagem || "",
        classificacao: dados.classificacao,
        acoes: dados.acoes,
        focar: dados.focar !== false
      });
      return op;
    };
    op.retomar = function (dados) {
      dados = dados || {};
      if (op.estado === "concluida") return op;
      restaurarInterface(op);
      op.estado = "concluida";
      removerOperacaoActiva(op);
      if (dados.limparFeedback !== false) limparFeedback(op.$feedback);
      return op;
    };

    $form.attr("aria-busy", "true").data("zelaOperacao", op);
    if (opcoes.rotuloOcupado) {
      var $botao = opcoes.botao === null ? $() :
        (opcoes.botao ? normalizarSelecao(opcoes.botao) : $form.find('button[type="submit"]').first());
      if ($botao.length) {
        op.botao = $botao;
        op.botaoHtml = $botao.html();
        op.botaoAriaBusy = guardarAtributo($botao[0], "aria-busy");
        $botao.text(opcoes.rotuloOcupado).attr("aria-busy", "true");
      }
    }

    bloquearEscopo(op, $escopo);
    if (dialogo) {
      bloquearDialogo(dialogo);
      bloquearEscopo(op, $(dialogo).find(".dialogo__topo [data-fechar]"));
      if ($escopo[0] !== dialogo) {
        /* os controlos do formulário continuam bloqueados mesmo quando o
           escopo indicado é apenas o painel de confirmação */
        if ($escopo[0] !== $form[0]) bloquearEscopo(op, $form);
      }
    }

    operacoesActivas.push(op);
    if (opcoes.mensagem) {
      escreverFeedback(op.$feedback, {
        tipo: "carregando",
        mensagem: opcoes.mensagem
      });
    }
    return op;
  }

  function estaOcupado(form) {
    var $form = normalizarSelecao(form);
    if (!$form.length) return false;
    var op = $form.data("zelaOperacao");
    return Boolean(op && (op.estado === "pendente" || op.estado === "incerto"));
  }

  ZELA.formularios = {
    iniciar: iniciar,
    estaOcupado: estaOcupado,
    dialogoBloqueado: dialogoBloqueado,
    feedback: escreverFeedback,
    limparFeedback: limparFeedback,
    focar: focarElemento
  };
})(window, jQuery);
