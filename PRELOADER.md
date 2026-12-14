# Atualização Habitar — 14/11/2026

O contrato atual segue a proposta aprovada: janela arredondada, duração 2,2 s e handoff aos 1,95 s. Reproduz a cada carregamento completo nas páginas iniciais, sem repetir por filtros ou navegação interna entre marcas. Pular/Escape, preferência de movimento, proteção contra imagem/API lenta e limpeza do bloqueio de rolagem preservados. Os timings de 3,6 s abaixo descrevem o histórico anterior.

---

# Janela arquitetônica

Alternativa A aprovada pelo usuário em 13/11/2026. Estudo visual em `/workspace/project-materials/imobiliaria/preloader-study/` e PDF entregue antes da implementação. Referência de movimento: [Willem, da Osmo](https://osmo-willem.webflow.io/); referência principal de composição dos sites continua Orquestra. Implementação React/GSAP própria, sem copiar código ou mídia dos exemplos.

## Comportamento

A abertura apresenta o nome da marca, enquadra a fotografia real que o catálogo escolheu para o hero e amplia a janela. O hero assume a sequência no fim da revelação; a fotografia não recebe uma segunda animação de fechamento/abertura. Acha usa esmeralda e lima; Construalv usa azul e lavanda, ambos sobre marfim. Não há fundo preto ou contador de progresso inventado.

O preloader aparece a cada carregamento ou recarregamento da página inicial de cada marca. A trava por sessão foi removida a pedido do usuário; flags antigas no `sessionStorage` são ignoradas e não há mais acesso ao armazenamento para controlar a abertura. Somente a memória do documento atual evita repetições em filtros e navegação interna. Links diretos de imóveis, favoritos, privacidade, âncoras e painel não recebem a abertura.

A sequência foi alongada de aproximadamente 1,66 para 3,6 segundos a pedido do usuário. Há mais tempo para ler a marca, perceber a janela e acompanhar a expansão e a passagem ao hero. Ela começa depois de carregar/decodificar a imagem principal, sem esperar vídeos, playlists ou imagens secundárias. A espera por dados/imagem tem limite de 4,5 segundos; quando a coreografia começa, essa contagem é substituída por um watchdog de 5 segundos. Assim, a chegada tardia da imagem não corta a abertura. Erro de imagem, decode que não termina, troca de orientação/tamanho ou aba ocultada liberam o acesso. Não há contador de download inventado.

Pular abertura e Escape liberam a rolagem e o conteúdo. Enquanto a abertura está visível, o restante da interface fica `inert`, sem foco ou cliques por baixo. Quando solicitado pelo visitante, o foco segue para o conteúdo. Redução de movimento desativa a abertura; uma mudança dessa preferência durante a sequência cancela o efeito e limpa os recursos GSAP. A composição no celular usa janela vertical e textos acima/abaixo da foto.

Cada instância possui contexto GSAP próprio. Desmontar, mudar de rota ou cancelar remove tweens, listeners e temporizadores e restaura a rolagem. A prévia silenciosa do hero só começa depois da abertura. O motor Scroll Craft não foi instalado na página: seus princípios de ritmo e composição foram usados no estudo aprovado.

## Verificação

30 testes e build TypeScript/Vite/Worker aprovados. Os testes de integração DOM verificam foto real e handoff sem segundo wipe; reapresentação em cada novo carregamento, mesmo com flags antigas de sessão; ausência de repetição em filtros/navegação interna; pular/Escape e liberação de acesso; bypass em links diretos e redução de movimento; erro de imagem, mudança de preferência e timeout; e chegada tardia da imagem sem corte prematuro da coreografia. O StrictMode permanece ativo nos testes.

A revisão visual em navegador e aparelho real não foi realizada: o ambiente é `managed-linux` e a ferramenta `cua_repl.js` exigida pela skill Sites não está disponível. Não confundir estes testes de comportamento com validação de pixels, fluidez real ou dispositivos físicos. O estudo anterior contém quadros estáticos aprovados, não capturas desta implementação.
