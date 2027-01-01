"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function criarDiferido() {
  let estado = "pendente";
  let valor;
  const concluidos = [];
  const falhados = [];
  const sempre = [];

  const diferido = {
    resolve(resultado) {
      if (estado !== "pendente") return diferido;
      estado = "resolvido";
      valor = resultado;
      concluidos.slice().forEach((callback) => callback(valor));
      sempre.slice().forEach((callback) => callback(valor));
      return diferido;
    },
    reject(erro) {
      if (estado !== "pendente") return diferido;
      estado = "rejeitado";
      valor = erro;
      falhados.slice().forEach((callback) => callback(valor));
      sempre.slice().forEach((callback) => callback(valor));
      return diferido;
    },
    done(callback) {
      if (estado === "resolvido") callback(valor);
      else if (estado === "pendente") concluidos.push(callback);
      return diferido;
    },
    fail(callback) {
      if (estado === "rejeitado") callback(valor);
      else if (estado === "pendente") falhados.push(callback);
      return diferido;
    },
    always(callback) {
      if (estado !== "pendente") callback(valor);
      else sempre.push(callback);
      return diferido;
    },
    then(onOk, onErr) {
      const seguinte = criarDiferido();
      diferido.done((resultado) => {
        if (typeof onOk !== "function") {
          seguinte.resolve(resultado);
          return;
        }
        try {
          const devolvido = onOk(resultado);
          if (devolvido && typeof devolvido.done === "function") {
            devolvido.done((valorFinal) => seguinte.resolve(valorFinal))
              .fail((erroFinal) => seguinte.reject(erroFinal));
          } else {
            seguinte.resolve(devolvido);
          }
        } catch (erro) {
          seguinte.reject(erro);
        }
      });
      diferido.fail((erro) => {
        if (typeof onErr !== "function") {
          seguinte.reject(erro);
          return;
        }
        try {
          seguinte.resolve(onErr(erro));
        } catch (falha) {
          seguinte.reject(falha);
        }
      });
      return seguinte.promise();
    },
    promise() {
      return {
        done: diferido.done,
        fail: diferido.fail,
        always: diferido.always,
        then: diferido.then
      };
    }
  };
  return diferido;
}

function pedidoControlado() {
  const diferido = criarDiferido();
  const promessa = diferido.promise();
  let abortar = null;
  const jq = {
    done: (callback) => { promessa.done(callback); return jq; },
    fail: (callback) => { promessa.fail(callback); return jq; },
    always: (callback) => { promessa.always(callback); return jq; },
    abort: () => {
      if (typeof abortar === "function") abortar();
    }
  };
  return {
    jq,
    resolver: (dados) => diferido.resolve(dados),
    rejeitar: (xhr) => diferido.reject(xhr),
    aoAbortar: (callback) => { abortar = callback; }
  };
}

function carregarPedidos() {
  const contexto = {
    window: null,
    setTimeout,
    clearTimeout,
    ZelaAPI: {
      mensagemErro(xhr) {
        if (xhr && xhr.mensagem) return xhr.mensagem;
        return "Erro normalizado";
      }
    },
    jQuery: {
      Deferred: criarDiferido,
      each(objeto, callback) {
        Object.keys(objeto).forEach((chave) => callback(chave, objeto[chave]));
      }
    }
  };
  contexto.window = contexto;
  const ficheiro = path.join(__dirname, "..", "assets", "js", "nucleo", "pedidos.js");
  vm.runInNewContext(fs.readFileSync(ficheiro, "utf8"), contexto);
  return contexto.ZELA.pedidos;
}

function esperarPromessa(promessa) {
  return new Promise((resolve) => promessa.done((resultado) => resolve(resultado)));
}

test("leitura bem-sucedida devolve sucesso normalizado", async () => {
  const pedidos = carregarPedidos();
  const pedido = pedidoControlado();
  const promessa = pedidos.ler("lista", () => pedido.jq, { origem: "teste" });
  pedido.resolver([{ id: "ZP-1" }]);
  const resultado = await esperarPromessa(promessa);
  assert.equal(resultado.situacao, "sucesso");
  assert.deepEqual(resultado.dados, [{ id: "ZP-1" }]);
  assert.equal(resultado.erro, null);
  assert.equal(resultado.origem, "teste");
  assert.equal(pedidos.ultimo("lista"), resultado);
});

