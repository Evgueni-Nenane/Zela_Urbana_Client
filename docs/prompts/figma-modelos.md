# PROMPT PARA CRIAR OS MODELOS DA APLICAÇÃO NO FIGMA

## Papel e objectivo
Actua como Product Designer sénior especializado em UI/UX e sistemas de design. Cria no Figma os modelos visuais completos e um protótipo navegável de uma aplicação web para registo, acompanhamento e transparência de ocorrências urbanas em Maputo.

Transforma os requisitos num produto visual coerente, simples, acessível e responsivo. Não desenhes uma aplicação institucional pesada nem acrescentes funcionalidades que não foram pedidas.

**Prioridade máxima: clareza, simplicidade e controlo do excesso de informação.** O utilizador deve compreender o propósito de cada ecrã em poucos segundos e encontrar facilmente a acção principal.

O ficheiro deve ser organizado, editável e preparado para ser entregue a uma equipa de desenvolvimento.

## 1. Orientações gerais
- Analisa todos os requisitos antes de desenhar.
- Define primeiro um sistema visual comum e reutilizável.
- Usa a mesma identidade visual, paleta, tipografia, componentes e padrões de navegação nos perfis público/cidadão, entidade e administrador.
- Não inventes módulos, indicadores, dados, páginas ou funcionalidades.
- Quando um ecrã não estiver detalhado, cria apenas a estrutura necessária, sem inventar funcionalidades.
- Prioriza consistência e facilidade de utilização, não efeitos visuais.

## 2. Identidade visual e sistema de design

### Aparência
- Tema exclusivamente claro com opção de modo escuro.
- Fundo: `#F7F8FA`; superfícies: `#FFFFFF`; bordas: `#D9DEE5` (opcional, inovação visual em aberto, para este e os próximos).
- Texto principal: `#1B2430`; texto secundário: `#4A5563`.
- Azul institucional para botões, ligações e foco: `#1F5FA8`, com texto branco (ideia base, convém adicionar personalidade própria ao produto).
- Sem fundos escuros, azul-petróleo, gradientes, neon, sombras fortes ou ornamentos desnecessários (o mesmo das anteriores).

### Tipografia
- Uma família tipográfica: Atkinson Hyperlegible ou system-ui (possibilidade de inovar).
- Corpo: 16 px; título dos dashboards: 24 px; título dos cartões: 14 px; valores principais: 32 px; eixos dos gráficos: 12 px.
- No máximo três níveis de títulos e dois pesos: 400 e 700.
- Garantir legibilidade e contraste.

### Cores semânticas
As cores devem manter sempre o mesmo significado. Combina cor, ícone e texto; nunca comuniques um estado apenas pela cor.

| Significado/estado | Cor |
|---|---|
| Bom / resolvido | Verde `#2F7D4F` |
| Atenção / atraso próximo | Âmbar `#B7791F` |
| Fora do prazo / erro | Vermelho |
| Informação / em análise | Azul `#1F5FA8` |
| Inactivo / cancelado | Cinzento `#6B7380` |
| Em resolução | Laranja `#C2501B` |

Estados: Reportada = âmbar; Em análise = azul; Em resolução = laranja; Resolvida = verde; Cancelada = cinzento. «Atenção» nunca pode ser azul. «Fora do prazo» deve ser distinto de «Atenção», usando vermelho. Inclui legenda visível sempre que necessária.

### Componentes reutilizáveis
Cria componentes e variantes para: cabeçalho, navegação lateral e inferior, botões, campos, filtros, cartões, cartões de indicadores, etiquetas de estado, tabelas, linhas de registo, gráficos, legendas, diálogos, mensagens de confirmação e menus.

Cartão padrão: fundo branco, borda de 1 px, raio de 8 px, padding de 16 px e título de 14 px. Todo o conteúdo deve permanecer dentro do cartão.

Usa ícones Font Awesome Free 6, consistentes e acompanhados de texto, excepto controlos de fechar e menu, que devem ter identificação acessível.

## 3. Layout e responsividade
Cria modelos para:
- Desktop: 1366 px.
- Tablet: 1024 px e 768 px.
- Telemóvel: 360 px.

Regras:
- Grelha de 12 colunas nos ecrãs largos.
- Margem de conteúdo de 24 px; ajusta em ecrãs pequenos sem criar scroll horizontal.
- Nenhum botão, avatar, texto, gráfico ou cartão pode sair do ecrã ou do seu contentor.
- Em telemóveis, empilha o conteúdo numa sequência lógica.
- Tabelas extensas transformam-se em cartões de registo empilhados, preservando os dados essenciais.

