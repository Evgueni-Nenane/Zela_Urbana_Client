PLANO PARA CRIACAO DE DESIGN DE TELA PARA A PLATAFORMA

O objectivo é de apresentares o plataforma no figma de forma que seja possível ter ideias do que a aplicacao faz ou poderá fazer, trazendo simplicidade, rápida compreensão sobre a proposta da aplicação e funcionalidades gerais padões que compõem a plataforma

1. SIMPLIFICAR (prioridade máxima)
- Menos é mais. Cada página tem um objectivo e uma acção principal. Se um bloco não ajuda o utilizador a cumprir esse objectivo, remove-o.
- Uma só folha de estilos (estilos.css), organizada por secções com comentários simples: variáveis, base, layout, componentes, páginas. Sem @layer, sem container queries, sem tema de alto contraste, sem modo «Poupar dados», sem animações de marcadores. Mantém apenas o tema claro.
- Classes curtas e legíveis (.botao, .cartao, .tabela, .etiqueta-estado). Sem BEM profundo, sem nomes com três níveis.
- Máximo de 25 variáveis CSS: cores, espaços (4, 8, 16, 24, 32, 48), tamanhos de letra, 1 raio de borda, 1 sombra.
- HTML limpo e semântico: header, nav, main, section, footer. Sem divs aninhadas à toa. Sem atributos que não sirvam o contrato AJAX ou a acessibilidade.
- ui.js com menos de 50 linhas (menu, diálogo). O resto continua a ser HTML e CSS.
- Cada ficheiro deve poder ser lido e mantido por um formando de nível 5. Se precisares de um truque de CSS complicado, escolhe a solução simples.

2. CLAREZA VISUAL
- Remove: etiquetas pequenas em maiúsculas com traço à frente, numeração 01/02/03 na navegação, texto monoespaçado fora de código e protocolos, selos e legendas redundantes.
- Navegação simples: Início, Mapa, Transparência, Entrar. Um único botão em destaque: «Reportar problema».
- Tipografia: um só tipo de letra (Atkinson Hyperlegible ou system-ui), corpo a 16 px, no máximo 3 tamanhos de título, 2 pesos (400 e 700). Frases curtas. Cada ecrã deve ser percebido em 5 segundos.
- Muito espaço em branco, alinhamento à esquerda, grelhas regulares. Sem blocos que concorram entre si pela atenção.
- Listas e tabelas: no máximo 5 colunas; no telemóvel, cartões simples empilhados.

3. NOVA PALETA (tema claro, sem tons escuros de fundo)
- Fundo: #F7F8FA. Superfícies: #FFFFFF. Linhas: #D9DEE5. Texto: #1B2430. Texto secundário: #4A5563 (contraste ≥ 4,5:1 sobre o fundo).
- Cor principal (botões, ligações, foco): azul institucional #1F5FA8, com texto branco.
- Estados (sempre com ícone e texto): Reportada = âmbar #B7791F; Em análise = azul #1F5FA8; Em resolução = laranja #C2501B; Resolvida = verde #2F7D4F; Cancelada = cinzento #6B7380. Cada estado numa etiqueta com fundo claro da mesma família e texto escuro.
- Proibido: fundos azul-petróleo escuro, laranja/terracota como cor dominante, gradientes, neon.
- Confirma todos os pares texto/fundo com a razão de contraste calculada e apresenta a tabela.

4. ÍCONES: FONT AWESOME FREE
- Usa Font Awesome Free (versão 6), alojado localmente em /assets/fa/ (sem CDN). Usa apenas os ícones necessários, em SVG (sprite ou ficheiros), para o CSS ficar leve.
- Elimina o sprite próprio. Usa ícones conhecidos e consistentes: fa-location-dot, fa-plus, fa-magnifying-glass, fa-filter, fa-camera, fa-circle-check, fa-clock, fa-flag, fa-wrench, fa-ban, fa-lightbulb, fa-droplet, fa-road, fa-trash, fa-user, fa-right-to-bracket, fa-map, fa-chart-simple, fa-download, fa-triangle-exclamation.
- Ícones sempre acompanhados de texto, excepto fechar e menu, que levam aria-label.
- Menciona a licença do Font Awesome Free (ícones CC BY 4.0) no rodapé ou no ficheiro LEIA-ME.

5. MAPA: DEIXAR DE USAR OS MOSAICOS PADRÃO DO OPENSTREETMAP
- Mantém o Leaflet. Troca a fonte dos mosaicos por CARTO Positron (estilo claro e discreto, sem chave de API):
  https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png
  com a atribuição «© OpenStreetMap contributors © CARTO» sempre visível e nunca tapada por outros elementos.