test("falha de leitura resolve com resultado explícito e não rejeita", async () => {
  const pedidos = carregarPedidos();
  const pedido = pedidoControlado();
  const promessa = pedidos.ler("detalhe", () => pedido.jq);
  pedido.rejeitar({ status: 404, mensagem: "Protocolo inexistente" });
  const resultado = await esperarPromessa(promessa);
  assert.equal(resultado.situacao, "falha");
  assert.equal(resultado.dados, null);
  assert.equal(resultado.erro.status, 404);
  assert.equal(resultado.erro.classificacao, "nao-encontrado");
  assert.equal(resultado.erro.mensagem, "Protocolo inexistente");
});

test("timeout de leitura é classificado como tempo esgotado", async () => {
  const pedidos = carregarPedidos();
  const pedido = pedidoControlado();
  const promessa = pedidos.ler("lenta", () => pedido.jq, { tempo: 5 });
  const resultado = await esperarPromessa(promessa);
  assert.equal(resultado.situacao, "falha");
  assert.equal(resultado.erro.classificacao, "tempo");
  assert.match(resultado.erro.mensagem, /demorou demasiado/i);
});

test("escritas distinguem falha conhecida de resultado incerto", async () => {
  const pedidos = carregarPedidos();
  const rejeitado = pedidoControlado();
  const erroConhecido = esperarPromessa(pedidos.escrever(() => rejeitado.jq));
  rejeitado.rejeitar({ status: 422, mensagem: "Dados inválidos" });
  const falha = await erroConhecido;
  assert.equal(falha.situacao, "falha");
  assert.equal(falha.erro.status, 422);

  const servidor = pedidoControlado();
  const semConfirmacao = esperarPromessa(pedidos.escrever(() => servidor.jq));
  servidor.rejeitar({ status: 500, mensagem: "Sem resposta" });
  const incerta = await semConfirmacao;
  assert.equal(incerta.situacao, "incerto");
  assert.equal(incerta.erro.status, 500);
});

test("leituras classificam qualquer falha HTTP ou de ligação como falha", async () => {
  const pedidos = carregarPedidos();
  for (const status of [401, 403, 500, 0]) {
    const pedido = pedidoControlado();
    const promessa = pedidos.ler("falha-" + status, () => pedido.jq);
    pedido.rejeitar({ status, mensagem: "Falhou" });
    const resultado = await esperarPromessa(promessa);
    assert.equal(resultado.situacao, "falha", `status ${status} deve ser falha em leitura`);
    assert.equal(resultado.erro.status, status);
    assert.equal(resultado.dados, null);
  }
});

test("escritas classificam rejeição conhecida como falha e ambiguidade como incerto", async () => {
  const pedidos = carregarPedidos();
  const casos = [
    { status: 400, esperado: "falha" },
    { status: 401, esperado: "falha" },
    { status: 403, esperado: "falha" },
    { status: 404, esperado: "falha" },
    { status: 409, esperado: "falha" },
    { status: 422, esperado: "falha" },
    { status: 408, esperado: "incerto" },
    { status: 500, esperado: "incerto" },
    { status: 0, esperado: "incerto" }
  ];
  for (const caso of casos) {
    let chamadas = 0;
    const pedido = pedidoControlado();
    const promessa = pedidos.escrever(() => {
      chamadas += 1;
      return pedido.jq;
    });
    pedido.rejeitar({ status: caso.status, mensagem: "Resposta" });
    const resultado = await esperarPromessa(promessa);
    assert.equal(resultado.situacao, caso.esperado, `status ${caso.status}`);
    assert.equal(chamadas, 1, "a escrita não deve ser repetida automaticamente");
  }
});