### Navegação dos dashboards
- Um único cabeçalho principal: identidade visual do projecto, nome do utilizador e acção «Sair».
- Não criar faixas acima do cabeçalho.
- Não apresentar «Município de Maputo», data ou etiquetas institucionais numa faixa superior.
- Barra lateral com 220 px e altura total do ecrã, com ícone + texto.
- Abaixo de 1024 px, a barra lateral fica apenas com ícones.
- No telemóvel, a navegação passa para menu inferior.
- Título da página a 24 px.
- Data e filtro de período à direita do título; em ecrãs estreitos, passam para a linha seguinte.
- Não criar cabeçalhos duplicados, barras decorativas ou parágrafos explicativos no topo.

## 4. Evitar excesso de informação
Não transformes os ecrãs em relatórios visuais. Mostra apenas o que o utilizador precisa para compreender a situação e executar a próxima acção.

- Cada página deve ter um objectivo e uma acção principal.
- Hierarquia visual: título, informação principal e acções relevantes.
- Não coloques todas as estatísticas, notificações, filtros e funcionalidades no mesmo ecrã.
- Evita cartões em excesso, secções repetidas, indicadores redundantes e textos longos.
- Não repitas informação em cartões, gráficos, tabelas e legendas, excepto quando necessário para interpretar os dados.
- Não uses elementos decorativos para preencher espaço.
- Não apresentes vários botões com o mesmo destaque.
- Não repitas filtros em diferentes zonas da página.
- Informação complementar pode ficar em secções expansíveis.
- Usa tabelas apenas quando facilitarem consulta ou comparação.
- Os dashboards devem apoiar decisões, não mostrar tudo o que o sistema sabe.
- Em telemóveis, apresenta primeiro a informação prioritária.

**Regra:** se um elemento não ajuda a compreender a situação, tomar uma decisão ou executar uma acção, não deve ocupar espaço no ecrã.

## 5. Ecrãs públicos

### Início
- Navegação: Início, Mapa, Transparência e Entrar.
- Um único botão em destaque: «Reportar problema».
- Explica claramente o propósito da aplicação, com texto curto.
- Evita estatísticas decorativas e secções que não ajudem o utilizador a começar.

### Registar ocorrência
- Criar um ecrã público próprio para o registo de uma ocorrência, acessível através do botão «Reportar problema».
- Permitir que qualquer pessoa comunique uma ocorrência a partir de qualquer local abrangido pela aplicação.
- Formulário simples e organizado, com os campos necessários para identificar e descrever o problema, seleccionar a categoria, indicar a localização no mapa ou por endereço e, quando aplicável, anexar fotografias.
- Não apresentar campos de «Entidade», «Derivação» ou «Unidade responsável»: o cidadão não pertence à estrutura interna das entidades nem deve ter de conhecer essa estrutura.
- Não exigir autenticação como condição para iniciar o registo, salvo se isso estiver expressamente definido noutros requisitos. Se existir autenticação opcional ou necessária para concluir, representa apenas o fluxo previsto e não inventes regras.
- Após a submissão, apresentar um ecrã/estado de confirmação com o protocolo atribuído e uma indicação clara do próximo passo.
- O encaminhamento para a entidade e derivação competentes é tratado internamente pelo sistema e/ou pelos responsáveis autorizados.

### Mapa público
- Mapa como elemento central, com estilo claro e discreto inspirado no CARTO Positron.
- Centro: Maputo, `-25.9692, 32.5732`.
- Marcadores simples em círculos coloridos com ícones de categoria; não uses formas diferentes por categoria.
- Atribuição sempre visível: «© OpenStreetMap contributors © CARTO».
- Filtros e controlos apenas quando úteis, sem sobrecarregar o mapa.
- Lista de ocorrências com categoria, rua e bairro claramente separados, cada um com ícone e espaço.
- O título da ocorrência funciona como ligação; não repetir «Detalhe».
- Representa a alternância entre mapa e lista e a selecção de uma ocorrência.

