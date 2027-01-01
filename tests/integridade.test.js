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
    "app/index.html",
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

test("os shells antigos redireccionam para o shell único preservando a rota", () => {
  const areas = [
    { ficheiro: "admin/index.html", area: "admin", inicial: "painel" },
    { ficheiro: "entidade/index.html", area: "entidade", inicial: "painel" },
    { ficheiro: "cidadao/index.html", area: "cidadao", inicial: "inicio" }
  ];
  for (const { ficheiro, area, inicial } of areas) {
    const conteudo = fs.readFileSync(path.join(raiz, ficheiro), "utf8");
    assert.match(conteudo, /window\.location\.replace\(/);
    assert.match(conteudo, new RegExp(`\.\./app/index\.html`));
    assert.match(conteudo, new RegExp(`var area = "${area}"`));
    assert.match(conteudo, new RegExp(`var inicial = "${inicial}"`));
    assert.doesNotMatch(conteudo, /<script[^>]+src=/);
  }
});

test("o shell único tem navegação dinâmica e o diálogo de reporte", () => {
  const conteudo = fs.readFileSync(path.join(raiz, "app/index.html"), "utf8");
  for (const atributo of [
    'data-shell="app"',
    "data-nav-lateral",
    "data-nav-gaveta",
    "data-nav-inferior",
    "data-area-descritor",
    "data-area-trilho",
    "data-area-escopo-principal",
    "id=\"dialogo-reportar\""
  ]) {
    assert.ok(conteudo.includes(atributo), `app/index.html deve ter ${atributo}`);
  }
  assert.ok(
    conteudo.indexOf("nucleo/util.js") < conteudo.indexOf("nucleo/areas.js"),
    "areas.js deve ser carregado depois de util.js"
  );
  assert.ok(
    conteudo.indexOf("nucleo/areas.js") < conteudo.indexOf("nucleo/router.js"),
    "router.js deve ser carregado depois de areas.js"
  );
  assert.ok(
    conteudo.indexOf("admin/router.js") < conteudo.indexOf("admin.js"),
    "admin.js deve ser carregado depois de admin/router.js"
  );
  assert.ok(
    conteudo.indexOf("js/entidade/gestao.js") < conteudo.indexOf("js/app.js"),
    "app.js deve ser carregado depois dos módulos de área"
  );
});

test("o modelo institucional usa distribuição, reencaminhamento e partilha por WhatsApp", () => {
  const app = fs.readFileSync(path.join(raiz, "app", "index.html"), "utf8");
  for (const referencia of [
    "entidade/distribuicao.js",
    "ocorrencias/whatsapp.js",
    "ocorrencias/encaminhamento.js"
  ]) {
    assert.ok(app.includes(referencia), `app/index.html deve carregar ${referencia}`);
  }
  const router = fs.readFileSync(
    path.join(raiz, "assets", "js", "nucleo", "router.js"),
    "utf8"
  );
  assert.ok(router.includes('triagem: "distribuicao"'));
  assert.equal(fs.existsSync(path.join(raiz, "assets", "js", "entidade", "triagem.js")), false);
  assert.equal(fs.existsSync(path.join(raiz, "paginas", "entidade", "triagem.html")), false);
  const detalhe = fs.readFileSync(
    path.join(raiz, "paginas", "entidade", "detalhe.html"),
    "utf8"
  );
  assert.ok(detalhe.includes("data-whatsapp-partilha"));
  assert.ok(detalhe.includes("id=\"dialogo-reencaminhar\""));
  assert.ok(detalhe.includes("data-form-reencaminhar"));
});

test("os fragmentos privados usam rotas canónicas com prefixo da sua área", () => {
  const areas = ["admin", "entidade", "cidadao"];
  const faltas = [];
  for (const area of areas) {
    const pasta = path.join(raiz, "paginas", area);
    for (const nome of fs.readdirSync(pasta).filter((item) => item.endsWith(".html"))) {
      const conteudo = fs.readFileSync(path.join(pasta, nome), "utf8");
      for (const [, rota] of conteudo.matchAll(/href="#\/([^"]+)"/g)) {
        if (!rota.startsWith(`${area}/`)) {
          faltas.push(`${area}/${nome}: #/${rota}`);
        }
      }
    }
  }
  assert.deepEqual(faltas, []);
  const publicoConfirmacao = fs.readFileSync(
    path.join(raiz, "paginas", "publico", "confirmacao.html"),
    "utf8"
  );
  assert.ok(publicoConfirmacao.includes("app/index.html#/cidadao/acompanhar"));
});

