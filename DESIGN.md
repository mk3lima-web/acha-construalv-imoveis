# Soleira: adaptação e refinamento

A fonte visual vinculante é o ZIP Soleira, SHA-256 `6f9379cdb425266afa319104a1b1f3a1bf3c644594656987e110798e7176540f`. Awwwards e Cook orientam acabamento e verificação; preservam essa direção. Compass, Lumina, Elicyon, The Agency e Orquestra são histórico. As páginas `/` e `/construalv` compartilham React, CSS e GSAP e mantêm marcas, imóveis, preços, contatos, painel e integração CRM.

Ideia: conhecer espaços reais com calma, guardar escolhas e conversar com a equipe. Assinatura: abertura em mosaico pontilhado que revela a página real, tipografia editorial e descoberta por imagens. Movimento: enquadrar, revelar e assentar. Não há imóveis, corretores ou métricas fictícias.

## Sistema

Fundo #F4F4F4, texto #020F59, ação #1C31A5, hover #101F78, secundário #525872, superfícies brancas. Manrope para interface e Instrument Serif italic para destaque, arquivos locais com OFL. Hero clamp(44px,6.6vw,100px), ajustado em320px; texto acessível único. Margens externas12px, molduras32px, conteúdo máximo1320px e gutters20–48px.

Mosaico desktop `a b b / a c d`; mobile `a a / b b / c d`, linhas230/190/190px. Busca branca funcional com quatro campos. Catálogo com retratos fotográficos, contraste localizado nas legendas, favoritos e vídeo. Filtros recolhíveis nativos; lista preservada. Aviso de disponibilidade junto à contagem, separado dos controles. Serviços com seletor, tours reais em rail nativo no celular, contato inline com painel azul e footer arredondado da Soleira.

Fotos das categorias sem filtros. Jardim usa pátio real; piscina usa imagem real do apartamento somente enquanto a associação existir no catálogo. Fotos, preços e vídeos atualizados pelo proprietário prevalecem sobre curadoria de apresentação.

## Movimento e mídia

GSAP3.15.1, @gsap/react2.1.2, ScrollTrigger e CustomEase Soleira (.2,.7,.2,1). Letras decorativas entram por máscara em1,05s, stagger total320ms. Apoio/ações/busca: y22/950ms/stagger120ms. Blocos por rolagem: y32/950ms. Foto ao hover: escala1,035/850ms, retorno950ms; categorias com crossfade700ms. Serviços: foto700ms e texto500ms/stagger50ms. Scope, useGSAP, matchMedia e cleanup removem efeitos e listeners. Filtros reiniciam só o catálogo. Rolagem nativa, sem cursor artificial.

Abertura2,2s reaparece ao recarregar a home, com pular/Escape e fallback em falhas. Vídeo novo `/assets/teresopolis-hero-interior.mp4`: recorte da sala do material real já existente,5s,1280×720,H264,139.975bytes,sem áudio. Mantém pausa manual, aba oculta, fora de tela e interrupção por música/tour. Substituir o vídeo original no painel desativa essa associação. Tours completos continuam sob demanda. Redução de movimento elimina abertura, autoplay e transformações decorativas. Música depende da playlist configurada no painel.

Diálogos lembram seu botão de origem e restauram o foco ao fechar. Legendas dos cartões permitem clicar na fotografia por baixo, preservando os destinos dos próprios links e botões.

## Verificação e limites

Agent Browser0.43.0/Chromium156 foram explicitamente solicitados pelo usuário. A restrição anterior por ausência de cua_repl.js foi superada nesta sessão. Referência e aplicação foram capturadas nos mesmos viewports. Variantes800w ausentes no ZIP foram trocadas pela foto completa fornecida apenas em memória do browser; ZIP intacto.

Cook mantém brief, shots, capturas, comparações e duas críticas independentes por rodada em `cook/`, excluído de Git/deploy. Mediana estimada da rodada refinada:7,035/10 na rubrica Awwwards, sem caráter oficial. Aproximação visual estimada do hero: composição89,5;tipografia94,5;cor88;densidade84,5;hierarquia87. São opiniões, não erro de pixels ou percentual global. Correções posteriores: controles do catálogo, piscina, foco de diálogos e clique na foto.

