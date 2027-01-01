/* Zela Urbana · pedidos internos
   Contrato normalizado para leituras e escritas. Os consumidores recebem
   sempre um resultado explícito (sucesso, falha, incerto ou cancelado) e não
   observam directamente o jqXHR nem repetem a classificação de erros.
   Leituras idênticas em curso são deduplicadas por chave e as respostas de
   gerações substituídas são ignoradas. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};

  var TEMPOS = {
    leitura: 15000,
    escrita: 20000,
    ficheiros: 60000
  };

  var emCurso = {};
  var geracoes = {};
  var ultimos = {};

  function resultado(situacao, opcoes) {
    opcoes = opcoes || {};
    return {
      situacao: situacao,
      dados: situacao === "sucesso" ? (opcoes.dados === undefined ? null : opcoes.dados) : null,
      erro: situacao === "falha" || situacao === "incerto" ? (opcoes.erro || null) : null,
      origem: opcoes.origem || "",
      geracao: opcoes.geracao || 0
    };
  }

  function mensagemPadrao(xhr) {
    if (window.ZelaAPI && typeof window.ZelaAPI.mensagemErro === "function") {
      return window.ZelaAPI.mensagemErro(xhr);
    }
    return "Algo não correu como esperado. Tente novamente.";
  }

  function classificarErro(xhr, tipo, tempoEsgotado) {
    var status = xhr && typeof xhr.status === "number" ? xhr.status : Number(xhr && xhr.status) || 0;
    if (tempoEsgotado) {
      return {
        mensagem: tipo === "leitura" ?
          "O serviço demorou demasiado a responder. Tente novamente." :
          "O tempo de espera terminou antes de o serviço confirmar a operação.",
        classificacao: "tempo",
        status: 0
      };
    }
    var classificacao = "http";
    if (!status) classificacao = "ligacao";
    else if (status === 408) classificacao = "tempo";
    else if (status === 404) classificacao = "nao-encontrado";
    else if (status === 401 || status === 403) classificacao = "permissao";
    else if (status >= 500) classificacao = "servidor";
    return {
      mensagem: mensagemPadrao(xhr),
      classificacao: classificacao,
      status: status
    };
  }

  function falhaConhecida(status) {
    return status === 400 || status === 401 || status === 403 || status === 404 ||
      status === 409 || status === 422;
  }

  function situacaoDaFalha(tipo, erro) {
    if (tipo !== "escrita" && tipo !== "ficheiros") return "falha";
    if (erro.classificacao === "tempo" || erro.classificacao === "ligacao" ||
        erro.classificacao === "servidor" || erro.status === 408 || !erro.status) {
      return "incerto";
    }
    return falhaConhecida(erro.status) ? "falha" : "incerto";
  }

  function executar(fabricante, opcoes) {
    opcoes = opcoes || {};
    var tipo = opcoes.tipo || "leitura";
    var origem = opcoes.origem || "";
    var geracao = opcoes.geracao || 0;
    var $resultado = $.Deferred();
    var concluido = false;
    var temporizador = null;
    var pedido = fabricante();

    if (!pedido || typeof pedido.done !== "function" || typeof pedido.fail !== "function") {
      throw new Error("O fabricante do pedido deve devolver um jqXHR ou promessa compatível.");
    }

    function limparTemporizador() {
      if (temporizador) {
        window.clearTimeout(temporizador);
        temporizador = null;
      }
    }

    function finalizar(res) {
      if (concluido) return;
      concluido = true;
      limparTemporizador();
      $resultado.resolve(res);
    }

    function falhar(xhr, texto, tempoEsgotado) {
      if (concluido) return;
      if (texto === "abort" && !tempoEsgotado) {
        finalizar(resultado("cancelado", { origem: origem, geracao: geracao }));
        return;
      }
      var erro = classificarErro(xhr, tipo, tempoEsgotado);
      finalizar(resultado(situacaoDaFalha(tipo, erro), {
        erro: erro,
        origem: origem,
        geracao: geracao
      }));
    }

    var tempo = opcoes.tempo === 0 ? 0 : (opcoes.tempo || TEMPOS[tipo] || TEMPOS.leitura);
    if (tempo > 0) {
      temporizador = window.setTimeout(function () {
        temporizador = null;
        if (concluido) return;
        falhar(pedido, "timeout", true);
        if (pedido && typeof pedido.abort === "function") {
          try {
            pedido.abort();
          } catch (erro) {
            /* o resultado já foi normalizado como tempo esgotado */
          }
        }
      }, tempo);
    }

    pedido.done(function (dados) {
      if (concluido) return;
      finalizar(resultado("sucesso", {
        dados: dados,
        origem: origem,
        geracao: geracao
      }));
    }).fail(function (xhr, texto) {
      falhar(xhr, texto, false);
    });

    return $resultado.promise();
  }

  function ler(chave, fabricante, opcoes) {
    opcoes = opcoes || {};
    if (!opcoes.forcar && emCurso[chave]) return emCurso[chave].promessa;

    var geracao = (geracoes[chave] || 0) + 1;
    geracoes[chave] = geracao;
    delete ultimos[chave];

    var $resultado = $.Deferred();
    var entrada = {
      geracao: geracao,
      promessa: $resultado.promise()
    };
    emCurso[chave] = entrada;

    var pedido;
    try {
      pedido = executar(fabricante, {
        tipo: "leitura",
        origem: opcoes.origem || chave,
        geracao: geracao,
        tempo: opcoes.tempo
      });
    } catch (erro) {
      /* Erros de programação no fabricante propagam-se e não deixam a chave presa. */
      if (emCurso[chave] === entrada) delete emCurso[chave];
      throw erro;
    }

    pedido.done(function (res) {
      if (emCurso[chave] === entrada) delete emCurso[chave];
      if (geracoes[chave] !== geracao) {
        $resultado.resolve(resultado("cancelado", {
          origem: res.origem,
          geracao: geracao
        }));
        return;
      }
      if (res.situacao !== "cancelado") ultimos[chave] = res;
      $resultado.resolve(res);
    });

    return entrada.promessa;
  }

  function invalidar(chave) {
    if (chave === undefined || chave === null) {
      var conhecidas = {};
      $.each(emCurso, function (nome) { conhecidas[nome] = true; });
      $.each(ultimos, function (nome) { conhecidas[nome] = true; });
      $.each(conhecidas, function (nome) {
        geracoes[nome] = (geracoes[nome] || 0) + 1;
      });
      emCurso = {};
      ultimos = {};
      return;
    }
    geracoes[chave] = (geracoes[chave] || 0) + 1;
    delete emCurso[chave];
    delete ultimos[chave];
  }

  function ultimo(chave) {
    return ultimos[chave] || null;
  }

  function estaEmCurso(chave) {
    return Boolean(emCurso[chave]);
  }

  function escrever(fabricante, opcoes) {
    opcoes = opcoes || {};
    return executar(fabricante, {
      tipo: opcoes.tipo === "ficheiros" ? "ficheiros" : "escrita",
      origem: opcoes.origem || "escrita",
      geracao: opcoes.geracao || 0,
      tempo: opcoes.tempo
    });
  }

  ZELA.pedidos = {
    tempos: TEMPOS,
    executar: executar,
    ler: ler,
    escrever: escrever,
    invalidar: invalidar,
    ultimo: ultimo,
    estaEmCurso: estaEmCurso
  };
})(window, jQuery);
