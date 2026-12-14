/* Zela Urbana · autenticação
   Páginas autónomas de entrada e criação de conta. Não dependem do router da
   aplicação: validam o formulário, guardam a sessão simulada e devolvem o
   utilizador ao destino pedido. */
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

  function guardarSessao() {
    try {
      window.sessionStorage.setItem("zela-sessao", "cidadao");
    } catch (erro) {
      /* sem sessionStorage, a sessão vale apenas para esta navegação */
    }
  }

  $(function () {
    var destino = parametros().destino || "";
    $("[data-aviso-destino]").prop("hidden", destino !== "reportar");

    $("[data-form-login], [data-form-criar]").on("submit", function (evento) {
      evento.preventDefault();
      var $form = $(this);
      var valido = true;
      mostrarErro("");

      $form.find("[required]").each(function () {
        var $campo = $(this);
        var preenchido = $campo.is(":checkbox, :radio") ?
          $campo.prop("checked") : Boolean($.trim($campo.val()));
        $campo.closest(".campo").toggleClass("campo--erro", !preenchido);
        if (!preenchido) valido = false;
      });

      if (!valido) {
        mostrarErro("Preencha os campos assinalados.");
        return;
      }

      if ($form.is("[data-form-criar]")) {
        var palavra = $form.find("[name='palavra-passe']").val();
        var repetir = $form.find("[name='repetir']").val();
        if (palavra.length < 8) {
          $form.find("[name='palavra-passe']").closest(".campo").addClass("campo--erro");
          mostrarErro("A palavra-passe precisa de pelo menos 8 caracteres.");
          return;
        }
        if (palavra !== repetir) {
          $form.find("[name='repetir']").closest(".campo").addClass("campo--erro");
          mostrarErro("As palavras-passe não coincidem.");
          return;
        }
      }

      guardarSessao();
      var $botao = $form.find("button[type='submit']");
      $botao.prop("disabled", true).text("A entrar…");

      window.setTimeout(function () {
        if (destino === "reportar") {
          window.location.href = "index.html#/reportar";
        } else {
          window.location.href = "cidadao/index.html#/inicio";
        }
      }, 350);
    });

    $(".campo input").on("input change", function () {
      $(this).closest(".campo").removeClass("campo--erro");
      mostrarErro("");
    });
  });
})(jQuery);
