# Acha Seu Imóvel e Construalv

Aplicação React/TypeScript com duas identidades sobre catálogo compartilhado, backend compatível com Cloudflare Workers/D1 e execução local com SQLite.

## Rotas

- `/`: Acha Seu Imóvel.
- `/construalv`: Construalv.
- `/imovel/<referência>` e `/construalv/imovel/<referência>`: detalhes e mídias.
- `/favoritos` e `/construalv/favoritos`: seleção salva no navegador.
- `/admin`: imóveis, preços, publicação, contatos recebidos e configurações de WhatsApp/playlist por marca.

## Histórico do projeto

As duas marcas compartilham o código, as mídias e o painel na branch `main`. A tag `publicacao-2026-11-20` identifica os 105 arquivos recuperados da publicação original na Vercel. O histórico Git foi iniciado a partir dessa cópia. A tag `v0.1.0` inclui os ajustes para compilar a partir de um clone limpo.

O Git guarda o catálogo inicial, o esquema do banco e as migrações. Os dados atuais, contatos, sessões, credenciais e configurações privadas de hospedagem permanecem nos serviços de origem. Consulte `.env.example` para os nomes das variáveis.

## Desenvolvimento local

Use Node.js 24. Com o nvm, execute `nvm use` na raiz do projeto.

```sh
npm ci
npm run dev
```

O servidor local escuta apenas em loopback, em `http://127.0.0.1:4173`, e persiste em `.data/catalog.sqlite`. Sua identidade de desenvolvimento existe apenas em `server/local.ts`, que não é incluído no Worker de produção. As migrações geradas são aplicadas uma vez na inicialização local.

```sh
npm test
npm run build
```

O build gera o cliente em `dist/client`, o Worker em `dist/server/index.js` e as migrações em `dist/drizzle`. Para validar o frontend da Vercel, execute `npm run build:vercel`.

O empacotamento para o Sites é opcional. Para usar `npm run package:sites`, restaure o arquivo privado `.openai/hosting.json` do projeto vinculado antes de executar `npm run build`.

## Dados e acesso

Os três imóveis iniciais são semeados separadamente das migrações. Os preços atuais começam vazios, com apresentação “Sob consulta”; os documentos comerciais históricos não estão no bundle nem na base inicial. O proprietário salva o valor em centavos no servidor, com versão para detectar conflito entre sessões.

O painel público na Vercel usa Better Auth com e-mail e senha. A criação da conta exige convite e correspondência com `PANEL_OWNER_EMAIL`; o proprietário escolhe sua senha na ativação. Sessões HttpOnly/Secure, senhas derivadas pela biblioteca e limites de tentativas persistem no D1 existente. O login independe de ChatGPT. A identidade antiga do Sites permanece apenas no backend privado e nunca é simulada pela ponte Vercel. Veja [DEPLOYMENT.md](DEPLOYMENT.md).

Os formulários persistem interesses antes de tentar a integração. Sem CRM configurado, o painel mostra a solicitação como pendente. O proprietário pode reenviá-la quando a integração estiver pronta. O recebimento local não é apresentado como envio confirmado ao CRM ou como visita agendada.

## DeskcommCRM

Configurar no ambiente do servidor, sem gravar no Git:

- `DESKCOMM_ACHA_URL` e `DESKCOMM_ACHA_SECRET`.
- `DESKCOMM_CONSTRUALV_URL` e `DESKCOMM_CONSTRUALV_SECRET`.

As URLs são das fontes de captação de leads da instância DeskcommCRM. O backend assina o corpo JSON com HMAC-SHA256 no header `X-Deskcomm-Signature`; preserva o ID da submissão entre tentativas. Só marca como enviado após resposta de sucesso com ID do lead. Em um novo ambiente, configure as fontes de captação no Deskcomm existente e guarde os segredos no servidor.

## Vídeos e música

O acervo inicial inclui onze fotos otimizadas e três tours completos preparados a partir dos arquivos reais. Os vídeos são carregados sob demanda e usam controles nativos, sem som automático. Fotos, capa de vídeo e URL de vídeo podem ser atualizadas no painel por endereços acessíveis; upload de arquivos ao armazenamento não está implementado nesta versão.

O painel aceita link de playlist do Spotify ou YouTube. Sem uma playlist habilitada, o widget não aparece. Abrir o player pausa vídeos; reproduzir um vídeo desmonta o embed musical para interromper o áudio com segurança. O visitante reabre o player para retomar; não há promessa de preservar a posição da playlist após essa interrupção. O player oficial do YouTube permanece visível.

## Verificação

Execute `npm test` para verificar a persistência, o acesso ao painel, a integração com o CRM em ambiente de teste e as duas interfaces. Os comandos de build também verificam o TypeScript. Consulte [DEPLOYMENT.md](DEPLOYMENT.md) para a validação após a publicação.

## Atualização visual e referência principal

A referência principal atual é o ZIP Orquestra fornecido pelo usuário. A interface preserva sua tipografia, organização da abertura, blocos coloridos, linhas alternadas e encerramento em grande escala, com uma paleta sem preto. A curadoria Asimov permanece como material secundário. A proveniência, a aplicação e os limites de verificação estão em [DESIGN_SOURCES.md](DESIGN_SOURCES.md).

## Animações e paleta

GSAP/ScrollTrigger e `@gsap/react` substituem a engine anterior. Os hooks em `src/animations.ts` separam as animações da página, as entradas do catálogo e as microinterações para evitar repetir a abertura ao filtrar. A paleta e a composição Orquestra são compartilhadas por Acha e Construalv, com a cor principal própria de cada marca. Fontes e validação em [MOTION_DESIGN.md](MOTION_DESIGN.md).

## Hospedagem na Vercel

A configuração em `vercel.json` publica as duas marcas e os ativos com `npm run build:vercel`. A API pública da Vercel se conecta ao backend persistente existente; o painel em `/admin` usa login próprio e a API valida a sessão no servidor. Configuração, variáveis e limites dessa separação estão em [DEPLOYMENT.md](DEPLOYMENT.md). Nenhum token do backend deve ser exposto em variáveis `VITE_`.
