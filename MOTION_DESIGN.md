# Soleira / Cook: movimento atual — 14/11/2026

Curva (.2,.7,.2,1) compartilhada entre intro, scroll e estados. Letras com máscaras React e GSAP:105%→0,1,05s,stagger total320ms. Cópia semântica preservada. Apoio/ações/busca950ms/y22/stagger120ms. Revelações950ms/y32, fotografia850ms/escala1,035,retorno950ms. Serviço: fotografia700ms,texto500ms/stagger50ms. Abertura2,2s por recarregamento da home; filtros reiniciam só o catálogo.

Vídeo da sala: recorte real5s/140KB/H264/sem áudio. Pausas e preferência do visitante preservadas. Trilhos de catálogo/tours nativos, sem autoplay ou anúncios duplicados. Scope,useGSAP,matchMedia/revert e cleanup retiram efeitos e listeners. Diálogos restauram foco no botão de origem.

QA renderizado usa Agent Browser explicitamente solicitado,Chromium156 e capturas desktop/mobile.34 verificações de fluxos/viewports aprovadas. Amostra de rolagem:301frames,mediana16,7ms,p95 16,8ms,nenhum>50ms. Este resultado headless não representa aparelhos físicos ou rede móvel. As limitações antigas abaixo são histórico. Nenhuma medição comprova99,9% de fidelidade. Ver DESIGN.md.

---

# Histórico de movimento (superado onde conflita)

# Soleira como fonte única de movimento — 14/11/2026

Curva nativa declarada: cubic-bezier(.2,.7,.2,1), registrada como soleira-out e aliases internos. Entrada do h1/apoio/ações/busca: y26, opacidade0→1,1000ms, atraso150ms +140ms por bloco. Revelações: y32,950ms. Categoria: duas fotos do mesmo anúncio, crossfade700ms, pill de categoria e seta44px no canto superior. Serviço: foto de1,06→1/opacidade em700ms, texto950ms. Menu: y-10/scale.98→1 em380ms. Rail: rolagem nativa por escolha, sem repetição dos anúncios ou autoplay. Galeria lazy e preloader existentes são adaptações funcionais mantidas.

Reanimate: fidelidade mista, com conteúdo e marcas reais. Comparação quadro a quadro e percentual de99,9% não medidos; não declarar passing gate visual. A origem dos números é o código do ZIP, não estimativa de frames renderizados.

---

# Atualização do hero em vídeo — 14/11/2026

Camada fotográfica existente recebe vídeo nativo silencioso e controlável. GSAP preserva apenas a coreografia de letras e da cena: useGSAP com escopo e cleanup; não controla currentTime ou playback. Crossfade do filme em 0,6s ao iniciar, desativado em reduced-motion. Blur estático e restrito aos 64–90px inferiores, nunca animado. Interrupção por visibilidade, preferência e mídia explícita; pausa manual não é desfeita por rolagem. Fluxo do preloader permanece independente da disponibilidade do vídeo.

---

# Coreografia Habitar aprovada — 14/11/2026

- Janela arquitetônica a cada recarga completa das páginas iniciais: 2,2 s, expansão arredondada e transição para a mesma foto do hero aos 1,95 s. Pular, Escape, falhas, prazo máximo e redução de movimento preservados. Navegação interna entre marcas não repete a abertura.
- Letras do hero: elementos pertencentes ao React, cópia única para leitores de tela; yPercent 105 → 0, opacidade 0 → 1, 0,95 s, stagger 0,025 s limitado a 0,55 s no conjunto. Sem plugins proprietários ou reescrita de HTML.
- Foto de fundo: deslocamento -12 → 12 px com scrub 1,2 somente em desktop. Títulos e busca não seguem o parallax.
- Cartões: y 28 → 0 e opacidade em 0,85 s, intervalo 0,1 s; hover da foto até 1,035 em 0,85 s. Filtros reconstroem somente os efeitos do catálogo.
- Botões arredondados: cor, foco visível, estado desabilitado e pressão de 1 px; setas SVG existentes com deslocamento discreto de 2 px.
- CustomEase Elicyon (.165,.84,.44,1) e (.77,0,.175,1). Galeria lazy e menu Radix preservados. Contextos/listeners limpos ao desmontar, alternar preferência ou navegar.

