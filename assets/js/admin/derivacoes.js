/* Zela Urbana · administração (derivações)
   Gestão real das derivações por entidade responsável, respectivos âmbitos
   territoriais, contacto institucional e estado de actividade. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();

  var estado = {
    entidades: [],
    derivacoes: {},
    filtroEntidade: null,
    carregando: false
  };

  function modoEntidade() {
    return admin.emModoEntidade();
  }

  function utilizadorSessao() {
    return admin.utilizadorSessaoActual();
  }

  function podeGerirEntidade(entidade) {
    if (!modoEntidade() || !entidade) return false;
    return admin.ehChefeEntidade(entidade);
  }

  function podeGerirEntidadeId(entidadeId) {
    return podeGerirEntidade(encontrarEntidade(entidadeId));
  }

  function bloquearLeitura(entidadeId) {
    if (podeGerirEntidadeId(entidadeId)) return false;
    admin.toast("Apenas o chefe da entidade pode gerir a estrutura organizacional.", "erro");
    return true;
  }

  function entidadesVisiveis() {
    var user = utilizadorSessao();
    return $.grep(estado.entidades, function (entidade) {
      if (modoEntidade() && (!user || !user.responsibleId ||
          Number(entidade.id) !== Number(user.responsibleId))) {
        return false;
      }
      return !estado.filtroEntidade || Number(entidade.id) === Number(estado.filtroEntidade);
    });
  }

  function todasDerivacoes() {
    var lista = [];
    $.each(entidadesVisiveis(), function (_, entidade) {
      lista = lista.concat(estado.derivacoes[entidade.id] || []);
    });
    return lista;
  }

  function encontrarDerivacao(id) {
    var encontrada = null;
    $.each(estado.derivacoes, function (_, lista) {
      $.each(lista || [], function (_, derivacao) {
        if (Number(derivacao.id) === Number(id)) encontrada = derivacao;
      });
    });
    return encontrada;
  }

  function encontrarEntidade(id) {
    return $.grep(estado.entidades, function (entidade) {
      return Number(entidade.id) === Number(id);
    })[0] || null;
  }

  function estaActiva(derivacao) {
    return !derivacao || derivacao.active !== false;
  }

  function iniciarDerivacoes() {
    var $grupos = $("[data-grupos-derivacoes]");
    if (!$grupos.length || estado.carregando) return;

    var parametros = ZELA.util.parametros().params || {};
    var user = utilizadorSessao();
    var filtroEntidade = modoEntidade()
      ? (user && user.responsibleId ? Number(user.responsibleId) : -1)
      : (parametros.entidade ? Number(parametros.entidade) : null);
    estado = {
      entidades: [],
      derivacoes: {},
      filtroEntidade: filtroEntidade,
      carregando: true
    };
    $grupos.html('<p class="texto-suave">A carregar derivações…</p>');
    atualizarResumo();

    var falhas = [];
    API.listarEntidades()
      .done(function (entidades) {
        estado.entidades = $.isArray(entidades) ? entidades : [];
        var pedidosEntidade = [];
        $.each(entidadesVisiveis(), function (_, entidade) {
          estado.derivacoes[entidade.id] = [];
          pedidosEntidade.push(
            API.derivacoesEntidade(entidade.id)
              .done(function (derivacoes) {
                estado.derivacoes[entidade.id] = $.isArray(derivacoes) ? derivacoes : [];
              })
              .fail(function (xhr) {
                falhas.push(API.mensagemErro(xhr));
              })
          );
        });
        $.when.apply($, pedidosEntidade.length ? pedidosEntidade : [$.Deferred().resolve()])
          .always(function () {
            estado.carregando = false;
            renderizarGrupos();
            if (falhas.length) admin.toast(falhas[0], "erro");
          });
      })
      .fail(function (xhr) {
        estado.carregando = false;
        $grupos.html($("<p>").addClass("texto-suave").text(API.mensagemErro(xhr)));
        admin.toast(API.mensagemErro(xhr), "erro");
      });
  }

  function atualizarResumo() {
    var derivacoes = todasDerivacoes();
    $("[data-total-entidades]").text(entidadesVisiveis().length);
    $("[data-total-derivacoes]").text(derivacoes.length);

    var gerivel = $.grep(entidadesVisiveis(), podeGerirEntidade).length > 0;
    $("[data-nova-derivacao]").prop("hidden", !gerivel);
    $("[data-aviso-leitura-derivacoes]").prop("hidden", modoEntidade() && gerivel);

    var $filtro = $("[data-filtro-entidade]");
    if (modoEntidade()) {
      $filtro.prop("hidden", true).empty();
    } else if (estado.filtroEntidade) {
      var entidade = encontrarEntidade(estado.filtroEntidade);
      $filtro.prop("hidden", false).html(
        $("<span>").text("A mostrar derivações de " + (entidade ? entidade.name : "entidade #" + estado.filtroEntidade) + ". ")
      ).append($("<a>").attr("href", ZELA.util.hrefRota(modoEntidade() ? "estrutura" : "derivacoes")).text("Ver todas as entidades"));
    } else {
      $filtro.prop("hidden", true).empty();
    }
  }

  function renderizarGrupos() {
    var $grupos = $("[data-grupos-derivacoes]");
    if (!$grupos.length) return;
    $grupos.empty();
    var entidades = entidadesVisiveis();

    if (!entidades.length) {
      var $vazio = $("<div>").addClass("vazio").append(
        $("<h2>").text(modoEntidade()
          ? "Entidade não disponível"
          : (estado.filtroEntidade ? "Entidade não encontrada" : "Ainda não existem entidades"))
      ).append(
        $("<p>").text(modoEntidade()
          ? "Não foi possível identificar a entidade associada à sessão."
          : (estado.filtroEntidade
            ? "A entidade indicada não está disponível ou não existe."
            : "Crie primeiro uma entidade responsável para configurar derivações."))
      );
      if (modoEntidade()) {
        $vazio.append($("<a>").addClass("btn btn--secundario").attr("href", ZELA.util.hrefRota("painel")).text("Voltar ao painel"));
      } else {
        $vazio.append($("<a>").addClass("btn btn--secundario").attr("href", ZELA.util.hrefRota("entidades")).text("Ir para entidades"));
      }
      $grupos.append($vazio);
      atualizarResumo();
      return;
    }

    $.each(entidades, function (_, entidade) {
      var derivacoes = estado.derivacoes[entidade.id] || [];
      var editavel = podeGerirEntidade(entidade);
      var $grupo = $("<article>").addClass("derivacao-grupo").attr("data-entidade", entidade.id);

      var $topo = $("<div>").addClass("derivacao-grupo__topo");
      $topo.append(
        $("<strong>").append(
          $('<svg class="icone" aria-hidden="true"><use href="../assets/fa/icones.svg#fa-building"></use></svg>')
        ).append(document.createTextNode(" " + (entidade.name || "Entidade #" + entidade.id)))
      );
      var $topoInfo = $("<span>").addClass("flex").append(
        $("<span>").text(derivacoes.length + (derivacoes.length === 1 ? " derivação" : " derivações"))
      );
      if (editavel) {
        $topoInfo.append(
          $("<button>").attr({
            type: "button",
            "data-nova-derivacao-entidade": entidade.id
          }).addClass("btn btn--pequeno").text("Nova derivação")
        );
      }
      $topo.append($topoInfo);
      $grupo.append($topo);

      var $rolavel = $("<div>").addClass("tabela-rolavel");
      var $tabela = $("<table>").addClass("tabela tabela--cartoes");
      $tabela.append(
        $("<thead>").append(
          $("<tr>").append(
            $("<th>").text("Derivação"),
            $("<th>").text("Âmbitos territoriais"),
            $("<th>").text("Contacto"),
            $("<th>").text("Estado"),
            $("<th>").text("Ações")
          )
        )
      );
      var $tbody = $("<tbody>");

      if (!derivacoes.length) {
        $tbody.append($("<tr>").append(
          $("<td>").attr("colspan", 5).addClass("texto-suave")
            .text("Sem derivações configuradas para esta entidade.")
        ));
      }

      $.each(derivacoes, function (_, derivacao) {
        var $linha = $("<tr>").attr("data-derivacao", derivacao.id);

        var $nome = $("<span>").addClass("entidade-nome");
        $nome.append($("<strong>").text(derivacao.name || "—"));
        var subpartes = [];
        if (derivacao.parentDerivationName) subpartes.push("Depende de " + derivacao.parentDerivationName);
        if (derivacao.description) subpartes.push(derivacao.description);
        $nome.append($("<span>").text(subpartes.join(" · ") || "Derivação principal"));
        $linha.append($("<td>").attr("data-label", "Derivação").append($nome));

        var $escopos = $("<div>").addClass("escopo-tags");
        admin.escopos.lista($escopos, derivacao.scopes || [], { vazio: "Sem âmbitos" });
        $linha.append($("<td>").attr("data-label", "Âmbitos territoriais").append($escopos));

        $linha.append($("<td>").attr("data-label", "Contacto").text(derivacao.contact || "—"));

        var $estado = $("<span>")
          .addClass("selo " + (estaActiva(derivacao) ? "selo--resolvida" : "selo--neutro"))
          .text(estaActiva(derivacao) ? "Activa" : "Inactiva");
        $linha.append($("<td>").attr("data-label", "Estado").append($estado));

        var $acoes = $("<span>").addClass("flex");
        if (editavel) {
          $acoes.append(admin.botao("Editar", "data-editar-derivacao", derivacao.id, "btn btn--pequeno btn--secundario"));
          $acoes.append(admin.botao("Âmbitos", "data-escopos-derivacao", derivacao.id, "btn btn--pequeno btn--texto"));
          $acoes.append(admin.botao("Remover", "data-remover-derivacao", derivacao.id, "btn btn--pequeno btn--texto"));
        } else {
          $acoes.append($("<span>").addClass("texto-suave texto-pequeno").text("Apenas leitura"));
        }
        $linha.append($("<td>").attr("data-label", "Ações").append($acoes));

        $tbody.append($linha);
      });

      $tabela.append($tbody);
      $rolavel.append($tabela);
      $grupo.append($rolavel);
      $grupos.append($grupo);
    });

    atualizarResumo();
  }

  function preencherEntidadesDialogo(seleccionada) {
    var $select = $("#dialogo-derivacao [name='responsibleEntityId']");
    var lista = modoEntidade() ? entidadesVisiveis() : estado.entidades;
    $select.empty().append($("<option>").val("").text("Escolher entidade"));
    $.each(lista, function (_, entidade) {
      $select.append($("<option>").val(entidade.id).text(entidade.name || ("Entidade #" + entidade.id)));
    });
    if (seleccionada) $select.val(seleccionada);
    return $select;
  }

  function preencherPais(entidadeId, seleccionado, excluirId) {
    var $select = $("#dialogo-derivacao [name='parentDerivationId']");
    $select.empty().append($("<option>").val("").text("Nenhuma · nível principal"));
    var lista = estado.derivacoes[entidadeId] || [];
    if (!entidadeId) {
      $select.prop("disabled", true);
      return;
    }
    $.each(lista, function (_, derivacao) {
      if (excluirId && Number(derivacao.id) === Number(excluirId)) return;
      $select.append($("<option>").val(derivacao.id).text(derivacao.name || ("Derivação #" + derivacao.id)));
    });
    if (seleccionado) $select.val(seleccionado);
    $select.prop("disabled", !lista.length);
  }

  function abrirDialogoDerivacao(id, entidadePredefinida) {
    var $dialogo = $("#dialogo-derivacao");
    var $form = $dialogo.find("[data-form-derivacao]");
    var derivacao = id ? encontrarDerivacao(id) : null;
    var entidadeId = derivacao ? derivacao.responsibleEntityId :
      (entidadePredefinida || estado.filtroEntidade || "");

    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.removeData("derivacao-id");
    $dialogo.find("[data-erro-derivacao]").prop("hidden", true).text("");
    $dialogo.find("#titulo-derivacao").text(derivacao ? "Editar derivação" : "Nova derivação");
    $dialogo.find("[data-form-derivacao] button[type='submit']")
      .text(derivacao ? "Guardar alterações" : "Criar derivação");

    var $entidade = preencherEntidadesDialogo(entidadeId);
    $entidade.prop("disabled", Boolean(derivacao) || modoEntidade());
    $dialogo.find("[data-ajuda-entidade]").prop("hidden", !derivacao)
      .text(derivacao ? "A entidade responsável não pode ser alterada depois de criada." : "");

    if (derivacao) {
      $dialogo.data("derivacao-id", derivacao.id);
      $form.find("[name='name']").val(derivacao.name || "");
      $form.find("[name='description']").val(derivacao.description || "");
      $form.find("[name='contact']").val(derivacao.contact || "");
      $form.find("[name='active']").prop("checked", estaActiva(derivacao));
    }
    preencherPais(entidadeId, derivacao ? derivacao.parentDerivationId : "", derivacao ? derivacao.id : null);
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  function recarregar() {
    estado.carregando = false;
    iniciarDerivacoes();
  }

  function derivacaoSelecionadaEscopo() {
    var id = Number($("#dialogo-escopo-derivacao [name='derivacaoEscopo']").val());
    return id ? encontrarDerivacao(id) : null;
  }

  function renderizarEscoposDerivacao(derivacao) {
    var $lista = $("#dialogo-escopo-derivacao [data-escopos-derivacao]");
    if (!derivacao) {
      $lista.empty().append($("<span>").addClass("texto-suave texto-pequeno").text("Escolha uma derivação."));
      return;
    }
    admin.escopos.lista($lista, derivacao.scopes || [], {
      removerAtributo: "data-remover-escopo-derivacao",
      removerDerivacao: derivacao.id,
      vazio: "Sem âmbitos definidos para esta derivação."
    });
  }

  function contextoEscopoDerivacao(derivacao) {
    var entidade = derivacao ? encontrarEntidade(derivacao.responsibleEntityId) : null;
    var irmaos = [];
    if (derivacao) {
      $.each(estado.derivacoes[derivacao.responsibleEntityId] || [], function (_, irma) {
        if (Number(irma.id) !== Number(derivacao.id)) {
          irmaos = irmaos.concat(irma.scopes || []);
        }
      });
    }
    return {
      existentes: derivacao ? (derivacao.scopes || []) : [],
      irmaos: irmaos,
      entidadeEscopos: entidade ? (entidade.scopes || []) : [],
      exigirConteudoEntidade: true,
      permitirCopiaEntidade: true
    };
  }

  function montarPickerDerivacao($bloco, derivacao) {
    if (!derivacao) {
      $bloco.empty().append($("<p>").addClass("texto-suave texto-pequeno")
        .text("Escolha uma derivação para gerir os seus âmbitos."));
      return;
    }
    admin.escopos.montar($bloco, contextoEscopoDerivacao(derivacao));
  }

  function preencherSelectDerivacoes($select, seleccionada) {
    $select.empty().append($("<option>").val("").text("Escolher derivação"));
    $.each(todasDerivacoes(), function (_, derivacao) {
      var entidade = encontrarEntidade(derivacao.responsibleEntityId);
      var prefixo = entidade ? entidade.name + " · " : "";
      $select.append($("<option>").val(derivacao.id).text(prefixo + (derivacao.name || ("Derivação #" + derivacao.id))));
    });
    if (seleccionada) $select.val(seleccionada);
  }

  function abrirDialogoEscopo(id) {
    var $dialogo = $("#dialogo-escopo-derivacao");
    var $form = $dialogo.find("[data-form-escopo-derivacao]");
    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.find("[data-erro-escopo-derivacao]").prop("hidden", true).text("");
    preencherSelectDerivacoes($form.find("[name='derivacaoEscopo']"), id || "");
    var derivacao = derivacaoSelecionadaEscopo();
    renderizarEscoposDerivacao(derivacao);
    montarPickerDerivacao($form.find("[data-escopo-derivacao-container]"), derivacao);
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  $(document).on("click", "[data-nova-derivacao]", function () {
    var user = utilizadorSessao();
    var entidadeId = estado.filtroEntidade || (user && user.responsibleId) || "";
    if (!modoEntidade() || !entidadeId || bloquearLeitura(entidadeId)) return;
    abrirDialogoDerivacao(null, entidadeId);
  });

  $(document).on("click", "[data-nova-derivacao-entidade]", function () {
    var entidadeId = Number($(this).attr("data-nova-derivacao-entidade"));
    if (bloquearLeitura(entidadeId)) return;
    abrirDialogoDerivacao(null, entidadeId);
  });

  $(document).on("click", "[data-editar-derivacao]", function () {
    var derivacao = encontrarDerivacao($(this).attr("data-editar-derivacao"));
    if (!derivacao || bloquearLeitura(derivacao.responsibleEntityId)) return;
    abrirDialogoDerivacao(Number(derivacao.id));
  });

  $(document).on("change", "#dialogo-derivacao [name='responsibleEntityId']", function () {
    preencherPais(Number($(this).val()), "", null);
  });

  $(document).on("submit", "[data-form-derivacao]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var id = $dialogo.data("derivacao-id");
    var editando = Boolean(id);
    var $erro = $dialogo.find("[data-erro-derivacao]");
    var nome = $.trim($form.find("[name='name']").val());
    $erro.prop("hidden", true).text("");

    if (!nome) {
      $form.find("[name='name']").closest(".campo").addClass("campo--erro");
      $erro.text("Indique o nome da derivação.").prop("hidden", false);
      return;
    }
    $form.find("[name='name']").closest(".campo").removeClass("campo--erro");

    var entidadeId = Number($form.find("[name='responsibleEntityId']").val());
    if (!editando && !entidadeId) {
      $erro.text("Escolha a entidade responsável.").prop("hidden", false);
      return;
    }
    var derivacaoOriginal = editando ? encontrarDerivacao(id) : null;
    var entidadeAlvo = derivacaoOriginal ? derivacaoOriginal.responsibleEntityId : entidadeId;
    if (!podeGerirEntidadeId(entidadeAlvo)) {
      $erro.text("Apenas o chefe da entidade pode gerir a estrutura organizacional.").prop("hidden", false);
      return;
    }

    var parentRaw = $form.find("[name='parentDerivationId']").val();
    var contacto = $.trim($form.find("[name='contact']").val() || "");
    var dados = {
      name: nome,
      description: $.trim($form.find("[name='description']").val()) || null,
      parentDerivationId: parentRaw ? Number(parentRaw) : null,
      contact: contacto || null,
      active: $form.find("[name='active']").prop("checked")
    };
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    var pedido = editando
      ? API.atualizarDerivacao(id, dados)
      : API.criarDerivacaoEntidade(entidadeId, dados);

    pedido
      .done(function () {
        $dialogo[0].close();
        admin.toast(editando ? "Derivação actualizada." : "Derivação criada.");
        recarregar();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-escopos-derivacao]", function () {
    var derivacao = encontrarDerivacao($(this).attr("data-escopos-derivacao"));
    if (!derivacao || bloquearLeitura(derivacao.responsibleEntityId)) return;
    abrirDialogoEscopo(Number(derivacao.id));
  });

  $(document).on("change", "#dialogo-escopo-derivacao [name='derivacaoEscopo']", function () {
    var $form = $(this).closest("form");
    $form.find("[data-erro-escopo-derivacao]").prop("hidden", true).text("");
    var derivacao = derivacaoSelecionadaEscopo();
    renderizarEscoposDerivacao(derivacao);
    montarPickerDerivacao($form.find("[data-escopo-derivacao-container]"), derivacao);
  });

  $(document).on("submit", "[data-form-escopo-derivacao]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var derivacao = derivacaoSelecionadaEscopo();
    var $erro = $dialogo.find("[data-erro-escopo-derivacao]");
    var $bloco = $form.find("[data-escopo-derivacao-container]");
    $erro.prop("hidden", true).text("");
    if (!derivacao) {
      $erro.text("Escolha a derivação onde quer adicionar o âmbito.").prop("hidden", false);
      return;
    }
    if (!podeGerirEntidadeId(derivacao.responsibleEntityId)) {
      $erro.text("Apenas o chefe da entidade pode gerir a estrutura organizacional.").prop("hidden", false);
      return;
    }
    var payload = admin.escopos.ler($bloco);
    if (!payload || !payload.length) {
      $bloco.addClass("campo--erro");
      $erro.text("Seleccione pelo menos um âmbito territorial.").prop("hidden", false);
      return;
    }
    $bloco.removeClass("campo--erro");
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    API.adicionarEscoposDerivacao(derivacao.id, payload)
      .done(function (resultado) {
        if (resultado.conflicts && resultado.conflicts.length) {
          admin.escopos.marcarConflitos($bloco, resultado.conflicts);
          $erro.text(admin.escopos.mensagemConflitos(resultado.conflicts)).prop("hidden", false);
          return;
        }
        var actualizada = resultado.derivation;
        estado.derivacoes[derivacao.responsibleEntityId] = $.map(
          estado.derivacoes[derivacao.responsibleEntityId] || [],
          function (item) { return Number(item.id) === Number(actualizada.id) ? actualizada : item; }
        );
        renderizarEscoposDerivacao(actualizada);
        renderizarGrupos();
        montarPickerDerivacao($bloco, actualizada);
        admin.toast(resultado.added === 1
          ? "Âmbito adicionado."
          : resultado.added + " âmbitos adicionados.");
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-remover-escopo-derivacao]", function () {
    var $botao = $(this);
    var scopeId = $botao.attr("data-remover-escopo");
    var derivacaoId = $botao.attr("data-derivacao-escopo");
    var derivacao = encontrarDerivacao(derivacaoId);
    if (!derivacao) return;
    if (bloquearLeitura(derivacao.responsibleEntityId)) return;
    $botao.prop("disabled", true);
    API.removerEscopoDerivacao(derivacaoId, scopeId)
      .done(function (actualizada) {
        estado.derivacoes[derivacao.responsibleEntityId] = $.map(
          estado.derivacoes[derivacao.responsibleEntityId] || [],
          function (item) { return Number(item.id) === Number(actualizada.id) ? actualizada : item; }
        );
        renderizarEscoposDerivacao(actualizada);
        renderizarGrupos();
        var $dialogo = $("#dialogo-escopo-derivacao");
        if ($dialogo.length && $dialogo[0].open) {
          montarPickerDerivacao($dialogo.find("[data-escopo-derivacao-container]"), actualizada);
        }
        admin.toast("Âmbito removido.");
      })
      .fail(function (xhr) {
        admin.toast(API.mensagemErro(xhr), "erro");
      })
      .always(function () {
        if ($botao.closest("dialog").length) $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-remover-derivacao]", function () {
    var derivacao = encontrarDerivacao($(this).attr("data-remover-derivacao"));
    if (!derivacao) return;
    if (bloquearLeitura(derivacao.responsibleEntityId)) return;
    var $dialogo = $("#dialogo-remover-derivacao");
    $dialogo.data("derivacao-id", derivacao.id);
    $dialogo.find("[data-nome-remover-derivacao]").text(derivacao.name || "esta derivação");
    $dialogo.find("[data-erro-remocao-derivacao]").prop("hidden", true).text("");
    if (!$dialogo[0].open) $dialogo[0].showModal();
  });

  $(document).on("click", "[data-confirmar-remocao-derivacao]", function () {
    var $dialogo = $("#dialogo-remover-derivacao");
    var derivacaoId = $dialogo.data("derivacao-id");
    var $erro = $dialogo.find("[data-erro-remocao-derivacao]");
    var $botao = $(this);
    $botao.prop("disabled", true);
    API.removerDerivacao(derivacaoId)
      .done(function () {
        $dialogo[0].close();
        admin.toast("Derivação removida.");
        recarregar();
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  admin.derivacoes = {
    iniciar: iniciarDerivacoes,
    recarregar: recarregar
  };
})(window, jQuery);