test("envio de fotografias classifica rejeições conhecidas e ambiguidades", async () => {
  const pedidos = carregarPedidos();
  const casos = [
    { tipo: "ficheiros", status: 400, esperado: "falha" },
    { tipo: "ficheiros", status: 422, esperado: "falha" },
    { tipo: "ficheiros", status: 408, esperado: "incerto" },
    { tipo: "ficheiros", status: 500, esperado: "incerto" },
    { tipo: "ficheiros", status: 0, esperado: "incerto" }
  ];
  for (const caso of casos) {
    const pedido = pedidoControlado();
    const promessa = pedidos.escrever(() => pedido.jq, { tipo: caso.tipo });
    pedido.rejeitar({ status: caso.status, mensagem: "Resposta" });
    const resultado = await esperarPromessa(promessa);
    assert.equal(resultado.situacao, caso.esperado, `ficheiros status ${caso.status}`);
  }
});

test("timeout de escrita produz incerto sem repetir o pedido", async () => {
  const pedidos = carregarPedidos();
  let chamadas = 0;
  const pedido = pedidoControlado();
  const promessa = pedidos.escrever(() => {
    chamadas += 1;
    return pedido.jq;
  }, { tempo: 5 });
  const resultado = await esperarPromessa(promessa);
  assert.equal(resultado.situacao, "incerto");
  assert.equal(resultado.erro.classificacao, "tempo");
  assert.equal(chamadas, 1);
});

test("erro de programação no fabricante propaga-se e não prende a chave", async () => {
  const pedidos = carregarPedidos();
  assert.throws(() => {
    pedidos.ler("programacao", () => {
      throw new Error("erro de programação");
    });
  }, /erro de programação/);
  assert.equal(pedidos.estaEmCurso("programacao"), false);

  const pedido = pedidoControlado();
  const promessa = pedidos.ler("programacao", () => pedido.jq);
  pedido.resolver([{ id: "ZP-9" }]);
  const resultado = await esperarPromessa(promessa);
  assert.equal(resultado.situacao, "sucesso");
  assert.deepEqual(resultado.dados, [{ id: "ZP-9" }]);
});

test("pedidos concorrentes idênticos são deduplicados e gerações antigas são canceladas", async () => {
  const pedidos = carregarPedidos();
  let chamadas = 0;
  const primeiro = pedidoControlado();
  const segundo = pedidoControlado();

  const p1 = pedidos.ler("ocorrencias", () => {
    chamadas += 1;
    return primeiro.jq;
  });
  const p2 = pedidos.ler("ocorrencias", () => {
    chamadas += 1;
    return primeiro.jq;
  });
  assert.equal(chamadas, 1);
  assert.equal(p1, p2);

  pedidos.invalidar("ocorrencias");
  const p3 = pedidos.ler("ocorrencias", () => {
    chamadas += 1;
    return segundo.jq;
  });
  assert.equal(chamadas, 2);

  segundo.resolver([{ id: "ZP-2" }]);
  const actual = await esperarPromessa(p3);
  assert.equal(actual.situacao, "sucesso");
  assert.deepEqual(actual.dados, [{ id: "ZP-2" }]);

  primeiro.resolver([{ id: "ZP-1" }]);
  const antigo = await esperarPromessa(p1);
  assert.equal(antigo.situacao, "cancelado");
  assert.equal(antigo.erro, null);
  assert.equal(antigo.dados, null);
  assert.deepEqual(pedidos.ultimo("ocorrencias").dados, [{ id: "ZP-2" }]);
});

test("invalidar sem chave cancela todos os pedidos em curso", async () => {
  const pedidos = carregarPedidos();
  const a = pedidoControlado();
  const b = pedidoControlado();
  const p1 = pedidos.ler("a", () => a.jq);
  const p2 = pedidos.ler("b", () => b.jq);
  pedidos.invalidar();
  a.resolver([{ id: "A" }]);
  b.resolver([{ id: "B" }]);
  const ra = await esperarPromessa(p1);
  const rb = await esperarPromessa(p2);
  assert.equal(ra.situacao, "cancelado");
  assert.equal(rb.situacao, "cancelado");
  assert.equal(pedidos.ultimo("a"), null);
  assert.equal(pedidos.ultimo("b"), null);
});
