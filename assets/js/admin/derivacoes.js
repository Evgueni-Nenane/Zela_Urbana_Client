/* Zela Urbana · administração (derivações e equipas)
   Gestão real das derivações por entidade responsável, respectivos âmbitos
   territoriais, equipas operacionais e chefes de equipa. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();

  var estado = {
    entidades: [],
    derivacoes: {},
    equipas: {},
    utilizadores: [],
    filtroEntidade: null,
    carregando: false,
    equipaEmEdicao: null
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

  function encontrarEquipa(derivacaoId, equipaId) {
    var lista = estado.equipas[derivacaoId] || [];
    return $.grep(lista, function (equipa) {
      return Number(equipa.id) === Number(equipaId);
    })[0] || null;
  }

  function substituirEquipa(derivacaoId, equipa) {
    var lista = estado.equipas[derivacaoId] || [];
    var substituida = false;
    $.each(lista, function (indice, item) {
      if (Number(item.id) === Number(equipa.id)) {
        lista[indice] = equipa;
        substituida = true;
      }
    });
    if (!substituida) lista.push(equipa);
    estado.equipas[derivacaoId] = lista;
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
      equipas: {},
      utilizadores: [],
      filtroEntidade: filtroEntidade,
      carregando: true,
      equipaEmEdicao: null
    };
    $grupos.html('<p class="texto-suave">A carregar derivações…</p>');
    atualizarResumo();

    var pedidos = {
      entidades: API.listarEntidades(),
      utilizadores: API.listarUtilizadores()
    };
    var falhas = [];

    pedidos.utilizadores.fail(function () {
      /* Get /users pode devolver 403 a quem não tem MANAGE_USERS. */
      estado.utilizadores = [];
    }).done(function (dados) {
      estado.utilizadores = $.isArray(dados) ? dados : [];
    });

    var esperaUtilizadores = pedidos.utilizadores.then(
      function () { return null; },
      function () { return null; }
    );

    pedidos.entidades
      .done(function (entidades) {
        estado.entidades = $.isArray(entidades) ? entidades : [];
        var pedidosEntidade = [];
        $.each(entidadesVisiveis(), function (_, entidade) {
          estado.derivacoes[entidade.id] = [];
          var pedidoEntidade = API.derivacoesEntidade(entidade.id)
            .then(function (derivacoes) {
              var lista = $.isArray(derivacoes) ? derivacoes : [];
              estado.derivacoes[entidade.id] = lista;
              var pedidosEquipa = [];
              $.each(lista, function (_, derivacao) {
                estado.equipas[derivacao.id] = [];
                pedidosEquipa.push(API.equipasDerivacao(derivacao.id)
                  .done(function (equipas) {
                    estado.equipas[derivacao.id] = $.isArray(equipas) ? equipas : [];
                  })
                  .fail(function (xhr) {
                    falhas.push(API.mensagemErro(xhr));
                  }));
              });
              return $.when.apply($, pedidosEquipa);
            }, function (xhr) {
              falhas.push(API.mensagemErro(xhr));
            });
          pedidosEntidade.push(pedidoEntidade);
        });

        $.when.apply($, [esperaUtilizadores].concat(pedidosEntidade)).always(function () {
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
    var equipas = 0;
    $.each(derivacoes, function (_, derivacao) {
      equipas += (estado.equipas[derivacao.id] || []).length;
    });
    $("[data-total-entidades]").text(entidadesVisiveis().length);
    $("[data-total-derivacoes]").text(derivacoes.length);
    $("[data-total-equipas]").text(equipas);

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
            : "Crie primeiro uma entidade responsável para configurar derivações e equipas."))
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
            $("<th>").text("Equipas"),
            $("<th>").text("Ações")
          )
        )
      );
      var $tbody = $("<tbody>");

      if (!derivacoes.length) {
        $tbody.append($("<tr>").append(
          $("<td>").attr("colspan", 4).addClass("texto-suave")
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

        var equipas = estado.equipas[derivacao.id] || [];
        var nomesEquipas = $.map(equipas, function (equipa) { return equipa.name; }).join(", ");
        $linha.append($("<td>").attr("data-label", "Equipas").text(
          equipas.length ? equipas.length + " · " + nomesEquipas : "Sem equipas"
        ));

        var $acoes = $("<span>").addClass("flex");
        if (editavel) {
          $acoes.append(admin.botao("Editar", "data-editar-derivacao", derivacao.id, "btn btn--pequeno btn--secundario"));
          $acoes.append(admin.botao("Âmbitos", "data-escopos-derivacao", derivacao.id, "btn btn--pequeno btn--texto"));
          $acoes.append(admin.botao("Equipas", "data-equipas-derivacao", derivacao.id, "btn btn--pequeno btn--texto"));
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
    renderizarEscoposDerivacao(derivacaoSelecionadaEscopo());
    admin.escopos.montar($form.find("[data-escopo-derivacao-container]"));
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  function equipasDaSeleccao() {
    var id = Number($("#dialogo-equipa [name='derivacaoEquipa']").val());
    return id ? id : null;
  }

  function candidatosLider(equipa) {
    return $.grep(estado.utilizadores, function (user) {
      return user.active && Number(user.teamId) === Number(equipa.id);
    });
  }

  function renderizarEquipasDerivacao(derivacaoId) {
    var $lista = $("#dialogo-equipa [data-lista-equipas]");
    if (!$lista.length) return;
    $lista.empty();
    if (!derivacaoId) {
      $lista.append($("<p>").addClass("texto-suave").text("Escolha uma derivação para gerir as equipas."));
      return;
    }
    var equipas = estado.equipas[derivacaoId] || [];
    if (!equipas.length) {
      $lista.append($("<p>").addClass("texto-suave").text("Ainda não existem equipas nesta derivação."));
      return;
    }
    $.each(equipas, function (_, equipa) {
      var $item = $("<article>").addClass("cartao").attr("data-equipa", equipa.id);
      var $topo = $("<div>").addClass("flex flex--entre");
      var $info = $("<span>").addClass("entidade-nome");
      $info.append($("<strong>").text(equipa.name || "—"));
      $info.append($("<span>").text(equipa.description || "Sem descrição"));
      $topo.append($info);
      $topo.append($("<span>").attr("data-lider-nome", "").text(
        "Chefe: " + (equipa.leaderName || "não definido")
      ));
      $item.append($topo);

      var $acoes = $("<div>").addClass("flex flex--entre margem-topo");
      var $controloLider = $("<span>").addClass("flex");
      var $selectLider = $("<select>").addClass("select").attr("data-lider-equipa", equipa.id);
      $selectLider.append($("<option>").val("").text("Sem chefe de equipa"));
      var candidatos = candidatosLider(equipa);
      var liderListado = false;
      $.each(candidatos, function (_, user) {
        if (Number(user.id) === Number(equipa.leaderId)) liderListado = true;
        $selectLider.append($("<option>").val(user.id).text(admin.nomeCompleto(user) || user.email));
      });
      if (equipa.leaderId && !liderListado) {
        $selectLider.append($("<option>").val(equipa.leaderId).text(equipa.leaderName || ("Utilizador #" + equipa.leaderId)));
      }
      $selectLider.val(equipa.leaderId || "");
      $controloLider.append($selectLider);
      $controloLider.append(
        $("<button>").attr({
          type: "button",
          "data-guardar-lider": equipa.id
        }).addClass("btn btn--pequeno btn--secundario").text("Guardar chefe")
      );
      $acoes.append($controloLider);

      var $botoes = $("<span>").addClass("flex");
      $botoes.append(admin.botao("Editar", "data-editar-equipa", equipa.id, "btn btn--pequeno btn--texto"));
      $botoes.append(admin.botao("Remover", "data-remover-equipa", equipa.id, "btn btn--pequeno btn--texto"));
      $acoes.append($botoes);
      $item.append($acoes);

      if (!candidatos.length && equipa.leaderId === null) {
        $item.append($("<p>").addClass("texto-pequeno texto-suave margem-topo").text(
          "Associe utilizadores a esta equipa em Utilizadores e derivações para poder definir o chefe."
        ));
      }
      $lista.append($item);
    });
  }

  function abrirDialogoEquipa(idDerivacao) {
    var $dialogo = $("#dialogo-equipa");
    var $form = $dialogo.find("[data-form-equipa]");
    $form[0].reset();
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.find("[data-erro-equipa]").prop("hidden", true).text("");
    $dialogo.find("[data-erro-lider]").prop("hidden", true).text("");
    estado.equipaEmEdicao = null;
    $dialogo.find("[data-titulo-form-equipa]").text("Nova equipa");
    $dialogo.find("[data-form-equipa] button[type='submit']").text("Criar equipa");
    $dialogo.find("[data-cancelar-edicao-equipa]").prop("hidden", true);
    preencherSelectDerivacoes($dialogo.find("[name='derivacaoEquipa']"), idDerivacao || "");
    renderizarEquipasDerivacao(equipasDaSeleccao());
    if (!$dialogo[0].open) $dialogo[0].showModal();
  }

  function limparFormEquipa() {
    var $dialogo = $("#dialogo-equipa");
    var $form = $dialogo.find("[data-form-equipa]");
    estado.equipaEmEdicao = null;
    $form.find("[name='teamName']").val("");
    $form.find("[name='teamDescription']").val("");
    $form.find(".campo--erro").removeClass("campo--erro");
    $dialogo.find("[data-titulo-form-equipa]").text("Nova equipa");
    $dialogo.find("[data-form-equipa] button[type='submit']").text("Criar equipa");
    $dialogo.find("[data-cancelar-edicao-equipa]").prop("hidden", true);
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
    var dados = {
      name: nome,
      description: $.trim($form.find("[name='description']").val()) || null,
      parentDerivationId: parentRaw ? Number(parentRaw) : null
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
    renderizarEscoposDerivacao(derivacaoSelecionadaEscopo());
  });

  $(document).on("submit", "[data-form-escopo-derivacao]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var derivacao = derivacaoSelecionadaEscopo();
    var $erro = $dialogo.find("[data-erro-escopo-derivacao]");
    $erro.prop("hidden", true).text("");
    if (!derivacao) {
      $erro.text("Escolha a derivação onde quer adicionar o âmbito.").prop("hidden", false);
      return;
    }
    if (!podeGerirEntidadeId(derivacao.responsibleEntityId)) {
      $erro.text("Apenas o chefe da entidade pode gerir a estrutura organizacional.").prop("hidden", false);
      return;
    }
    var payload = admin.escopos.ler($form.find("[data-escopo-derivacao-container]"));
    if (!payload) {
      $form.find("[data-territorio='province']").closest(".campo").addClass("campo--erro");
      $erro.text("Escolha pelo menos a província do âmbito.").prop("hidden", false);
      return;
    }
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    API.adicionarEscopoDerivacao(derivacao.id, payload)
      .done(function (actualizada) {
        estado.derivacoes[derivacao.responsibleEntityId] = $.map(
          estado.derivacoes[derivacao.responsibleEntityId] || [],
          function (item) { return Number(item.id) === Number(actualizada.id) ? actualizada : item; }
        );
        renderizarEscoposDerivacao(actualizada);
        renderizarGrupos();
        admin.escopos.montar($form.find("[data-escopo-derivacao-container]"));
        admin.toast("Âmbito adicionado.");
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
        admin.toast("Âmbito removido.");
      })
      .fail(function (xhr) {
        admin.toast(API.mensagemErro(xhr), "erro");
      })
      .always(function () {
        if ($botao.closest("dialog").length) $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-equipas-derivacao]", function () {
    var derivacao = encontrarDerivacao($(this).attr("data-equipas-derivacao"));
    if (!derivacao || bloquearLeitura(derivacao.responsibleEntityId)) return;
    abrirDialogoEquipa(Number(derivacao.id));
  });

  $(document).on("change", "#dialogo-equipa [name='derivacaoEquipa']", function () {
    limparFormEquipa();
    renderizarEquipasDerivacao(equipasDaSeleccao());
  });

  $(document).on("submit", "[data-form-equipa]", function (evento) {
    evento.preventDefault();
    var $form = $(this);
    var $dialogo = $form.closest("dialog");
    var derivacaoId = equipasDaSeleccao();
    var $erro = $dialogo.find("[data-erro-equipa]");
    var nome = $.trim($form.find("[name='teamName']").val());
    $erro.prop("hidden", true).text("");
    if (!derivacaoId) {
      $erro.text("Escolha primeiro a derivação.").prop("hidden", false);
      return;
    }
    var derivacaoEquipa = encontrarDerivacao(derivacaoId);
    if (!derivacaoEquipa || !podeGerirEntidadeId(derivacaoEquipa.responsibleEntityId)) {
      $erro.text("Apenas o chefe da entidade pode gerir a estrutura organizacional.").prop("hidden", false);
      return;
    }
    if (!nome) {
      $form.find("[name='teamName']").closest(".campo").addClass("campo--erro");
      $erro.text("Indique o nome da equipa.").prop("hidden", false);
      return;
    }
    $form.find("[name='teamName']").closest(".campo").removeClass("campo--erro");

    var dados = {
      name: nome,
      description: $.trim($form.find("[name='teamDescription']").val()) || null
    };
    var editandoId = estado.equipaEmEdicao;
    var $botao = $form.find("button[type='submit']");
    $botao.prop("disabled", true);
    var pedido = editandoId
      ? API.atualizarEquipa(editandoId, dados)
      : API.criarEquipa(derivacaoId, dados);

    pedido
      .done(function (equipa) {
        substituirEquipa(derivacaoId, equipa);
        renderizarEquipasDerivacao(derivacaoId);
        renderizarGrupos();
        limparFormEquipa();
        admin.toast(editandoId ? "Equipa actualizada." : "Equipa criada.");
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-cancelar-edicao-equipa]", function () {
    limparFormEquipa();
  });

  $(document).on("click", "[data-editar-equipa]", function () {
    var derivacaoId = equipasDaSeleccao();
    var equipa = encontrarEquipa(derivacaoId, $(this).attr("data-editar-equipa"));
    if (!equipa) return;
    var derivacao = encontrarDerivacao(derivacaoId);
    if (!derivacao || bloquearLeitura(derivacao.responsibleEntityId)) return;
    var $dialogo = $("#dialogo-equipa");
    var $form = $dialogo.find("[data-form-equipa]");
    estado.equipaEmEdicao = equipa.id;
    $form.find("[name='teamName']").val(equipa.name || "");
    $form.find("[name='teamDescription']").val(equipa.description || "");
    $dialogo.find("[data-titulo-form-equipa]").text("Editar equipa");
    $dialogo.find("[data-form-equipa] button[type='submit']").text("Guardar alterações");
    $dialogo.find("[data-cancelar-edicao-equipa]").prop("hidden", false);
  });

  $(document).on("click", "[data-guardar-lider]", function () {
    var derivacaoId = equipasDaSeleccao();
    var equipaId = $(this).attr("data-guardar-lider");
    var equipa = encontrarEquipa(derivacaoId, equipaId);
    var derivacao = encontrarDerivacao(derivacaoId);
    if (!equipa || !derivacao) return;
    var valor = $("#dialogo-equipa [data-lider-equipa='" + equipaId + "']").val();
    var $erro = $("#dialogo-equipa [data-erro-lider]");
    var $botao = $(this);
    $erro.prop("hidden", true).text("");
    if (bloquearLeitura(derivacao.responsibleEntityId)) return;
    $botao.prop("disabled", true);
    API.definirLiderEquipa(equipaId, valor ? Number(valor) : null)
      .done(function (equipa) {
        substituirEquipa(derivacaoId, equipa);
        renderizarEquipasDerivacao(derivacaoId);
        admin.toast(valor ? "Chefe de equipa definido." : "Chefe de equipa removido.");
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
      });
  });

  $(document).on("click", "[data-remover-equipa]", function () {
    var derivacaoId = equipasDaSeleccao();
    var equipa = encontrarEquipa(derivacaoId, $(this).attr("data-remover-equipa"));
    if (!equipa) return;
    var derivacao = encontrarDerivacao(derivacaoId);
    if (!derivacao || bloquearLeitura(derivacao.responsibleEntityId)) return;
    var $dialogo = $("#dialogo-remover-equipa");
    $dialogo.data("equipa-id", equipa.id);
    $dialogo.data("derivacao-id", derivacaoId);
    $dialogo.find("[data-nome-remover-equipa]").text(equipa.name || "esta equipa");
    $dialogo.find("[data-erro-remocao-equipa]").prop("hidden", true).text("");
    if (!$dialogo[0].open) $dialogo[0].showModal();
  });

  $(document).on("click", "[data-confirmar-remocao-equipa]", function () {
    var $dialogo = $("#dialogo-remover-equipa");
    var equipaId = $dialogo.data("equipa-id");
    var derivacaoId = $dialogo.data("derivacao-id");
    var $erro = $dialogo.find("[data-erro-remocao-equipa]");
    var $botao = $(this);
    $botao.prop("disabled", true);
    API.removerEquipa(equipaId)
      .done(function () {
        estado.equipas[derivacaoId] = $.grep(estado.equipas[derivacaoId] || [], function (item) {
          return Number(item.id) !== Number(equipaId);
        });
        $dialogo[0].close();
        if ($("#dialogo-equipa")[0].open) renderizarEquipasDerivacao(derivacaoId);
        renderizarGrupos();
        admin.toast("Equipa removida.");
      })
      .fail(function (xhr) {
        $erro.text(API.mensagemErro(xhr)).prop("hidden", false);
      })
      .always(function () {
        $botao.prop("disabled", false);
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
