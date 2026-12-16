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

  $(function () {
    var destino = parametros().destino || "";
    $("[data-aviso-destino]").prop("hidden", destino !== "reportar");

    $("[data-form-login]").on("submit", function (evento) {
      evento.preventDefault();
      var $form = $(this);
      var $botao = $form.find("button[type='submit']");
      var email = $.trim($form.find("[name='identificador']").val());
      var palavra = $form.find("[name='palavra-passe']").val();
      var valido = true;

      mostrarErro("");
      $form.find("[required]").each(function () {
        var $campo = $(this);
        var preenchido = $campo.is(":checkbox, :radio")
          ? $campo.prop("checked")
          : Boolean($.trim($campo.val()));
        $campo.closest(".campo").toggleClass("campo--erro", !preenchido);
        if (!preenchido) valido = false;
      });

      if (!valido) {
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
      mostrarErro("O registo público ainda não está disponível na API. Peça acesso à administração.");
    });

    $(".campo input").on("input change", function () {
      $(this).closest(".campo").removeClass("campo--erro");
      mostrarErro("");
    });
  });
})(jQuery);
