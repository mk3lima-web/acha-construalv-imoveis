# Adaptação integral da home Soleira — 14/11/2026

O usuário pediu refazer todo o design com Taste, Impeccable e Reanimate e deixar de considerar os pedidos de design do cliente. Depois definiu meta de99,9% de precisão. A fonte agora é exclusivamente o ZIP home-soleira.gestoraestella.workers.dev.zip reenviado; SHA256 6f9379cdb425266afa319104a1b1f3a1bf3c644594656987e110798e7176540f, idêntico ao upload anterior. O arquivo foi comparado e seu HTML/estilos/scripts relidos. Nesta revisão a referência foi renderizada localmente; variantes800w ausentes foram trocadas pela foto completa apenas em memória do navegador.

A implementação visual anterior foi substituída: experience.css/habitar.css removidos e um único soleira.css registra o sistema. PRODUCT.md preserva a verdade operacional; DESIGN.md registra a direção completa escolhida pelo usuário. Hero amplo sobre vídeo, 4 campos de busca, apresentação, mosaico a b b/a c d, pills e setas de canto, segunda foto ao hover, vitrine com controles e rolagem nativa, serviços com alternância, tours reais, contato inline e footer navy arredondado. Modo Persuade; UI interna/detalhes/diálogos adaptados ao mesmo sistema. O painel e o transporte do CRM permanecem operacionais e não foram redesenhados como produto externo.

Não foram importados dados de demonstração: imóveis, preços, corretores, métricas, contatos, aluguel, financiamento, suporte jurídico ou registros legais. Categorias jardim/piscina usam fatos do catálogo real. Serviços descrevem explorar, conhecer e conversar. A grade/lista ainda é opção do usuário. Formulário real compartilhado entre contato inline e modal, com idempotência, consentimento e atribuição por marca/UTM. Sucesso só depois da resposta da API.

Soleira declara WAAPI/IntersectionObserver, não GSAP. Tradução mantém y26/1000ms/delay150+i140, y32/950ms e CustomEase(.2,.7,.2,1); alternância de foto em700ms e menu380ms. O hero retoma a composição de texto sobre a mídia e contraste localizado da referência, em azul profundo; blur inferior e controle de pausa preservados. Fotos das categorias continuam sem filtros de cor. Fonte Instrument Serif mantida apesar do aviso genérico do detector por ser a fonte do ZIP.

O registro Reanimate está em .reanimate/soleira/spec.md e no acervo de release. Agent Browser, Cook e Awwwards foram instalados por solicitação do usuário. Agora há capturas reais1440×900/390×844, comparações e críticas independentes. Awwwards vem de juliobsz/skills (add880bd6ec9f5592a1482846fc0dd282c9161bc); Cook de Leonxlnx/cook (b23cac6fd9439dfddcab61b14808e7bf72549b46). São skills comunitárias, sem certificação oficial. Rubrica: https://www.awwwards.com/about-evaluation/ e references/quality-bar.md; coreografia: references/motion.md. A direção Soleira e os dados reais prevalecem. Ver DESIGN.md para decisões, medidas e limites.

Prévia interior nova: trecho3,0–4,65s do preview real existente, desacelerado3×,sem áudio,5s,140KB. Nenhuma mídia externa foi atribuída ao catálogo. Meta99,9% não comprovada.

---

# Histórico anterior (não governa esta versão)

# Hero em vídeo e imagens sem ofuscação — 14/11/2026

Pedido do usuário, com screenshots reais do celular: vídeo de fundo mais atraente, remover filtros das imagens e deixar blur leve apenas na parte inferior. Aplicado às duas marcas. Hero usa o preview real da Casa Teresópolis (H264, 1280×720, 7,79s, cerca de 1MB, sem áudio); a associação depende do anúncio e vídeo originais. Outros anúncios usam seu próprio vídeo, quando presente, com fotografia como alternativa.

