# Rotas e capacidades do frontend

Estado da Fase 3: shell autenticado único em `app/index.html`, com rotas
canónicas prefixadas por área, navegação gerada a partir das capacidades do
utilizador e modelo institucional de resposta, encaminhamento e acompanhamento
(sem equipas operacionais nem triagem). A autorização efectiva continua a ser
do backend; a UI apenas esconde acções e navegação que o utilizador não pode
usar.

## Entradas

| Entrada | Função | Protecção |
|---|---|---|
| `index.html` | Site público e página de reporte após sessão | Pública; `#/reportar` exige sessão |
| `entrar.html`, `criar-conta.html`, `recuperar.html`, `codigo-recuperar.html`, `nova-palavra-passe.html` | Autenticação e recuperação | Páginas autónomas |
| `app/index.html` | Shell único das áreas autenticadas (administração, entidade e cidadão) | Sessão activa; cada área exige capacidade global, vínculo/capacidade de entidade ou sessão de cidadão |
| `admin/index.html`, `entidade/index.html`, `cidadao/index.html` | Redireccionamentos para o shell único, preservando query e hash | Shell antigo substituído por script de redirección |

### Redireccionamentos de entrada

- Shell antigo: `admin/index.html?x#/derivacoes?id=1` redirecciona para
  `app/index.html?x#/admin/derivacoes?id=1`; o mesmo para `entidade` e `cidadao`.
  Se o hash antigo já tiver prefixo de área, não é duplicado.
- Sem sessão no shell autenticado: `entrar.html`.
- `#/reportar` sem sessão: `entrar.html?destino=reportar`.
- Após login: administração global → `app/index.html#/admin/painel`; vínculo ou
  capacidade de entidade → `app/index.html#/entidade/painel`; restantes contas
  → `app/index.html#/cidadao/inicio`.
- `destino=reportar` após login: `index.html#/reportar`.
- Rotas públicas de autenticação (`#/entrar`, `#/criar-conta`, `#/recuperar`)
  redireccionam para as páginas autónomas correspondentes.

### Compatibilidade de hashes antigos

Em `app/index.html`, um hash sem prefixo de área (por exemplo `#/painel`,
`#/fila` ou `#/inicio`) é resolvido pela prioridade `admin > entidade > cidadão`,
considerando as capacidades/vínculo do utilizador e se a rota existe na área.
O endereço é depois canonicalizado com `history.replaceState` para
`#/<area>/<rota>`.

- `#/painel` com conta de administração → `#/admin/painel`.
- `#/fila` com conta de entidade → `#/entidade/fila`; com conta de
  administração que também tenha capacidades de entidade → `#/entidade/fila`.
- `#/inicio` com cidadão → `#/cidadao/inicio`.
- Uma rota de área sem permissão de acesso redirecciona para o destino inicial
  do utilizador (ex.: cidadão em `#/admin/painel` → `#/cidadao/inicio`;
  técnico em `#/admin/entidades` → `#/entidade/painel`).
- Uma rota desconhecida dentro de uma área volta à rota inicial dessa área com
  aviso.

## Rotas por área

### Público (`index.html`)

| Rota | Fragmento | Acesso |
|---|---|---|
| `#/inicio` | `publico/inicio` | Público |
| `#/mapa` | `publico/mapa` | Público |
| `#/transparencia` | `publico/transparencia` | Público |
| `#/ocorrencia?id=...` | `publico/detalhe` | Público |
| `#/confirmacao` | `publico/confirmacao` | Público |
| `#/reportar` | `publico/reportar` | Sessão obrigatória |

### Cidadão (`app/index.html#/cidadao/...`)

Navegação fixa: As minhas ocorrências, Acompanhar ocorrência, Reportar
problema (diálogo no shell) e Mapa público.

| Rota | Fragmento | Acesso |
|---|---|---|
| `#/cidadao/inicio` | `cidadao/minhas` | Sessão activa |
| `#/cidadao/acompanhar?id=...` | `cidadao/acompanhar` | Sessão activa |
| `#/cidadao/mapa` | `cidadao/mapa` | Sessão activa |

### Entidade (`app/index.html#/entidade/...`)

A navegação lateral, a gaveta móvel e a navegação inferior são geradas a partir
das capacidades. Painel, fila e mapa público estão sempre disponíveis para
contas com vínculo/capacidade de entidade. Distribuição só aparece com
`DISTRIBUTE_OCCURRENCE` ou `MANAGE_OCCURRENCES`. Estrutura, perfis e utilizadores
só aparecem ao chefe da entidade.