- Põe o URL e a atribuição numa única constante no topo de mapa.js, para se poder trocar de fornecedor numa linha (alternativas: MapTiler, Stadia Maps ou Esri, quando exigirem chave).
- O mapa tem altura fixa e sensata (60 vh no computador, 50 vh no telemóvel, mínimo 360 px), nunca esticada pela barra lateral. Centrado em Maputo (-25.9692, 32.5732), zoom 12.
- Marcadores simples: círculo colorido com o ícone da categoria. Sem formas diferentes por categoria.

6. ERROS A CORRIGIR
- Datas coerentes com o projecto: hoje é 09/12/2026. Protocolos MPT-2026-000127. Nenhuma data posterior a 09/12/2026 nos dados de exemplo.
- Os filtros activos e os campos têm de mostrar os mesmos valores, e a lista tem de respeitar o filtro.
- Os totais têm de bater: soma por mês = total do ano; soma por bairro = total; resolvidas por mês = 812. Confere antes de entregar.
- Tabelas ordenadas por registos têm de estar na ordem certa.
- Remove a faixa vazia antes do rodapé e o texto desproporcionado nos gráficos (usa viewBox correcto e tamanho de letra fixo em px).
- Na lista do mapa, separa categoria, rua e bairro com ícone e espaço. Em vez de «Detalhe» repetido, o título da ocorrência é a ligação (ou aria-label com o título).
- Rodapé com a indicação «Protótipo académico – ITC, Maputo». Não uses brasões, logótipos nem contactos que pareçam oficiais do Município.

7. ORDEM DE TRABALHO
1) Paleta e variáveis (apresenta a tabela de contrastes). 2) Layout base, cabeçalho e rodapé. 3) Início, Mapa público, Transparência, refeitas do zero. 4) Auth, cidadão, entidade, administrador, erros, guia de estilo, sempre com os mesmos componentes. No fim, apresenta o autoteste: abre sem JS? 320 px sem scroll horizontal? Totais batem? Atribuição do mapa visível? CSS com menos de 30 KB?

8. MAPA: ZOOM COM DETALHE REAL E MOSAICOS NÍTIDOS (acrescento à secção 5)
- Zoom inicial 13, minZoom 11, maxZoom 19. Nunca CSS transform, zoom ou filter no contentor do mapa nem nas imagens dos mosaicos. Nunca imageOverlay nem imagem estática de mapa.
- Camada de mosaicos com exactamente estas opções (e comentário a explicar cada uma):
  L.tileLayer(URL, { subdomains: 'abcd', maxZoom: 19, detectRetina: true, attribution: ATRIBUICAO })
  Sem maxNativeZoom abaixo de 19, sem zoomOffset, sem tileSize alterado, sem zoomSnap fraccionário (zoomSnap: 1).
- No CSS: .leaflet-container img { max-width: none !important; max-height: none !important; } e remover qualquer regra global de img que afecte .leaflet-tile.
- Mosaicos pedidos sempre ao servidor do fornecedor. Sem cache local de mosaicos e sem service worker.
- map.invalidateSize() sempre que o mapa passar a visível (aba, alternador Mapa/Lista).
- Agrupamento de marcadores desligado a partir do zoom 16 (disableClusteringAtZoom: 16). Ao escolher uma ocorrência na lista: map.flyTo(coordenadas, 17).
- Teste obrigatório, descrito no relatório final: com o separador Rede do browser aberto, aproximar até ao zoom máximo no cruzamento da Av. Eduardo Mondlane com a Av. 24 de Julho. Têm de surgir novos pedidos com z mais alto, respondidos com 200. Têm de aparecer nomes de ruas e edifícios, nítidos, sem imagem esticada. Se não surgirem pedidos novos, ou vierem com 404, está errado e deve ser corrigido antes de entregar.

9. DASHBOARDS DA ENTIDADE E DO ADMINISTRADOR (refazer do zero)
Estrutura
- Uma só barra superior (logótipo, nome do utilizador, sair). Sem faixa extra por cima, sem etiqueta pequena acima do título, sem parágrafo explicativo. Título da página a 24 px, com a data e o filtro de período à direita.
- Barra lateral com a altura total do ecrã (sticky), 220 px, só ícone + texto. Abaixo de 1024 px fica só com ícones; no telemóvel passa a menu inferior.
- Conteúdo com 24 px de margem em todos os lados. Nada toca nas margens (hoje os botões e o avatar saem do ecrã à direita). Testar a 1366, 1024, 768 e 360 px.
- Mesmo tema claro e mesma identidade nos três perfis (cidadão, entidade, administrador).
- Grelha de 12 colunas e cartões iguais (.cartao: fundo branco, borda 1 px, raio 8 px, padding 16 px, título a 14 px). Nenhum conteúdo pode sair do seu cartão.
- Gráficos: usa Chart.js 4 alojado localmente (minificado), em vez de SVG feito à mão. Letra dos eixos a 12 px fixos, contentor com altura fixa (máx. 240 px), responsive: true e maintainAspectRatio: false. Sempre com legenda e, por baixo, a tabela de dados dentro de <details> fechado (sem deixar espaço vazio quando fechado).

