# GitHub e Vercel

Repositório: https://github.com/mk3lima-web/acha-construalv-imoveis

Projeto Vercel: `acha-construalv-imoveis`.
ID: `prj_zXQGmkQt8ks8oDFiKIdL1WV9dYfs`.
Equipe: `team_VYcHcgOHFGL2LrxxBbzrMfPY` (`mk3lima-9788`).

A mesma aplicação atende Acha Seu Imóvel em `/` e Construalv em `/construalv`. Os arquivos de fotos, fontes e vídeos são publicados com o frontend. O build da Vercel usa Node.js 24, `npm ci` e `npm run build:vercel`, com saída em `dist/client`.

## Catálogo e painel

O servidor de produção usa Supabase PostgreSQL no esquema privado `imoveis_web`. As rotas em `api/gateway.ts`, `api/tools.ts` e `api/listings.ts` não dependem do ChatGPT Sites. O código D1 em server/app.ts e server/public-bridge.ts fica disponível para manutenção da versão anterior. O comando npm run dev ainda utiliza o simulador local SQLite. Use npm run test:site para testar o novo fluxo num PostgreSQL isolado com envio simulado ao CRM.

### Configuração de produção

- `PANEL_DATA_URL` e `PANEL_DATA_PUBLIC` identificam o projeto Supabase. `PANEL_DATA_KEY` protege as funções de música e visitas. `SITE_DB_KEY` é uma chave distinta de 32 bytes aleatórios para o servidor da Vercel. Só o resumo SHA-256 serve para substituir o marcador de ops/site.sql. As funções exigem a chave no cabeçalho e as tabelas usam RLS sem acesso direto dos navegadores. As migrações já foram aplicadas no ambiente de produção.
- A carga inicial preservou o catálogo público e as configurações das marcas. ops/import-captures.sql recupera somente as captações confirmadas das duas fontes. Não importa senhas antigas, anúncios privados ou envios pendentes do D1. Preserve o histórico anterior para conciliação.
- A integração usa os canais assinados do Deskcomm configurados na função imoveis_web.canal. O Postgres assina apenas os envios armazenados. O servidor envia o JSON exato por HTTPS ao Deskcomm e registra a confirmação. A chave de cada canal permanece no banco. Para outro ambiente, ajuste IDs da organização e das fontes e o domínio autorizado.
- O painel permite contas administrativas individuais pré-cadastradas. Para atualizar uma instalação que possui uma única conta, aplique `ops/migrations/panel_individual_accounts.sql` antes de adicionar outro administrador. Cada e-mail fica em uma linha de `imoveis_web.conta`, em letras minúsculas. A ativação usa link privado de uso único, com código aleatório de 32 bytes no fragmento da URL e somente o resumo SHA-256 na tabela conta. O servidor deriva a senha com scrypt, limita tentativas e usa sessões HttpOnly de oito horas. A troca invalida apenas as demais sessões da mesma pessoa. Nenhum usuário do Supabase Auth recebe acesso automático ao painel.
- `SITE_GOOGLE_CLIENT_ID` permite validar a conta Google do proprietário. Cadastre o domínio de produção nas origens JavaScript do cliente OAuth. O servidor valida a assinatura, emissor, público, nonce e e-mail verificado. Para a recuperação por e-mail, configure SITE_SMTP_HOST, SITE_SMTP_PORT, SITE_SMTP_USER e SITE_SMTP_PASSWORD em produção. Os links por e-mail expiram em 15 minutos.
- O catálogo de prévia lê apenas a API pública de produção quando SITE_DB_KEY está ausente. Nunca copie segredos de produção para testes.

### Validação

Execute npm ci, npm test, npm run test:site e npm run build:vercel. Confira preços, fotos, SEO e autenticação nas duas marcas. Revise envios ao CRM com dados autorizados. O teste local simula o webhook e não envia mensagens.

## Venda e locação

O Acha Seu Imóvel atende compradores. A Construalv atende locatários em `/construalv`. Os dois sites usam o mesmo cadastro de imóveis. Marque somente as marcas em que cada imóvel deve aparecer. Ao alterar a finalidade de um anúncio, confira o preço antes de publicar.

- Em um anúncio exclusivo do Acha, o valor é de venda.
- Em um anúncio exclusivo da Construalv, o valor é o aluguel por mês.
- Em um anúncio compartilhado, o preço de venda fica no Acha e o aluguel aparece sob consulta. Use duas referências separadas para publicar os dois valores do mesmo imóvel.

