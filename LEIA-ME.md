# Zela Urbana

**Ocorrências urbanas · Maputo**

O Zela Urbana é a camada de interface de uma plataforma pública para registar,
encaminhar e acompanhar ocorrências urbanas. Liga cidadãos, entidades
operacionais e administração municipal num circuito com protocolo único,
estado, prazo e histórico.

Esta entrega inclui o front-end completo e a integração das áreas funcionais
com a API do Zela Urbana: autenticação, utilizadores e categorias. As
restantes áreas continuam com dados de referência fechados a **09/12/2026**
para demonstração visual.

> **Conta de administração de desenvolvimento**
> `admin@zelaurbana.mz` · palavra-passe `Admin@2026!`
> Altere a palavra-passe antes de qualquer utilização real.

## Como abrir

A API deve estar em execução em `http://localhost:8080/api`. No backend:

```bash
cd Zela_Urbana
mvn spring-boot:run
```

Sirva a pasta do cliente por HTTP para que os fragmentos AJAX, os ícones SVG
e os mosaicos do mapa funcionem:

```bash
cd Zela_Urbana_Client
python3 -m http.server 4173 --bind 127.0.0.1
```

Depois abra <http://127.0.0.1:4173/>.

Abrir `index.html` directamente por `file://` não é recomendado: o browser
bloqueia pedidos AJAX locais e alguns recursos do mapa.

## Áreas e rotas

| Área | Ficheiro | Rota inicial | Conteúdo |
|---|---|---|---|
| Público | `index.html` | `#/inicio` | Início, mapa, transparência, reporte e detalhe |
| Autenticação | `entrar.html`, `criar-conta.html`, `recuperar.html` | — | Entrada, criação e recuperação de conta em páginas autónomas |
| Cidadão | `cidadao/index.html` | `#/inicio` | As minhas ocorrências com mapa pessoal, reporte em modal e acompanhamento |
| Entidade | `entidade/index.html` | `#/painel` | Painel operacional, mapa da área, fila, triagem e detalhe |
| Administração | `admin/index.html` | `#/painel` | Painel, entidades, derivações, utilizadores, perfis e permissões, catálogo e auditoria |

Rotas principais:

- Público: `#/inicio`, `#/mapa`, `#/transparencia`, `#/reportar`,
  `#/confirmacao`, `#/ocorrencia?id=MPT-2026-000127`, `#/recuperar`.
- Entrada e conta: `entrar.html`, `criar-conta.html` e `recuperar.html`, sem
  cabeçalho nem rodapé do site. Os endereços antigos `#/entrar`,
  `#/criar-conta` e `#/recuperar` redireccionam para estas páginas, preservando
  `?destino=reportar`.
- Cidadão: `#/inicio`, `#/mapa`, `#/acompanhar?id=MPT-2026-000127`.
- Entidade: `#/painel`, `#/painel-todas`, `#/mapa`, `#/fila`,
  `#/detalhe?id=...`, `#/triagem?id=...`.
- Administração: `#/painel`, `#/entidades`, `#/derivacoes`,
  `#/utilizadores`, `#/permissoes`, `#/vazio`,
  `#/categorias`, `#/cidadaos`, `#/auditoria`. `#/perfis` abre a mesma página
  de perfis e permissões. `#/derivacao-form` redirecciona para
  `#/derivacoes?nova=1`, que abre o modal de criação.

As páginas reservadas são acedidas por URL directa. A navegação interna de cada
área está na barra lateral, no menu móvel e na navegação inferior.

## Arquitectura