### Detalhe público da ocorrência
- Criar um ecrã próprio para consultar uma ocorrência seleccionada no mapa ou na lista pública.
- Apresentar apenas informação adequada à consulta pública: título/descrição resumida, categoria, localização, data de registo e estado actual.
- Mostrar a localização no mapa ou num bloco geográfico simples.
- Não expor nome, telefone, BI, contactos ou outros dados pessoais do cidadão que submeteu a ocorrência.
- Não apresentar notas internas, comentários privados, dados operacionais restritos ou informação de auditoria.
- Incluir uma forma clara de regressar ao mapa/lista.
- Não confundir este detalhe público com a área privada de acompanhamento das ocorrências submetidas pelo cidadão.

Nota: representa a interface do mapa no Figma; não simules uma integração cartográfica funcional.

### Transparência
- Apresenta dados públicos de forma clara, verificável e fácil de comparar.
- Gráficos simples, títulos descritivos e legendas legíveis.
- Evita repetir totais em vários cartões e gráficos.
- Não inventes indicadores não definidos nos requisitos.

## 6. Autenticação e área do cidadão
- Cria modelos de autenticação e da área do cidadão com a mesma identidade visual.
- Formulários simples, sem campos ou instruções desnecessários.
- Dá prioridade à tarefa principal de cada ecrã.
- Não inventes módulos ou funcionalidades para a área do cidadão que não estejam especificados.
- Garante adaptação a desktop e telemóvel.

## 7. Dashboard da entidade
Perfis considerados: EDM, FIPAG e Conselho Municipal. Mantém o cabeçalho único e a navegação comum. Sem faixa institucional, subtítulo decorativo ou parágrafo explicativo no topo.

### Indicadores principais
Uma linha com quatro cartões:
1. Em aberto.
2. Fora do prazo.
3. Tempo médio, incluindo a meta.
4. Resolvidas no mês.

Cada cartão contém valor principal a 32 px, variação face ao mês anterior (seta, percentagem e texto, nunca apenas cor) e mini gráfico de linha.

### Estado e tempo médio
Dois cartões lado a lado:
- Gráfico de barra empilhada ou rosca por estado: reportada, em análise, em resolução e resolvida; inclui legenda e contagens.
- Barras horizontais de tempo médio por bairro, com linha tracejada da meta.

Em ecrãs menores, empilha os cartões.

### Evolução semanal e mapa
- Gráfico de linhas semanal: ocorrências recebidas vs. encerradas.
- Mini-mapa com ocorrências em atraso.
- Indicação clara de que o mini-mapa abre o mapa completo.

### Fila prioritária
Tabela «Fila prioritária» com: protocolo, título, bairro, estado, dias em aberto, prazo e acção «Abrir».
- Ordena pelo maior atraso.
- Colunas alinhadas, sem sobreposições.
- No telemóvel, converte cada linha num cartão legível, mantendo os dados essenciais e a acção.

## 8. Dashboard do administrador
Inclui apenas o que está definido no plano de acção.

### Acesso rápido
Seis cartões navegáveis, cada um com nome, ícone e contagem:
1. Categorias.
2. Entidades.
3. Cidadãos.
4. Perfis.
5. Permissões.
6. Auditoria.

### Ocorrências
- Gráfico simples de ocorrências por estado e por entidade.
- Legenda clara e cores semânticas consistentes.
- Evita visualizações redundantes.

### Auditoria
Secção «Últimas 10 linhas da auditoria», com data, utilizador, acção e entidade afectada. Inclui filtro por nível. A tabela deve adaptar-se a ecrãs pequenos.

### Não incluir
- «Estado da plataforma».
- Cópia de segurança.
- Fila de email.
- «Pedidos de acesso».
- Lista «Por resolver».
- Endereços IP visíveis.

Não substituas estes elementos por indicadores inventados.

## 9. Dados de exemplo e coerência
- Data de referência: 09/12/2026.
- Todas as datas devem pertencer a 2026 e não ser posteriores a 09/12/2026.
- Protocolo de exemplo: `MPT-2026-000127`.
- Totais dos cartões, gráficos, tabelas e legendas devem coincidir.
- Soma mensal = total anual.
- Soma por bairro = total geral.
- Ocorrências resolvidas no mês = 812, conforme os requisitos.
- Mantém os mesmos valores em todos os componentes que representam os mesmos dados. Não inventes números contraditórios.

## 10. Gráficos
- Gráficos simples e fáceis de interpretar.
- Eixos, legendas, títulos e unidades legíveis; texto dos eixos equivalente a 12 px.
- Contentores de altura controlada; gráficos não devem dominar o ecrã.
- Todos os gráficos têm legenda.
- Quando existir tabela complementar, representa-a num bloco expansível fechado por defeito, sem espaço vazio quando fechado.
- Não uses gráficos decorativos nem repitas dados sem necessidade.