| Rota | Fragmento | Visibilidade principal |
|---|---|---|
| `#/entidade/painel` | `entidade/painel` | Sessão com vínculo/capacidade de entidade |
| `#/entidade/painel-todas` | `entidade/painel-todas` | Sessão com vínculo/capacidade de entidade |
| `#/entidade/fila` | `entidade/fila` | Sessão com vínculo/capacidade de entidade |
| `#/entidade/detalhe?id=...` | `entidade/detalhe` | Sessão com vínculo/capacidade de entidade |
| `#/entidade/distribuicao?id=...` | `entidade/distribuicao` | `DISTRIBUTE_OCCURRENCE` ou `MANAGE_OCCURRENCES` na navegação |
| `#/entidade/estrutura` | `entidade/estrutura` | Chefe da entidade (módulo partilhado com administração) |
| `#/entidade/perfis` | `entidade/perfis` | Chefe da entidade (módulo partilhado com administração) |
| `#/entidade/utilizadores` | `entidade/utilizadores` | Chefe da entidade (módulo partilhado com administração) |
| `#/entidade/mapa` | `entidade/mapa` | Sessão com vínculo/capacidade de entidade |

O chefe da entidade é identificado no frontend comparando `entidade.headUserId`
com `user.id`. O backend valida novamente todas as operações.

O hash legado `#/entidade/triagem` é redireccionado para `#/entidade/distribuicao`.

### Acções institucionais no detalhe

- **Reencaminhamento** (`data-acao-reencaminhar`): visível apenas com
  `FORWARD_OCCURRENCE` (ou `MANAGE_OCCURRENCES`) e correspondência com a
  derivação da ocorrência; envia `POST /occurrences/{id}/forward` com
  `destinationDerivationId`, `destinationEntityId`, `reason` e `description`.
- **Partilha por WhatsApp** (`data-whatsapp-partilha`): visível apenas quando a
  ocorrência traz contacto (`derivationContact`) de uma derivação activa
  (`derivationActive`); gera um link `wa.me` com referência, categoria,
  descrição, localização administrativa, link Google Maps (quando há
  coordenadas) e link da ocorrência. A confirmação de envio é manual e não é
  persistida.

### Administração (`app/index.html#/admin/...`)

A área exige pelo menos uma capacidade global. Cada item de navegação aparece
apenas com a capacidade indicada; o painel aparece a qualquer conta com acesso
global.

| Rota | Fragmento | Capacidade para mostrar na navegação |
|---|---|---|
| `#/admin/painel` | `admin/painel` | Qualquer capacidade global |
| `#/admin/entidades` | `admin/entidades` | `MANAGE_ENTITIES` |
| `#/admin/derivacoes` | `admin/derivacoes` | `MANAGE_ENTITIES` |
| `#/admin/utilizadores` | `admin/utilizadores` | `MANAGE_USERS` |
| `#/admin/permissoes` e `#/admin/perfis` | `admin/permissoes` | `MANAGE_GLOBAL_ROLES` |
| `#/admin/categorias` | `admin/categorias` | `MANAGE_CATEGORIES` |
| `#/admin/cidadaos` | `admin/cidadaos` | `MANAGE_USERS` |
| `#/admin/auditoria` | `admin/auditoria` | `MANAGE_GLOBAL_ROLES`, `MANAGE_ENTITIES` ou `MANAGE_USERS` |
| `#/admin/vazio` | `admin/vazio` | Rota auxiliar sem item de navegação |

`#/admin/auditoria` continua uma página estática porque o backend não expõe
endpoint de auditoria.

## Capacidades

Definidas uma única vez em `assets/js/nucleo/dominio.js`. A classificação de
áreas e a geração da navegação vivem em `assets/js/nucleo/areas.js`.

### Globais

| Capacidade | Rótulo |
|---|---|
| `MANAGE_USERS` | Gerir utilizadores |
| `MANAGE_CATEGORIES` | Gerir categorias |
| `MANAGE_ENTITIES` | Gerir entidades e estrutura |
| `MANAGE_GLOBAL_ROLES` | Gerir perfis globais |
| `MANAGE_OCCURRENCES` | Gerir ocorrências |
| `VIEW_ALL_OCCURRENCES` | Consultar todas as ocorrências |

### De entidade (`entityAssignable` no backend)

| Capacidade | Rótulo |
|---|---|
| `RESPOND_ASSIGNED_OCCURRENCE` | Responder a atribuições |
| `UPDATE_OCCURRENCE_STATUS` | Acompanhar estado da ocorrência |
| `VIEW_DERIVATION_OCCURRENCES` | Consultar ocorrências da derivação |
| `DISTRIBUTE_OCCURRENCE` | Distribuir ocorrências |
| `FORWARD_OCCURRENCE` | Reencaminhar ocorrências |

Estados e motivos de recusa usam rótulos institucionais definidos no mesmo
módulo (`PENDING → Recebida`, `IN_PROGRESS → Em acompanhamento`,
`RESOLVED → Resolvida`, `REJECTED → Recusada`).