Baseline390×844:9537px de página,hero937px; refinamento inicial7705px/809px. A busca passou a caber na primeira tela. QA final:34 verificações de fluxos e viewports aprovadas,320/390/768/1440px em ambas as marcas, sem overflow; fotos carregadas sem falhas; console sem erros. Galeria com setas/Escape, favoritos, filtros, lista, serviço, menu e foco verificados. Redução de movimento mantém conteúdo e não baixa vídeo automaticamente.

Axe4.12.1: zero violações desktop; mobile identifica somente a marca d'água decorativa do footer, aria-hidden, isenta como logotipo em WCAG1.4.3. Não elevar sua opacidade apenas para satisfazer a ferramenta. Contraste sobre imagens e sobreposições permanece inspeção manual. Amostra de rolagem headless:301frames,mediana16,7ms,p95 16,8ms,nenhum>50ms. Não é teste em aparelho físico, throttling ou Web Vitals de campo. A meta99,9% não foi comprovada e não deve ser declarada atingida.

Regressão:21 testesUI e19 testes de servidor/ponte/autenticação aprovados; build TypeScript/Vite/Worker aprovado. Nenhuma alteração em schema, credenciais ou configuração de acesso.

## Vidro Soleira —14/11/2026

Pedido atual: reproduzir o glass do menu e dos elementos equivalentes da captura Soleira fornecida. O HTML original confirma header78%branco/blur18px/saturate1.4, painel92%/18px, favoritos18%/10px e CTA12%/10px. Esses valores foram adaptados em src/soleira.css, sem biblioteca, mudanças de dados ou JavaScript. O botão do cartão ocupa a largura disponível; selo de área, categorias, vídeo, apresentação e serviços compartilham o material. Cores da referência e SVGs existentes preservados.

Controles com texto sobre fotos claras usam frost72–90% e texto azul para manter leitura; CTA do cartão usa branco12% sobre contraste localizado. Serviços mantêm seleção branca sobre vidro claro. Foco de teclado usa azul. Blur é estático; hover muda superfície/cor e mantém o motor de movimento existente. Opaque fallback para browsers sem backdrop-filter, prefixo WebKit, prefers-reduced-transparency e forced-colors incluídos.

Build TypeScript/Vite/Worker aprovado.38 verificações renderizadas passaram em ambas as marcas,320/390/768/1440px: zero overflow, menu/foco/Escape,filtros,grade/lista,favoritos e link de detalhes. Reduced-motion preservado. Console sem erros.270frames de rolagem headless:mediana16,7ms,p95 16,8ms,nenhum>50ms; não representa aparelho físico. Axe só registra a marca d'água decorativa já existente; contraste sobre fotos revisto visualmente. Detector Impeccable aponta somente fonte da referência, mantida intencionalmente. Evidências: /workspace/project-materials/imobiliaria/soleira-glass/.

## Lumina e Inspo — nova autorização do usuário

O pedido posterior reintroduz especificamente a Lumina como fonte de componentes e fundo, preservando a base Soleira e o vidro aprovado. O antigo URL Asimov retornou404. Fonte atual: https://ds.asimov.academy/design-systems/lumina-video-design-system/design-system.html.34 arquivos baixados novamente,1.825.298bytes,0falhas;13 seções extraídas. Runtime público UnicornStudio1.4.29 e export ILgOO23w4wEyPQOKyLO4 também arquivados. Fundo original renderizado em estudo local,canvas2160px e imagem carregada. Acervo e ZIP fora do código público: /workspace/project-materials/imobiliaria/lumina-refinement/.

Inspo MCP consultado com sucesso por HTTP: recommend,search_screens,get_screen,get_design_system,find_reference_components,get_reference_jsx. Referência real de arquitetura: https://kononenkogroup.com, com captura e sistema arquivados. Sua hierarquia fotográfica e distribuição de espaço reforçam a base existente; paleta/fontes não foram trocadas. JSX Documentary estudado, sem introduzir conteúdo demonstrativo. A galeria Awwwards não respondeu ao acesso; a skill comunitária e sua rubrica foram usadas em revisão independente, sem alegar inspeção ao vivo ou nota oficial.

