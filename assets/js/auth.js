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

  function destinoAposLogin(utilizador) {
    var destino = parametros().destino || "";
    if (destino === "reportar") {
      return "index.html#/reportar";
    }
    var perfil = String((utilizador && utilizador.role) || "").toUpperCase();
    if (perfil === "ADMIN") {
      return "admin/index.html#/painel";
    }
    if (perfil === "OFFICER") {
      return "entidade/index.html#/painel";
    }
    return "cidadao/index.html#/inicio";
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
        mostrarErro("Preencha os campos assinalados.");
        return;
      }

      $botao.prop("disabled", true);
      $botao.find("span").text("A entrar…");

      window.ZelaAPI.login(email, palavra)
        .done(function (resposta) {
          window.location.href = destinoAposLogin(resposta.user);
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
        mostrarErro("Preencha os campos assinalados, incluindo a aceitação das condições.");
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
        mensagem = "Indique um email válido.";
      }

      if (!dados.contact || dados.contact.length > 10) {
        $form.find("[name='contact']").closest(".campo").addClass("campo--erro");
        valido = false;
        if (!mensagem) mensagem = "Indique um contacto com até 10 caracteres.";
      }

      if (dados.password.length < 8 || dados.password.length > 72) {
        $form.find("[name='password']").closest(".campo").addClass("campo--erro");
        valido = false;
        if (!mensagem) mensagem = "A palavra-passe deve ter entre 8 e 72 caracteres.";
      }

      if (dados.password !== repetir) {
        $form.find("[name='repeat']").closest(".campo").addClass("campo--erro");
        valido = false;
        if (!mensagem) mensagem = "As palavras-passe não coincidem.";
      }

      if (!valido) {
        mostrarErro(mensagem);
        return;
      }

      $botao.prop("disabled", true);
      $botao.find("span").text("A criar conta…");

      window.ZelaAPI.registar(dados)
        .done(function (resposta) {
          window.location.href = destinoAposLogin(resposta && resposta.user);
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
  });
})(jQuery);