## 11. Protótipo e interacções
Cria ligações para demonstrar:
- Navegação entre Início, Mapa e Transparência.
- Abertura do formulário «Registar ocorrência» a partir de «Reportar problema».
- Submissão demonstrativa e apresentação da confirmação com protocolo.
- Abertura do detalhe público a partir de um marcador ou item da lista.
- Entrada na autenticação.
- Acesso aos dashboards conforme o perfil.
- Navegação pelos módulos do administrador.
- Abertura de uma ocorrência na fila prioritária da entidade.
- Abertura do mapa completo a partir do mini-mapa.
- Alternância mapa/lista.
- Abertura e fecho de filtros e menus.
- Expansão e recolha dos dados complementares.
- Navegação inferior no telemóvel.

Demonstra apenas comportamentos previstos; não inventes fluxos.

## 12. Organização do ficheiro Figma
Cria estas páginas:
1. `00 — Capa e visão geral`
2. `01 — Design System`
3. `02 — Componentes`
4. `03 — Público`
5. `04 — Autenticação`
6. `05 — Cidadão`
7. `06 — Entidade`
8. `07 — Administrador`
9. `08 — Protótipo e fluxos`

Usa Auto Layout, componentes reutilizáveis, variantes, estilos/variáveis para cores, tipografia e espaçamentos. Nomeia frames, componentes e camadas claramente. Evita grupos sem nome, duplicações e elementos soltos. Mantém os elementos editáveis, não transformes os ecrãs em imagens planas. Agrupa os modelos por página e breakpoint e cria versões Desktop e Mobile dos ecrãs principais.

## 13. Verificação e entrega
Antes de concluir, verifica:
- Identidade visual única e tema claro consistente.
- Significado das cores consistente e estados acompanhados de texto/ícone.
- Hierarquia visual clara e ausência de excesso de informação.
- Modelos a 1366, 1024, 768 e 360 px.
- Ausência de elementos cortados ou scroll horizontal.
- Cartões, gráficos e tabelas legíveis.
- Navegação adaptada ao telemóvel.
- Datas, protocolos e totais coerentes.
- Componentes reutilizáveis, camadas nomeadas e ficheiro organizado.
- Principais fluxos do protótipo navegáveis.

No final, apresenta uma lista breve dos ecrãs, componentes e fluxos criados. Assinala requisitos que não tenham sido possíveis de representar ou validar no Figma.

## Instrução final
**Não confundas um dashboard completo com um dashboard cheio de informação. Não confundas uma interface moderna com uma interface cheia de efeitos.**

Cria uma aplicação visualmente simples, organizada, coerente, acessível e fácil de utilizar. Respeita os requisitos, não inventes funcionalidades e elimina tudo o que não contribua directamente para a experiência do utilizador.

## 14. Gestão do escopo e das derivações das entidades

A aplicação deve permitir que o administrador configure a estrutura interna e a área de actuação de cada entidade. Uma entidade pode estar organizada em várias derivações, delegações, unidades ou zonas operacionais. Por exemplo, a EDM pode ter derivações como Infulene, KaGuava, KaMavota e outras.

### 14.1 Configuração pelo administrador

Dentro do módulo «Entidades», cria uma área de gestão chamada «Derivações e escopo» (ou designação equivalente, curta e clara).

O administrador deve conseguir:
- Consultar as derivações associadas a cada entidade.
- Criar, editar, activar e desactivar derivações.
- Associar cada derivação à respectiva entidade.
- Definir o nome e, quando aplicável, a localização ou área geográfica abrangida.
- Organizar derivações numa estrutura hierárquica, caso a entidade tenha níveis internos (entidade → unidade regional → derivação), sem obrigar todas as entidades a usar a mesma estrutura.
- Associar utilizadores da entidade a uma ou mais derivações, de acordo com as permissões atribuídas.
- Consultar quantos utilizadores e quantas ocorrências estão associados a cada derivação.

A estrutura deve ser configurável por entidade. Não fixes no sistema uma lista universal de derivações nem assumas que EDM, FIPAG e Conselho Municipal têm a mesma organização.

### 14.2 Acesso dos utilizadores da entidade