Os favoritos e os limites de orçamento são independentes. A função `api/listings.ts` lê o catálogo publicado para gerar os metadados, os links canônicos, as páginas de detalhes e o arquivo `/sitemap.xml`. A origem pública dos links fica em `src/seo.ts` e `public/robots.txt`. Se o domínio mudar, atualize ambos e a configuração do backend.

## Atendimento da Construalv no Deskcomm

1. Cadastre a cidade e a UF do imóvel. Os formulários da página de detalhes usam a cidade do imóvel consultada pelo servidor. Consultas gerais permitem escolher uma das cidades publicadas.
2. No Deskcomm, mantenha um setor chamado `Locação · Cidade/UF` para cada praça atendida. Vincule ao setor os usuários ativos que atendem aquela cidade. Use o mesmo nome da cidade cadastrado no imóvel.
3. Na entrada pelo webhook da Construalv, a regra `construalv_locacao_por_cidade` identifica o setor pela primeira linha da mensagem. O gateway monta essa linha antes da assinatura no serviço de catálogo. O identificador do envio é preservado em novas tentativas.
4. A regra escolhe um integrante ativo do setor para cada novo contato sem responsável, preservando atribuições explícitas. Quando faltam cidade, setor ou atendente, verifique o motivo de triagem em **Contatos e visitas** e o responsável no funil Construalv. A inclusão de usuários vale para os próximos contatos. Os anteriores precisam de revisão manual.

A regra do banco está na migração do projeto Deskcomm e é limitada à organização, à fonte e ao funil da Construalv. Alterar o nome do setor ou recriar a fonte exige rever o vínculo. O deploy do site não executa migrações no CRM.

### Regras por imóvel

Aplique uma vez `ops/migrations/listing_routing.sql` em uma transação após as migrações anteriores e antes de publicar a interface. A migração está vinculada à instalação Deskcomm desta organização. Preserva a autenticação instalada da RPC e recusa versões desconhecidas. O endpoint administrativo usa a sessão do painel. O catálogo público não recebe as regras nem o diretório.

A fonte, organização, funil e identificação da solicitação em envio precisam coincidir. O gatilho anterior à inserção precede o da cidade. O posterior confere o responsável final e registra o aviso na Central na mesma transação. O histórico de regras fica em `imoveis_web.rotas` e o resultado de cada novo negócio de imóvel em `imoveis_web.distribuicao`. Para interromper a atribuição por anúncio, remova a regra da marca no painel. Para uma reversão geral, desative apenas os gatilhos `trg_acha_imovel` e `trg_acha_aviso` em uma transação e restaure a versão anterior do frontend. Preserve o histórico e a regra de cidade.

### Aviso por cidade e reenvios

Depois de `listing_routing.sql`, aplique `ops/migrations/lead_delivery_audit.sql` uma vez em transação. Ela estende o histórico aos contatos gerais, inclui a versão da regra na entrada, protege o uso dos setores de locação e verifica o destino após a atribuição por cidade. A migração não cria vínculos nem reprocessa o histórico. Contatos anteriores sem versão mantêm o encaminhamento padrão no reenvio. Na instalação isolada, valide as duas migrações com `npm run test:site`. Uma reversão da interface pode manter essa migração, que é compatível com o painel anterior.

### Central do vendedor

Aplique `ops/migrations/seller_inbox.sql` depois de `lead_delivery_audit.sql`, uma vez em transação. O adaptador mantém os critérios de distribuição e preenche título, corpo do aviso individual, descrição e etiqueta nos novos pedidos. Os dois funis passam a exibir seis campos de negócio já recebidos do formulário. Campos já configurados são preservados. Os gatilhos de retirada de dados atuam apenas nos avisos vinculados à distribuição do site. Não recrie negócios excluídos ao atualizar a integração. Rode `npm run test:site` antes de publicar.

### Interesse do cliente

Aplique `ops/migrations/lead_interest.sql` uma vez em transação após `seller_inbox.sql` e antes de publicar o formulário com a opção de venda. Essa migração substitui a etiqueta por imóvel por uma única etiqueta de interesse por pedido, mantendo os dados do anúncio na descrição. O cadastro de imóveis independe da configuração das etiquetas. A triagem segue registrada na distribuição do pedido. O filtro do painel lê o tipo de interesse original.

A atualização dos negócios abertos do site preserva etiquetas manuais alheias à classificação, os responsáveis e a situação dos pedidos. Apenas o título dos avisos abertos correspondentes pode mudar. Os detalhes pessoais retirados continuam ocultos. Valide compra, locação, venda, visita, tentativas duplicadas e retirada de acesso com `npm run test:site`.