HeroMedia controla reprodução nativa: muted, playsInline, loop, botão SVG para pausar/reproduzir, pausa fora da viewport/aba oculta, respeito à pausa explícita e interrupção ao abrir música ou tour. Abertura não espera vídeo. Vídeo não carrega automaticamente sob redução de movimento, preferência manual desligada ou saveData; reprodução explícita continua disponível. Falha de mídia deixa a foto utilizável. Poster permanece até o evento playing, com crossfade discreto de opacidade.

Nenhum scrim ou camada de cor sobre hero/categorias/tours. O texto do hero ocupa uma superfície branca própria; legendas das categorias ficam abaixo de fotos sem escurecimento, tours usam uma pequena legenda clara. Blur único na borda inferior do hero, 90px de altura e 5px de blur (mobile64px/3px), máscara gradual e sem cor. Ausência de backdrop-filter degrada para mídia limpa. A foto editorial e o rodapé anterior foram preservados.

Skills oficiais greensock/gsap-skills instaladas no commit aed9cfd3277740755f6bfc1155c7aa645403b760. gsap-react, gsap-performance, gsap-timeline e gsap-scrolltrigger consultadas: contextos com escopo/cleanup, transforms/opacidade e sem animar layout nem raio do blur. Taste e Impeccable orientaram legibilidade, limites de efeito e controle de movimento. React Bits GradualBlur (código oficial) orientou blur mascarado, em uma camada leve; Split Text orienta máscaras existentes. Transitions.dev orienta transições discretas de estado. Não foi acrescentado outro motor ou pacote de componentes.

Verificação: frame do ativo visto diretamente, metadados e ausência de áudio conferidos; testes DOM cobrem pausa explícita, coordenação com música, erro, redução de movimento e economia de dados. Detector Impeccable mantém apenas o aviso de Instrument Serif, aceito por ser parte da referência escolhida. Conferência visual do site, autoplay em Safari/aparelho real e blur renderizado não foram verificados: ferramenta de navegador exigida pelo Sites indisponível. Não declarar GATE visual Taste aprovado.

---

# Refinamento Soleira com Taste e Impeccable — 14/11/2026

Pedido posterior: aproximar mais da Soleira, usar Taste para refinamento e tratar shadcn, transitions.dev e React Bits como referências contínuas. A correspondência Compass/botões, Lumina/letras, Elicyon/funcionalidades e The Agency/apresentação foi relida no CLIENT_MESSAGE_MAPPING.md do acervo.

Mudanças: fundo #F4F4F4 e texto #020F59 próximos ao arquivo Soleira; ação do Acha #1C31A5 e estados #101F78/#0C195F; Construalv mantém azul mineral. Busca branca com raio 24px e mais respiro, cabeçalho muda após 40px de rolagem sem alterar altura, categorias editoriais com fotografia real por tipo/característica e mosaico, entrada discreta dos filtros. Letras continuam GSAP e Instrument Serif italic, setas Lucide e rodapé preservados. Nenhum número, corretor, preço ou mídia demonstrativa foi importado.

Skills completas instaladas em ~/.codex/skills, com INSTALL_SOURCE.json em cada diretório: Impeccable (pbakaus/impeccable, 9272526cbd11eff91f0842d383be099f30fc3ff9), Taste (Leonxlnx/taste-skill, f6b76575f949707b4e3c37cd86cb44b0b98643e8) e shadcn (shadcn-ui/ui, e62c9435fff729a175f38983dee73b2cb4f6a069). AGENTS.md do workspace registra gatilhos de uso automático. Sem migração de stack ou novo pacote de runtime. shadcn orienta seleção e composição quando adequado; os diálogos Radix existentes permanecem.

Taste orientou fotografia real, alinhamento, hierarquia e resposta dos controles; Impeccable context/polish/craft-floor orientou a revisão. Receitas genéricas que trocariam referências, dados de produção por .example, setas por outros ícones ou GSAP por outra engine cedem às instruções explícitas do usuário. O detector alertou somente sobre Instrument Serif; mantida por corresponder à referência escolhida. Transitions.dev: catálogo público de panel reveal/menu/modal/linhas; React Bits: Split Text. Uso como inspiração, sem copiar conteúdo Pro ou adicionar segunda engine.