Aplicação: botões azuis recebem iluminação inferior e reflexo ao hover/foco; CTA do catálogo mantém glass com borda degradê. Títulos recebem blur8px/y30/curva(.2,.8,.2,1),adaptados para GSAP com limpeza. Hero usa blur temporário somente nos grupos de palavras; imagens/vídeos continuam sem filtros. A seção de tours ganha aura clara/azul e três feixes,6/8/7s. LuminaBackdrop usa camadas nativas CSS/GSAP,sem carregar UnicornStudio,WebGL,SDK remoto ou imagens de demonstração em produção. Pausa por IntersectionObserver e visibilitychange;reduced-motion/movimento off remove loops. Nenhuma animação de background cobre as fotos.

Revisão independente não apontou bloqueadores. Ajustes adotados: sombra localizada no título sobre vídeo e capas desktop com proporção4/3.8 para os nomes dos tours aparecerem junto aos controles. A busca mobile permanece inteira na primeira tela, preservando a composição compacta aprovada.

Verificação:22 testesUI e19 de servidor/ponte/auth aprovados (41); build TypeScript/Vite/Worker aprovado.44 verificações de navegador em ambas as marcas,320/390/768/1440px:glass,filtros,favoritos,detalhes,menu/foco,pausa do ambiente,reduced-motion e fotos sem filtros. Console0erros; Axe apenas watermark decorativo anterior.270frames de rolagem headless,mediana/p95 16,7ms,0>50ms; sem alegação de aparelho físico ou WebVitals de campo. Sem alterações de banco,preços,contatos,acesso ou transporte de CRM.

## Fundo contínuo e catálogos por coleção —15/11/2026

Novo pedido do usuário: fundo Lumina ao longo de todo site público,refinar apresentação e categorias das duas capturas,e fazer os cards abrirem catálogo. Inspo consultado via MCP:ArchDaily About(autópsia/captura) e índice/JSX Workbench. Awwwards galeria real-estate respondeu200; páginas e previews Casa Momo,STILL/FORM e ZZDP Architects baixados. São referências de composição,não alegação de premiação. O acervo está em /workspace/project-materials/imobiliaria/continuous-catalog/references/.

Fundo: uma única LuminaBackdrop global,fixed limitada ao viewport,por trás de todas as seções e rotas públicas. Não recriar textura da altura inteira do documento nem instâncias por seção. Foto,vídeo e superfícies de leitura permanecem independentes;sem filtros nas fotos. Pausa de aba e modo estático preservados. As linhas foram suavizadas após revisão;footer mantém a identidade Soleira.

Apresentação: texto mais curto,fotografias reais da Casa Teresópolis,detalhe em moldura e CTA;3 atalhos funcionais para catálogo,tours e seleção. Fotografias curadas dependem da associação original ainda existir no catálogo;alterações do proprietário prevalecem.

Coleções:4cards com nome,contagem real,descrição e Ver catálogo,href genuíno para a categoria. No desktop,grade fotográfica;no celular,coluna única com fotos horizontais para preservar arquitetura. As duas críticas independentes preferiram a nova clareza,mas apontaram fotos estreitas e resultados tardios no primeiro rascunho. Corrigidos largura mobile,introdução do catálogo e enquadramento/posição dos resultados. Não converter essas opiniões em99,9% medido.

Catálogo dedicado em /imoveis e /construalv/imoveis. Query params busca,tipo,quartos,preco,estilo são a fonte dos filtros nessas páginas. Opções inválidas são ignoradas,busca limitada120caracteres;preços sob consulta não passam por filtros de preço como se fossem preços publicados. Categorias têm URL compartilhável;digitação usa replaceState para não poluir Voltar. A grade é vertical e fotos ficam acima dos dados,com quantidade e seleção visíveis. Filtros iniciam recolhidos no mobile para priorizar imóveis. H1 recebe foco ao entrar por navegação,sem roubar foco durante digitação. Detalhe lembra a seleção anterior;Voltar às coleções retorna a #tipos. UTM é preservado pelo roteamento e pela limpeza dos filtros,conservando a atribuição lida pelo formulário existente. Sem novas dependências ou alterações de banco/CRM/painel.