O utilizador de uma entidade deve aceder apenas aos dados correspondentes à derivação ou às derivações que lhe foram atribuídas.

No dashboard da entidade:
- Mostra claramente a entidade e a derivação activa do utilizador.
- Se o utilizador tiver acesso a várias derivações, disponibiliza um selector simples para alternar entre elas, respeitando as permissões.
- Se tiver acesso a apenas uma derivação, mostra-a sem apresentar um selector desnecessário.
- Os indicadores, gráficos, fila prioritária, mapa e listas devem reflectir apenas as ocorrências dentro do escopo autorizado.
- Não apresentar dados de outras derivações nem permitir abrir ocorrências fora do escopo do utilizador.
- Se o utilizador tiver uma permissão de visão global da entidade, pode consultar o conjunto de derivações autorizadas, com indicação clara de que está a visualizar «Todas as derivações».

### 14.3 Elementos a representar no Figma

Cria os seguintes modelos e estados:
1. Lista de entidades com acesso à gestão das respectivas derivações.
2. Detalhe de uma entidade com a lista das suas derivações.
3. Formulário simples para criar ou editar uma derivação.
4. Associação de utilizadores a uma ou mais derivações.
5. Vista de permissões/escopo de um utilizador da entidade.
6. Dashboard da entidade com uma derivação seleccionada.
7. Dashboard de um utilizador com acesso a várias derivações e selector de contexto.
8. Estado vazio para uma entidade ainda sem derivações configuradas.

Mantém estes ecrãs dentro dos módulos existentes, sobretudo «Entidades» e «Permissões». Não cries um novo módulo principal se a funcionalidade puder ser organizada nesses módulos.

### 14.4 Regras de experiência e segurança

- O escopo activo deve ser sempre visível e inequívoco.
- Evita mostrar filtros que permitam seleccionar derivações às quais o utilizador não tem acesso.
- A mudança de derivação deve actualizar visualmente todos os dados do dashboard.
- Usa nomes simples, por exemplo «Entidade», «Derivação» e «Área de actuação».
- Não confundas derivação organizacional com bairro ou distrito municipal: são conceitos diferentes. A área geográfica pode ser associada à derivação, mas não deve ser presumida a partir do nome.
- O protótipo Figma deve demonstrar os fluxos de configuração e selecção de escopo. A restrição real de acesso aos dados deverá ser implementada e validada no backend; o desenho do Figma, por si só, não garante segurança.

**Regra fundamental:** cada utilizador da entidade deve trabalhar dentro do escopo que o administrador lhe atribuiu. O administrador configura a estrutura; a entidade consulta e gere apenas as ocorrências da sua derivação ou das derivações autorizadas.

### 14.5 Registo público de ocorrências — sem derivação para o cidadão

O cidadão/utilizador público **não pertence a uma entidade nem a uma derivação**. É apenas a pessoa que comunica uma ocorrência ao sistema, para que esta seja analisada e encaminhada aos responsáveis competentes.

- Qualquer cidadão deve poder registar uma ocorrência a partir de qualquer localidade ou zona abrangida pela aplicação, sem precisar de pertencer a uma entidade ou conhecer a sua estrutura interna.
- No formulário público de registo, não apresentar campos como «Entidade», «Derivação» ou «Unidade responsável» para o cidadão escolher.
- O cidadão informa os dados da ocorrência e a sua localização (por exemplo, através do mapa, endereço ou ponto indicado), podendo anexar os elementos solicitados pelo formulário.
- Depois da submissão, a ocorrência entra no sistema para triagem e encaminhamento aos responsáveis. A associação à entidade e à derivação competente é uma tarefa interna do sistema e/ou dos responsáveis autorizados, segundo as regras de encaminhamento definidas pela aplicação.
- A localização da ocorrência pode ajudar a determinar a unidade responsável, mas não significa que o cidadão pertença a essa derivação.
- O cidadão deve poder acompanhar o estado e as actualizações da ocorrência que submeteu, sem obter acesso aos dados internos ou às restantes ocorrências da entidade.
- No Figma, representa o fluxo público como: **registar ocorrência → confirmar submissão e protocolo → acompanhar ocorrência**. Representa separadamente, nas interfaces internas, a triagem e o encaminhamento para a entidade/derivação responsável.

**Regra fundamental:** as derivações organizam o trabalho interno das entidades; não são uma estrutura à qual o cidadão tenha de pertencer para comunicar um problema.
