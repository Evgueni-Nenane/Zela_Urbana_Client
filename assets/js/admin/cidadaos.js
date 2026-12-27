/* Zela Urbana · administração (cidadãos)
   Listagem de contas de cidadão, pesquisa e abertura da ficha. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var carregandoCidadaos = false;
  var cidadaos = [];

  function temVinculoInstitucional(user) {
    if (!user) return false;
    if (user.responsibleId || user.derivationId || user.teamId) return true;
    if (user.permissions && user.permissions.length) return true;
    return false;
  }

  function ehCidadao(user) {
    return Boolean(user) && !temVinculoInstitucional(user);
  }

  function iniciarCidadaos() {
    if (!$("[data-lista-cidadaos]").length || carregandoCidadaos) return;
    carregandoCidadaos = true;
    admin.linhaMensagem($("[data-lista-cidadaos]"), "A carregar cidadãos…", 4);

    API.pedido("GET", "/users")
      .done(function (dados) {
        cidadaos = $.grep(dados || [], ehCidadao);
        renderizarCidadaos();
      })
      .fail(function (xhr) {
        admin.linhaMensagem($("[data-lista-cidadaos]"), API.mensagemErro(xhr), 4);
        admin.toast(API.mensagemErro(xhr), "erro");
      })
      .always(function () {
        carregandoCidadaos = false;
      });
  }

  function renderizarCidadaos() {
    var $tbody = $("[data-lista-cidadaos]");
    if (!$tbody.length) return;

    var termo = $.trim($("[data-pesquisa-cidadaos]").val() || "").toLowerCase();
    var ativos = 0;
    var inativos = 0;
    var visiveis = 0;
    $tbody.empty();

    $.each(cidadaos, function (_, user) {
      if (user.active) ativos += 1;
      else inativos += 1;

      var nome = admin.nomeCompleto(user) || user.email || "Cidadão";
      var texto = (nome + " " + (user.email || "") + " " + (user.contact || "")).toLowerCase();
      if (termo && texto.indexOf(termo) === -1) return;
      visiveis += 1;

      var $linha = $("<tr>").attr("data-cidadao", user.id);
      var $identidade = $("<span>").addClass("auditoria-utilizador");
      $identidade.append($("<span>").addClass("avatar").text(admin.iniciais(nome)));
      var $info = $("<span>").addClass("entidade-nome");
      $info.append($("<strong>").text(nome));
      $info.append($("<span>").text(user.email || ""));
      $identidade.append($info);
      $linha.append($("<td>").attr("data-label", "Cidadão").append($identidade));

      var $contacto = $("<span>");
      $contacto.append($("<span>").addClass("texto-pequeno").text(user.contact || "—"));
      $contacto.append($("<span>").addClass("sub").text(user.email || ""));
      $linha.append($("<td>").attr("data-label", "Contacto").append($contacto));

      var $estado = $("<span>")
        .addClass("selo " + (user.active ? "selo--resolvida" : "selo--neutro"))
        .text(user.active ? "Ativa" : "Inativa");
      $linha.append($("<td>").attr("data-label", "Estado").append($estado));

      var $ficha = admin.botao("Ver ficha", "data-abrir", "dialogo-cidadao", "btn btn--pequeno btn--secundario");
      $ficha.attr({
        "data-nome-cidadao": nome,
        "data-email-cidadao": user.email || "",
        "data-contacto-cidadao": user.contact || "",
        "data-estado-cidadao": user.active ? "Ativa" : "Inativa"
      });
      $linha.append($("<td>").attr("data-label", "Ações").append($("<span>").addClass("flex").append($ficha)));

      $tbody.append($linha);
    });

    if (!visiveis) {
      admin.linhaMensagem($tbody, termo ? "Nenhum cidadão corresponde à pesquisa." : "Ainda não existem contas de cidadão.", 4);
    }

    $("[data-total-cidadaos]").text(cidadaos.length);
    $("[data-ativos-cidadaos]").text(ativos);
    $("[data-inativos-cidadaos]").text(inativos);
    $("[data-pesquisa-cidadaos]").data("total", cidadaos.length);
    $("[data-contagem-cidadaos]").text(visiveis + " de " + cidadaos.length + " cidadãos");
  }

  $(document).on("input", "[data-pesquisa-cidadaos]", renderizarCidadaos);

  $(document).on("zela:abrir-dialogo", function (_, dialogo, $gatilho) {
    if (!dialogo || dialogo.id !== "dialogo-cidadao") return;
    var nome = $gatilho.attr("data-nome-cidadao") || "";
    if (!nome) return;
    $("#dialogo-cidadao [data-nome-cidadao]").text(nome);
    $("#dialogo-cidadao [data-email-cabecalho-cidadao]").text($gatilho.attr("data-email-cidadao") || "—");
    $("#dialogo-cidadao [data-email-cidadao]").text($gatilho.attr("data-email-cidadao") || "—");
    $("#dialogo-cidadao [data-contacto-cidadao]").text($gatilho.attr("data-contacto-cidadao") || "—");
    $("#dialogo-cidadao [data-estado-cidadao]").text($gatilho.attr("data-estado-cidadao") || "—");
  });

  admin.cidadaos = {
    iniciar: iniciarCidadaos,
    renderizar: renderizarCidadaos,
    ehCidadao: ehCidadao
  };
})(window, jQuery);