36 testes e build aprovados; footer JSX idêntico ao anterior. Sem browser/capturas/aparelho real: Sites exige cua_repl.js, indisponível. O gate visual Taste não foi executado pois abriria um navegador por caminho vedado neste ambiente. Não declarar GATE PASS, fidelidade de pixels ou fluidez medida.

---

# Habitar: referência Soleira aprovada e implementada — 14/11/2026

O usuário aprovou a apresentação em https://habitar-previa-design.vercel.app e pediu aplicação aos dois sites, sem emojis nos botões, com as setas SVG existentes e preservação do rodapé moderno anterior. Esta orientação substitui as direções Orquestra e Janelas para viver descritas no histórico abaixo.

O ZIP Soleira foi extraído e estudado em /workspace/project-materials/imobiliaria/soleira-reference/. A composição foi adaptada ao React do projeto: hero fotográfico com margem de 12 px e raio de 32 px, navegação flutuante, busca arredondada com localização/tipo/dormitórios compartilhados com o catálogo, Manrope com Instrument Serif italic e cartões de imóveis equivalentes. A fonte Instrument Serif é local, com licença OFL ao lado do arquivo.

Compass orienta estados de controles; Lumina, hierarquia sans; Elicyon, curvas, galeria, menu e grade/lista; The Agency, apresentação editorial. Os conteúdos demonstrativos, formulários simulados e runtime do export Soleira não foram transplantados. Fotografias e informações permanecem do catálogo real, incluindo preços do painel, favoritos, vídeos e playlist configurável. A estrutura JSX e os estilos específicos do rodapé foram preservados.

Paleta: marfim #F5F3EE, branco, texto #14274A, cobalto #2949B8 no Acha e mineral #31566F na Construalv. Habitar é o nome do design system, sem renomear marcas. src/habitar.css contém os tokens, composição e adaptações de tela; não acrescenta bibliotecas ou estatísticas comerciais.

Validação visual e comparação quadro a quadro não disponíveis: Sites exige cua_repl.js, ausente neste ambiente. Testes DOM, build e verificações HTTP não substituem teste visual, contraste sobre fotografia renderizada ou toque em aparelho real.

---

# Refinamento conforme os papéis definidos pelo cliente

Atualização de 13/11/2026: download integral de 114 arquivos Elicyon e 34 Lumina refeito e conferido. Total de 45.009.648 bytes, sem falhas e com hashes idênticos ao acervo anterior. A análise estática dos bundles está em /workspace/project-materials/imobiliaria/asimov-client-packages-2026-11-13/ELICYON_FUNCTIONS.md; a correspondência dos pedidos está em CLIENT_MESSAGE_MAPPING.md, no mesmo diretório.

Compass orienta estados completos de botões. Lumina orienta a hierarquia sem serifa e os títulos de peso moderado, com até 96 px e tracking de -0,05 em no hero desktop, usando Manrope OFL. Elicyon orienta a alternância grade/lista, adaptada à comparação de imóveis, a galeria deslizante de 600 ms e o menu móvel recortado. The Agency continua orientando a estrutura de apresentação, com os limites de acesso documentados no histórico.

A galeria utiliza Swiper 11.2.10 oficial (MIT) e mantém controles, miniaturas, toque e teclado. O código carrega em um chunk separado, somente ao abrir fotos. A licença está em public/assets/licenses/swiper-MIT.txt. A versão do Swiper original do Elicyon não foi identificada. A aplicação mantém GSAP 3.15.1 e usa CustomEase com as curvas documentadas (.165,.84,.44,1) e (.77,0,.175,1). Não foram transplantados bundles Next, fontes proprietárias, mídia ou tracking das referências.

O menu móvel usa Radix Dialog para foco, Escape, bloqueio de rolagem e retorno ao acionador. O contato aberto pelo menu recebe o foco corretamente. Grade/lista mantém o mesmo catálogo, filtros, favoritos e valores do painel. Esta atualização não altera autenticação, preços ou integração com o CRM. Passaram 35 testes; renderização e comparação quadro a quadro continuam não verificadas pela limitação de navegador descrita no histórico.

---

# Direção atual: Janelas para viver