test("as páginas operacionais não repetem blocos tutoriais nem duplicam estrutura", () => {
  const paginas = [
    "paginas/admin/derivacoes.html",
    "paginas/entidade/detalhe.html",
    "paginas/entidade/distribuicao.html",
    "paginas/admin/entidades.html"
  ];
  const proibidos = [
    "Como o âmbito afecta o acesso",
    "Visível apenas para utilizadores com acesso",
    "As acções disponíveis dependem das permissões da conta",
    "Cada entidade organiza as suas derivações"
  ];
  for (const relativo of paginas) {
    const conteudo = fs.readFileSync(path.join(raiz, relativo), "utf8");
    for (const frase of proibidos) {
      assert.ok(!conteudo.includes(frase), `${relativo} não deve conter "${frase}"`);
    }
  }
  assert.equal(
    fs.existsSync(path.join(raiz, "paginas", "entidade", "estrutura.html")),
    false,
    "estrutura e derivações devem partilhar o mesmo fragmento"
  );
  const router = fs.readFileSync(
    path.join(raiz, "assets", "js", "nucleo", "router.js"),
    "utf8"
  );
  assert.match(router, /estrutura:\s*\{\s*arquivo:\s*"admin\/derivacoes"/);
});

test("a mesa de distribuição usa lista dinâmica e preserva o contexto", () => {
  const html = fs.readFileSync(
    path.join(raiz, "paginas", "entidade", "distribuicao.html"),
    "utf8"
  );
  assert.ok(html.includes("data-pagina-distribuicao"));
  assert.ok(html.includes("data-distribuicao-lista"));
  assert.ok(html.includes("data-contexto-scroll=\"distribuicao-lista\""));
  assert.ok(html.includes("data-filtro-distribuicao=\"texto\""));
  assert.ok(html.includes("data-filtro-distribuicao=\"categoria\""));
  assert.ok(html.includes("data-cartao-distribuicao"));
  assert.ok(html.includes("data-recusas-distribuicao"));
  assert.ok(!/<tbody[\s\S]*data-distribuicao/i.test(html));

  const js = fs.readFileSync(
    path.join(raiz, "assets", "js", "entidade", "distribuicao.js"),
    "utf8"
  );
  for (const trecho of [
    "data-distribuicao-item",
    "salvarScrollLista",
    "ZELA.contexto",
    "valorContexto",
    "irParaProxima",
    "rolar: false",
    "refusalReason",
    "refusalDetails"
  ]) {
    assert.ok(js.includes(trecho), `distribuicao.js deve preservar ${trecho}`);
  }
});

test("a adição múltipla de âmbitos usa o lote atómico e mostra conflitos", () => {
  const api = fs.readFileSync(
    path.join(raiz, "assets", "js", "api", "institucional.js"),
    "utf8"
  );
  assert.ok(api.includes("/scopes/batch"));
  assert.ok(api.includes("api.adicionarEscoposEntidade"));
  assert.ok(api.includes("api.adicionarEscoposDerivacao"));

  const escopos = fs.readFileSync(
    path.join(raiz, "assets", "js", "admin", "escopos.js"),
    "utf8"
  );
  for (const trecho of [
    "data-escopo-pesquisa",
    "data-escopo-opcao",
    "type: \"checkbox\"",
    "data-escopo-todos",
    "data-escopo-copiar",
    "data-escopo-limpar",
    "marcarConflitos",
    "mensagemConflitos",
    "provinciaNoAmbito",
    "\"10\": true",
    "\"11\": true"
  ]) {
    assert.ok(escopos.includes(trecho), `escopos.js deve ter ${trecho}`);
  }

  const entidades = fs.readFileSync(
    path.join(raiz, "assets", "js", "admin", "entidades.js"),
    "utf8"
  );
  assert.ok(entidades.includes("adicionarEscoposEntidade"));
  assert.ok(entidades.includes("resultado.conflicts"));
  assert.ok(entidades.includes("resultado.entity"));

  const derivacoes = fs.readFileSync(
    path.join(raiz, "assets", "js", "admin", "derivacoes.js"),
    "utf8"
  );
  assert.ok(derivacoes.includes("adicionarEscoposDerivacao"));
  assert.ok(derivacoes.includes("resultado.derivation"));
  assert.ok(derivacoes.includes("permitirCopiaEntidade: true"));
});

test("o reencaminhamento é moderado por permissão e ignora derivações inactivas", () => {
  const encaminhamento = fs.readFileSync(
    path.join(raiz, "assets", "js", "ocorrencias", "encaminhamento.js"),
    "utf8"
  );
  const detalhe = fs.readFileSync(
    path.join(raiz, "assets", "js", "ocorrencias", "detalhe.js"),
    "utf8"
  );
  assert.ok(encaminhamento.includes("temPermissao(\"FORWARD_OCCURRENCE\")"));
  assert.ok(encaminhamento.includes("derivacao.active !== false"));
  assert.ok(encaminhamento.includes("ZELA.encaminhamento = {"));
  assert.ok(detalhe.includes("ZELA.encaminhamento.podeReencaminhar(o)"));
  assert.ok(!detalhe.includes("return Boolean(user.responsibleId)"));
});

test("a mesa de distribuição mantém lista e filtros visíveis no estado vazio", () => {
  const detalhe = fs.readFileSync(
    path.join(raiz, "assets", "js", "ocorrencias", "detalhe.js"),
    "utf8"
  );
  assert.ok(detalhe.includes("distribuicao-vazio"));
  assert.ok(detalhe.includes("distribuicao-ficha"));
  assert.ok(detalhe.includes("distribuicao-acoes"));
  const css = fs.readFileSync(
    path.join(raiz, "assets", "css", "entidade.css"),
    "utf8"
  );
  assert.match(css, /\.distribuicao-vazio\s*\{[^}]*grid-column:\s*2 \/ -1;/);
  assert.ok(
    detalhe.indexOf("$detalhe.find(\".distribuicao-ficha, .distribuicao-acoes\").prop(\"hidden\", false)") >= 0,
    "preencherDetalhe deve voltar a mostrar ficha e acções da distribuição"
  );
});

test("as páginas públicas e os painéis mostram dados sem heroes ou tutoriais", () => {
  const inicio = fs.readFileSync(
    path.join(raiz, "paginas", "publico", "inicio.html"),
    "utf8"
  );
  for (const frase of [
    "Sobre a plataforma",
    "Percurso de uma ocorrência",
    "Conta gratuita",
    "hero__prova",
    "Ocorrências activas"
  ]) {
    assert.ok(!inicio.includes(frase), `inicio.html não deve conter "${frase}"`);
  }
  for (const seletor of ["data-mapa-hero", "data-mapa-cidade", "data-faixa-registadas", "data-resumo-registadas"]) {
    assert.ok(inicio.includes(seletor), `inicio.html deve manter ${seletor}`);
  }

  const confirmacao = fs.readFileSync(
    path.join(raiz, "paginas", "publico", "confirmacao.html"),
    "utf8"
  );
  assert.ok(!confirmacao.includes("confirmacao__proximo"));
  assert.ok(!confirmacao.includes("Protocolo único"));

  for (const relativo of [
    "paginas/admin/painel.html",
    "paginas/entidade/painel.html",
    "paginas/entidade/painel-todas.html"
  ]) {
    const conteudo = fs.readFileSync(path.join(raiz, relativo), "utf8");
    assert.ok(!conteudo.includes("data-mini-mapa"), `${relativo} não deve repetir mini-mapa`);
    assert.ok(!conteudo.includes("data-mapa-nota"), `${relativo} não deve repetir nota do mapa`);
  }

  const mapa = fs.readFileSync(
    path.join(raiz, "assets", "js", "mapa.js"),
    "utf8"
  );
  assert.ok(!mapa.includes("data-mini-mapa"));

  assert.equal(
    fs.existsSync(path.join(raiz, "paginas", "admin", "auditoria.html")),
    false,
    "a auditoria não deve expor uma página sem dados reais"
  );
  const areas = fs.readFileSync(
    path.join(raiz, "assets", "js", "nucleo", "areas.js"),
    "utf8"
  );
  assert.ok(!areas.includes('rota: "auditoria"'));
});