Validação:26 testesUI e19servidor/ponte/auth aprovados(45),build TS/Vite/Worker aprovado.97checagens de navegador em320/390/768/1440 e ambas as marcas:camada única fixa nas seis regiões,rotas/filtros/recarregamento/voltar,galeria/menu/foco,favoritos e reduced-motion. Mediana16,7ms/p9516,8ms em269frames headless,0>50ms;sem equivalência com aparelho físico. Console0erros. Axe só registra watermark decorativo antigo;detector só aponta Instrument Serif da referência,preservada. Capturas e medições no acervo;percentual99,9 não comprovado.

## Abertura Hidokmeh —15/11/2026

Pedido posterior substitui a janela arquitetônica somente no pré-carregamento. Fonte: https://hidokmeh.com e vídeo fornecido hidokmeh-682670.mp4(1920×1196,4,533s). Leitura quadro a quadro:marca compacta central,cor sólida,linha fina inferior e dissolução por blocos com ordered dithering,subindo em dispersão até revelar a home. Adaptado ao azul #020f59 e às marcas já existentes;sem copiar logo,fotos,textos ou vídeo de terceiros.

Plano de movimento:foco único na revelação;linha é cadência visual,não percentual de download. GSAP coordena marca,linha,máscara e hero em2,6s depois da foto pronta. O canvas pequeno usa tiles pré-calculados,sem DOM por pixel,WebGL ou dependência nova. O conteúdo real começa a entrar sob a máscara;nenhuma segunda janela sobre a fotografia. Marca extraída para um componente compartilhado com o header/rodapé,sem alterar seu desenho.

Comportamento anterior preservado:recarregar a home repete;filtros,catálogo,detalhes,âncoras e navegação interna não repetem. Skip/Escape,aba oculta,resize,foto com erro e watchdog liberam a página. Redução de movimento dispensa a abertura. Sem canvas,há saída por opacidade. Nenhum som automático,alteração de dados,CRM ou painel.

Validação desta abertura:28testesUI aprovados,build TypeScript/Vite/Worker aprovado,detector sem achados nos componentes alterados. QA real nas duas marcas em320/390/768/1440px:identidade central,canvas limitado,inert/scroll liberados e ausência de overflow. Tab/Escape/Pular,reload,reduced-motion e bypass do catálogo aprovados. Capturas em movimento comparadas com o vídeo;dispersão ajustada para remover faixas diagonais. Perfil sem gravação:1440px mediana16,7ms/p9533,4ms/3frames>50ms;390px mediana16,7ms/p9516,8ms/0>50ms. Ambiente Chromium headless compartilhado,sem equivalência garantida com aparelho físico. Gravações custam mais no desktop e não foram usadas como medida final de performance. Sem erros de console na rodada final.

## Abertura obrigatória e mais lenta —15/11/2026

Pedido posterior:retirar Pular abertura e o controle Movimento da captura;Escape não deve pular. A sequência GSAP passa de2,6s para4,5s. Marca e linha permanecem mais tempo;dissolução1,4–4,3s;saída4,3–4,5s. Cada recarregamento das páginas públicas,inclusive catálogo,detalhe,favoritos e âncoras,abre novamente. Navegação interna não repete. Painel administrativo mantém seu fluxo próprio.

Redução de movimento passa a mostrar a mesma identidade e duração por opacidade,sem pixels ou deslocamento;não omite a abertura. Erro/falha de foto inicia a sequência completa. Foto ou API pendente por2,5s inicia a sequência sem esperar indefinidamente;dados que chegam depois não reiniciam a animação. Resize recompõe a máscara no mesmo progresso;aba oculta pausa e retoma,sem pular. Watchdog de9s ativos só libera um runtime travado. Eventos,timers e GSAP são limpos no unmount.

Validação:28testesUI da suíte aprovados e mais1regressão de API atrasada aprovada(29casos verificados). Build TS/Vite/Worker aprovado;detector sem achados no componente e CSS. Browser desktop/mobile verificou6rotas em2marcas,Escape ignorado,controles ausentes e duração após pintura4,45–4,56s. Reload,reduced-motion com abertura,hash em reload e resize sem pular aprovados. Gravação da Construalv e capturas no acervo slower-entry;console sem erros.

