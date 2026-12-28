"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function carregarDominio() {
  const ficheiro = path.join(__dirname, "..", "assets", "js", "nucleo", "dominio.js");
  const contexto = {};
  vm.runInNewContext(fs.readFileSync(ficheiro, "utf8"), {
    window: contexto
  });
  return contexto.ZELA.dominio;
}

test("catálogo de domínio define as 11 capacidades sem sobreposição", () => {
  const dominio = carregarDominio();
  const todas = dominio.permissoesGlobais.concat(dominio.permissoesEntidade);
  assert.equal(todas.length, 11);
  assert.equal(new Set(todas).size, 11);
  assert.ok(dominio.permissoesEntidade.includes("FORWARD_OCCURRENCE"));
  assert.ok(dominio.permissoesEntidade.includes("DISTRIBUTE_OCCURRENCE"));
});

test("catálogo de domínio mantém os rótulos institucionais esperados", () => {
  const dominio = carregarDominio();
  assert.equal(dominio.rotularEstado("PENDING"), "Recebida");
  assert.equal(dominio.rotularEstado("IN_PROGRESS"), "Em acompanhamento");
  assert.equal(dominio.rotularEstado("RESOLVED"), "Resolvida");
  assert.equal(dominio.rotularEstado("REJECTED"), "Recusada");
  assert.equal(dominio.rotularAtribuicao("ACCEPTED"), "Aceite");
  assert.equal(dominio.rotularMotivoRecusa("OUTSIDE_COMPETENCE"), "Fora da competência da entidade");
  assert.equal(dominio.rotularMotivoRecusa("LACK_EQUIPMENT"), "Meios técnicos insuficientes");
  assert.equal(dominio.rotularRouting("AMBIGUOUS_DERIVATION"), "Derivação ambígua");
  assert.equal(dominio.rotularNivelEscopo("NEIGHBORHOOD"), "Bairro");
});

test("catálogo de domínio resolve capacidades e valores desconhecidos", () => {
  const dominio = carregarDominio();
  assert.equal(dominio.temAlgumaPermissao(["MANAGE_USERS"], dominio.permissoesGlobais), true);
  assert.equal(dominio.temAlgumaPermissao(["TRIAGE_OCCURRENCE"], dominio.permissoesGlobais), false);
  assert.equal(dominio.temAlgumaPermissao(["TRIAGE_OCCURRENCE"], dominio.permissoesEntidade), false);
  assert.equal(dominio.rotularMotivoRecusa("OUTRO"), "OUTRO");
  assert.equal(dominio.rotularEstado(""), "—");
});

test("catálogo de domínio classifica acessos e vínculos institucionais", () => {
  const dominio = carregarDominio();
  const admin = { permissions: ["MANAGE_USERS"] };
  const chefe = { permissions: ["FORWARD_OCCURRENCE"], responsibleId: 10 };
  const cidadao = { permissions: [], responsibleId: null };

  assert.equal(dominio.temAcessoAdmin(admin), true);
  assert.equal(dominio.temAcessoAdmin(chefe), false);
  assert.equal(dominio.temVinculoEntidade(admin), false);
  assert.equal(dominio.temVinculoEntidade(chefe), true);
  assert.equal(dominio.temVinculoEntidade({ derivationId: 4 }), true);
  assert.equal(dominio.ehCidadao(cidadao), true);
  assert.equal(dominio.ehCidadao(chefe), false);
  assert.equal(dominio.ehCidadao(null), false);
});
