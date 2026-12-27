# Rotas e capacidades do frontend

Levantamento da Fase 1. Descreve o estado actual antes da unificação dos shells.
A autorização efectiva continua a ser do backend; a UI apenas esconde acções e
navegação que o utilizador não pode usar.

## Entradas

| Entrada | Função | Protecção |
|---|---|---|
| `index.html` | Site público e página de reporte após sessão | Pública; `#/reportar` exige sessão |
| `entrar.html`, `criar-conta.html`, `recuperar.html`, `codigo-recuperar.html`, `nova-palavra-passe.html` | Autenticação e recuperação | Páginas autónomas |
| `cidadao/index.html` | Área do cidadão | Sessão activa |
| `entidade/index.html` | Área da entidade | Sessão activa; gestão reservada ao chefe |
| `admin/index.html` | Administração global | Sessão com pelo menos uma capacidade global |

### Redireccionamentos de entrada

- Sem sessão numa área protegida: `entrar.html`.
- `#/reportar` sem sessão: `entrar.html?destino=reportar`.
- Após login com `destino=reportar`: `index.html#/reportar`.
- Administração sem capacidade global: `entidade/index.html#/painel` se houver
  vínculo/capacidade de entidade; caso contrário `cidadao/index.html#/inicio`.
- Rotas públicas de autenticação (`#/entrar`, `#/criar-conta`, `#/recuperar`)
  redireccionam para as páginas autónomas correspondentes.

## Rotas por shell

### Público (`index.html`)

| Rota | Fragmento | Acesso |
|---|---|---|
| `#/inicio` | `publico/inicio` | Público |
| `#/mapa` | `publico/mapa` | Público |
| `#/transparencia` | `publico/transparencia` | Público |
| `#/ocorrencia` | `publico/detalhe` | Público |
| `#/confirmacao` | `publico/confirmacao` | Público |
| `#/reportar` | `publico/reportar` | Sessão obrigatória |

### Cidadão (`cidadao/index.html`)

| Rota | Fragmento | Acesso |
|---|---|---|
| `#/inicio` | `cidadao/minhas` | Sessão activa |
| `#/acompanhar` | `cidadao/acompanhar` | Sessão activa |
| `#/mapa` | `cidadao/mapa` | Sessão activa |

### Entidade (`entidade/index.html`)

| Rota | Fragmento | Visibilidade principal |
|---|---|---|
| `#/painel` | `entidade/painel` | Sessão activa |
| `#/painel-todas` | `entidade/painel-todas` | Sessão activa |
| `#/fila` | `entidade/fila` | Sessão activa |
| `#/detalhe` | `entidade/detalhe` | Sessão activa |
| `#/triagem` | `entidade/triagem` | Sessão activa |
| `#/estrutura` | `entidade/estrutura` | Chefe da entidade |
| `#/perfis` | `entidade/perfis` | Chefe da entidade |
| `#/utilizadores` | `entidade/utilizadores` | Chefe da entidade |
| `#/mapa` | `entidade/mapa` | Sessão activa |

O chefe da entidade é identificado no frontend comparando `entidade.headUserId`
com `user.id`. O backend valida novamente todas as operações.

### Administração (`admin/index.html`)

| Rota | Fragmento | Capacidade para mostrar na navegação |
|---|---|---|
| `#/painel` | `admin/painel` | Qualquer capacidade global |
| `#/entidades` | `admin/entidades` | `MANAGE_ENTITIES` |
| `#/derivacoes` | `admin/derivacoes` | `MANAGE_ENTITIES` |
| `#/utilizadores` | `admin/utilizadores` | `MANAGE_USERS` |
| `#/permissoes` e `#/perfis` | `admin/permissoes` | `MANAGE_GLOBAL_ROLES` |
| `#/categorias` | `admin/categorias` | `MANAGE_CATEGORIES` |
| `#/cidadaos` | `admin/cidadaos` | `MANAGE_USERS` |
| `#/auditoria` | `admin/auditoria` | `MANAGE_GLOBAL_ROLES`, `MANAGE_ENTITIES` ou `MANAGE_USERS` |
| `#/vazio` | `admin/vazio` | Rota auxiliar sem item de navegação |

## Capacidades

Definidas uma única vez em `assets/js/nucleo/dominio.js`.

### Globais

| Capacidade | Rótulo |
|---|---|
| `MANAGE_USERS` | Gerir utilizadores |
| `MANAGE_CATEGORIES` | Gerir categorias |
| `MANAGE_ENTITIES` | Gerir entidades e estrutura |
| `MANAGE_GLOBAL_ROLES` | Gerir perfis globais |
| `MANAGE_OCCURRENCES` | Gerir ocorrências |
| `DISTRIBUTE_OCCURRENCE` | Distribuir ocorrências |
| `VIEW_ALL_OCCURRENCES` | Consultar todas as ocorrências |

### De entidade (`entityAssignable` no backend)

| Capacidade | Rótulo |
|---|---|
| `RESPOND_ASSIGNED_OCCURRENCE` | Responder a atribuições |
| `TRIAGE_OCCURRENCE` | Fazer triagem na derivação |
| `UPDATE_OCCURRENCE_STATUS` | Actualizar estado da equipa |
| `VIEW_TEAM_OCCURRENCES` | Consultar ocorrências da equipa |
| `VIEW_DERIVATION_OCCURRENCES` | Consultar ocorrências da derivação |
