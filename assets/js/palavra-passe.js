/* Zela Urbana · mostrar/ocultar palavras-passe
   Adiciona um botão de olho a todos os campos type="password", incluindo
   os que são carregados dinamicamente nas páginas da aplicação. */
(function ($) {
  "use strict";

  function sprite() {
    var base = $("body").data("base") || "./";
    return base + "assets/fa/icones.svg#";
  }

  var OLHO = '<svg class="icone icone--ver" aria-hidden="true"><use href="' + sprite() + 'fa-eye"></use></svg>';
  var OLHO_RISCADO = '<svg class="icone icone--ocultar" aria-hidden="true"><use href="' + sprite() + 'fa-eye-slash"></use></svg>';

  function realcar(input) {
    var $input = $(input);
    if ($input.is("[data-password-realcado]")) return;

    $input.attr("data-password-realcado", "1");
    var $caixa = $("<span class='campo__password'></span>");
    $input.before($caixa);
    $caixa.append($input);

    $("<button type='button' class='campo__ver-password' aria-label='Mostrar palavra-passe' aria-pressed='false' title='Mostrar palavra-passe'></button>")
      .html(OLHO + OLHO_RISCADO)
      .appendTo($caixa);
  }

  function realcarTodos(raiz) {
    $(raiz).find("input[type='password']").addBack("input[type='password']")
      .not("[data-password-realcado]")
      .each(function () {
        realcar(this);
      });
  }

  $(function () {
    realcarTodos(document);

    if (window.MutationObserver) {
      new MutationObserver(function (mutacoes) {
        $.each(mutacoes, function (_, mutacao) {
          $.each(mutacao.addedNodes, function (_, no) {
            if (no.nodeType === 1) realcarTodos(no);
          });
        });
      }).observe(document.body, { childList: true, subtree: true });
    }

    $(document)
      .on("mousedown", ".campo__ver-password", function (evento) {
        evento.preventDefault();
      })
      .on("click", ".campo__ver-password", function (evento) {
        evento.preventDefault();
        evento.stopPropagation();

        var $botao = $(this);
        var $input = $botao.closest(".campo__password").find("input");
        var mostrar = $input.attr("type") === "password";
        var rotulo = mostrar ? "Ocultar palavra-passe" : "Mostrar palavra-passe";

        $input.attr("type", mostrar ? "text" : "password");
        $botao
          .attr({
            "aria-pressed": String(mostrar),
            "aria-label": rotulo,
            title: rotulo
          });
        $input.trigger("focus");
      });
  });
})(jQuery);
