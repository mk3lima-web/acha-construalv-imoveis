# GitHub e Vercel

Repositório: https://github.com/mk3lima-web/acha-construalv-imoveis

Projeto Vercel: `acha-construalv-imoveis`.
ID: `prj_zXQGmkQt8ks8oDFiKIdL1WV9dYfs`.
Equipe: `team_VYcHcgOHFGL2LrxxBbzrMfPY` (`mk3lima-9788`).

A mesma aplicação atende Acha Seu Imóvel em `/` e Construalv em `/construalv`. Os arquivos de fotos, fontes e vídeos são publicados com o frontend. O build da Vercel usa Node.js 24, `npm ci` e `npm run build:vercel`, com saída em `dist/client`.

## Catálogo e painel

O banco D1 e o painel autenticado permanecem no backend atual. A Vercel executa `api/gateway.ts`, que encaminha o catálogo, os formulários, o login e as operações administrativas permitidas para o backend existente. Isso conserva preços, anúncios, contatos e configurações já gravados, sem criar um SQLite temporário em Functions nem reinicializar o banco.

`/admin` serve a interface pública de login na própria Vercel. O proprietário usa e-mail e senha com Better Auth; cada API administrativa valida a sessão no D1. A ponte encaminha somente o cookie `portfolio.session_token` da aplicação e nunca encaminha identidade ChatGPT, cookies externos ou Authorization do visitante. Respostas de autenticação preservam apenas o cookie de sessão HttpOnly/Secure/SameSite=Lax. Escritas exigem Origin da mesma origem na Vercel; o backend também valida a origem apropriada.

No backend, configurar `PANEL_AUTH_SECRET`, `PANEL_OWNER_EMAIL`, `PANEL_ORIGIN` (origem pública Vercel) e `PANEL_INVITE_TOKEN`. O primeiro acesso é por `/admin/ativar#convite=<token>`; o fragmento é removido do endereço após carregar e o token só é enviado no header de ativação. A conta só pode ser criada uma vez e para o e-mail autorizado. A senha deve ter pelo menos 12 caracteres; o proprietário pode trocá-la no painel, encerrando outras sessões. A sessão dura oito horas. Recuperação automática por e-mail não está configurada: o fluxo orienta procurar o responsável pelo acesso, sem fingir envio de mensagem.

As tabelas `auth_*` são acrescentadas por migração. Nenhuma tabela de catálogo, contato ou configuração é descartada. O Worker usa `nodejs_compat`, necessário à biblioteca. O D1 continua no backend existente; hospedar o painel na Vercel não implica migrar o banco para outro serviço.

Configurar em Production e Preview na Vercel:

- `SITE_BACKEND_ORIGIN`: origem HTTPS do backend Sites existente.
- `SITE_BACKEND_TOKEN`: credencial de acesso ao backend, armazenada como Secret/sensitive. Nunca usar prefixo `VITE_`, gravar no Git, incluir no HTML ou mostrar em logs.

O backend continua sendo necessário à operação dos sites. A hospedagem Vercel não representa migração do banco, da instalação do DeskcommCRM.

## Validação

`npm test` inclui testes de persistência/autorização do servidor, integração React/GSAP das duas marcas e transporte da ponte Vercel. Os testes da ponte verificam os dois catálogos, recusa de identidade enviada pelo cliente, transporte restrito do cookie da aplicação e login público, bloqueio de visitantes e fluxo autenticado do painel, validação de origem/tamanho e falhas fechadas.

Depois de publicar, conferir as duas páginas, detalhes diretos, ativos, catálogo, envio de um interesse controlado e o login público, bloqueio de visitantes e fluxo autenticado do painel. As confirmações HTTP não substituem QA visual em navegador.

A integração automática GitHub → Vercel depende de vincular o repositório na conta Vercel. Publicar o mesmo código por upload direto é possível enquanto essa vinculação não estiver configurada. Nunca alterar o público do repositório ou a proteção do projeto como efeito colateral de uma vinculação.