Scroll Craft e o método Reanimate orientam a sequência e a especificação. A proposta aprovada limita a composição; não foi acrescentado outro motor nem novas cenas. Fidelidade mista/adaptada: comparação de pixels e timing renderizado não verificada pela indisponibilidade da ferramenta de navegador exigida pelo Sites.

---

# Referências funcionais aprofundadas em 13/11/2026

As curvas Elicyon foram lidas nos bundles completos: CustomEase (.165,.84,.44,1) e (.77,0,.175,1), agora registradas em animations.ts. A galeria encapsulada usa Swiper 11.2.10, com velocidade de 600 ms e curva (.645,.045,.355,1), carregada apenas ao abrir fotos. Redução de movimento define velocidade zero. Toque e teclado pertencem ao carrossel; GSAP permanece responsável pela apresentação.

Menu móvel: recorte de 0,7 s e itens de 0,85 s escalonados em 0,08 s, com foco e Escape por Radix. Botões Compass: hover, active, focus e disabled explícitos, sem deslocar as setas dos botões primários. Sublinhados Elicyon: retração de 0,3 s. O preloader mantém o contrato anterior. Durações e cores foram adaptadas à marca e ao pedido de ritmo perceptível; não há alegação de identidade pixel a pixel ou de erro de timing medido.

---

# Redesign arquitetônico: atualização de 13/11/2026

A coreografia atual está em src/animations.ts e src/experience.css. O método Reanimate orientou a especificação de trigger, ordem e easing; as cenas e imagens são próprias do projeto.

- Título do hero: entrada por linhas em 1,2s, stagger de 0,12s, power3.out.
- Janela de descoberta: fotografia real do interior; recorte de outra foto real ao hover ou foco,0,7s, cubic-bezier(.77,0,.175,1).
- Desktop: planos de fundo e janela em ritmos diferentes, ScrollTrigger scrub 1,2. Sem pinning, captura de cursor ou deslocamento de ações por magnetismo.
- Catálogo: recorte de entrada em 1,15s e texto em 0,95s. Filtros preservam o contexto do hero.
- Controles: resposta de cor/borda em 0,3 a 0,4s, sublinhado retrátil em 0,3s e feedback de pressão imediato.
- Fechamento: moldura fotográfica com recorte em 0,7s ao hover/foco; imagem interna estabiliza em 1,7s quando entra na área de visão.
- Todos os listeners e contextos são revertidos em StrictMode, navegação, redução de movimento ou mudança de preferência do visitante. Nenhum loop de ticker foi mantido.

A animação de abertura continua com aproximadamente 3,6 s e os requisitos de PRELOADER.md. O relato abaixo é histórico. Não há comparação visual de quadros da nova implementação: a ferramenta de navegador exigida por Sites não está disponível. Os testes DOM não medem pixels ou fluidez em aparelho real.

---

# GSAP, microinterações e paleta

O usuário solicitou GSAP e reforçou que a Construalv deve seguir a referência Orquestra. Em seguida pediu mais cor, pesquisa de repositórios e microinterações. A composição e as fontes do ZIP foram preservadas nos dois sites; a paleta e o movimento foram refinados sobre a mesma base React.

## Referências consultadas