```text
index.html                 shell público
entrar.html                página autónoma de entrada
criar-conta.html           página autónoma de criação de conta
recuperar.html             página autónoma de recuperação de acesso
cidadao/index.html         shell do cidadão
entidade/index.html        shell da entidade
admin/index.html           shell da administração

paginas/
  publico/                 fragmentos HTML do público
  cidadao/                 fragmentos do cidadão
  entidade/                fragmentos da entidade
  admin/                   fragmentos da administração

assets/css/
  base.css                 variáveis, tipografia e grelha
  componentes.css          cabeçalho, botões, cartões, tabelas, mapas, selos
  publico.css              início, mapa público, transparência, reporte, detalhe
  cidadao.css              ocorrências do cidadão e acompanhamento
  entidade.css             painel, fila, triagem e detalhe operacional
  admin.css                painel e módulos de administração

assets/js/
  api.js                   cliente HTTP, token Bearer e sessão em sessionStorage
  admin.js                 CRUD de utilizadores e categorias contra a API
  app.js                   router por hash, AJAX, filtros, formulários e avisos
  auth.js                  entrada real contra a API e redirección por perfil
  mapa.js                  ciclo de vida dos mapas Leaflet
  graficos.js              ciclo de vida dos gráficos Chart.js
  dados.js                 ocorrências, categorias e estados de referência

assets/vendor/             jQuery, Leaflet, markercluster e Chart.js locais
assets/fa/                 sprite local Font Awesome Free e licença
assets/fonts/              Fraunces e Atkinson Hyperlegible locais
assets/img/
  favicon.svg              ícone do site
  ocorrencias/             ilustrações das ocorrências

docs/                      material de referência (não carregado pelo site)
  frontend-js-jquery.pdf   organização do frontend e manipulação com JS/jQuery
  backend-e-integracao-frontend.pdf  backend, modelo de dados e integração
  plano-de-acao.pdf        plano de acção do projecto
  prompts/                 prompts de design e revisão
  referencias/             mockup navegável dos ecrãs

LEIA-ME.md                 este guia
```

A pasta `docs/` não faz parte do runtime: guarda o plano, os prompts e o
mockup. O site usa apenas as shells da raiz, `paginas/` e `assets/`.
Índice da documentação: [`docs/LEIA-ME.md`](docs/LEIA-ME.md).

### Router e fragmentos

`app.js` lê o `data-app` e o `data-base` do `<body>`, interpreta o hash e pede
o fragmento correspondente em `paginas/`. O fragmento substitui o conteúdo de
`#app`.

Cada shell declara a rota inicial em `data-rota-inicial`. O router actualiza:

- o título do documento e o `data-titulo-pagina` da barra superior;
- `aria-current` na navegação;
- o detalhe dinâmico da ocorrência, quando aplicável;
- o protocolo da confirmação;
- o evento `app:pagina`, que os mapas e gráficos escutam.

### Dados de referência

Data de referência: **09/12/2026**. Totais fechados:

- 1 284 ocorrências em 2026; 812 resolvidas; 436 em aberto.
- Estados: 126 reportadas, 150 em análise, 160 em resolução, 812 resolvidas,
  36 canceladas.
- Entidades: EDM 412, FIPAG 450, Conselho Municipal 422.
- Categorias: Iluminação 412, Água 450, Drenagem 160, Vias 138, Resíduos 124.
- Utilizadores: EDM 15, FIPAG 17, Conselho 15 (47 no total).
- Cidadãos: 842 contas; 731 activas, 96 inactivas, 15 suspensas.
- Bairros: 11, com Polana Cimento, Chamanculo e Malhangalene na frente.

Os números repetem-se nos fragmentos HTML para leitura directa e nos dados de
`dados.js` para os mapas, detalhes e gráficos. Ao alterar um valor, actualize
os dois lados.

### Registo e sessão

O reporte exige sessão. Qualquer chamada a “Reportar problema” sem sessão
redirecciona para `entrar.html?destino=reportar`; depois de entrar ou criar
conta, o utilizador volta ao formulário. A sessão de demonstração fica em
`zela-sessao` no `sessionStorage`. `entrar.html`, `criar-conta.html` e
`recuperar.html` são páginas autónomas: não carregam o cabeçalho, o rodapé nem
o router do site.

Dentro da área do cidadão, “Reportar problema” abre o modal `#dialogo-reportar`,
sem sair da shell. O formulário público continua disponível em `#/reportar`
para quem já tem sessão.

O formulário não tem servidor por trás: ao submeter, guarda os campos
preenchidos em `sessionStorage` (`zela-ocorrencia-nova`) e emite o protocolo
`MPT-2026-000128`. A confirmação e a página de acompanhamento lêem esse
registo, incluindo categoria, local, descrição e estado inicial. O protocolo
`MPT-2026-000127` continua a ser o exemplo público de referência.

Este comportamento dura o separador actual. Numa integração real, o servidor
devolve o protocolo e o registo passa a vir da API, não do `sessionStorage`.

## Mapas

Os mapas usam **Leaflet 1.9.4** e **Leaflet.markercluster**, ambos locais.