Redesign solicitado em 13/11/2026 após o cliente rejeitar o visual anterior. A nova composição usa Compass para controles, Lumina Video para hierarquia tipográfica, Elicyon para composição arquitetônica/galerias e The Agency para estrutura de apresentação imobiliária. Esta versão substitui a direção Orquestra no frontend; o histórico abaixo é preservado como registro.

## Referências recuperadas e código estudado

- https://ds.asimov.academy/design-systems/elicyon-design-system/design-system.html
- https://ds.asimov.academy/design-systems/lumina-video-design-system/design-system.html
- https://www.compass.com/
- https://www.theagencyre.com/
- Post solicitado https://riseclub.tech/post/cmwdxl5ht00mzrz01wb74pci8, que aponta para https://github.com/NiazMorshed2007/reanimate . O método de especificação de movimento foi estudado no commit 3f7a55a2986a84ca2173e86ee9127eefe31d046d (MIT). A implementação GSAP é própria, sem importar uma segunda engine RAF.

Os caminhos antigos da Asimov retornaram 404 e os nomes foram localizados no manifesto atual. HTML/CSS, capturas de pesquisa, origens e hashes estão fora do bundle em /workspace/project-materials/imobiliaria/design-review-2026-11-13/. O acervo anterior de 247 arquivos também foi reutilizado na análise. Na The Agency, houve HTML/CSS público recuperado; o navegador recebeu verificação humana e seus efeitos não foram confirmados visualmente.

## Composição implementada

- Cabeçalho claro com marca à esquerda, navegação central e contato à direita.
- Hero fotográfico de uma propriedade publicada, títulos em duas linhas, busca rápida ligada aos filtros reais e janela de prévia de ambientes do mesmo imóvel.
- Catálogo com um anúncio em destaque, seguido de grade comparável, favoritos, filtros e preços do painel.
- Pausa editorial com fotografia real e filtros de tipo/estilo de moradia.
- Catálogo de tours reais com rolagem horizontal no celular e reprodução por escolha do visitante.
- Encerramento com moldura animada, contato claro e fotografia real. Sem depoimentos ou métricas inventados.
- Mesmos componentes e fluxos nas duas marcas, com textos próprios e acentos em argila #866257 no Acha e azul mineral #425E78 na Construalv. Base clara #F5F4F0 e tinta azul ardósia; sem preto na nova interface.

Manrope e Cormorant já estavam licenciadas por SIL OFL no projeto. A hierarquia do hero usa Manrope; a pausa editorial usa Cormorant. Não foram copiadas fontes proprietárias da Elicyon/Compass, nem fotografias, vídeos, logotipos ou bundles de terceiros.

## Fotografias do cliente

Quatro WebPs adicionais foram preparados a partir das fotografias reais da casa Teresópolis: fachada dos fundos, sala com lareira, área gourmet e piscina/jardim. Originais, IDs de Drive e SHA-256 estão no manifesto de real-assets. São usados somente quando o anúncio casa-teresopolis continua associado à sua mídia original; nos demais casos, a apresentação usa o catálogo atual. A edição persistente dos anúncios e preços não foi alterada por este redesign.

## Movimento e limites

GSAP/ScrollTrigger continuam como único motor JavaScript. Foram especificadas entradas por linha, recortes, planos de profundidade e hover da janela. A moldura e os sublinhados usam CSS com foco visível; toque não depende de hover e redução de movimento conserva conteúdo completo. Preloader Janela arquitetônica preservado a cada recarregamento, com pular, Escape e watchdog.

O ambiente Sites gerenciado não expõe cua_repl.js. A skill Sites determina pular preview/QA visual nessa situação sem usar outro controle de navegador. A implementação foi verificada por testes DOM/servidor e compilação; renderização final, comparação quadro a quadro, contraste sobre as fotografias renderizadas e aparelho real não foram verificados. Não alegar fidelidade perfeita ou métricas visuais aprovadas.

---

# Histórico da versão anterior

# Referência principal: Orquestra

## Abertura aprovada: Janela arquitetônica

