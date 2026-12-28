import fs from "node:fs";
import path from "node:path";

const BASE_URL = (process.env.ZELA_BASE_URL || "http://127.0.0.1:5500").replace(/\/$/, "");
const API_URL = (process.env.ZELA_API_URL || "http://localhost:8080/api").replace(/\/$/, "");
const CDP_URL = (process.env.ZELA_CDP_URL || "http://127.0.0.1:9222").replace(/\/$/, "");
const SCREENSHOT_DIR = process.env.ZELA_SCREENSHOT_DIR || "/tmp/opencode/zela-baseline";

const CONTAS = {
  admin: {
    email: process.env.ZELA_ADMIN_EMAIL || "admin@zelaurbana.mz",
    password: process.env.ZELA_ADMIN_PASSWORD || "Admin@12345",
    rota: "app/index.html#/admin/painel"
  },
  chefe: {
    email: process.env.ZELA_CHEFE_EMAIL || "chefe@conselho.mz",
    password: process.env.ZELA_CHEFE_PASSWORD || "Chefe@12345",
    rota: "app/index.html#/entidade/painel"
  },
  tecnico: {
    email: process.env.ZELA_TECNICO_EMAIL || "tecnico@conselho.mz",
    password: process.env.ZELA_TECNICO_PASSWORD || "Tecnico@12345",
    rota: "app/index.html#/entidade/fila"
  },
  distribuicao: {
    email: process.env.ZELA_DISTRIBUICAO_EMAIL || process.env.ZELA_TRIAGEM_EMAIL || "triagem@conselho.mz",
    password: process.env.ZELA_DISTRIBUICAO_PASSWORD || process.env.ZELA_TRIAGEM_PASSWORD || "Triagem@12345",
    rota: "app/index.html#/entidade/distribuicao"
  },
  cidadao: {
    email: process.env.ZELA_CIDADAO_EMAIL || "cidadao@teste.mz",
    password: process.env.ZELA_CIDADAO_PASSWORD || "Cidadao@12345",
    rota: "app/index.html#/cidadao/inicio"
  }
};

const PAGINAS_BASE = [
  { nome: "publico-inicio", url: "index.html#/inicio", sessao: null },
  { nome: "entrar", url: "entrar.html", sessao: null },
  { nome: "cidadao-inicio", url: "app/index.html#/cidadao/inicio", sessao: "cidadao" },
  { nome: "entidade-painel", url: "app/index.html#/entidade/painel", sessao: "chefe" },
  { nome: "entidade-fila", url: "app/index.html#/entidade/fila", sessao: "tecnico" },
  { nome: "admin-painel", url: "app/index.html#/admin/painel", sessao: "admin" }
];

