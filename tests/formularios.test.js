"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.join(__dirname, "..");

function ler(relativo) {
  return fs.readFileSync(path.join(raiz, relativo), "utf8");
}

test("formularios protege alterações não guardadas e usa confirmação interna", () => {
  const formularios = ler("assets/js/nucleo/formularios.js");
  for (const trecho of [
    "proteger: proteger",
    "marcarLimpo: marcarLimpo",
    "estaAlterado: estaAlterado",
    "temAlteracoes: temAlteracoes",
    "descartar: descartar",
    "descartarTudo: descartarTudo",
    "fecharDialogo: fecharDialogo",
    "confirmarSaida: confirmarSaida",
    "cancelarConfirmacao: cancelarConfirmacao",
    "dialogo-confirmar-alteracoes",
    "Continuar a edição",
    "Descartar alterações",
    "data-guarda-alteracoes"
  ]) {
    assert.ok(formularios.includes(trecho), `formularios.js deve conter ${trecho}`);
  }
  assert.match(formularios, /addEventListener\("beforeunload"[\s\S]*temOperacaoActiva\(\)[\s\S]*temAlteracoes\(\)/);
  assert.ok(formularios.includes("data-operacao-bloqueado"));
  assert.ok(formularios.includes("data-mapa-edicao"));
  assert.ok(formularios.includes("campoDeEntrada"), "foco de retorno deve privilegiar campos de entrada");
  assert.match(formularios, /focusin[\s\S]*campoDeEntrada\(evento\.target\)/);
  assert.ok(!/window\.confirm\s*\(/.test(formularios), "formularios.js não deve usar window.confirm");
  assert.ok(!/window\.alert\s*\(/.test(formularios), "formularios.js não deve usar window.alert");
});

test("dialogos delegam o fecho na guarda de alterações", () => {
  const dialogos = ler("assets/js/nucleo/dialogos.js");
  assert.ok(dialogos.includes("fecharDialogo"));
  assert.ok(dialogos.includes("fechar(this)"));
  assert.ok(dialogos.includes("fechar($dialogo[0])"));
  assert.ok(dialogos.includes("bloqueado"));
  assert.ok(!/window\.confirm\s*\(/.test(dialogos));
});

test("reporte registra o formulário, limpa todos os estado e marca limpo no sucesso", () => {
  const reporte = ler("assets/js/ocorrencias/reporte.js");
  for (const trecho of [
    "ZELA.formularios.proteger",
    "instantaneoReporte",
    "limparFormularioReporte",
    "limparMarcadorFormulario",
    "limparFotosReporte",
    "registarFormulariosReporte",
    '$(document).on("app:pagina", registarFormulariosReporte)'
  ]) {
    assert.ok(reporte.includes(trecho), `reporte.js deve conter ${trecho}`);
  }
  assert.match(reporte, /function concluirSucessoTotal[\s\S]*limparFotosReporte\([^)]*\)[\s\S]*marcarLimpo\(/);
  assert.match(reporte, /function mostrarSucessoParcial[\s\S]*configurarPainelSucesso\([^)]*\)[\s\S]*marcarLimpo\(/);
  assert.match(reporte, /on\("close"[\s\S]*reset\(\)[\s\S]*limparFormularioReporte\([^)]*\)[\s\S]*marcarLimpo\(/);
  assert.ok(!/window\.confirm\s*\(/.test(reporte));
});

test("edição de ocorrência usa operação protegida, pedidos e verificação de estado", () => {
  const acoes = ler("assets/js/ocorrencias/acoes.js");
  for (const trecho of [
    "ZELA.formularios.proteger",
    "ZELA.formularios.iniciar",
    "ZELA.formularios.estaOcupado",
    "ZELA.formularios.marcarLimpo",
    "ZELA.formularios.descartar",
    "ZELA.formularios.feedback",
    "ZELA.pedidos.escrever",
    'tipo: "escrita"',
    'origem: "ocorrencia:editar"',
    "ZELA.pedidos.ler",
    "ZelaAPI.obterOcorrencia",
    "Verificar estado actual",
    "Confirmar nova tentativa",
    "Não foi possível confirmar se a ocorrência foi actualizada",
    "data-operacao-feedback",
    "data-categoria-fallback",
    "limparFormularioEdicao",
    "op.falhar",
    "op.incerto",
    "op.retomar"
  ]) {
    assert.ok(acoes.includes(trecho), `acoes.js deve conter ${trecho}`);
  }
  assert.ok(!/window\.confirm\s*\(/.test(acoes), "acoes.js não deve usar window.confirm");
  assert.ok(!/ZelaAPI\.atualizarOcorrencia[\s\S]{0,200}\.fail\s*\(/.test(acoes));

  const detalhe = ler("assets/js/ocorrencias/detalhe.js");
  assert.ok(detalhe.includes("[data-form-estado] .acoes"), "acções de edição devem ficar no formulário de estado visível");
  assert.ok(!detalhe.includes(".actualizacao .acoes"), "não podem ficar no formulário de resposta oculto");
});

test("navegação interna, histórico e logout usam a guarda; saída externa fica com beforeunload", () => {
  const app = ler("assets/js/app.js");
  assert.ok(app.includes("confirmarSaida"));
  assert.ok(app.includes("temAlteracoes"));
  assert.ok(app.includes("pushState"));
  assert.ok(app.includes("restaurarUrlConfirmada"));
  assert.ok(app.includes("aoMudarHash"));

  const sessao = ler("assets/js/nucleo/sessao.js");
  assert.match(sessao, /function sairDaConta[\s\S]*confirmarSaida/);

  const css = ler("assets/css/componentes.css");
  assert.ok(css.includes(".dialogo--confirmacao"));
  assert.ok(css.includes(".confirmacao-alteracoes__acoes"));
});

test("mapa limpa o marcador, coordenadas e nota ao descartar", () => {
  const mapa = ler("assets/js/mapa.js");
  assert.ok(mapa.includes("limparMarcadorFormulario"));
  assert.ok(mapa.includes('limpar-marcador-formulario'));
  assert.ok(mapa.includes("ZELA.mapas.limparMarcadorFormulario"));
  assert.ok(mapa.includes("interacaoBloqueada"));
});