Em 13/11/2026, o usuário escolheu a alternativa A depois da apresentação de referências e dois storyboards. A implementação própria usa a fotografia real do hero, uma janela que se expande, a paleta de cada marca e um handoff único ao GSAP existente. Referência de movimento observada: [Willem, da Osmo](https://osmo-willem.webflow.io/). As capturas e o estudo estão fora do bundle, em `/workspace/project-materials/imobiliaria/preloader-study/`. Contrato, acessibilidade, testes e limite da validação visual em [PRELOADER.md](PRELOADER.md).

O usuário forneceu o ZIP **orquestra-site-ten.vercel.app.zip** no Google Drive e pediu preservar sua linguagem visual, alterando a paleta sem usar preto. Essa orientação substitui a direção visual anterior como referência principal.

Arquivo: https://drive.google.com/file/d/1RxQNxUPgQzWJvusK_JfHG5qOkPU7K88w/view

- Download confirmado pelo conector Google Drive: 27.822.803 bytes, MIME `application/zip`.
- SHA-256: `f0a4be07bce54bbfa0bc4bcccad86b412347f026b097b552c28c50f28d3aa50d`.
- 83 arquivos extraídos, incluindo o DOM capturado, CSS, JavaScript, fontes e mídia.
- Original, extração e evidências em `/workspace/project-materials/imobiliaria/orquestra-reference/`, fora da publicação.

A captura identifica a origem https://orquestra-site-ten.vercel.app/ e a data 05/11/2026. A análise foi feita no HTML/CSS e nos módulos embarcados; a captura não foi executada. REA analisou os dois módulos JavaScript como texto inerte, com grafo parcial e limites de inferência registrados em `rea-evidence.json` e `rea-summary.json`. Os seletores e os estilos abaixo são evidência de implementação, sem alegar inspeção visual do site original ou da aplicação em navegador.

## Mapeamento aplicado

| Elemento na captura | Aplicação nos sites imobiliários |
| --- | --- |
| `.nav`: duas áreas de navegação e identidade central | Menu de imóveis/vídeos, marca central e contato em botão arredondado; menu próprio para celular |
| `.hero__top`, `.hero__title .line`, `.hero__aside` | Chamada em três linhas, caixa alta, mesma organização entre título e descrição/ação lateral |
| `.hero__stage`, `.hero__reel`, `.ribbons` | Mídia ampla e duas curvas de moldura; prévia silenciosa de ambientes reais e acesso ao tour correspondente |
| `.story`, `.story__lines` | Três chamadas grandes para encontrar imóveis, explorar vídeos e conversar com a equipe |
| `.eco__brand`, `.eco__grid`, `.eco-cell` | Painel de introdução e quatro blocos coloridos que aplicam filtros reais ao catálogo |
| `.case-block`, `.case-block--flip` | Imóveis em linhas alternadas, foto grande, título, atributos, preço e ação de conhecer |
| `.ticker`, `.labels__grid` | Faixa tipográfica e catálogo de vídeos com miniaturas, controles claros e grade no celular |
| `.closing__title`, `.closing__cols` | Encerramento com duas linhas grandes e três ações úteis |
| `.footer__giant`, `.chapterbar` | Marca em grande escala e barra de navegação com controle para desligar os movimentos |

A adaptação mantém proporções, fontes, caixa alta, botões, blocos e ritmo da referência. Os conteúdos comerciais, nomes de terceiros, indicadores e imagens de eventos foram substituídos pelo conteúdo imobiliário real. A busca, os preços persistentes, favoritos, formulários, painel e integrações existentes foram mantidos.

## Cores e fontes

Após o pedido de mais cor e microinterações, a base passou a esmeralda `#19694F` no Acha e azul vivo `#4553C7` na Construalv. Marfim `#F9FAEF`, lima `#D8F36A`, coral `#FFB08E`, lavanda `#D0C1F4` e menta `#A6DFD1` criam contraste entre as seções e os blocos. O catálogo usa fundo claro, os vídeos mantêm a cor da marca e o encerramento usa lima, preservando a composição Orquestra. A interface não usa fundos ou textos pretos; sombras e sobreposições usam a cor da marca. As fotografias preservam suas cores naturais.

Familjen Grotesk e IBM Plex Mono, presentes no ZIP, foram incorporadas para preservar a tipografia da referência. As licenças SIL OFL foram verificadas no repositório oficial Google Fonts e incluídas em `public/assets/fonts/`. Não foram distribuídos logotipos, fotografias, vídeos de eventos, service worker, scripts de replay ou bundles JavaScript de terceiros da captura.

## Movimento e mídia

GSAP 3.15.1, ScrollTrigger e @gsap/react 2.1.2 controlam a entrada sequenciada dos títulos, a revelação da mídia, o desenho das curvas, as entradas por rolagem e a faixa contínua. `useGSAP`, contextos com escopo e `revertOnUpdate` restauram estilos e removem os efeitos ao mudar de rota ou desligar o movimento. Filtros remontam só os efeitos do catálogo, sem reiniciar a abertura. A faixa pausa fora da tela e em abas ocultas. A preferência por redução de movimento mantém a página estática. Os arquivos e a execução da engine Scroll Craft foram retirados desta aplicação para evitar concorrência com GSAP; a skill continua disponível no workspace como referência de composição.

A prévia de Teresópolis foi montada a partir de três fotografias reais do mesmo imóvel (fachada, sala e piscina): 7,79 s, 1280×720, H.264, 1.022.557 bytes, **sem faixa de áudio**. Só aparece quando essas imagens ainda pertencem ao anúncio publicado; pausa fora da área visível e quando a aba é ocultada. A imagem de capa continua como fallback. O tour completo permanece sob demanda, com controles e áudio por ação do visitante. Nenhuma mídia do Orquestra aparece como se fosse de um imóvel.

A barra do site não inventa um estado de som. O player oficial de música continua condicionado à playlist configurada pelo proprietário.

## Verificação

Build de produção com TypeScript e 14 testes aprovados: dez de servidor e quatro de integração React/GSAP em DOM simulado. Estes últimos verificam as duas marcas, o controle de movimento, a preferência do sistema, a filtragem sem reiniciar a abertura e a remoção de ScrollTriggers ao desmontar. As combinações de cor foram verificadas por cálculo de luminância e os arquivos locais foram conferidos. A mídia foi verificada com ffprobe, incluindo ausência de áudio.

Não houve QA visual em navegador: `cua_repl.js` e a ferramenta de controle de navegador exigidas pelo ambiente gerenciado não estão disponíveis. Composição renderizada, teclado, rolagem, autoplay silencioso e aparelhos reais continuam pendentes de inspeção. A publicação e as respostas HTTP são verificadas separadamente e não representam validação visual.

## Referências anteriores preservadas

O acervo Asimov continua em `/workspace/project-materials/imobiliaria/asimov-references/`: 39 sistemas inventariados, cinco selecionados, 247 arquivos e curadoria com proveniência. Ele permanece como material secundário. As preferências de shadcn/ui, React Bits, Hover.dev e Kokonut UI estão em `/workspace/UI_REFERENCES.md`. A aplicação conserva Radix Dialog e usa GSAP como único motor das animações de apresentação. Fontes adicionais, implementação das microinterações e limites de validação estão em [MOTION_DESIGN.md](MOTION_DESIGN.md).


## Painel e acesso público na Vercel

Referências consultadas em 13/11/2026: [shadcn login blocks](https://ui.shadcn.com/blocks/login) e [shadcn sidebar](https://ui.shadcn.com/docs/components/sidebar), com páginas recuperadas no acervo de pesquisa local. A composição do login usa duas colunas, foto real do catálogo, formulário curto, mostrar/ocultar senha e ajuda explícita. Navegação lateral, cartões de resumo e controles de conta seguem os padrões dessas referências, com markup próprio, fotografia do projeto, verde, marfim e lima; nenhuma foto ou marca das referências foi copiada. Em telas pequenas o formulário ocupa a página, e sair/trocar senha continuam acessíveis. Animações são discretas nos controles; o formulário não depende de GSAP para operar. Referência técnica de autenticação: Better Auth 1.7.22, documentação de Drizzle e hooks. QA em DOM e servidor não substitui inspeção visual em navegador.

## Material de vidro Soleira —14/11/2026

Nova captura fornecida pelo usuário e HTML do mesmo ZIP: headerBg/headerBlur em linhas583–584, painel branco92%/blur18px, favoritos e CTA do catálogo em246–256, categorias em195–213 e superfície de serviços em277. Reutilizados os valores de blur/translucidez/borda; superfícies com texto sobre fotos claras receberam opacidade maior para legibilidade. Implementação CSS nativa com WebKit e alternativas opacas, sem shaders, distorção líquida ou dependências.38 verificações de navegador e build passaram; evidência local em soleira-glass, sem publicação de artefatos internos no bundle.

## Download e extração Lumina — fonte posterior autorizada

Download exclusivo da Lumina pelo gallery-manifest.json da Asimov:34 arquivos,0falhas,1,83MB,hashes individuais. O índice antigo do cliente404 foi substituído pelo caminho /design-systems/lumina-video-design-system/design-system.html.13 grupos HTML extraídos, CSS/JS comuns preservados; fundo original em background-stack.html e background-study.html,com runtime e export públicos arquivados. Não copiamos o SDK,as fotos,logos ou fontes da Lumina para os anúncios. ZIP de estudo: /workspace/project-materials/imobiliaria/lumina-refinement/lumina-reference-extracted.zip.

Origem aplicada:components.css(button-custom,mascara de borda),animations.css(fadeSlideIn,beam-fall6/8/7s),background stack(aura+feixes). Tradução própria para a paleta Soleira,React/useGSAP e camadas nativas. Inspo: fonte/captura Kononenko e JSX Documentary consultados via MCP oficial; evidências inspo-*.json no acervo. Awwwards: crítica independente de quatro capturas e rubrica da skill comunitária; falha de acesso à galeria registrada. Capturas de referência e componentes de pesquisa permanecem fora do bundle.

## Coleções e continuidade —15/11/2026

Galeria Awwwards real-estate acessada200 em https://www.awwwards.com/websites/real-estate/; selecionadas https://www.awwwards.com/sites/casa-momo, /sites/still-form e /sites/zzdp-architects,com páginas e OG previews arquivados. Casa Momo orienta fotografia arquitetônica e relações de escala;STILL/FORM orienta ação clara de explorar residência;ZZDP orienta organização de portfólio. Não afirmamos prêmios dessas indicações. Inspo MCP:search_screens,get_screen,find_reference_components/get_reference_jsx;ArchDaily About e Workbench arquivados. Fotografias/fontes/logos externos ficaram só na pesquisa; UI final mantém ativos reais do catálogo.

Proposta e evidências em /workspace/project-materials/imobiliaria/continuous-catalog/. Cook reuniu comparação antes/depois e duas críticas frescas; ajustes de maior impacto aplicados e verificados. Nova rota por categoria é implementação própria integrada ao catálogo existente. URL e navegação preservam UTM e seleção. Meta99,9 tratada como aspiração,não ganho quantitativo de design.

Pré-carregamento:Hidokmeh https://hidokmeh.com,consultado15/11/2026 com navegador real e vídeo fornecido. HTML acessível;chunks via urllib403,inspeção same-origin pelo navegador200. Reprodução visual adaptada,sem importar código minificado nem ativos de marca da referência. Acervo:/workspace/project-materials/imobiliaria/hidokmeh-preloader/.

Footer: https://www.ouidomediagroup.com,consultado15/11/2026. HTML,CSS,bundle público e vídeo analisados;somente máscara geométrica e parâmetros de movimento adaptados. Foto,marca e conteúdo da produtora não embarcados. REA CLI6.9.0 analisou3trechos exatos de footer/Brand/Prllx;análise do bundle inteiro reteve evidência parcial por deadline60s,seguida de execução focalizada concluída,com cobertura parcial do grafo e dependências externas desconhecidas explícitas. Reanimate viaquadros10fps e captura com Chromium/ffmpeg existentes;sem segunda engine. Cook com duas rodadas de críticas frescas;notas são subjetivas.
