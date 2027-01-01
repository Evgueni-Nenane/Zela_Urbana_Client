"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.join(__dirname, "..");

function ler(relativo) {
  return fs.readFileSync(path.join(raiz, relativo), "utf8");
}

test("os shells carregam formularios antes do reporte", () => {
  for (const ficheiro of ["index.html", "app/index.html"]) {
    const conteudo = ler(ficheiro);
    const pedidos = conteudo.indexOf("nucleo/pedidos.js");
    const formularios = conteudo.indexOf("nucleo/formularios.js");
    const reporte = conteudo.indexOf("ocorrencias/reporte.js");
    assert.ok(pedidos >= 0, `${ficheiro} deve carregar nucleo/pedidos.js`);
    assert.ok(formularios >= 0, `${ficheiro} deve carregar nucleo/formularios.js`);
    assert.ok(reporte >= 0, `${ficheiro} deve carregar ocorrencias/reporte.js`);
    assert.ok(pedidos < formularios, `${ficheiro}: pedidos.js deve preceder formularios.js`);
    assert.ok(formularios < reporte, `${ficheiro}: formularios.js deve preceder reporte.js`);
  }
});

test("os formulários de reporte têm feedback persistente e painel de sucesso com fotografias", () => {
  const app = ler("app/index.html");
  assert.match(app, /data-form-reportar[\s\S]*data-operacao-feedback/);
  assert.match(app, /data-reportar-sucesso[\s\S]*data-reportar-protocolo[\s\S]*data-reportar-fotos/);

  const publico = ler("paginas/publico/reportar.html");
  assert.match(publico, /data-form-reportar[\s\S]*data-operacao-feedback/);
  assert.match(publico, /data-reportar-sucesso[\s\S]*data-reportar-protocolo[\s\S]*data-reportar-fotos/);
  assert.ok(publico.includes("data-reportar-continuar"));
});

test("o reporte usa o contrato de pedidos e não observa falhas brutas", () => {
  const reporte = ler("assets/js/ocorrencias/reporte.js");
  assert.ok(reporte.includes("ZELA.pedidos.escrever"));
  assert.ok(reporte.includes('tipo: "escrita"'));
  assert.ok(reporte.includes('origem: "reporte:criar"'));
  assert.ok(reporte.includes('tipo: "ficheiros"'));
  assert.ok(reporte.includes('origem: "reporte:fotografias"'));
  assert.ok(reporte.includes("ZELA.formularios.iniciar"));
  assert.ok(reporte.includes("ZELA.formularios.estaOcupado"));
  assert.ok(reporte.includes("reporteRegisto"));
  assert.ok(reporte.includes("Não foi possível confirmar se a ocorrência foi registada"));
  assert.ok(reporte.includes("Tentar enviar fotografias novamente"));
  assert.ok(!/\.fail\s*\(/.test(reporte), "reporte.js não deve usar .fail() sobre pedidos");
  assert.ok(!/window\.confirm\s*\(/.test(reporte), "reporte.js não deve usar window.confirm");
  assert.ok(!/ZelaAPI\.criarOcorrencia[\s\S]{0,120}\.fail\s*\(/.test(reporte));
  assert.ok(!/ZelaAPI\.enviarImagens[\s\S]{0,120}\.fail\s*\(/.test(reporte));
});

test("formularios e dialogos bloqueiam a operação pendente e devolvem o foco", () => {
  const formularios = ler("assets/js/nucleo/formularios.js");
  for (const trecho of [
    "beforeunload",
    "data-operacao-pendente",
    "aria-busy",
    "dialogoBloqueado",
    "operacao-feedback",
    "data-mapa-form",
    "cancel",
    "closedby",
    "prepararInterfaceIncerta"
  ]) {
    assert.ok(formularios.includes(trecho), `formularios.js deve ter ${trecho}`);
  }
  assert.ok(formularios.includes('.addClass("operacao-feedback operacao-feedback--" + tipo)'));
  assert.ok(formularios.includes('setAttribute("closedby", "none")'));

  const dialogos = ler("assets/js/nucleo/dialogos.js");
  assert.ok(dialogos.includes("dialogoBloqueado"));
  assert.ok(dialogos.includes("__zelaGatilho"));
  assert.ok(dialogos.includes("focus"));
  assert.ok(!/window\.confirm\s*\(/.test(dialogos));
});

test("a validação de reporte mantém os dados e as fotografias em falha confirmada", () => {
  const reporte = ler("assets/js/ocorrencias/reporte.js");
  assert.ok(reporte.includes("op.falhar"));
  assert.ok(reporte.includes("op.incerto"));
  assert.ok(reporte.includes("limparFotosReporte"));
  assert.ok(reporte.includes("mostrarSucessoParcial"));
  assert.ok(reporte.includes("mostrarFotosIncerto"));
  assert.ok(reporte.includes("Confirmar reenvio das fotografias"));
});