| Fonte | O que foi aplicado |
| --- | --- |
| [GSAP React](https://gsap.com/resources/React/) e [greensock/react](https://github.com/greensock/react) | `useGSAP`, seletores com escopo, limpeza automática de contextos, `revertOnUpdate` e `contextSafe` para eventos |
| [GSAP matchMedia](https://gsap.com/docs/v3/GSAP/gsap.matchMedia()/) e [ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) | Redução de movimento, resposta por tamanho de tela, animações por rolagem, atualização após fontes/imagens e limpeza ao mudar de página |
| [React Bits](https://github.com/DavidHDev/react-bits), Magnet e SpotlightCard | Resposta local ao ponteiro e movimento com amortecimento, preservando o cursor e o acesso por toque. A implementação deste projeto é própria, com GSAP |
| [Kokonut UI](https://github.com/kokonut-labs/kokonutui), Attract Button | Botões com resposta tátil visual, áreas de interação claras e feedback por estado, sem adicionar outro motor de animação |
| [Radix Colors: composição de paleta](https://www.radix-ui.com/colors/docs/palette-composition/composing-a-palette) e [escalas](https://www.radix-ui.com/colors/docs/palette-composition/scales) | Separar cor de marca, superfícies, estados e texto. As cores finais são escolhas próprias, inspiradas nas famílias jade, lime, mint e iris |
| ZIP Orquestra fornecido pelo usuário | Estrutura, tipografia, título em três linhas, curvas, cartões, faixa, alternância dos imóveis e encerramento em grande escala |

As páginas e trechos de repositórios consultados estão em `/workspace/project-materials/imobiliaria/gsap-reference/`, com URLs e hashes. Os componentes React Bits/Kokonut não foram copiados nem instalados. GSAP e `@gsap/react` são dependências declaradas com versões exatas; a aplicação deixou de distribuir a engine anterior de rolagem.

## Paleta

| Papel | Acha Seu Imóvel | Construalv |
| --- | --- | --- |
| Cor de marca | Esmeralda `#19694F` | Azul `#4553C7` |
| Texto forte | `#17513E` | `#35458C` |
| Papel | `#F9FAEF` | `#F9FAEF` |
| Acento e encerramento | Lima `#D8F36A` | Lima `#D8F36A` |
| Blocos | Lima, coral `#FFB08E`, lavanda `#D0C1F4`, menta `#A6DFD1` | Mesmos blocos |

A abertura e os vídeos usam a cor de marca; o catálogo claro traz uma pausa para comparar os imóveis; os blocos e o encerramento usam cor mais viva. Não há preto na interface. Fotografias e embeds oficiais mantêm as cores de seu conteúdo original.

As combinações efetivas de texto forte e fundo dos blocos passam de 4,5:1 por cálculo de luminância (mínimo 4,98:1). Texto claro sobre a marca e ações com fundo lima passam de 5:1. Isso não substitui medir os pixels renderizados sobre fotos e vídeos.

## Animações

- Abertura: linhas do título em sequência, texto lateral, mídia revelada por recorte e curvas SVG desenhadas na entrada.
- Rolagem: texto narrativo com progresso, entrada de títulos/blocos e fotos de imóveis reveladas de lados alternados. Parallax pequeno apenas em telas maiores.
- Botões: magnetismo limitado a 6 px em ponteiro fino. Nenhuma captura ou substituição de cursor.
- Cards: aproximação moderada da imagem, resposta do ícone e pequeno deslocamento do texto. Os blocos de cor respondem ao hover sem esconder informações.
- Favoritos: resposta breve do coração após a ação, mantendo o estado controlado pelo catálogo local.
- Faixa: loop GSAP que pausa fora da área visível ou quando a aba fica oculta.
- Redução de movimento: nenhuma timeline ou ScrollTrigger ativa no modo estático. O botão desmonta a prévia decorativa e restaura os estilos da página.

`src/animations.ts` separa três contextos: apresentação, catálogo e eventos. A lista de imóveis pode ser filtrada sem reiniciar a abertura. `useGSAP` e `matchMedia.revert()` removem triggers, tweens, listeners e observadores ao trocar de rota, alterar a preferência ou desmontar. Não é usado `ScrollTrigger.killAll()` na aplicação, preservando o isolamento dos componentes.

## Construalv e verificação

`/` e `/construalv` renderizam o mesmo componente `App` e os mesmos hooks de animação. Identidade, cor principal, título e destinos de anúncios usam a marca da rota. Quatro testes em DOM simulado verificam isso, além da filtragem, do controle de movimento e da ausência de ScrollTriggers duplicadas ou restantes após desmontagem. Os dez testes de servidor permanecem aprovados.

A ferramenta de navegador exigida pelo ambiente gerenciado não está disponível. Estes testes executam React e GSAP em DOM simulado, sem renderização visual. Suavidade, enquadramento, estados intermediários, teclado e reprodução em aparelho real ainda precisam de QA visual. Não apresentar a confirmação de publicação ou as sondagens HTTP como verificação de pixels.
## Ritmo refinado em 13/11/2026

Após o retorno do usuário, a Janela arquitetônica passou a reaparecer em cada recarregamento da página inicial e sua coreografia foi alongada para aproximadamente 3,6 segundos. Entradas do hero usam duração base de 1,25 segundo e maior intervalo entre linhas; fotos do catálogo recebem revelação de 1,4 segundo. Curvas de aceleração `power2`/`power3` substituem os movimentos exponenciais mais abruptos. O parallax e o texto por rolagem têm maior suavização, sem trocar o comportamento nativo da rolagem.

Hovers de fotos usam zoom moderado de até 6% ao longo de 1 segundo, com retorno de 0,9 segundo. Ícones e textos têm respostas entre 0,55 e 0,65 segundo; o coração usa uma resposta menos elástica de 0,75 segundo. Botões e controles mantêm a ação imediata e suavizam apenas os estados visuais. A faixa foi desacelerada para um ciclo de 60 segundos. Redução de movimento e limpeza dos contextos GSAP continuam preservadas. Contrato atual do preloader em [PRELOADER.md](PRELOADER.md).

## Complemento Lumina autorizado

Blur8px em palavras e títulos,clearProps ao terminar e revert ao desmontar. Curva lumina-out(.2,.8,.2,1); textos1–1,1s/y30/stagger140ms. Aura nativa em18s com yoyo e três feixes6/8/7s,limitados à seção de vídeos. IntersectionObserver/visibilitychange pausam timelines,desmontagem e modo estático removem recursos. O motor permanece GSAP; sem runtime UnicornStudio na aplicação. Teste novo cobre StrictMode,entrada/saída de viewport,aba oculta,desativação e cleanup. Imagens não recebem blur. Fonte extraída e runtime originais existem só no acervo de pesquisa.

## Continuidade global —15/11/2026

LuminaBackdrop recebe modo global,fixed com tamanho do viewport. A mesma instância acompanha a navegação pública e as seções;evitar múltiplos loops/áreas de pintura com altura do documento. Linhas de fundo em45%da opacidade original e aura clara suave,sem filtrar fotografias. Controladores de visibilidade/reduced-motion/cleanup mantidos. A apresentação ganha zoom contido em foto dentro da moldura;categorias respondem nas setas e na foto alternativa. Navegação por coleção usa href/URL reais;rolagem permanece nativa. Não há transição que bloqueie catálogo ou aguarde animação para filtrar.

Atualização15/11/2026:Hidokmeh substitui a janela no preloader. Marca compacta0–0,8s;hero inicia sob a máscara0,65s;dissolução ordenada0,85–2,5s;saída2,6s. Azul aprovado e marcas reais. Sem WebGL;canvas de até384×512,tiles8×8 em cache. Mesmos limites de carregamento e controles de acessibilidade.

Override15/11/2026:preloader obrigatório em cada reload público,sem skip/Escape e sem controle Movimento. GSAP4,5s;dissolução2,9s a partir de1,4s. Reduced-motion=opacidade com identidade visível,mesma duração. Resize redesenha,visibility pausa/retoma. Não repetir por navegação interna.

Footer:GSAP/ScrollTrigger em contexto próprio;parallax-20→20linear,hover com atraso.3s,glyphs.2s/.1s e seta3selastic(.5,.9). Conteúdo visível por padrão;reduced-motion estático. Removida a antiga animação global da assinatura para evitar dois donos do movimento.

Construalv:letras agora repetem enquanto hover/foco;ondas-10%→0 com200/100ms,stagger20ms a partir do centro e disparos300ms. Duas pistas GSAP reutilizáveis,mestre600ms. Em dispositivos sem hover,prévia finita de4ondas ao entrar no viewport;pausa ao sair/ocultar;reduced-motion estático. Disparar somente após preloader4,5s concluído. Acha e seta mantidos.

## Assinaturas do rodapé —15/11/2026

Ondas de letras Ouido agora nas duas marcas,com controlador único de hover/foco/visibilidade. Construalv:2paths SVG,MorphSVG650ms/power3.inOut,500ms de leitura por forma;seta,casa,chave,localização,seta. Preview4,9s no-hover,sem repetição automática;retorno400ms ao sair. Timeline reutilizável com retorno sem overwrite destrutivo. IDs por marca. Início só após abertura4,5s terminar;sem novo controle Movimento.

## Destaque da hero —15/11/2026

GSAP compartilha um único link com foto/nome/localização e destino atômicos;cada imóvel permanece cerca de6s. Pausar apresentação interrompe vídeo e alternância;hover/foco preservam o alvo do clique. Nada de anúncio live repetido para leitores de tela. Vídeo é reprodução nativa13,2s/H264/24fps/sem áudio/loop com arquivos por viewport;GSAP não controla currentTime. Fonte real Araraquara;scroll/aba oculta/reduced-motion/cleanup preservados.
