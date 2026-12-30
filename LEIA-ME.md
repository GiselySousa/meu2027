# MEU 2027 — versão completa

## O que tem no app
Início, Metas, Plano anual, Plano mensal, Vision Board, Calendário, Financeiro, Roda da Vida, Hábitos, Diário,
Bucket List, Conquistas, Aniversários, Retrospectiva 2027, Minha Assistente, Configurações e Tarefas.

## Atualizando de uma etapa anterior
1. No app, Configurações > Exportar JSON (guarde o arquivo).
2. No GitHub, no mesmo repositório: "Add file > Upload files", envie todos os arquivos desta pasta e confirme.
3. Espere alguns minutos, abra o app com internet, feche e abra de novo. Faça nos dois aparelhos.
Seus dados continuam. No Supabase não é preciso rodar o SQL de novo.

## Primeira instalação
### 1. Publicar de graça (GitHub Pages)
1. Crie uma conta gratuita em github.com (sem cartão).
2. Crie um repositório público chamado `meu2027`.
3. "Add file > Upload files": envie TODOS os arquivos desta pasta, soltos, sem a pasta em volta.
4. Settings > Pages > Deploy from a branch > `main` / `(root)` > Save.
5. Em alguns minutos o endereço será `https://SEU-USUARIO.github.io/meu2027/`.
O código fica público; seus dados e chaves não vão para o GitHub.

### 2. Instalar no iPhone
Abra o endereço no Safari > Compartilhar > "Adicionar à Tela de Início". Use sempre pelo ícone,
porque o app instalado guarda os dados separado do Safari. No notebook, abra o mesmo endereço.

### 3. Sincronização (Supabase, plano Free)
1. Crie um projeto em supabase.com (plano Free, sem cartão).
2. SQL Editor > New query > cole o conteúdo de `supabase.sql` > Run.
3. Authentication > URL Configuration > "Site URL": o endereço do seu app.
4. Copie a Project URL e a Publishable key.
5. No app: Configurações > Supabase > Salvar > "Criar conta" > confirme o e-mail > "Entrar".
6. No outro aparelho, salve a URL e a chave e use "Entrar".
7. Depois de criar sua conta, desligue "Allow new users to sign up" em Authentication.

### 4. Gemini (opcional)
Crie a chave em aistudio.google.com/apikey num projeto SEM faturamento e cole em Configurações.
O modelo padrão é `gemini-3.8-flash` (o `gemini-2.5-flash` foi aposentado em 01/12/2026).
Na faixa gratuita o Google pode usar o que é enviado para melhorar os produtos, com possível revisão humana.
Para o Gemini Plus, use "Copiar Relatório" + "Abrir Gemini".

## Privacidade
- O texto do diário nunca entra no relatório da Assistente: vão só contagens e humor.
- Nomes, títulos e reflexões só vão se você marcar "Incluir descrições e nomes".
- Os dados não são criptografados no aparelho nem na sua tabela do Supabase: use bloqueio de tela e senha forte.

## Bom saber
- Fotos são reduzidas e ficam no aparelho (IndexedDB); com a nuvem ligada, sincronizam também.
- O plano Free do Supabase tem espaço limitado; muitas fotos consomem esse espaço.
- Projetos Free podem ser pausados após uma semana com pouco uso; reative em "Resume project".
- O backup JSON inclui as fotos (não inclui chaves). Exporte uma vez por mês.
- Lembretes aparecem dentro do app. Com o app fechado não há notificação; para aniversários, use a exportação .ics.
- Offline: o app abre sem internet; a sincronização acontece quando a conexão volta.
- Ao editar o código, aumente `CACHE` em sw.js.
