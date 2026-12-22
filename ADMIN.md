# Administração de Acha e Construalv

O caminho `/admin` usa o catálogo e a sessão de proprietário no Supabase. A interface adapta os modelos de [Tabler v1.8.2](https://github.com/tabler/tabler/tree/b040224aced2f74246ad65f7e0217a9fa22c7a9e) para React. Os modelos de origem são dashboard-crm, layout-vertical, sign-in-cover, CrmStats e Sidebar. A folha de estilos do pacote @tabler/core é carregada apenas no painel. [Licença MIT](public/assets/licenses/tabler-MIT.txt).

## Senha do painel

Em [Criar ou recuperar senha](https://acha-construalv-imoveis.vercel.app/admin/recuperar), confirme a conta Google autorizada no painel. Confira o e-mail exibido, escolha uma senha de 12 a 128 caracteres e clique em **Salvar senha e entrar** em até 15 minutos. A confirmação do Google acontece na própria tela, sem envio de e-mail. A senha é exclusiva do painel. O acesso pelo Google continua disponível e as outras sessões desse administrador são encerradas.

O mesmo caminho fica em **Esqueci minha senha** no login e em **Alterar senha** dentro do painel. Se o envio por SMTP estiver configurado, também é possível solicitar um link por e-mail. Uma nova solicitação substitui a confirmação anterior.

## Uso

- **Visão geral** permite selecionar a marca e os últimos 7, 30 ou 90 dias. Cada abertura de página conta uma visualização, inclusive recargas. Os totais começam na implantação do contador. O fuso é America/Sao_Paulo. Os contatos e pedidos de visita usam até os 200 contatos mais recentes do catálogo. Um pedido ainda precisa de confirmação da equipe.
- **Imóveis** permite cadastrar, duplicar, publicar e suspender. Desmarque uma marca para tirar o anúncio só daquele site. Mantenha a cidade e UF atualizadas para o encaminhamento. Um anúncio compartilhado tem um único preço, usado para a venda no Acha. Para informar o aluguel mensal, crie uma cópia exclusiva da Construalv e retire a versão compartilhada dessa marca.
- O botão de excluir exige digitar a referência. O sistema substitui o conteúdo pelo registro mínimo arquivado, reservando a referência para o histórico do Deskcomm. A operação é irreversível pelo painel. Suspender preserva o conteúdo e permite republicar.
- **Música** aceita até 30 itens por marca. Adicione e ordene as faixas, ligue a seleção e salve cada marca. Os visitantes abrem o player, escolhem e iniciam a reprodução. A playlist anterior pode ser ativada ou desligada em **Configurações**.
- Envie apenas conteúdo autorizado para divulgação. Os arquivos têm URL pública desde o upload, inclusive antes de salvar. Remover uma faixa, foto ou anúncio não apaga o arquivo do Blob. Antes da limpeza pelo armazenamento, confira se há outros anúncios ou faixas usando a URL.

## Serviços e validação

O gateway mantém a sessão e os imóveis no PostgreSQL do Supabase. A função api/tools.ts verifica a mesma sessão para métricas, edição de faixas e autorização de upload. O Vercel Blob usa BLOB_READ_WRITE_TOKEN apenas no servidor. Limites por arquivo de 10 MB para fotos, 25 MB para áudio e 150 MB para vídeos.

O Supabase também guarda os contadores agrupados por dia, marca e página e as seleções musicais no esquema imoveis_web. A instalação existente já tem a migração. Em ambiente novo, configure PANEL_DATA_URL e PANEL_DATA_PUBLIC com a URL e a chave publicável do projeto. Gere uma chave aleatória de pelo menos 32 bytes para PANEL_DATA_KEY. Substitua o marcador em ops/painel.sql pelo SHA-256 hexadecimal da chave e aplique uma vez. Guarde as variáveis no servidor e separe os recursos da prévia caso queira testar gravações sem afetar a produção.

Consulte [DEPLOYMENT.md](DEPLOYMENT.md) para as variáveis da conta, do catálogo e do envio ao Deskcomm. Use npm ci, npm test, npm run test:site e npm run build:vercel. O servidor npm run dev usa SQLite em loopback e aceita links de mídia. O envio direto de arquivos exige a função da Vercel e o Blob.

## Atendimento por imóvel no Deskcomm

Em **Imóveis → Editar imóvel → Atendimento no Deskcomm**, selecione uma equipe para cada marca. Confirme cidade e UF. Para escolher corretores, use **Escolher pessoas** e marque um ou mais integrantes. Outra opção é escolher um setor com atendentes. Salve o anúncio. Retirar uma marca e salvar também remove a regra dessa marca.

- O painel lista integrantes aceitos e ativos da organização. Cadastre os corretores e a composição dos setores no Deskcomm. Os campos complementares de contato ficam no painel, sem envio automático a esses endereços.
- Com uma regra válida e integrantes disponíveis, cada nova oportunidade recebe uma pessoa. A escolha usa o identificador do negócio e os integrantes elegíveis no momento da criação. O volume de cada pessoa pode variar. O sistema preserva responsáveis explícitos e mantém as regras do CRM para cidade, triagem e carteira quando não há atribuição por imóvel.
- A pessoa escolhida pela regra do anúncio ou pela locação automática por cidade recebe um aviso individual na **Central** do Deskcomm com acesso ao negócio. O atendimento da conversa permanece separado. Confira o sino e a etapa Novo mesmo sem alerta no celular. O estado aberto indica que há um aviso pendente. Não comprova leitura.
- Em **Contatos e visitas**, atualize a lista para ver o responsável registrado na entrada e o estado do aviso. Verifique mudanças posteriores no próprio negócio. Se houver alerta de endereço ou equipe, confira a configuração antes de encaminhar manualmente.
- Para contatos antigos, confira se houve atendimento, se o registro era teste e se a oportunidade permanece aberta. Verifique a marca, o imóvel, a carteira e o responsável atual. Somente depois confirme quem atenderá e atribua no cartão do Deskcomm. O cadastro de uma regra nova não redistribui o histórico.

Setores com o prefixo `Locação · ` são exclusivos da Construalv. Se desmarcar o último corretor, escolha outra pessoa ou selecione explicitamente o modo padrão antes de salvar. Para os novos pedidos, o sistema registra a versão da regra na entrada e verifica quem ainda está ativo na hora de criar o negócio. Reenviar não muda a versão da regra.

### O que o vendedor vê na Central

Cada pedido do site recebe uma etiqueta de interesse. Cadastrar, editar ou excluir um imóvel não cria nem remove etiquetas no CRM. Em **Contatos e visitas**, filtre pela mesma classificação.

| Escolha do cliente | Interesse no painel e no CRM |
| --- | --- |
| Consultar condições de compra no Acha | Compra |
| Quero vender meu imóvel no formulário geral do Acha | Venda |
| Consultar aluguel e encargos na Construalv | Locação |
| Solicitar uma visita em qualquer site | Agendamento |

Na **Central de avisos**, o título identifica o interesse e o imóvel ou mostra “Contato geral”. Nos pedidos de visita, o texto também informa se o cliente está consultando compra ou locação. A equipe ainda precisa combinar o horário.

O aviso individual mostra cidade e referência quando disponíveis. Com o contato vinculado e o consentimento confirmado, traz nome, WhatsApp, e-mail e mensagem conforme preenchidos. O sino pode mostrar apenas uma prévia. Abra a Central para ler o pedido completo.

Em **Abrir negócio**, confira o contato e os campos de interesse, mensagem, imóvel, código, página e site de origem. Confirme a disponibilidade antes de combinar a visita. Se o pedido chegou sem um responsável selecionado pela distribuição, confira o funil e atribua o atendimento. Pedidos gerais do Acha não herdam a regra de nenhum anúncio.

A mudança de responsável ou de contato, a exclusão do negócio e a anonimização retiram os dados pessoais do aviso anterior.
