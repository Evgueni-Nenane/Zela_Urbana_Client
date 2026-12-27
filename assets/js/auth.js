/* Zela Urbana · autenticação
   Páginas autónomas de entrada. A autenticação é feita contra a API e a
   sessão devolvida é guardada pelo cliente comum (assets/js/api.js). */
(function ($) {
  "use strict";

  function parametros() {
    var dados = {};
    var consulta = (window.location.search || "").replace(/^\?/, "");
    if (!consulta) return dados;
    $.each(consulta.split("&"), function (_, par) {
      var partes = par.split("=");
      if (partes[0]) {
        dados[decodeURIComponent(partes[0])] = decodeURIComponent(partes[1] || "");
      }
    });
    return dados;
  }

  function mostrarErro(mensagem) {
    var $erro = $("[data-auth-erro]");
    $erro.text(mensagem).prop("hidden", !mensagem);
  }

  function atualizarLinksDestino(destino) {
    if (destino !== "reportar") return;
    $("a[href='criar-conta.html']").attr("href", "criar-conta.html?destino=reportar");
    $("a[href='entrar.html']").attr("href", "entrar.html?destino=reportar");
  }

  var PERMISSOES_GLOBAIS = [
    "MANAGE_USERS", "MANAGE_CATEGORIES", "MANAGE_ENTITIES",
    "MANAGE_GLOBAL_ROLES", "MANAGE_OCCURRENCES", "DISTRIBUTE_OCCURRENCE",
    "VIEW_ALL_OCCURRENCES"
  ];
  var PERMISSOES_ENTIDADE = [
    "RESPOND_ASSIGNED_OCCURRENCE", "TRIAGE_OCCURRENCE",
    "UPDATE_OCCURRENCE_STATUS", "VIEW_TEAM_OCCURRENCES",
    "VIEW_DERIVATION_OCCURRENCES"
  ];

  function temAlgumaPermissao(permissoes, lista) {
    for (var i = 0; i < lista.length; i += 1) {
      if (permissoes.indexOf(lista[i]) !== -1) return true;
    }
    return false;
  }

  function destinoAposLogin(utilizador) {
    var destino = parametros().destino || "";
    if (destino === "reportar") {
      return "index.html#/reportar";
    }
    var permissoes = (utilizador && utilizador.permissions) || [];
    if (temAlgumaPermissao(permissoes, PERMISSOES_GLOBAIS)) {
      return "admin/index.html#/painel";
    }
    if (temAlgumaPermissao(permissoes, PERMISSOES_ENTIDADE) ||
        (utilizador && (utilizador.responsibleId || utilizador.derivationId || utilizador.teamId))) {
      return "entidade/index.html#/painel";
    }
    return "cidadao/index.html#/inicio";
  }

  function destinoAposMail() {
    return "codigo-recuperar.html";
  }

  function validarObrigatorios($form) {
    var valido = true;
    $form.find("[required]").each(function () {
      var $campo = $(this);
      var preenchido = $campo.is(":checkbox, :radio")
        ? $campo.prop("checked")
        : Boolean($.trim($campo.val()));
      $campo.closest(".campo").toggleClass("campo--erro", !preenchido);
      if (!preenchido) valido = false;
    });
    return valido;
  }

  function emailValido(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function normalizarContacto(valor) {
    return $.trim(valor || "").replace(/\s+/g, "");
  }

  var EMAIL_RECUPERACAO_KEY = "zela-recuperacao-email";
  var CODIGO_RECUPERACAO_KEY = "zela-recuperacao-codigo";

  function guardarEmailRecuperacao(email) {
    try {
      window.sessionStorage.setItem(EMAIL_RECUPERACAO_KEY, email);
    } catch (erro) {
      /* sem sessionStorage o email segue apenas na navegação actual */
    }
  }

  function lerEmailRecuperacao() {
    var email = "";
    try {
      email = window.sessionStorage.getItem(EMAIL_RECUPERACAO_KEY) || "";
    } catch (erro) {
      email = "";
    }
    return $.trim(email || parametros().email || "").toLowerCase();
  }

  function guardarCodigoRecuperacao(codigo) {
    try {
      window.sessionStorage.setItem(CODIGO_RECUPERACAO_KEY, codigo);
    } catch (erro) {
      /* sem sessionStorage não é possível concluir a recuperação */
    }
  }

  function lerCodigoRecuperacao() {
    try {
      return $.trim(window.sessionStorage.getItem(CODIGO_RECUPERACAO_KEY) || "");
    } catch (erro) {
      return "";
    }
  }

  function limparCodigoRecuperacao() {
    try {
      window.sessionStorage.removeItem(CODIGO_RECUPERACAO_KEY);
    } catch (erro) {
      /* nada a remover */
    }
  }

  function limparRecuperacao() {
    try {
      window.sessionStorage.removeItem(EMAIL_RECUPERACAO_KEY);
      window.sessionStorage.removeItem(CODIGO_RECUPERACAO_KEY);
    } catch (erro) {
      /* nada a remover */
    }
  }

  function digitosDoFormulario($form) {
    return $form.find("[data-digito]");
  }

  function codigoDoFormulario($form) {
    return digitosDoFormulario($form).map(function () {
      return $.trim($(this).val());
    }).get().join("");
  }

  function preencherDigitos($inputs, digitos, inicio) {
    for (var i = 0; i < digitos.length && inicio + i < $inputs.length; i += 1) {
      $inputs.eq(inicio + i).val(digitos.charAt(i));
    }
    $inputs.eq(Math.min(inicio + digitos.length, $inputs.length - 1))
      .trigger("focus")
      .trigger("select");
  }

  $(function () {
    var destino = parametros().destino || "";
    $("[data-aviso-destino]").prop("hidden", destino !== "reportar");
    atualizarLinksDestino(destino);

    $("[data-form-login]").on("submit", function (evento) {
      evento.preventDefault();
      var $form = $(this);
      var $botao = $form.find("button[type='submit']");
      var email = $.trim($form.find("[name='identificador']").val());
      var palavra = $form.find("[name='palavra-passe']").val();

      mostrarErro("");

      if (!validarObrigatorios($form)) {
        mostrarErro("Faltam dados obrigatórios. Reveja os campos assinalados.");
        return;
      }

      $botao.prop("disabled", true);
      $botao.find("span").text("A entrar…");

      window.ZelaAPI.login(email, palavra)
        .done(function (resposta) {
          window.location.replace(destinoAposLogin(resposta.user));
        })
        .fail(function (xhr) {
          mostrarErro(window.ZelaAPI.mensagemErro(xhr));
          $botao.prop("disabled", false);
          $botao.find("span").text("Entrar");
        });
    });

    $("[data-form-criar]").on("submit", function (evento) {
      evento.preventDefault();
      var $form = $(this);
      var $botao = $form.find("button[type='submit']");
      mostrarErro("");

      if (!validarObrigatorios($form)) {
        mostrarErro("Reveja os dados e aceite as condições para continuar.");
        return;
      }

      var dados = {
        name: $.trim($form.find("[name='name']").val()),
        lastname: $.trim($form.find("[name='lastname']").val()),
        email: $.trim($form.find("[name='email']").val()).toLowerCase(),
        contact: normalizarContacto($form.find("[name='contact']").val()),
        password: $form.find("[name='password']").val()
      };
      var repetir = $form.find("[name='repeat']").val();
      var valido = true;
      var mensagem = "";

      if (!emailValido(dados.email)) {
        $form.find("[name='email']").closest(".campo").addClass("campo--erro");
        valido = false;
        mensagem = "O email indicado não parece válido.";
      }

      if (!dados.contact || dados.contact.length > 10) {
        $form.find("[name='contact']").closest(".campo").addClass("campo--erro");
        valido = false;
        if (!mensagem) mensagem = "O contacto deve ter até 10 dígitos.";
      }

      if (dados.password.length < 8 || dados.password.length > 72) {
        $form.find("[name='password']").closest(".campo").addClass("campo--erro");
        valido = false;
        if (!mensagem) mensagem = "Use uma palavra-passe entre 8 e 72 caracteres.";
      }

      if (dados.password !== repetir) {
        $form.find("[name='repeat']").closest(".campo").addClass("campo--erro");
        valido = false;
        if (!mensagem) mensagem = "As palavras-passe são diferentes.";
      }

      if (!valido) {
        mostrarErro(mensagem);
        return;
      }

      $botao.prop("disabled", true);
      $botao.find("span").text("A criar conta…");

      window.ZelaAPI.registar(dados)
        .done(function (resposta) {
          window.location.replace(destinoAposLogin(resposta && resposta.user));
        })
        .fail(function (xhr) {
          mostrarErro(window.ZelaAPI.mensagemErro(xhr));
          $botao.prop("disabled", false);
          $botao.find("span").text("Criar conta");
        });
    });

    $(".campo input, .campo select").on("input change", function () {
      $(this).closest(".campo").removeClass("campo--erro");
      mostrarErro("");
    });

    $("[data-form-recuperar]").on("submit", function (evento) {
      evento.preventDefault();
      var $form = $(this);
      var $contacto = $form.find("[name='contacto']");
      var $botao = $form.find("button[type='submit']");
      var email = $.trim($contacto.val()).toLowerCase();
      mostrarErro("");
      if (!email) {
        $contacto.closest(".campo").addClass("campo--erro");
        mostrarErro("Indique o email associado à conta.");
        return;
      }
      if (!emailValido(email)) {
        $contacto.closest(".campo").addClass("campo--erro");
        mostrarErro("O email indicado não parece válido.");
        return;
      }

      $contacto.closest(".campo").removeClass("campo--erro");
      $botao.prop("disabled", true).find("span").text("A enviar…");

      window.ZelaAPI.recuperacao_email(email)
        .done(function (resposta) {
          limparCodigoRecuperacao();
          guardarEmailRecuperacao((resposta && resposta.email) || email);
          window.location.replace(destinoAposMail());
        })
        .fail(function (xhr) {
          mostrarErro(window.ZelaAPI.mensagemErro(xhr));
          $botao.prop("disabled", false).find("span").text("Enviar código");
        });
    });

    var $formCodigo = $("[data-form-codigo]");
    if ($formCodigo.length) {
      var emailRecuperacao = lerEmailRecuperacao();
      $("[data-codigo-email]").text(emailRecuperacao || "o seu email");

      var $inputsCodigo = digitosDoFormulario($formCodigo);
      $formCodigo.find(".codigo").on("input", "[data-digito]", function () {
        var $campo = $(this);
        var $inputs = digitosDoFormulario($campo.closest("form"));
        var indice = $inputs.index($campo);
        var digitos = String($campo.val() || "").replace(/\D/g, "");
        $campo.closest(".codigo").removeClass("codigo--erro");
        mostrarErro("");

        if (digitos.length > 1) {
          $campo.val("");
          preencherDigitos($inputs, digitos, indice);
          return;
        }

        $campo.val(digitos);
        if (digitos && indice < $inputs.length - 1) {
          $inputs.eq(indice + 1).trigger("focus").trigger("select");
        }
      });

      $formCodigo.find(".codigo").on("keydown", "[data-digito]", function (evento) {
        var $campo = $(this);
        var $inputs = digitosDoFormulario($campo.closest("form"));
        var indice = $inputs.index($campo);

        if (evento.key === "Backspace" && !$campo.val() && indice > 0) {
          evento.preventDefault();
          $inputs.eq(indice - 1).val("").trigger("focus");
        } else if (evento.key === "ArrowLeft" && indice > 0) {
          evento.preventDefault();
          $inputs.eq(indice - 1).trigger("focus").trigger("select");
        } else if (evento.key === "ArrowRight" && indice < $inputs.length - 1) {
          evento.preventDefault();
          $inputs.eq(indice + 1).trigger("focus").trigger("select");
        }
      });

      $formCodigo.find(".codigo").on("paste", "[data-digito]", function (evento) {
        var original = evento.originalEvent;
        var texto = original && original.clipboardData
          ? original.clipboardData.getData("text")
          : "";
        var digitos = String(texto || "").replace(/\D/g, "");
        if (!digitos) return;
        evento.preventDefault();

        var $campo = $(this);
        var $inputs = digitosDoFormulario($campo.closest("form"));
        var inicio = digitos.length >= $inputs.length ? 0 : $inputs.index($campo);
        if (inicio === 0) $inputs.val("");
        $campo.closest(".codigo").removeClass("codigo--erro");
        mostrarErro("");
        preencherDigitos($inputs, digitos, inicio);
      });

      $inputsCodigo.filter(function () {
        return !$(this).val();
      }).first().trigger("focus");

      $formCodigo.on("submit", function (evento) {
        evento.preventDefault();
        var $form = $(this);
        var $inputs = digitosDoFormulario($form);
        var $botao = $form.find("button[type='submit']");
        var codigo = codigoDoFormulario($form);
        var email = lerEmailRecuperacao();
        mostrarErro("");

        if (!email) {
          mostrarErro("Não encontrámos o email de recuperação. Volte atrás e indique o email.");
          return;
        }

        if (!/^\d{6}$/.test(codigo)) {
          $form.find(".codigo").addClass("codigo--erro");
          mostrarErro("Introduza os 6 dígitos do código.");
          $inputs.filter(function () {
            return !$(this).val();
          }).first().trigger("focus");
          return;
        }

        $inputs.prop("readonly", true);
        $botao.prop("disabled", true).find("span").text("A verificar…");

        window.ZelaAPI.verificar_codigo(email, codigo)
          .done(function (resposta) {
            if (resposta === false || (resposta && (resposta.valid === false || resposta.ok === false))) {
              $inputs.prop("readonly", false);
              $botao.prop("disabled", false).find("span").text("Verificar código");
              $form.find(".codigo").addClass("codigo--erro");
              mostrarErro("Código inválido ou expirado. Confirme os 6 dígitos e tente novamente.");
              $inputs.eq(0).trigger("focus").trigger("select");
              return;
            }
            guardarCodigoRecuperacao(codigo);
            window.location.replace("nova-palavra-passe.html");
          })
          .fail(function (xhr) {
            $inputs.prop("readonly", false);
            $botao.prop("disabled", false).find("span").text("Verificar código");
            $form.find(".codigo").addClass("codigo--erro");
            var detalhe = xhr && xhr.responseJSON && xhr.responseJSON.msg;
            if (!detalhe && xhr && [400, 401, 404, 409, 422].indexOf(xhr.status) !== -1) {
              detalhe = "Código inválido ou expirado. Confirme os 6 dígitos e tente novamente.";
            }
            mostrarErro(detalhe || window.ZelaAPI.mensagemErro(xhr));
            $inputs.eq(0).trigger("focus").trigger("select");
          });
      });

      $("[data-reenviar-codigo]").on("click", function () {
        var $botao = $(this);
        var $estado = $("[data-reenviar-estado]");
        var email = lerEmailRecuperacao();
        mostrarErro("");
        $estado.prop("hidden", true).text("");
        if (!email) {
          mostrarErro("Não encontrámos o email de recuperação. Volte atrás e indique o email.");
          return;
        }

        $botao.prop("disabled", true);
        window.ZelaAPI.recuperacao_email(email)
          .done(function () {
            $estado.text("Enviámos um novo código para " + email + ".").prop("hidden", false);
          })
          .fail(function (xhr) {
            mostrarErro(window.ZelaAPI.mensagemErro(xhr));
          })
          .always(function () {
            $botao.prop("disabled", false);
          });
      });
    }

    var $formNovaPalavra = $("[data-form-nova-palavra]");
    if ($formNovaPalavra.length) {
      var emailNovaPalavra = lerEmailRecuperacao();
      var codigoNovaPalavra = lerCodigoRecuperacao();
      $("[data-nova-palavra-email]").text(emailNovaPalavra || "a sua conta");

      if (!emailNovaPalavra || !codigoNovaPalavra) {
        mostrarErro("Ligação de recuperação inválida ou expirada. Peça um novo código.");
      }

      $formNovaPalavra.on("submit", function (evento) {
        evento.preventDefault();
        var $form = $(this);
        var $password = $form.find("[name='password']");
        var $repeat = $form.find("[name='repeat']");
        var $botao = $form.find("button[type='submit']");
        var password = $password.val();
        var repeat = $repeat.val();
        var email = lerEmailRecuperacao();
        var codigo = lerCodigoRecuperacao();
        mostrarErro("");
        $password.closest(".campo").removeClass("campo--erro");
        $repeat.closest(".campo").removeClass("campo--erro");

        if (!email || !codigo) {
          mostrarErro("Ligação de recuperação inválida ou expirada. Peça um novo código.");
          return;
        }

        if (password.length < 8 || password.length > 72) {
          $password.closest(".campo").addClass("campo--erro");
          mostrarErro("Use uma palavra-passe entre 8 e 72 caracteres.");
          $password.trigger("focus");
          return;
        }

        if (password !== repeat) {
          $repeat.closest(".campo").addClass("campo--erro");
          mostrarErro("As palavras-passe são diferentes.");
          $repeat.trigger("focus");
          return;
        }

        $password.prop("readonly", true);
        $repeat.prop("readonly", true);
        $botao.prop("disabled", true).find("span").text("A guardar…");

        window.ZelaAPI.redefinir_palavra_passe(email, codigo, password)
          .done(function () {
            limparRecuperacao();
            $form.find("[data-nova-palavra-ok]").prop("hidden", false);
            $password.prop("disabled", true).val("");
            $repeat.prop("disabled", true).val("");
            $botao.find("span").text("Palavra-passe alterada");
          })
          .fail(function (xhr) {
            $password.prop("readonly", false);
            $repeat.prop("readonly", false);
            $botao.prop("disabled", false).find("span").text("Guardar nova palavra-passe");
            var detalhe = xhr && xhr.responseJSON && xhr.responseJSON.msg;
            if (!detalhe && xhr && [400, 401, 403, 404, 409, 422].indexOf(xhr.status) !== -1) {
              detalhe = "Não foi possível alterar a palavra-passe. O código pode ter expirado; peça um novo.";
            }
            mostrarErro(detalhe || window.ZelaAPI.mensagemErro(xhr));
            $password.trigger("focus");
          });
      });
    }
  });
})(jQuery);
