# Administração de Acha e Construalv

O caminho `/admin` usa o catálogo e a sessão de proprietário no Supabase. A interface adapta os modelos de [Tabler v1.8.2](https://github.com/tabler/tabler/tree/b040224aced2f74246ad65f7e0217a9fa22c7a9e) para React. Os modelos de origem são dashboard-crm, layout-vertical, sign-in-cover, CrmStats e Sidebar. A folha de estilos do pacote @tabler/core é carregada apenas no painel. [Licença MIT](public/assets/licenses/tabler-MIT.txt).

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