const espera = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class ClienteCdp {
  constructor(url) {
    this.url = url;
    this.proximoId = 1;
    this.pendentes = new Map();
    this.ouvintes = new Map();
    this.erros = [];
  }

  conectar() {
    return new Promise((resolve, reject) => {
      this.socket = new WebSocket(this.url);
      this.socket.addEventListener("open", resolve, { once: true });
      this.socket.addEventListener("error", reject, { once: true });
      this.socket.addEventListener("message", (evento) => {
        const mensagem = JSON.parse(evento.data);
        if (mensagem.id) {
          const pendente = this.pendentes.get(mensagem.id);
          if (!pendente) return;
          this.pendentes.delete(mensagem.id);
          if (mensagem.error) pendente.reject(new Error(mensagem.error.message));
          else pendente.resolve(mensagem.result);
          return;
        }
        const ouvintes = this.ouvintes.get(mensagem.method) || [];
        ouvintes.forEach((ouvinte) => ouvinte(mensagem.params));
        if (mensagem.method === "Runtime.exceptionThrown") {
          const descricao = mensagem.params.exceptionDetails.exception?.description ||
            mensagem.params.exceptionDetails.text;
          this.erros.push(`excepção JS: ${descricao}`);
        }
        if (mensagem.method === "Log.entryAdded" && mensagem.params.entry.level === "error") {
          this.erros.push(`erro no browser: ${mensagem.params.entry.text}`);
        }
        if (mensagem.method === "Runtime.consoleAPICalled" && mensagem.params.type === "error") {
          const texto = mensagem.params.args.map((arg) => arg.value || arg.description || "").join(" ");
          this.erros.push(`console.error: ${texto}`);
        }
        if (mensagem.method === "Network.responseReceived") {
          const resposta = mensagem.params.response;
          if (resposta.status >= 400 && !/\/favicon\.ico/.test(resposta.url)) {
            this.erros.push(`HTTP ${resposta.status}: ${resposta.url}`);
          }
        }
      });
    });
  }

  enviar(method, params = {}) {
    const id = this.proximoId++;
    return new Promise((resolve, reject) => {
      this.pendentes.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  ouvir(method, ouvinte) {
    const lista = this.ouvintes.get(method) || [];
    lista.push(ouvinte);
    this.ouvintes.set(method, lista);
  }

  aguardarEvento(method, timeout = 15000) {
    return new Promise((resolve, reject) => {
      const temporizador = setTimeout(() => reject(new Error(`Timeout à espera de ${method}`)), timeout);
      const ouvinte = (params) => {
        clearTimeout(temporizador);
        const lista = this.ouvintes.get(method) || [];
        this.ouvintes.set(method, lista.filter((item) => item !== ouvinte));
        resolve(params);
      };
      this.ouvir(method, ouvinte);
    });
  }

  async avaliar(expression) {
    const resultado = await this.enviar("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (resultado.exceptionDetails) {
      throw new Error(resultado.exceptionDetails.text || "Falha ao avaliar JavaScript");
    }
    return resultado.result ? resultado.result.value : undefined;
  }

  async navegar(url) {
    const carregamento = this.aguardarEvento("Page.loadEventFired");
    await this.enviar("Page.navigate", { url });
    await carregamento;
    await espera(1200);
  }

  fechar() {
    if (this.socket) this.socket.close();
  }
}

async function novoAlvo() {
  const resposta = await fetch(`${CDP_URL}/json/new?${encodeURIComponent("about:blank")}`, { method: "PUT" });
  if (!resposta.ok) throw new Error(`Não foi possível abrir um alvo CDP: HTTP ${resposta.status}`);
  return resposta.json();
}

async function autenticar(conta) {
  const resposta = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({ email: conta.email, password: conta.password })
  });
  if (resposta.status === 401 || resposta.status === 403) return null;
  if (!resposta.ok) {
    throw new Error(`Login falhou para ${conta.email}: HTTP ${resposta.status}`);
  }
  const dados = await resposta.json();
  return { token: dados.token, user: dados.user };
}

async function definirSessao(cdp, sessao) {
  await cdp.navegar(`${BASE_URL}/entrar.html`);
  if (!sessao) {
    await cdp.avaliar("sessionStorage.clear(); true");
    return;
  }
  await cdp.avaliar(`(() => {
    sessionStorage.setItem("zela-token", ${JSON.stringify(sessao.token)});
    sessionStorage.setItem("zela-user", ${JSON.stringify(JSON.stringify(sessao.user))});
    sessionStorage.setItem("zela-sessao", "autenticado");
    return true;
  })()`);
}

async function capturar(cdp, nome, sessao, largura, altura, falhas) {
  await cdp.enviar("Emulation.setDeviceMetricsOverride", {
    width: largura,
    height: altura,
    deviceScaleFactor: 1,
    mobile: largura < 600
  });
  await definirSessao(cdp, sessao);
  await cdp.navegar(`${BASE_URL}/${nome.url}`);
  await espera(600);
  const medida = await cdp.avaliar(`(() => {
    const nav = document.querySelector(".nav-inferior");
    return {
      documento: document.documentElement.scrollWidth,
      janela: window.innerWidth,
      navInferior: nav ? getComputedStyle(nav).display !== "none" : false
    };
  })()`);
  if (medida.documento > medida.janela + 1) {
    falhas.push(`${nome.nome} ${largura}x${altura}: overflow horizontal (${medida.documento} > ${medida.janela})`);
  }
  if (sessao && largura <= 768 && !medida.navInferior) {
    falhas.push(`${nome.nome} ${largura}x${altura}: navegação inferior não visível`);
  }
  const png = await cdp.enviar("Page.captureScreenshot", { format: "png" });
  const ficheiro = path.join(SCREENSHOT_DIR, `${nome.nome}-${largura}x${altura}.png`);
  fs.writeFileSync(ficheiro, Buffer.from(png.data, "base64"));
  return ficheiro;
}

async function esperarPor(cdp, expressao, timeout = 10000) {
  const limite = Date.now() + timeout;
  while (Date.now() < limite) {
    try {
      if (await cdp.avaliar(expressao)) return true;
    } catch (erro) {
      /* a navegação pode substituir o contexto durante a sondagem */
    }
    await espera(200);
  }
  throw new Error(`Timeout à espera de: ${expressao}`);
}


async function verificarRedireccionamento(cdp, nome, origem, esperadoPath, esperadoHash, sessao, falhas, esperadoSearch) {
  cdp.erros = [];
  await definirSessao(cdp, sessao);
  await cdp.navegar(`${BASE_URL}/${origem}`);
  const condicaoSearch = esperadoSearch !== undefined
    ? ` && location.search === ${JSON.stringify(esperadoSearch)}`
    : "";
  await esperarPor(cdp,
    `location.pathname.endsWith(${JSON.stringify(esperadoPath)}) && location.hash === ${JSON.stringify(esperadoHash)}${condicaoSearch}`
  );
  await esperarPor(cdp, "window.ZELA && window.ZELA.app && document.querySelector('#app').children.length > 0");
  await espera(500);
  if (cdp.erros.length) falhas.push(`${nome}: ${cdp.erros.join(" | ")}`);
  else console.log(`OK  ${nome.padEnd(18)} ${esperadoPath}${esperadoHash}`);
}

async function verificarAlias(cdp, nome, hash, esperadoHash, sessao, falhas) {
  cdp.erros = [];
  await definirSessao(cdp, sessao);
  await cdp.navegar(`${BASE_URL}/app/index.html${hash}`);
  await esperarPor(cdp, `location.hash === ${JSON.stringify(esperadoHash)}`);
  await esperarPor(cdp, "window.ZELA && window.ZELA.app && document.querySelector('#app').children.length > 0");
  await espera(600);
  if (cdp.erros.length) falhas.push(`${nome}: ${cdp.erros.join(" | ")}`);
  else console.log(`OK  ${nome.padEnd(18)} ${hash} -> ${esperadoHash}`);
}

async function verificarNavegacao(cdp, nome, url, sessao, esperado, falhas) {
  const falhasAntes = falhas.length;
  cdp.erros = [];
  await definirSessao(cdp, sessao);
  await cdp.navegar(`${BASE_URL}/app/index.html${url}`);
  await esperarPor(cdp, `window.ZELA && window.ZELA.app === ${JSON.stringify(esperado.area)}`);
  await espera(900);
  const estado = await cdp.avaliar(`(() => {
    const reportar = document.querySelector("[data-so-area='cidadao']");
    return {
      app: window.ZELA.app,
      bodyApp: document.body.getAttribute("data-app"),
      navs: Array.from(document.querySelectorAll("[data-nav-lateral] [data-nav]"))
        .map((item) => item.getAttribute("data-nav")),
      reportarVisivel: reportar ? !reportar.hidden : false,
      dialogo: Boolean(document.getElementById("dialogo-reportar")),
      inferior: document.querySelectorAll("[data-nav-inferior] > *").length
    };
  })()`);
  if (estado.app !== esperado.area || estado.bodyApp !== esperado.area) {
    falhas.push(`${nome}: área inesperada ${estado.app}/${estado.bodyApp}`);
  }
  for (const item of esperado.inclui || []) {
    if (!estado.navs.includes(item)) falhas.push(`${nome}: navegação sem ${item}`);
  }
  for (const item of esperado.exclui || []) {
    if (estado.navs.includes(item)) falhas.push(`${nome}: navegação não deve mostrar ${item}`);
  }
  if (esperado.reportar !== undefined && estado.reportarVisivel !== esperado.reportar) {
    falhas.push(`${nome}: acção Reportar visível=${estado.reportarVisivel}`);
  }
  if (!estado.dialogo) falhas.push(`${nome}: diálogo de reporte ausente no shell único`);
  if (cdp.erros.length) falhas.push(`${nome}: ${cdp.erros.join(" | ")}`);
  if (falhas.length === falhasAntes) console.log(`OK  ${nome.padEnd(18)} ${estado.navs.join(", ")}`);
}

async function verificarAcessoNegado(cdp, nome, url, sessao, esperadoHash, falhas) {
  cdp.erros = [];
  await definirSessao(cdp, sessao);
  await cdp.navegar(`${BASE_URL}/app/index.html${url}`);
  await esperarPor(cdp, `location.hash === ${JSON.stringify(esperadoHash)}`);
  await esperarPor(cdp, "window.ZELA && document.querySelector('#app').children.length > 0");
  await espera(500);
  if (cdp.erros.length) falhas.push(`${nome}: ${cdp.erros.join(" | ")}`);
  else console.log(`OK  ${nome.padEnd(18)} ${url} -> ${esperadoHash}`);
}

async function verificarPagina(cdp, nome, url, sessao, falhas) {
  cdp.erros = [];
  await definirSessao(cdp, sessao);
  await cdp.navegar(`${BASE_URL}/${url}`);
  await espera(1200);
  const estado = await cdp.avaliar(`(() => ({
    dominio: Boolean(window.ZELA && window.ZELA.dominio),
    titulo: document.title,
    url: window.location.href
  }))()`);
  if (!estado.dominio) falhas.push(`${nome}: catálogo de domínio não carregado`);
  if (cdp.erros.length) {
    falhas.push(`${nome}: ${cdp.erros.join(" | ")}`);
  } else if (estado.dominio) {
    console.log(`OK  ${nome.padEnd(8)} ${estado.titulo} (${estado.url})`);
  }
}

async function executar() {
  const alvo = await novoAlvo();
  const cdp = new ClienteCdp(alvo.webSocketDebuggerUrl);
  const falhas = [];
  const avisos = [];

  try {
    await cdp.conectar();
    await Promise.all([
      cdp.enviar("Page.enable"),
      cdp.enviar("Runtime.enable"),
      cdp.enviar("Log.enable"),
      cdp.enviar("Network.enable")
    ]);
    await cdp.enviar("Network.setCacheDisabled", { cacheDisabled: true });

    const sessoes = {};
    for (const [nome, conta] of Object.entries(CONTAS)) {
      const sessao = await autenticar(conta);
      if (sessao) {
        sessoes[nome] = sessao;
      } else {
        avisos.push(`${nome}: credenciais de teste não aceites; cenário ignorado`);
      }
    }

    await verificarPagina(cdp, "publico", "index.html#/inicio", null, falhas);
    await verificarPagina(cdp, "entrar", "entrar.html", null, falhas);

    if (sessoes.admin) {
      cdp.erros = [];
      await definirSessao(cdp, null);
      await cdp.navegar(`${BASE_URL}/entrar.html`);
      await cdp.avaliar(`(() => {
        const form = document.querySelector("[data-form-login]");
        form.querySelector("[name='identificador']").value = ${JSON.stringify(CONTAS.admin.email)};
        form.querySelector("[name='palavra-passe']").value = ${JSON.stringify(CONTAS.admin.password)};
        form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        return true;
      })()`);
      await esperarPor(cdp, "location.pathname.endsWith('/app/index.html') && location.hash.indexOf('#/admin/painel') === 0");
      await espera(1200);
      if (cdp.erros.length) {
        falhas.push(`login-ui: ${cdp.erros.join(" | ")}`);
      } else {
        console.log("OK  login-ui Painel do administrador");
      }
    }

    for (const [nome, conta] of Object.entries(CONTAS)) {
      if (!sessoes[nome]) continue;
      await verificarPagina(cdp, nome, conta.rota, sessoes[nome], falhas);
    }

    if (sessoes.admin) {
      await verificarRedireccionamento(cdp, "redirect-admin",
        "admin/index.html?origem=teste#/entidades", "/app/index.html", "#/admin/entidades",
        sessoes.admin, falhas, "?origem=teste");
    }
    if (sessoes.tecnico) {
      await verificarRedireccionamento(cdp, "redirect-entidade",
        "entidade/index.html#/fila", "/app/index.html", "#/entidade/fila",
        sessoes.tecnico, falhas);
    }
    if (sessoes.cidadao) {
      await verificarRedireccionamento(cdp, "redirect-cidadao",
        "cidadao/index.html#/inicio", "/app/index.html", "#/cidadao/inicio",
        sessoes.cidadao, falhas);
    }

    if (sessoes.admin) {
      await verificarAlias(cdp, "alias-admin", "#/painel", "#/admin/painel", sessoes.admin, falhas);
      await verificarAlias(cdp, "alias-admin-ent", "#/fila", "#/entidade/fila", sessoes.admin, falhas);
      await verificarNavegacao(cdp, "nav-admin", "#/admin/painel", sessoes.admin, {
        area: "admin",
        inclui: ["painel", "entidades", "derivacoes", "utilizadores", "permissoes", "categorias", "cidadaos", "auditoria"],
        exclui: ["fila", "distribuicao", "inicio"],
        reportar: false,
        dialogo: true
      }, falhas);
    }
    if (sessoes.tecnico) {
      await verificarAlias(cdp, "alias-tecnico", "#/fila", "#/entidade/fila", sessoes.tecnico, falhas);
      await verificarNavegacao(cdp, "nav-tecnico", "#/entidade/fila", sessoes.tecnico, {
        area: "entidade",
        inclui: ["painel", "fila", "mapa"],
        exclui: ["distribuicao", "estrutura", "perfis", "utilizadores"],
        reportar: false
      }, falhas);
    }
    if (sessoes.distribuicao) {
      await verificarNavegacao(cdp, "nav-distribuicao", "#/entidade/fila", sessoes.distribuicao, {
        area: "entidade",
        inclui: ["painel", "fila", "distribuicao", "mapa"],
        exclui: ["estrutura", "perfis", "utilizadores"],
        reportar: false
      }, falhas);
    }
    if (sessoes.chefe) {
      await verificarAlias(cdp, "alias-triagem", "#/entidade/triagem", "#/entidade/distribuicao", sessoes.chefe, falhas);
      await verificarNavegacao(cdp, "nav-chefe", "#/entidade/painel", sessoes.chefe, {
        area: "entidade",
        inclui: ["painel", "fila", "distribuicao", "estrutura", "perfis", "utilizadores", "mapa"],
        exclui: [],
        reportar: false
      }, falhas);
    }
    if (sessoes.cidadao) {
      await verificarAlias(cdp, "alias-cidadao", "#/inicio", "#/cidadao/inicio", sessoes.cidadao, falhas);
      await verificarNavegacao(cdp, "nav-cidadao", "#/cidadao/inicio", sessoes.cidadao, {
        area: "cidadao",
        inclui: ["inicio", "acompanhar", "reportar", "mapa"],
        exclui: ["painel", "fila", "distribuicao"],
        reportar: true,
        dialogo: true
      }, falhas);
      await verificarAcessoNegado(cdp, "acesso-negado-cid", "#/admin/painel", sessoes.cidadao,
        "#/cidadao/inicio", falhas);
    }
    if (sessoes.tecnico) {
      await verificarAcessoNegado(cdp, "acesso-negado-tec", "#/admin/entidades", sessoes.tecnico,
        "#/entidade/painel", falhas);
    }

    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    for (const pagina of PAGINAS_BASE) {
      if (pagina.sessao && !sessoes[pagina.sessao]) continue;
      const sessao = pagina.sessao ? sessoes[pagina.sessao] : null;
      for (const [largura, altura] of [[1440, 1000], [768, 1024], [360, 800]]) {
        await capturar(cdp, pagina, sessao, largura, altura, falhas);
      }
    }
    console.log(`Capturas de referência guardadas em ${SCREENSHOT_DIR}`);
  } finally {
    cdp.fechar();
    await fetch(`${CDP_URL}/json/close/${alvo.id}`).catch(() => {});
  }

  avisos.forEach((aviso) => console.warn(`AVISO ${aviso}`));
  if (falhas.length) {
    console.error(falhas.join("\n"));
    process.exitCode = 1;
  }
}

executar().catch((erro) => {
  console.error(erro.message);
  process.exitCode = 1;
});