## Rodapé fotográfico —15/11/2026

Pedido posterior substitui somente o footer Soleira por uma adaptação da Ouido Media Group. A base Soleira/Lumina,vidro,dados,rotas e abertura obrigatória4,5s permanecem. Fonte pública: https://www.ouidomediagroup.com e vídeo fornecido. Sem copiar marca,fotos,textos,contatos,carreiras ou redes sociais de terceiros.

Estrutura:seis lóbulos normalizados na fotografia real da Casa Teresópolis;chamada central;contato por modal existente;atalho ao catálogo e favoritos;colunas de categorias/exploração;privacidade,painel e outra marca;assinatura monumental em Manrope com as setas SVG originais. Azul #020f59,sem preto e sem filtro sobre a fotografia. Links reais com UTM preservado. Navegação interna não reinicia a abertura.

A máscara usa o contorno geométrico de referência com clipPath por instância,useId,objectBoundingBox. GSAP/ScrollTrigger controlam parallax linear de-20%a20%,com altura de imagem suficiente para cobrir o recorte. Ao hover/foco:atraso300ms,letras sobem10%em200ms e retornam100ms,stagger total80ms;seta escala2→1,rotação-18→0,y-10%→0 em3s com elastic.out(.5,.9). Saída1,2s. Sequência limitada a uma resposta;conservar seta original em vez de ciclar pictogramas de terceiros. Curva elástica de botões1,2s extraída da referência,com fallback em browsers sem CSSlinear(). Preferência reduzida remove movimento e mantém conteúdo estático. Limpeza de listeners,timelines e ScrollTrigger em mudanças e unmount.

QA:29casosUI existentes e2novos casos de footer aprovados(31verificados),buildTS/Vite/Worker aprovado. Navegador em320/390/768/1440/1920px,nas2marcas:sem overflow,CTA/título/assinatura dentro dos limites,foto sem filtro,contato abre/fecha,categoria filtra catálogo,hover nativo funciona e reduced-motion reverte o parallax. Nenhuma submissão de lead. Detector apontou elasticidade em2ocorrências,conforme referência;sem alteração de direção por esses avisos consultivos.

Comparação:desktop1440 CTA1280×520 em(80,80),idêntico às medidas da referência;1920 CTA1706,69×693,33,diferença de arredondamento inferior a0,02px;mobile390 CTA350×247,contra350×247,0469px na referência. As notas subjetivas dos críticos não são similaridade medida. Cor,foto,cópia e nomes de marca são adaptações autorizadas;assinatura Construalv preserva a proporção do nome comprido. Footer móvel compacto com links secundários36px,ações48px e ícones44px. Não certificar99,9%global por pixel. Evidências,quadros10fps,REA e comparativos no acervo ouido-footer;fora dos bundles.

## Repetição das letras Construalv —15/11/2026

Feedback posterior do usuário pede a mesma animação do nome no vídeo. A resposta única foi substituída,apenas na assinatura Construalv,por ondas do centro para fora enquanto há hover ou foco. Fonte:Brand.animate no bundle Ouido já analisado:subida10%/200ms,retorno100ms,ease power4.inOut,stagger20ms por letra e nova onda a cada300ms após espera inicial300ms. Dois timelines reutilizáveis alternam as ondas,evitando alocações em cada repetição.

Sem hover:quatro ondas ao atingir60%de visibilidade;parar sozinho e repetir só após sair/reentrar. Não interceptar clique ou criar botões. A assinatura só inicia após a abertura obrigatória4,5s. Saída de viewport,aba oculta,reduced-motion e unmount cancelam a sequência. Hover/foco combinados não se cancelam indevidamente. Preservar Acha,marca,texto,seta,cores,fotografia e links.

Validação:34testesUI aprovados e3testes focalizados repetidos após ajuste da consulta hover. Build TS/Vite/Worker aprovado. Chromium real:7picos em2,5s com hover,intervalo mediano observado283,3ms(amostragem de frames,configuração300ms);em viewport móvel sem hover,4picos e repouso posterior. Saída e reduced-motion conferidos. iPhone15 é emulação de viewport/capacidade de hover no Chromium,não teste em aparelho físico. Detector sem achados. Acervo:footer-letter-loop.