| Inicializador | Seletor | Onde aparece |
|---|---|---|
| `iniciarHero` | `[data-mapa-hero]` | Hero da página inicial |
| `iniciarCidade` | `[data-mapa-cidade]` | Secção “Maputo, à vista de todos” |
| `iniciarPublico` | `[data-mapa-publico]` | Mapa público e mapas autenticados do cidadão/entidade |
| `iniciarEntidade` | `[data-mapa-entidade]` | Mapa grande da área da entidade |
| `iniciarFichaCidadao` | `[data-mapa-ficha]` | Mapa da ficha do cidadão no admin |
| `iniciarDetalhe` | `[data-mapa-detalhe]` | Detalhe público, cidadão, entidade e triagem |
| `iniciarFormulario` | `[data-mapa-form]` | Formulário de reporte |
| `iniciarMini` | `[data-mini-mapa]` | Painel da entidade |
| `iniciarCidadao` | `[data-mapa-cidadao]` | Mapa pessoal do cidadão |
| `iniciarAdmin` | `[data-mapa-admin]` | Painel de administração |

O ciclo de vida é deliberadamente simples: quando o router dispara
`app:pagina`, `mapa.js` destrói todos os mapas anteriores e cria os que existem
no fragmento novo. Isto evita contentores duplicados e memória presa entre
rotas.

### Mosaicos

O primeiro pedido é à CARTO Positron. Se o mosaico não estiver disponível, o
código troca automaticamente para os mosaicos do OpenStreetMap, mantendo a
atribuição visível. A detecção está em `cartoDisponivel()`.

### Mapa pessoal do cidadão

`paginas/cidadao/minhas.html` coloca os dados de cada ocorrência em
`data-*` no cartão. `iniciarCidadao()` lê esses dados, cria os marcadores e
preenche o painel lateral quando um marcador ou cartão é seleccionado.

Acções disponíveis:

- **Acompanhar ocorrência** — abre o detalhe.
- **Manter acompanhamento** — confirma o seguimento e mostra um aviso.
- **Arquivar** — retira o cartão e o marcador do mapa, mantém o histórico e
  actualiza a contagem.

O arquivamento é apenas de interface nesta entrega. Numa integração real, deve
chamar a API de ocorrências e persistir o estado.

### Mapa operacional

O painel de administração usa `[data-mapa-admin]`. Mostra ocorrências públicas
e internas, com popup de categoria, local, estado e entidade. O painel lateral
resume a leitura do mapa e a distribuição por entidade.

## Gráficos

`graficos.js` usa Chart.js local. Cada canvas tem `data-grafico` e, quando
necessário, `data-valores`, `data-recebidas`, `data-encerradas` ou `data-meta`.
Ao mudar de página, os gráficos antigos são destruídos e os novos são criados.

Gráficos disponíveis: mensal, bairros, estados da entidade, semana da entidade,
tempo por bairro, entidades/estados da administração e sparklines dos KPI.

## Guia rápido de jQuery

A aplicação usa jQuery de forma intencional: o DOM é pequeno, os fragmentos são
HTML, e a delegação de eventos resolve bem a troca de páginas por AJAX. O
objectivo é manter o JavaScript curto e legível.

### 1. Arranque e router

```js
$(function () {
  var alvo = parametros();
  carregar(alvo.rota, alvo.params);
});

$(window).on("hashchange", function () {
  var novo = parametros();
  carregar(novo.rota, novo.params);
});
```

`carregar()` usa `$.ajax` com `dataType: "html"`:

```js
$.ajax({
  url: base + "paginas/" + def.arquivo + ".html",
  dataType: "html",
  cache: false
}).done(function (html) {
  $("#app").html(html);
  $(document).trigger("app:pagina", [{ rota: rota, params: params }]);
}).fail(function () {
  $("#app").html("<p>Não foi possível abrir a página.</p>");
});
```

Sempre que inserir HTML novo, dispare `app:pagina` para que mapas, gráficos e
outros componentes se actualizem.

### 2. Eventos delegados

Como o conteúdo de `#app` é substituído, os eventos são ligados ao `document`:

```js
$(document).on("click", "[data-acao-aviso]", function () {
  toast(String($(this).data("acaoAviso")));
});
```

Vantagens: não é preciso voltar a ligar handlers depois de cada AJAX e o
comportamento mantém-se para conteúdo criado dinamicamente.

