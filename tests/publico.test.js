"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.join(__dirname, "..");

function ler(relativo) {
  return fs.readFileSync(path.join(raiz, relativo), "utf8");
}

test("os dois shells carregam o contrato de pedidos antes dos dados", () => {
  for (const ficheiro of ["index.html", "app/index.html"]) {
    const conteudo = ler(ficheiro);
    const pedidos = conteudo.indexOf("nucleo/pedidos.js");
    const dados = conteudo.indexOf("ocorrencias/dados.js");
    assert.ok(pedidos >= 0, `${ficheiro} deve carregar nucleo/pedidos.js`);
    assert.ok(dados >= 0, `${ficheiro} deve carregar ocorrencias/dados.js`);
    assert.ok(pedidos < dados, `${ficheiro} deve carregar pedidos.js antes de dados.js`);
  }
});

test("a área pública tem contentores próprios para carregamento e erro", () => {
  const inicio = ler("paginas/publico/inicio.html");
  assert.ok(inicio.includes("data-estado-faixa"));
  assert.ok(inicio.includes("data-estado-resumo"));
  assert.match(inicio, /data-estado-faixa[^>]*role="status"/);
  assert.match(inicio, /data-estado-resumo[^>]*role="status"/);
  assert.ok(!inicio.includes("0 ocorrências visíveis no mapa"));
  assert.ok(inicio.includes("A carregar ocorrências…"));

  const mapa = ler("paginas/publico/mapa.html");
  assert.ok(mapa.includes("mapa-pagina__lista"));
  assert.ok(mapa.includes("aria-busy=\"true\""));
  assert.ok(!mapa.includes(">0 ocorrências<"));
  assert.ok(mapa.includes("A carregar…"));

  const transparencia = ler("paginas/publico/transparencia.html");
  assert.ok(transparencia.includes("data-estado-transparencia"));
  assert.ok(!transparencia.includes("Sem dados disponíveis.</td>"));
  assert.match(transparencia, /data-transp-barras-estado[^>]*hidden/);
});

test("o piloto público usa estados normalizados e vazio por filtros sem novo pedido", () => {
  const dados = ler("assets/js/ocorrencias/dados.js");
  assert.ok(dados.includes("ZELA.pedidos.ler"));
  assert.ok(dados.includes("estadoListaPublica"));
  assert.ok(dados.includes("estadoDetalhePublico"));
  assert.ok(dados.includes("estadoHistoricoPublico"));

  const filtros = ler("assets/js/ocorrencias/filtros.js");
  assert.ok(filtros.includes("data-vazio-filtros"));
  assert.ok(filtros.includes("data-limpar-filtros"));
  assert.ok(filtros.includes("ZELA.filtrosMapa"));
  assert.match(filtros, /ZELA\.app === "publico"/);

  const ui = ler("assets/js/nucleo/ui.js");
  assert.ok(ui.includes("criarEstado"));
  assert.ok(ui.includes("aria-busy"));
  assert.ok(ui.includes("data-recarregar"));

  const agregados = ler("assets/js/publico/agregados.js");
  assert.ok(agregados.includes("estadoListaPublica"));
  assert.ok(agregados.includes("mostrarErroInicio"));
  assert.ok(agregados.includes("mostrarErroTransparencia"));

  const detalhe = ler("assets/js/ocorrencias/detalhe.js");
  assert.ok(detalhe.includes("estadoDetalhePublico"));
  assert.ok(detalhe.includes("estadoHistoricoPublico"));
  assert.ok(detalhe.includes("data-classificacao"));
});
