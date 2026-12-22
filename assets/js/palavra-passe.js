/* Zela Urbana · mostrar/ocultar palavras-passe
   Adiciona um botão de olho a todos os campos type="password", incluindo
   os que são carregados dinamicamente nas páginas da aplicação. */
(function ($) {
  "use strict";

  var OLHO = '<svg class="icone icone--ver" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  var OLHO_RISCADO = '<svg class="icone icone--ocultar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.5 0-10-7-10-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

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