### 3. Ler dados do HTML

Os fragmentos guardam dados em `data-*`:

```html
<article data-cidadao-item
         data-protocolo="MPT-2026-000127"
         data-estado="reportada"
         data-lat="-25.9662"
         data-lng="32.5981">
```

Leitura com jQuery:

```js
var id = $item.data("protocolo");
var estado = $item.data("estado");       // data-estado
var categoria = $item.data("categoriaNome"); // data-categoria-nome
```

Nos atributos com hífen, use a forma camelCase em `.data()`.

### 4. Actualizar texto e HTML

```js
$painel.find("[data-painel-titulo]").text(item.titulo);
$painel.find("[data-painel-estado]").html(selo(item.estado));
$item.toggleClass("ocorrencia-cidadao--selecionada", activo);
$item.prop("hidden", !mostra);
```

Regra: `text()` para conteúdo do utilizador; `html()` apenas para markup
controlado pela aplicação, como selos e ícones.

### 5. Filtrar listas

```js
$("[data-ocorrencia-item]").each(function () {
  var $item = $(this);
  var mostra = categoria === "todas" || $item.data("categoria") === categoria;
  $item.prop("hidden", !mostra);
});
```

O mesmo padrão é usado no mapa público, na fila da entidade, na auditoria, nos
cidadãos e nos utilizadores.

### 6. Avisos e diálogos

```js
function toast(mensagem, tipo) {
  var $toast = $('<div class="toast"></div>');
  $toast.append($("<span>").text(mensagem));
  $("#toasts").append($toast);
  window.setTimeout(function () {
    $toast.fadeOut(220, function () { $toast.remove(); });
  }, 3600);
}
```

Os diálogos usam `<dialog>` nativo:

```js
document.getElementById("dialogo-perfil").showModal();
```

### 7. Mapas

Cada mapa é criado depois de o fragmento estar no DOM:

```js
$(document).on("app:pagina", function () {
  limpar();
  window.setTimeout(function () {
    iniciarTudo();
    invalidar();
  }, 40);
});
```

Ao adicionar um mapa novo:

1. Crie um contentor com `data-mapa-...`.
2. Escreva um inicializador em `mapa.js`.
3. Registe-o em `iniciarTudo()`.
4. Garanta que o contentor tem altura definida em CSS.

### 8. Como acrescentar uma página

1. Crie o fragmento em `paginas/<área>/nome.html`.
2. Registe a rota em `ROTAS[área]` e o destaque em `NAV[área]` (`app.js`).
3. Se a página tiver mapa, gráfico ou interacção nova, dispare `app:pagina` e
   adicione o inicializador respectivo.
4. Se precisar de números, confirme a consistência com `dados.js` e com os
   fragmentos existentes.

### 9. Depuração

- Abra a consola e verifique erros de AJAX (normalmente caminho errado).
- Confirme que está a servir por HTTP.
- Verifique se o contentor do mapa tem altura; sem altura o Leaflet não
  desenha.
- Se uma rota nova mostrar a página inicial, a rota não está em `ROTAS` ou o
  hash não começa por `#/`.
- Se um filtro não funciona, confirme que o evento está delegado e que os
  `data-*` existem no elemento certo.
- Se um mapa antigo aparece por cima, confirme que `limpar()` está a ser
  chamado em `app:pagina`.

## Acessibilidade

- Tema claro, contraste AA e foco visível.
- Ligação “Saltar para o conteúdo” e `aria-current` na navegação.
- `aria-live` nas contagens, avisos e painel do cidadão.
- Diálogos nativos e fecho com `Escape`.
- Mapas com `role="application"` e label descritivo.
- Conteúdo principal legível sem gráficos; os mapas e gráficos são complementos.

## Dependências e licenças

- jQuery 3.7.1 — MIT.
- Leaflet 1.9.4 — BSD-2-Clause.
- Leaflet.markercluster — MIT.
- Chart.js 4.4.7 — MIT.
- Font Awesome Free 6.7.2 — CC BY 4.0; licença em
  `assets/fa/LICENSE.txt`.
- Fraunces — SIL Open Font License; Atkinson Hyperlegible — SIL Open Font
  License.
- Mosaicos: © OpenStreetMap contributors; estilo CARTO Positron © CARTO.
