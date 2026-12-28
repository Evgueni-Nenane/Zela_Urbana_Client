/* Zela Urbana · administração (âmbitos territoriais)
   Seletor múltiplo pesquisável em árvore para adição de âmbitos em lote,
   com validação de contenção, conflitos e cópia dos âmbitos da entidade. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var geografia = null;
  var pedidoGeografia = null;

  function apiPronta(nome) {
    return API && typeof API[nome] === "function";
  }

  function lista(valor) {
    return $.isArray(valor) ? valor : [];
  }

  function pedir(metodo) {
    var pronto = $.Deferred();
    if (!apiPronta(metodo)) {
      pronto.resolve([]);
      return pronto.promise();
    }
    API[metodo]()
      .done(function (dados) { pronto.resolve(lista(dados)); })
      .fail(function (xhr) { pronto.reject(xhr); });
    return pronto.promise();
  }

  function normalizarTexto(valor) {
    return String(valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function chaveScope(scope) {
    if (!scope) return "";
    if (scope.neighborhoodId != null && scope.neighborhoodId !== "") {
      return "NEIGHBORHOOD:" + Number(scope.neighborhoodId);
    }
    if (scope.administrativePostId != null && scope.administrativePostId !== "") {
      return "ADMINISTRATIVE_POST:" + Number(scope.administrativePostId);
    }
    if (scope.districtId != null && scope.districtId !== "") {
      return "DISTRICT:" + Number(scope.districtId);
    }
    if (scope.provinceId != null && scope.provinceId !== "") {
      return "PROVINCE:" + Number(scope.provinceId);
    }
    return "";
  }

  function chavesDe(escopos) {
    var mapa = {};
    $.each(lista(escopos), function (_, scope) {
      var chave = chaveScope(scope);
      if (chave) mapa[chave] = true;
    });
    return mapa;
  }

  var CODIGOS_PROVINCIA = { "10": true, "11": true };
  var NOMES_PROVINCIA = { "maputo": true, "cidade de maputo": true };

  function provinciaNoAmbito(provincia) {
    if (!provincia) return false;
    var codigo = provincia.code == null ? "" : String(provincia.code).trim();
    if (codigo) return Boolean(CODIGOS_PROVINCIA[codigo]);
    return Boolean(NOMES_PROVINCIA[normalizarTexto(provincia.name)]);
  }

  function construirGeografia(dados) {
    var provinciasTodas = $.grep(lista(dados.provincias), provinciaNoAmbito);
    var idsProvincias = {};
    var provincias = $.map(provinciasTodas, function (provincia) {
      idsProvincias[String(provincia.id)] = true;
      return provincia;
    });
    var distritosTodas = $.grep(lista(dados.distritos), function (distrito) {
      return Boolean(idsProvincias[String(distrito.provinceId)]);
    });
    var idsDistritos = {};
    var distritos = $.map(distritosTodas, function (distrito) {
      idsDistritos[String(distrito.id)] = true;
      return distrito;
    });
    var postosTodas = $.grep(lista(dados.postos), function (posto) {
      return Boolean(idsDistritos[String(posto.districtId)]);
    });
    var idsPostos = {};
    var postos = $.map(postosTodas, function (posto) {
      idsPostos[String(posto.id)] = true;
      return posto;
    });
    var bairros = $.grep(lista(dados.bairros), function (bairro) {
      if (bairro.administrativePostId != null) {
        return Boolean(idsPostos[String(bairro.administrativePostId)]);
      }
      return Boolean(idsDistritos[String(bairro.districtId)]);
    });
    var nodes = [];
    var porChave = {};

    var distritosPorProvincia = {};
    $.each(distritos, function (_, distrito) {
      var chave = String(distrito.provinceId);
      if (!distritosPorProvincia[chave]) distritosPorProvincia[chave] = [];
      distritosPorProvincia[chave].push(distrito);
    });

    var postosPorDistrito = {};
    $.each(postos, function (_, posto) {
      var chave = String(posto.districtId);
      if (!postosPorDistrito[chave]) postosPorDistrito[chave] = [];
      postosPorDistrito[chave].push(posto);
    });

    var bairrosPorPosto = {};
    var bairrosPorDistrito = {};
    $.each(bairros, function (_, bairro) {
      if (bairro.administrativePostId != null) {
        var chavePosto = String(bairro.administrativePostId);
        if (!bairrosPorPosto[chavePosto]) bairrosPorPosto[chavePosto] = [];
        bairrosPorPosto[chavePosto].push(bairro);
      } else {
        var chaveDistrito = String(bairro.districtId);
        if (!bairrosPorDistrito[chaveDistrito]) bairrosPorDistrito[chaveDistrito] = [];
        bairrosPorDistrito[chaveDistrito].push(bairro);
      }
    });

    function adicionar(node) {
      nodes.push(node);
      porChave[node.key] = node;
      return node;
    }

    $.each(provincias, function (_, provincia) {
      var chaveProvincia = "PROVINCE:" + Number(provincia.id);
      var nomesProvincia = [provincia.name || ("Província #" + provincia.id)];
      adicionar({
        key: chaveProvincia,
        level: "PROVINCE",
        id: Number(provincia.id),
        name: provincia.name || ("Província #" + provincia.id),
        scope: { provinceId: Number(provincia.id) },
        ancestors: [chaveProvincia],
        caminho: "",
        procura: normalizarTexto(provincia.name)
      });

      $.each(distritosPorProvincia[String(provincia.id)] || [], function (_, distrito) {
        var chaveDistrito = "DISTRICT:" + Number(distrito.id);
        var nomesDistrito = nomesProvincia.concat(distrito.name || ("Distrito #" + distrito.id));
        var caminhoDistrito = nomesProvincia.join(" · ");
        adicionar({
          key: chaveDistrito,
          level: "DISTRICT",
          id: Number(distrito.id),
          name: distrito.name || ("Distrito #" + distrito.id),
          scope: { districtId: Number(distrito.id) },
          ancestors: [chaveProvincia, chaveDistrito],
          caminho: caminhoDistrito,
          procura: normalizarTexto(nomesDistrito.join(" "))
        });

        var postosDistrito = postosPorDistrito[String(distrito.id)] || [];
        var postosAdicionados = {};
        $.each(postosDistrito, function (_, posto) {
          var chavePosto = "ADMINISTRATIVE_POST:" + Number(posto.id);
          postosAdicionados[String(posto.id)] = true;
          var nomesPosto = nomesDistrito.concat(posto.name || ("Posto #" + posto.id));
          var caminhoPosto = nomesDistrito.join(" · ");
          adicionar({
            key: chavePosto,
            level: "ADMINISTRATIVE_POST",
            id: Number(posto.id),
            name: posto.name || ("Posto #" + posto.id),
            scope: { administrativePostId: Number(posto.id) },
            ancestors: [chaveProvincia, chaveDistrito, chavePosto],
            caminho: caminhoPosto,
            procura: normalizarTexto(nomesPosto.join(" "))
          });

          $.each(bairrosPorPosto[String(posto.id)] || [], function (_, bairro) {
            var chaveBairro = "NEIGHBORHOOD:" + Number(bairro.id);
            var nomesBairro = nomesPosto.concat(bairro.name || ("Bairro #" + bairro.id));
            adicionar({
              key: chaveBairro,
              level: "NEIGHBORHOOD",
              id: Number(bairro.id),
              name: bairro.name || ("Bairro #" + bairro.id),
              scope: { neighborhoodId: Number(bairro.id) },
              ancestors: [chaveProvincia, chaveDistrito, chavePosto, chaveBairro],
              caminho: nomesPosto.join(" · "),
              procura: normalizarTexto(nomesBairro.join(" "))
            });
          });
        });

        /* Bairros sem posto associado ou ligados a um posto de outro distrito. */
        var bairrosDirectos = (bairrosPorDistrito[String(distrito.id)] || []).slice();
        $.each(postosDistrito, function (_, posto) {
          bairrosDirectos = bairrosDirectos.concat(bairrosPorPosto[String(posto.id)] || []);
        });
        $.each(bairrosDirectos, function (_, bairro) {
          var chaveBairro = "NEIGHBORHOOD:" + Number(bairro.id);
          if (porChave[chaveBairro]) return;
          var nomesBairro = nomesDistrito.concat(bairro.name || ("Bairro #" + bairro.id));
          adicionar({
            key: chaveBairro,
            level: "NEIGHBORHOOD",
            id: Number(bairro.id),
            name: bairro.name || ("Bairro #" + bairro.id),
            scope: { neighborhoodId: Number(bairro.id) },
            ancestors: [chaveProvincia, chaveDistrito, chaveBairro],
            caminho: nomesDistrito.join(" · "),
            procura: normalizarTexto(nomesBairro.join(" "))
          });
        });
      });
    });

    /* Fallback para bairros de distritos não carregados. */
    $.each(bairros, function (_, bairro) {
      var chaveBairro = "NEIGHBORHOOD:" + Number(bairro.id);
      if (porChave[chaveBairro]) return;
      var nomes = [bairro.name || ("Bairro #" + bairro.id)];
      adicionar({
        key: chaveBairro,
        level: "NEIGHBORHOOD",
        id: Number(bairro.id),
        name: bairro.name || ("Bairro #" + bairro.id),
        scope: { neighborhoodId: Number(bairro.id) },
        ancestors: [chaveBairro],
        caminho: "",
        procura: normalizarTexto(nomes.join(" "))
      });
    });

    return { nodes: nodes, porChave: porChave };
  }

  function carregarGeografia() {
    if (geografia) return $.Deferred().resolve(geografia).promise();
    if (pedidoGeografia) return pedidoGeografia;
    var pronto = $.Deferred();
    pedidoGeografia = pronto.promise();
    $.when(
      pedir("provincias"),
      pedir("distritos"),
      pedir("postosAdministrativos"),
      pedir("bairros")
    ).done(function (provincias, distritos, postos, bairros) {
      geografia = construirGeografia({
        provincias: provincias,
        distritos: distritos,
        postos: postos,
        bairros: bairros
      });
      pronto.resolve(geografia);
    }).fail(function (xhr) {
      pedidoGeografia = null;
      pronto.reject(xhr);
    });
    return pedidoGeografia;
  }

  function estadoOpcoes(opcoes) {
    opcoes = opcoes || {};
    return {
      existentes: lista(opcoes.existentes),
      irmaos: lista(opcoes.irmaos),
      entidadeEscopos: lista(opcoes.entidadeEscopos),
      exigirConteudoEntidade: Boolean(opcoes.exigirConteudoEntidade),
      permitirCopiaEntidade: Boolean(opcoes.permitirCopiaEntidade)
    };
  }

  function recalcular(state) {
    state.chavesExistentes = chavesDe(state.opcoes.existentes);
    state.chavesIrmaos = chavesDe(state.opcoes.irmaos);
    state.chavesEntidade = chavesDe(state.opcoes.entidadeEscopos);
  }

  function estadoNo(state, node) {
    if (state.opcoes.exigirConteudoEntidade) {
      if (!state.opcoes.entidadeEscopos.length) {
        return {
          disponivel: false,
          codigo: "OUTSIDE_ENTITY_SCOPE",
          mensagem: "A entidade ainda não tem âmbito territorial definido"
        };
      }
      var dentro = false;
      $.each(node.ancestors || [], function (_, chave) {
        if (state.chavesEntidade[chave]) {
          dentro = true;
          return false;
        }
        return true;
      });
      if (!dentro) {
        return {
          disponivel: false,
          codigo: "OUTSIDE_ENTITY_SCOPE",
          mensagem: "Fora do âmbito territorial da entidade"
        };
      }
    }
    if (state.chavesExistentes[node.key]) {
      return {
        disponivel: false,
        codigo: "ALREADY_EXISTS",
        mensagem: "Já existe neste âmbito"
      };
    }
    if (state.chavesIrmaos[node.key]) {
      return {
        disponivel: false,
        codigo: "SIBLING_DERIVATION",
        mensagem: "Já atribuído a outra derivação"
      };
    }
    if (state.conflitos[node.key]) {
      return {
        disponivel: false,
        codigo: state.conflitos[node.key].code,
        mensagem: state.conflitos[node.key].msg
      };
    }
    return { disponivel: true };
  }

  function atualizarContagem($bloco, state) {
    var total = Object.keys(state.seleccionados).filter(function (chave) {
      return Boolean(state.seleccionados[chave]);
    }).length;
    $bloco.find("[data-escopo-contagem]").text(
      total + (total === 1 ? " âmbito seleccionado" : " âmbitos seleccionados")
    );
  }

  function renderizarLinhas($bloco, state) {
    var $lista = $bloco.find("[data-escopo-lista]");
    if (!$lista.length) return;
    var filtro = normalizarTexto(state.filtro);
    $lista.empty();
    var visiveis = 0;
    $.each(state.nodes, function (_, node) {
      var estado = estadoNo(state, node);
      var combina = !filtro || node.procura.indexOf(filtro) !== -1;
      if (!combina) return;
      visiveis += 1;
      var nivel = 0;
      if (node.level === "DISTRICT") nivel = 1;
      else if (node.level === "ADMINISTRATIVE_POST") nivel = 2;
      else if (node.level === "NEIGHBORHOOD") nivel = 3;
      var $opcao = $("<label>").addClass("territorio-opcao territorio-opcao--nivel-" + nivel)
        .attr("data-escopo-chave", node.key)
        .attr("data-escopo-nivel", node.level);
      if (!estado.disponivel) {
        $opcao.addClass("territorio-opcao--indisponivel territorio-opcao--" +
          String(estado.codigo || "").toLowerCase());
      }
      var $check = $("<input>").attr({
        type: "checkbox",
        "data-escopo-opcao": "",
        value: node.key
      }).prop("checked", Boolean(state.seleccionados[node.key]) && estado.disponivel)
        .prop("disabled", !estado.disponivel);
      var $texto = $("<span>").addClass("territorio-opcao__texto");
      var nivelNome = ZELA.dominio ? ZELA.dominio.rotularNivelEscopo(node.level) : "";
      $texto.append(
        $("<strong>").append($("<span>").addClass("territorio-opcao__nivel").text(nivelNome))
          .append(document.createTextNode(node.name))
      );
      if (node.caminho) {
        $texto.append($("<small>").text(node.caminho));
      }
      $opcao.append($check).append($texto);
      if (!estado.disponivel) {
        $opcao.append($("<span>").addClass("territorio-opcao__estado").text(estado.mensagem));
      }
      $lista.append($opcao);
    });
    if (!visiveis) {
      $lista.append($("<p>").addClass("texto-suave texto-pequeno")
        .text("Nenhum território corresponde à pesquisa."));
    }
    var $todos = $bloco.find("[data-escopo-todos]");
    var disponiveisVisiveis = $lista.find("input[data-escopo-opcao]:not(:disabled)").length;
    $todos.prop("disabled", !disponiveisVisiveis)
      .text(disponiveisVisiveis ? "Seleccionar todos (" + disponiveisVisiveis + ")" : "Seleccionar todos");
    $bloco.find("[data-escopo-limpar]").prop("disabled",
      !Object.keys(state.seleccionados).some(function (chave) { return state.seleccionados[chave]; }));
    var $copiar = $bloco.find("[data-escopo-copiar]");
    var podeCopiar = state.opcoes.permitirCopiaEntidade &&
      state.opcoes.entidadeEscopos.length > 0;
    $copiar.prop("hidden", !podeCopiar);
    atualizarContagem($bloco, state);
  }

  function montarEstrutura($bloco, state) {
    $bloco.attr("data-escopo-territorio", "").removeClass("campo--erro");
    $bloco.html(
      '<div class="territorio-picker">' +
        '<div class="territorio-picker__barra">' +
          '<input class="input" type="search" data-escopo-pesquisa ' +
            'placeholder="Pesquisar província, distrito, posto ou bairro" ' +
            'aria-label="Pesquisar território">' +
          '<span class="territorio-picker__contagem" data-escopo-contagem></span>' +
        '</div>' +
        '<div class="territorio-picker__ferramentas">' +
          '<button class="btn btn--pequeno btn--texto" type="button" data-escopo-todos>Seleccionar todos</button>' +
          '<button class="btn btn--pequeno btn--texto" type="button" data-escopo-limpar>Limpar</button>' +
          '<button class="btn btn--pequeno btn--texto" type="button" data-escopo-copiar hidden>' +
            'Copiar âmbitos da entidade</button>' +
        '</div>' +
        '<div class="territorio-picker__lista" data-escopo-lista role="group" ' +
          'aria-label="Territórios disponíveis"></div>' +
      '</div>'
    );
    renderizarLinhas($bloco, state);
  }

  function montar($bloco, opcoes) {
    if (!$bloco || !$bloco.length) return;
    var state = {
      opcoes: estadoOpcoes(opcoes),
      seleccionados: {},
      conflitos: {},
      filtro: "",
      nodes: [],
      porChave: {},
      geografia: null
    };
    recalcular(state);
    $bloco.data("escopoPicker", state);
    $bloco.attr("data-escopo-territorio", "").removeClass("campo--erro");
    $bloco.html('<p class="texto-suave texto-pequeno">A carregar territórios…</p>');
    carregarGeografia()
      .done(function (dados) {
        if ($bloco.data("escopoPicker") !== state) return;
        state.geografia = dados;
        state.nodes = dados.nodes;
        state.porChave = dados.porChave;
        montarEstrutura($bloco, state);
      })
      .fail(function () {
        if ($bloco.data("escopoPicker") !== state) return;
        $bloco.html('<p class="aviso aviso--erro">Não foi possível carregar os territórios.</p>');
      });
  }

  function ler($bloco) {
    if (!$bloco || !$bloco.length) return null;
    var state = $bloco.data("escopoPicker");
    if (!state) return null;
    var scopes = [];
    $.each(state.nodes, function (_, node) {
      if (!state.seleccionados[node.key]) return;
      if (!estadoNo(state, node).disponivel) return;
      scopes.push($.extend({}, node.scope));
    });
    return scopes.length ? scopes : null;
  }

  function marcarConflitos($bloco, conflitos) {
    if (!$bloco || !$bloco.length) return;
    var state = $bloco.data("escopoPicker");
    if (!state) return;
    $.each(lista(conflitos), function (_, conflito) {
      var chave = chaveScope(conflito.scope);
      if (!chave) return;
      state.conflitos[chave] = {
        code: conflito.code || "CONFLICT",
        msg: conflito.msg || "Conflito de âmbito territorial"
      };
      delete state.seleccionados[chave];
    });
    renderizarLinhas($bloco, state);
  }

  function mensagemConflitos(conflitos) {
    var mensagens = [];
    $.each(lista(conflitos), function (_, conflito) {
      var msg = conflito && conflito.msg ? conflito.msg : "";
      if (msg && mensagens.indexOf(msg) === -1) mensagens.push(msg);
    });
    if (!mensagens.length) return "";
    return "Nenhum âmbito foi adicionado. " + mensagens.join(" ");
  }

  function blocoDe(elemento) {
    return $(elemento).closest("[data-escopo-territorio]");
  }

  $(document).on("input", "[data-escopo-pesquisa]", function () {
    var $bloco = blocoDe(this);
    var state = $bloco.data("escopoPicker");
    if (!state) return;
    state.filtro = $(this).val() || "";
    renderizarLinhas($bloco, state);
  });

  function actualizarMarcacao($bloco, state) {
    $bloco.find("[data-escopo-opcao]").each(function () {
      var chave = $(this).val();
      $(this).prop("checked", Boolean(state.seleccionados[chave]) &&
        estadoNo(state, state.porChave[chave]).disponivel);
    });
    atualizarContagem($bloco, state);
    $bloco.find("[data-escopo-limpar]").prop("disabled",
      !Object.keys(state.seleccionados).some(function (chave) { return state.seleccionados[chave]; }));
  }

  $(document).on("change", "[data-escopo-opcao]", function () {
    var $opcao = $(this);
    var $bloco = blocoDe(this);
    var state = $bloco.data("escopoPicker");
    if (!state) return;
    var chave = $opcao.val();
    if ($opcao.prop("checked")) {
      delete state.conflitos[chave];
      state.seleccionados[chave] = true;
    } else {
      delete state.seleccionados[chave];
    }
    actualizarContagem($bloco, state);
    $bloco.find("[data-escopo-limpar]").prop("disabled",
      !Object.keys(state.seleccionados).some(function (chaveSel) { return state.seleccionados[chaveSel]; }));
  });

  $(document).on("click", "[data-escopo-todos]", function () {
    var $bloco = blocoDe(this);
    var state = $bloco.data("escopoPicker");
    if (!state) return;
    var filtro = normalizarTexto(state.filtro);
    var disponiveis = [];
    $.each(state.nodes, function (_, node) {
      if (filtro && node.procura.indexOf(filtro) === -1) return;
      if (!estadoNo(state, node).disponivel) return;
      disponiveis.push(node);
    });
    if (!disponiveis.length) return;
    var novas = $.grep(disponiveis, function (node) {
      return !state.seleccionados[node.key];
    });
    if (Object.keys(state.seleccionados).length + novas.length > 500) {
      admin.toast("Seleccione no máximo 500 âmbitos por lote.", "erro");
      return;
    }
    $.each(disponiveis, function (_, node) {
      delete state.conflitos[node.key];
      state.seleccionados[node.key] = true;
    });
    actualizarMarcacao($bloco, state);
  });

  $(document).on("click", "[data-escopo-limpar]", function () {
    var $bloco = blocoDe(this);
    var state = $bloco.data("escopoPicker");
    if (!state) return;
    state.seleccionados = {};
    state.conflitos = {};
    actualizarMarcacao($bloco, state);
  });

  $(document).on("click", "[data-escopo-copiar]", function () {
    var $bloco = blocoDe(this);
    var state = $bloco.data("escopoPicker");
    if (!state) return;
    var copiados = 0;
    $.each(state.opcoes.entidadeEscopos, function (_, scope) {
      var chave = chaveScope(scope);
      var node = state.porChave[chave];
      if (!node || !estadoNo(state, node).disponivel) return;
      state.seleccionados[chave] = true;
      copiados += 1;
    });
    actualizarMarcacao($bloco, state);
    if (copiados) {
      admin.toast(copiados + (copiados === 1
        ? " âmbito da entidade seleccionado."
        : " âmbitos da entidade seleccionados."));
    } else {
      admin.toast("Não há âmbitos da entidade disponíveis para copiar.", "erro");
    }
  });

  /* Lista de âmbitos (chips com remoção) reutilizada por entidades e derivações */
  function renderizarLista($lista, escopos, opcoes) {
    if (!$lista || !$lista.length) return;
    opcoes = opcoes || {};
    $lista.empty();
    if (!escopos || !escopos.length) {
      $lista.append($("<span>").addClass("texto-suave texto-pequeno")
        .text(opcoes.vazio || "Sem âmbitos territoriais definidos."));
      return;
    }
    $.each(escopos, function (_, scope) {
      var $tag = $("<span>").addClass("chip chip--pequeno").text(admin.escopoTexto(scope));
      if (opcoes.removerAtributo) {
        var $remover = $("<button>").attr({
          type: "button",
          "aria-label": "Remover âmbito " + admin.escopoTexto(scope),
          "data-remover-escopo": scope.id
        }).text(" ×").css({
          border: "0", background: "transparent", color: "inherit", cursor: "pointer", padding: "0 0 0 4px"
        });
        $remover.attr(opcoes.removerAtributo, scope.id);
        if (opcoes.removerEntidade) $remover.attr("data-entidade-escopo", opcoes.removerEntidade);
        if (opcoes.removerDerivacao) $remover.attr("data-derivacao-escopo", opcoes.removerDerivacao);
        $tag.append($remover);
      }
      $lista.append($tag);
    });
  }

  admin.escopos = {
    montar: montar,
    ler: ler,
    lista: renderizarLista,
    marcarConflitos: marcarConflitos,
    mensagemConflitos: mensagemConflitos,
    chaveScope: chaveScope,
    provincias: function () { return carregarGeografia(); }
  };
})(window, jQuery);
