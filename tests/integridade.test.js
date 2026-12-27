"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.join(__dirname, "..");

function ficheirosHtml() {
  const entradas = [
    "index.html",
    "entrar.html",
    "criar-conta.html",
    "recuperar.html",
    "codigo-recuperar.html",
    "nova-palavra-passe.html",
    "admin/index.html",
    "cidadao/index.html",
    "entidade/index.html"
  ];
  return entradas.map((relativo) => ({
    relativo,
    caminho: path.join(raiz, relativo),
    conteudo: fs.readFileSync(path.join(raiz, relativo), "utf8")
  }));
}

test("todos os scripts e estilos locais dos shells existem", () => {
  const faltas = [];
  for (const html of ficheirosHtml()) {
    const pasta = path.dirname(html.caminho);
    const referencias = [
      ...html.conteudo.matchAll(/<script[^>]+src="([^"]+)"/g),
      ...html.conteudo.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)
    ];
    for (const [, referencia] of referencias) {
      if (/^(?:https?:)?\/\//.test(referencia)) continue;
      const alvo = path.resolve(pasta, referencia.split(/[?#]/)[0]);
      if (!fs.existsSync(alvo)) faltas.push(`${html.relativo}: ${referencia}`);
    }
  }
  assert.deepEqual(faltas, []);
});

test("os shells carregam o catálogo de domínio antes dos módulos dependentes", () => {
  for (const html of ficheirosHtml()) {
    const dominio = html.conteudo.indexOf("nucleo/dominio.js");
    if (dominio === -1) continue;
    const dependentes = [
      "api.js",
      "nucleo/estado.js",
      "nucleo/sessao.js",
      "admin/comum.js",
      "auth.js"
    ];
    for (const modulo of dependentes) {
      const posicao = html.conteudo.indexOf(modulo);
      if (posicao === -1) continue;
      assert.ok(
        dominio < posicao,
        `${html.relativo}: dominio.js deve preceder ${modulo}`
      );
    }
  }
});

test("todos os fragmentos de página declarados no router existem", () => {
  const router = fs.readFileSync(
    path.join(raiz, "assets", "js", "nucleo", "router.js"),
    "utf8"
  );
  const arquivos = new Set(
    [...router.matchAll(/arquivo:\s*"([^"]+)"/g)].map((resultado) => resultado[1])
  );
  assert.ok(arquivos.size > 0, "O router deve declarar fragmentos.");
  const faltas = [...arquivos].filter((arquivo) => {
    return !fs.existsSync(path.join(raiz, "paginas", `${arquivo}.html`));
  });
  assert.deepEqual(faltas, []);
});
