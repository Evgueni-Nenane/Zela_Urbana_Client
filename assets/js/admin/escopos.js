/* Zela Urbana · administração (âmbitos territoriais)
   Selectores em cascata de província, distrito, posto administrativo e
   bairro, partilhados pela gestão de entidades e derivações. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA;
  var admin = ZELA.admin;
  var API = admin.api();
  var cache = { provincias: null, distritos: {}, postos: {}, bairros: {} };

  function apiPronta(nome) {
    return API && typeof API[nome] === "function";
  }

  function carregarProvincias() {
    if (cache.provincias) return $.Deferred().resolve(cache.provincias).promise();
    if (!apiPronta("provincias")) return $.Deferred().reject().promise();
    return API.provincias().then(function (dados) {
      cache.provincias = $.isArray(dados) ? dados : [];
      return cache.provincias;
    });
  }

  function carregarDistritos(provinceId) {
    var chave = String(provinceId || "");
    if (!chave || !apiPronta("distritos")) return $.Deferred().resolve([]).promise();
    if (cache.distritos[chave]) return $.Deferred().resolve(cache.distritos[chave]).promise();
    return API.distritos(provinceId).then(function (dados) {
      cache.distritos[chave] = $.isArray(dados) ? dados : [];
      return cache.distritos[chave];
    });
  }

  function carregarPostos(districtId) {
    var chave = String(districtId || "");
    if (!chave || !apiPronta("postosAdministrativos")) return $.Deferred().resolve([]).promise();
    if (cache.postos[chave]) return $.Deferred().resolve(cache.postos[chave]).promise();
    return API.postosAdministrativos(districtId).then(function (dados) {
      cache.postos[chave] = $.isArray(dados) ? dados : [];
      return cache.postos[chave];
    });
  }

  function carregarBairros(districtId) {
    var chave = String(districtId || "");
    if (!chave || !apiPronta("bairros")) return $.Deferred().resolve([]).promise();
    if (cache.bairros[chave]) return $.Deferred().resolve(cache.bairros[chave]).promise();
    return API.bairros(districtId).then(function (dados) {
      cache.bairros[chave] = $.isArray(dados) ? dados : [];
      return cache.bairros[chave];
    });
  }

  function preencher($select, itens, textoVazio, desactivar) {
    var actual = $select.val();
    $select.empty().append($("<option>").val("").text(textoVazio));
    $.each(itens || [], function (_, item) {
      $("<option>").val(item.id).text(item.name || ("#" + item.id)).appendTo($select);
    });
    if (actual && $select.find("option").filter(function () { return $(this).val() === actual; }).length) {
      $select.val(actual);
    }
    $select.prop("disabled", Boolean(desactivar));
  }

  function montar($bloco, opcoes) {
    if (!$bloco || !$bloco.length) return;
    opcoes = opcoes || {};
    var prefixo = opcoes.prefixo || "";
    $bloco.attr("data-escopo-territorio", "");
    $bloco.html(
      '<div class="campo-duplo">' +
        '<label class="campo"><span class="campo__rotulo">Província *</span>' +
          '<select class="select" name="' + prefixo + 'provinceId" data-territorio="province">' +
          '<option value="">Escolher província</option></select></label>' +
        '<label class="campo"><span class="campo__rotulo">Distrito</span>' +
          '<select class="select" name="' + prefixo + 'districtId" data-territorio="district" disabled>' +
          '<option value="">Escolher distrito</option></select></label>' +
      '</div>' +
      '<div class="campo-duplo">' +
        '<label class="campo"><span class="campo__rotulo">Posto administrativo</span>' +
          '<select class="select" name="' + prefixo + 'administrativePostId" data-territorio="administrativePost" disabled>' +
          '<option value="">Escolher posto administrativo</option></select></label>' +
        '<label class="campo"><span class="campo__rotulo">Bairro</span>' +
          '<select class="select" name="' + prefixo + 'neighborhoodId" data-territorio="neighborhood" disabled>' +
          '<option value="">Escolher bairro</option></select></label>' +
      '</div>' +
      '<span class="campo__ajuda">Escolha o nível territorial mais específico pretendido. O âmbito é gravado nesse nível.</span>'
    );
    $bloco.removeClass("campo--erro");
    carregarProvincias()
      .done(function (provincias) {
        preencher($bloco.find("[data-territorio='province']"), provincias, "Escolher província", false);
      })
      .fail(function () {
        preencher($bloco.find("[data-territorio='province']"), [], "Províncias indisponíveis", true);
      });
  }

  function limparSeleccao($bloco, nivel) {
    if (nivel === "district") {
      preencher($bloco.find("[data-territorio='district']"), [], "Escolher distrito", true);
      limparSeleccao($bloco, "administrativePost");
    } else if (nivel === "administrativePost") {
      preencher($bloco.find("[data-territorio='administrativePost']"), [], "Escolher posto administrativo", true);
      limparSeleccao($bloco, "neighborhood");
    } else if (nivel === "neighborhood") {
      preencher($bloco.find("[data-territorio='neighborhood']"), [], "Escolher bairro", true);
    }
  }

  function ler($bloco) {
    if (!$bloco || !$bloco.length) return null;
    var provinceId = Number($bloco.find("[data-territorio='province']").val());
    var districtId = Number($bloco.find("[data-territorio='district']").val());
    var postId = Number($bloco.find("[data-territorio='administrativePost']").val());
    var neighborhoodId = Number($bloco.find("[data-territorio='neighborhood']").val());
    if (!provinceId) return null;
    if (neighborhoodId) return { neighborhoodId: neighborhoodId };
    if (postId) return { administrativePostId: postId };
    if (districtId) return { districtId: districtId };
    return { provinceId: provinceId };
  }

  $(document).on("change", "[data-escopo-territorio] [data-territorio='province']", function () {
    var $bloco = $(this).closest("[data-escopo-territorio]");
    var provinceId = $(this).val();
    limparSeleccao($bloco, "district");
    if (!provinceId) return;
    var $distrito = $bloco.find("[data-territorio='district']");
    $distrito.empty().append($("<option>").val("").text("A carregar distritos…")).prop("disabled", true);
    carregarDistritos(provinceId)
      .done(function (lista) {
        preencher($distrito, lista, "Escolher distrito", !lista.length);
      })
      .fail(function () {
        preencher($distrito, [], "Distritos indisponíveis", true);
      });
  });

  $(document).on("change", "[data-escopo-territorio] [data-territorio='district']", function () {
    var $bloco = $(this).closest("[data-escopo-territorio]");
    var districtId = $(this).val();
    limparSeleccao($bloco, "administrativePost");
    if (!districtId) return;
    var $posto = $bloco.find("[data-territorio='administrativePost']");
    var $bairro = $bloco.find("[data-territorio='neighborhood']");
    $posto.empty().append($("<option>").val("").text("A carregar postos…")).prop("disabled", true);
    carregarPostos(districtId).done(function (postos) {
      preencher($posto, postos, "Escolher posto administrativo", !postos.length);
    }).fail(function () {
      preencher($posto, [], "Postos indisponíveis", true);
    });
    carregarBairros(districtId).done(function (bairros) {
      preencher($bairro, bairros, "Escolher bairro", !bairros.length);
    }).fail(function () {
      preencher($bairro, [], "Bairros indisponíveis", true);
    });
  });

  $(document).on("change", "[data-escopo-territorio] [data-territorio='administrativePost']", function () {
    var $bloco = $(this).closest("[data-escopo-territorio]");
    var districtId = $bloco.find("[data-territorio='district']").val();
    var postId = $(this).val();
    var $bairro = $bloco.find("[data-territorio='neighborhood']");
    if (!districtId) return;
    if (postId && apiPronta("bairros")) {
      carregarBairros(districtId).done(function (todos) {
        var filtrados = $.grep(todos, function (item) {
          return String(item.administrativePostId) === String(postId);
        });
        preencher($bairro, filtrados, "Escolher bairro", !filtrados.length);
      });
    } else {
      limparSeleccao($bloco, "neighborhood");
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
    provincias: carregarProvincias
  };
})(window, jQuery);
