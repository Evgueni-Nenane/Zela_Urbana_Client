/* Zela Urbana · estado de formulários
   Operação pendente, bloqueio de controlos e diálogo, feedback persistente
   junto da acção e protecção nativa de descarga. As acções de recuperação
   (nova tentativa explícita) são fornecidas pelo módulo consumidor. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var operacoesActivas = [];
  var sequencia = 0;
  var formularios = [];
  var dialogoConfirmacao = null;
  var confirmacaoAtual = null;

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
      if (!temOperacaoActiva() && !temAlteracoes()) return;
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

  function campoDeEntrada(el) {
    if (!el || el.nodeType !== 1) return false;
    var nome = String(el.tagName || "").toUpperCase();
    if (nome === "SELECT" || nome === "TEXTAREA") return !el.disabled;
    if (nome === "INPUT") {
      return !el.disabled && String(el.getAttribute("type") || "").toLowerCase() !== "hidden";
    }
    return Boolean(el.isContentEditable);
  }

  function controloInteractivo(el) {
    if (!el || el.nodeType !== 1) return false;
    var nome = String(el.tagName || "").toUpperCase();
    if (nome === "INPUT" || nome === "SELECT" || nome === "TEXTAREA" || nome === "BUTTON") {
      return true;
    }
    if (nome === "A" && el.hasAttribute && el.hasAttribute("href")) return true;
    return Boolean(el.hasAttribute &&
      (el.hasAttribute("data-mapa-form") || el.hasAttribute("data-mapa-edicao")));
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
    var seletor = "input, select, textarea, button, a[href], [data-mapa-form], [data-mapa-edicao]";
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

  function texto(valor) {
    return valor === null || valor === undefined ? "" : String(valor);
  }

  function instantaneoCampo(el, indice) {
    var nome = el.name || el.id || ("campo-" + indice);
    var tag = String(el.tagName || "").toUpperCase();
    var tipo = String(el.type || "").toLowerCase();
    if (tipo === "file") {
      var ficheiros = [];
      var lista = el.files || [];
      for (var i = 0; i < lista.length; i += 1) {
        var ficheiro = lista[i] || {};
        ficheiros.push([
          texto(ficheiro.name),
          Number(ficheiro.size) || 0,
          texto(ficheiro.type),
          Number(ficheiro.lastModified) || 0
        ]);
      }
      return nome + "=" + JSON.stringify(ficheiros);
    }
    if (tag === "SELECT" && el.multiple) {
      var selecionados = [];
      for (var j = 0; j < el.options.length; j += 1) {
        if (el.options[j].selected) selecionados.push(el.options[j].value);
      }
      return nome + "=" + JSON.stringify(selecionados);
    }
    if (tipo === "checkbox" || tipo === "radio") {
      return nome + "=" + (el.checked ? "1" : "0") + ":" + texto(el.value);
    }
    return nome + "=" + texto(el.value);
  }

  function instantaneoFormulario($form, registo) {
    var partes = [];
    $form.find("input, select, textarea").each(function (indice, el) {
      var tipo = String(el.type || "").toLowerCase();
      if (tipo === "button" || tipo === "submit" || tipo === "reset" || tipo === "image") return;
      partes.push(instantaneoCampo(el, indice));
    });
    if (registo && typeof registo.opcoes.instantaneo === "function") {
      var extra = registo.opcoes.instantaneo($form);
      partes.push("extra=" + (typeof extra === "string" ? extra : JSON.stringify(extra === undefined ? null : extra)));
    }
    return partes.join("\n");
  }

  function registoDoFormulario(form) {
    var alvo = form && form.jquery ? form[0] : form;
    if (!alvo) return null;
    for (var i = 0; i < formularios.length; i += 1) {
      if (formularios[i].form === alvo) return formularios[i];
    }
    return null;
  }

  function registoDentroDe(elemento) {
    if (!elemento || elemento.nodeType !== 1) return null;
    for (var i = 0; i < formularios.length; i += 1) {
      var reg = formularios[i];
      if (reg.form && reg.form.contains && reg.form.contains(elemento)) return reg;
    }
    return null;
  }

  function registoVisivel(reg) {
    if (!reg || !reg.form || !reg.form.isConnected) return false;
    if (reg.form.hidden) return false;
    var dialogo = reg.form.closest ? reg.form.closest("dialog") : null;
    if (dialogo && !dialogo.open) return false;
    return true;
  }

  function estaAlterado(form) {
    var reg = registoDoFormulario(form);
    if (!reg || !registoVisivel(reg)) return false;
    return instantaneoFormulario(reg.$form, reg) !== reg.base;
  }

  function temAlteracoes() {
    for (var i = 0; i < formularios.length; i += 1) {
      if (estaAlterado(formularios[i].form)) return true;
    }
    return false;
  }

  function formularioAlteradoEm(dialogo) {
    var alvo = dialogo && dialogo.jquery ? dialogo[0] : dialogo;
    if (!alvo || !alvo.contains) return null;
    for (var i = 0; i < formularios.length; i += 1) {
      var reg = formularios[i];
      if (alvo.contains(reg.form) && estaAlterado(reg.form)) return reg;
    }
    return null;
  }

  function prepararDialogoProtegido(dialogo) {
    if (!dialogo || dialogo.__zelaGuardaPreparada) return;
    dialogo.__zelaGuardaPreparada = true;
    dialogo.setAttribute("closedby", "none");
    dialogo.setAttribute("data-guarda-alteracoes", "");
    dialogo.addEventListener("cancel", function (evento) {
      evento.preventDefault();
      if (!dialogoBloqueado(dialogo)) fecharDialogo(dialogo);
    });
    dialogo.addEventListener("keydown", function (evento) {
      if (evento.key !== "Escape" && evento.key !== "Esc") return;
      evento.preventDefault();
      evento.stopPropagation();
      if (!dialogoBloqueado(dialogo)) fecharDialogo(dialogo);
    });
  }

  function proteger(form, opcoes) {
    var $form = normalizarSelecao(form);
    if (!$form.length) return null;
    opcoes = opcoes || {};
    var reg = registoDoFormulario($form);
    if (!reg) {
      reg = {
        form: $form[0],
        $form: $form,
        opcoes: {},
        base: "",
        ultimoFoco: null
      };
      formularios.push(reg);
    }
    reg.opcoes = $.extend({}, reg.opcoes, opcoes);
    var dialogo = reg.form.closest ? reg.form.closest("dialog") : null;
    if (dialogo) prepararDialogoProtegido(dialogo);
    reg.base = instantaneoFormulario($form, reg);
    return reg;
  }

  function marcarLimpo(form) {
    var reg = registoDoFormulario(form);
    if (!reg) return false;
    reg.base = instantaneoFormulario(reg.$form, reg);
    return true;
  }

  function descartar(form) {
    var reg = registoDoFormulario(form);
    if (!reg) return;
    var $form = reg.$form;
    try {
      if (reg.form && typeof reg.form.reset === "function") reg.form.reset();
    } catch (erro) {
      /* formulário sem reset nativo */
    }
    $form.find(".campo--erro").removeClass("campo--erro");
    $form.find("[data-erro-ocorrencia]").prop("hidden", true).text("");
    limparFeedback($form.find("[data-operacao-feedback]").first());
    if (typeof reg.opcoes.limpar === "function") reg.opcoes.limpar($form);
    reg.base = instantaneoFormulario($form, reg);
  }

  function descartarTudo() {
    $.each(formularios.slice(), function (_, reg) {
      if (estaAlterado(reg.form)) descartar(reg.$form);
    });
    $("dialog[data-guarda-alteracoes]").each(function () {
      if (this.open) {
        try { this.close(); } catch (erro) { this.removeAttribute("open"); }
      }
    });
  }

  function focoFormularioAlterado() {
    for (var i = 0; i < formularios.length; i += 1) {
      var reg = formularios[i];
      if (!estaAlterado(reg.form)) continue;
      if (reg.ultimoFoco && reg.ultimoFoco.isConnected) return reg.ultimoFoco;
      var primeiro = reg.$form.find("input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled])").first()[0];
      return primeiro || reg.form;
    }
    return window.document.activeElement || null;
  }

  function garantirDialogoConfirmacao() {
    if (dialogoConfirmacao && dialogoConfirmacao.isConnected) return dialogoConfirmacao;
    var d = window.document.createElement("dialog");
    d.className = "dialogo dialogo--confirmacao";
    d.id = "dialogo-confirmar-alteracoes";
    d.setAttribute("aria-labelledby", "titulo-confirmar-alteracoes");
    d.setAttribute("aria-describedby", "texto-confirmar-alteracoes");
    d.setAttribute("closedby", "none");
    d.innerHTML =
      '<div class="dialogo__conteudo">' +
        '<div class="dialogo__topo">' +
          '<div>' +
            '<span class="rotulo">Alterações não guardadas</span>' +
            '<h2 id="titulo-confirmar-alteracoes">Quer continuar a edição?</h2>' +
          '</div>' +
        '</div>' +
        '<p id="texto-confirmar-alteracoes" class="confirmacao-alteracoes__texto"></p>' +
        '<div class="acoes confirmacao-alteracoes__acoes">' +
          '<button class="btn" type="button" data-confirmar-continuar>Continuar a edição</button>' +
          '<button class="btn btn--secundario" type="button" data-confirmar-descartar>Descartar alterações</button>' +
        '</div>' +
      '</div>';
    window.document.body.appendChild(d);
    d.addEventListener("cancel", function (evento) {
      evento.preventDefault();
      resolverConfirmacao(false);
    });
    d.addEventListener("keydown", function (evento) {
      if (evento.key !== "Escape" && evento.key !== "Esc") return;
      evento.preventDefault();
      evento.stopPropagation();
      resolverConfirmacao(false);
    });
    d.addEventListener("click", function (evento) {
      if (evento.target === d) {
        evento.preventDefault();
        resolverConfirmacao(false);
      }
    });
    var $d = $(d);
    $d.find("[data-confirmar-continuar]").on("click", function (evento) {
      evento.preventDefault();
      resolverConfirmacao(false);
    });
    $d.find("[data-confirmar-descartar]").on("click", function (evento) {
      evento.preventDefault();
      resolverConfirmacao(true);
    });
    d.addEventListener("close", function () {
      if (confirmacaoAtual) {
        var pendente = confirmacaoAtual;
        confirmacaoAtual = null;
        if (typeof pendente.aoContinuar === "function") pendente.aoContinuar();
      }
    });
    dialogoConfirmacao = d;
    return d;
  }

  function confirmacaoAberta() {
    return Boolean(confirmacaoAtual || (dialogoConfirmacao && dialogoConfirmacao.open));
  }

  function abrirConfirmacao(opcoes) {
    opcoes = opcoes || {};
    if (confirmacaoAtual) return false;
    var d = garantirDialogoConfirmacao();
    var mensagem = d.querySelector("#texto-confirmar-alteracoes");
    if (mensagem) {
      mensagem.textContent = opcoes.mensagem ||
        "Tem alterações não guardadas. Se sair agora, os dados introduzidos serão perdidos.";
    }
    confirmacaoAtual = {
      aoContinuar: opcoes.aoContinuar,
      aoDescartar: opcoes.aoDescartar,
      focoRetorno: opcoes.focoRetorno || null,
      origem: opcoes.origem || ""
    };
    if (typeof d.showModal === "function") {
      if (!d.open) d.showModal();
    } else {
      d.setAttribute("open", "");
    }
    var continuar = d.querySelector("[data-confirmar-continuar]");
    if (continuar) focarElemento($(continuar));
    return true;
  }

  function resolverConfirmacao(descartar) {
    var atual = confirmacaoAtual;
    if (!atual) return;
    confirmacaoAtual = null;
    var d = dialogoConfirmacao;
    if (d && d.open) {
      try { d.close(); } catch (erro) { d.removeAttribute("open"); }
    } else if (d) {
      d.removeAttribute("open");
    }
    if (!descartar) {
      var foco = atual.focoRetorno;
      if (foco && foco.isConnected && !foco.disabled) {
        focarElemento($(foco));
      }
      if (typeof atual.aoContinuar === "function") atual.aoContinuar();
      return;
    }
    if (typeof atual.aoDescartar === "function") atual.aoDescartar();
  }

  function cancelarConfirmacao() {
    resolverConfirmacao(false);
  }

  function fecharDialogo(dialogo, opcoes) {
    opcoes = opcoes || {};
    var alvo = dialogo && dialogo.jquery ? dialogo[0] : dialogo;
    if (!alvo) return false;
    if (dialogoBloqueado(alvo)) return false;
    var reg = formularioAlteradoEm(alvo);
    if (!reg) {
      if (alvo.open) alvo.close();
      return true;
    }
    if (confirmacaoAtual) return false;
    var foco = reg.ultimoFoco && reg.ultimoFoco.isConnected ? reg.ultimoFoco : null;
    if (!foco) {
      var $primeiro = reg.$form.find(
        "input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled])"
      ).first();
      foco = $primeiro.length ? $primeiro[0] : null;
    }
    if (!foco && window.document.activeElement && alvo.contains(window.document.activeElement)) {
      foco = window.document.activeElement;
    }
    abrirConfirmacao({
      mensagem: opcoes.mensagem ||
        "Tem alterações não guardadas neste formulário. Se fechar agora, os dados introduzidos serão perdidos.",
      focoRetorno: foco,
      origem: "dialogo",
      aoDescartar: function () {
        descartar(reg.$form);
        if (alvo.open) alvo.close();
      }
    });
    return false;
  }

  function confirmarSaida(opcoes) {
    opcoes = opcoes || {};
    if (!temAlteracoes()) {
      if (typeof opcoes.aoDescartar === "function") opcoes.aoDescartar();
      return false;
    }
    if (confirmacaoAtual) return true;
    abrirConfirmacao({
      mensagem: opcoes.mensagem ||
        "Tem alterações não guardadas. Se sair agora, os dados introduzidos serão perdidos.",
      focoRetorno: opcoes.focoRetorno || focoFormularioAlterado(),
      origem: opcoes.origem || "navegacao",
      aoContinuar: opcoes.aoContinuar,
      aoDescartar: function () {
        descartarTudo();
        if (typeof opcoes.aoDescartar === "function") opcoes.aoDescartar();
      }
    });
    return true;
  }

  function interceptarNavegacaoLinks(evento) {
    if (evento.defaultPrevented) return;
    if (evento.button && evento.button !== 0) return;
    if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    var alvo = evento.target && typeof evento.target.closest === "function" ?
      evento.target.closest("a[href]") : null;
    if (!alvo) return;
    if (alvo.hasAttribute("data-abrir") || alvo.hasAttribute("data-terminar-sessao")) return;
    if (alvo.closest("[data-operacao-bloqueado]")) return;
    var href = alvo.getAttribute("href");
    if (!href) return;
    var destino = null;
    if (href.indexOf("#") === 0) {
      destino = href;
    } else {
      try {
        var url = new window.URL(href, window.location.href);
        if (url.origin === window.location.origin &&
            url.pathname === window.location.pathname &&
            url.search === window.location.search) {
          destino = url.hash;
        }
      } catch (erro) {
        destino = null;
      }
    }
    if (!destino || destino === "#" || destino === window.location.hash) return;
    if (!temAlteracoes()) return;
    evento.preventDefault();
    if (confirmacaoAtual) return;
    confirmarSaida({
      mensagem: "Tem alterações não guardadas. Se sair desta página, os dados introduzidos serão perdidos.",
      origem: "navegacao",
      aoDescartar: function () {
        window.location.hash = destino;
      }
    });
  }

  if (window.document && typeof window.document.addEventListener === "function") {
    window.document.addEventListener("click", interceptarNavegacaoLinks, true);
    window.document.addEventListener("focusin", function (evento) {
      var reg = registoDentroDe(evento.target);
      if (reg && campoDeEntrada(evento.target)) reg.ultimoFoco = evento.target;
    });
  }

  ZELA.formularios = {
    iniciar: iniciar,
    estaOcupado: estaOcupado,
    dialogoBloqueado: dialogoBloqueado,
    feedback: escreverFeedback,
    limparFeedback: limparFeedback,
    focar: focarElemento,
    proteger: proteger,
    marcarLimpo: marcarLimpo,
    estaAlterado: estaAlterado,
    temAlteracoes: temAlteracoes,
    descartar: descartar,
    descartarTudo: descartarTudo,
    fecharDialogo: fecharDialogo,
    confirmarSaida: confirmarSaida,
    cancelarConfirmacao: cancelarConfirmacao,
    confirmacaoAberta: confirmacaoAberta
  };
})(window, jQuery);