Painel da entidade (EDM, FIPAG, Conselho Municipal)
1. Linha de 4 cartões de indicadores: Em aberto, Fora do prazo, Tempo médio (com a meta), Resolvidas no mês. Cada um com o número a 32 px, a variação face ao mês anterior (seta + percentagem + texto, nunca só a cor) e um mini gráfico de linha.
2. Barra empilhada ou rosca por estado (reportada, em análise, em resolução, resolvida), com legenda e contagens. Ao lado, barras horizontais de tempo médio por bairro com linha tracejada da meta.
3. Gráfico de linhas semanal (recebidas vs. encerradas) e um mini-mapa com as ocorrências em atraso; clicar abre o mapa completo.
4. Tabela «Fila prioritária»: protocolo, título, bairro, estado, dias em aberto, prazo, botão «Abrir». Ordenada por atraso. Colunas alinhadas, sem sobreposições.

Painel do administrador (só o que existe no plano de acção)
- Cartões de acesso rápido aos 6 módulos: Categorias, Entidades, Cidadãos, Perfis, Permissões, Auditoria, cada um com a contagem.
- Ocorrências por estado e por entidade (um gráfico simples).
- Últimas 10 linhas da auditoria: data, utilizador, acção, entidade afectada, com filtro por nível.
- Remove tudo o que o plano não pede: «Estado da plataforma», cópia de segurança, fila de email, «pedidos de acesso», lista «Por resolver», endereços IP à vista.

Cor com significado
- A mesma cor significa sempre a mesma coisa em todo o site, com legenda visível: verde = bom/resolvido, âmbar = atenção/atraso próximo, vermelho = fora do prazo/erro, azul = informação/em análise, cinzento = inactivo/cancelado. O estado «Atenção» nunca é azul.
- Datas sempre em 2026 (hoje é 09/12/2026). Totais dos cartões, gráficos e tabelas têm de bater uns com os outros.

10. CABEÇALHO ÚNICO E ORGANIZAÇÃO SIMPLES DO CÓDIGO (reforço obrigatório)
- Remove completamente a faixa que aparece acima do cabeçalho e que mostra «Município de Maputo», a data ou qualquer informação institucional semelhante. Não a substituas por outra faixa.
- Deve existir apenas um cabeçalho principal (`header`) em cada página. Esse cabeçalho contém somente a identidade visual simples do projecto, o nome do utilizador quando aplicável e a acção «Sair» quando aplicável. Não cries um segundo cabeçalho nem uma barra adicional por cima.
- Nos dashboards, a data e o filtro de período ficam à direita do título da página, na mesma linha do título quando houver espaço; em ecrãs estreitos, passam para a linha seguinte sem provocar scroll horizontal. A data não deve aparecer numa faixa superior.
- Não apresentar «Município de Maputo» como uma etiqueta, pequeno título, selo ou texto decorativo acima do cabeçalho. O projecto é um protótipo académico: não uses elementos que sugiram que a aplicação é um portal oficial do Município.
- Simplifica o código existente antes de acrescentar funcionalidades: elimina componentes, estilos, scripts, estados e elementos HTML duplicados, obsoletos ou sem utilização. Não mantenhas código antigo apenas por precaução.
- Evita repetir regras CSS e lógica JavaScript. Usa os mesmos componentes e classes para elementos com a mesma função em todas as páginas e perfis. Mantém nomes consistentes e fáceis de compreender.
- Organiza os ficheiros de forma previsível e fácil de manter, sem criar pastas ou ficheiros desnecessários. Estrutura sugerida:
  - `assets/css/estilos.css` — todas as regras visuais, separadas por comentários simples.
  - `assets/js/ui.js` — apenas interacções gerais pequenas (menu e diálogo), com menos de 50 linhas.
  - `assets/js/mapa.js` — apenas lógica do mapa.
  - `assets/js/graficos.js` — configuração e criação dos gráficos Chart.js reutilizáveis.
  - Ficheiros HTML/PHP — estrutura e conteúdo de cada página, sem estilos inline nem blocos grandes de JavaScript.
- Se o projecto já tiver uma estrutura equivalente e funcional, conserva-a em vez de criar duplicações; aplica os mesmos princípios de organização.
- Cada ficheiro deve ter uma responsabilidade clara. Usa funções pequenas, nomes descritivos e comentários apenas onde explicam decisões ou comportamentos que não sejam óbvios.
- Não introduzas frameworks, bibliotecas, padrões arquitecturais ou abstrações adicionais sem necessidade. Não compliques uma solução simples.
- Antes de entregar, remove código morto e verifica que não existem erros na consola, ligações quebradas, elementos fora do ecrã ou estilos que se contradizem.