## Acha e assinatura vetorial Construalv —15/11/2026

Pedido posterior estende a onda repetida às letras de Acha e autoriza transformar a seta Construalv em outros vetores. Ambas compartilham a mesma cadência300ms/stagger20ms/subida10%200ms/retorno100ms. Construalv usa SVG de2paths com o desenho original de repouso;MorphSVGPlugin já incluído no GSAP instalado interpola seta→casa→chave→localização→seta. Cada transição650ms,power3.inOut e repouso500ms;espera inicial300ms. No-hover apresenta um ciclo4,9s e encerra na seta;desktop repete somente enquanto hover/foco. Saída retorna400ms;fora de viewport/aba oculta interrompe imediatamente;reduced-motion mantém seta estática. Acha mantém seta existente e recebe ondas repetidas. Nenhum botão novo,emoji,contato,foto ou integração alterado.

Fontes:Brand.animate da Ouido para cadência das letras;documentação oficial MorphSVG para interpolação;Inspo pesquisado,sem transplantar paletas/logos. Os vetores de imóvel são adaptação geométrica original,não cópia dos pictogramas da Ouido. Dois paths/timeline reutilizável,sem React state por frame. Alinhamento automático dos pontos removeu cruzamento indesejado na passagem localização→seta. Correção de reentrada impede tween de retorno de remover as etapas reutilizáveis.

Verificação:35testesUI aprovados;2casos focalizados repetidos na versão final para reinício/preview/limpeza;buildTS/Vite/Worker aprovado. Browser local:20picos nas letras Construalv e19em Acha durante6s;96geometrias distintas no SVG;mobile4ondas,ciclo vetorial finito e seta final;320/390/768/1440sem overflow. Foco e saída conferidos nativamente,reduced-motion respeitado,console sem erros. Emulação Chromium,não dispositivo físico. Comparação em30quadros e crítica independente corrigiu cruzamento intermediário. Não é medição99,9global. Acervo:footer-vector-morph.

## Destaque de catálogo e vídeo da hero —15/11/2026

Pedido posterior mantém o desenho do botão de vidro e pede foto/nome alternados entre os imóveis do catálogo,e um vídeo da hero mais dinâmico rodando em loop. HeroCatalogSpotlight percorre somente anúncios publicados da marca;foto,título,localização e href mudam no mesmo render. CicloGSAP6,5s:leitura5,7s,saída300ms,entrada450ms. Largura fixa limitada ao espaço disponível,sem deslocar os demais controles;pré-carregar apenas a próxima fotografia. Hover/foco,aba oculta,fora de tela e pausa da apresentação interrompem. Redução de movimento mantém destaque estático. Listas vazias ou unitárias não criam loop;mudanças do catálogo removem destinos antigos.

Hero:13,2s de vídeo real de Araraquara,jardim/área coberta/cozinha,3cenas com dissoluções600ms. Origem autorizada no acervo,sem copiar vídeo de referência nem criar imóvel fictício. H26424fps,1280×720 desktop e720×1280 móvel,sem áudio,faststart. Recortes retiram textos publicitários embutidos. A associação curada só vale enquanto anúncio/vídeo/foto originais continuam publicados na marca;alterações do proprietário prevalecem. Pré-carregamento espera a mesma fotografia da hero. Outros blocos/footer preservam seu imóvel de referência anterior.

HeroMedia usa autoplay mudo/playsInline/loop,retry em canplay para pedidos interrompidos por carga,preload automático somente quando autorizado. Pausa manual nunca é desfeita por buffering/visibilidade. Controles existentes agora dizem Pausar/Reproduzir apresentação e comandam vídeo+destaque. Preferência reduzida,economia de dados,handoff para música/tours e erro com foto de fallback preservados.

Verificação:38testesUI aprovados,buildTS/Vite/Worker aprovado e detector sem achados. Browser local observou os3anúncios com href/foto/nome coerentes e pelo menos1volta completa do vídeo durante20s,hover/pausa/retomada/destino corretos. Mobile reproduz720×1280 com currentTime avançando;320/390/768/1440sem overflow;reduced-motion não baixa vídeo. Emulação Chromium,não aparelho físico. Acervo:hero-catalog-rotation.
