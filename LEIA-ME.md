# MEU 2027 — etapa 2

## O que já funciona
Início, Metas, Plano anual, Plano mensal, Calendário, Financeiro, Hábitos, Aniversários, Tarefas, Assistente e Configurações.
Faltam: Vision Board, Roda da Vida, Diário, Bucket List, Conquistas e Retrospectiva.

## Atualizando da etapa 1
1. Exporte um backup (Configurações > Exportar JSON).
2. No GitHub, no mesmo repositório: "Add file > Upload files", envie todos os arquivos desta pasta e confirme (substitui os antigos).
3. Espere alguns minutos, abra o app com internet, feche e abra de novo. Faça isso nos dois aparelhos.
Seus dados continuam no aparelho. No Supabase não é preciso rodar o SQL de novo.

## 1. Publicar de graça (GitHub Pages)
O iPhone só instala o app a partir de um endereço https. Abrir o index.html direto do computador serve apenas para olhar.

1. Crie uma conta gratuita em github.com (sem cartão).
2. Crie um repositório público chamado `meu2027`.
3. Em "Add file > Upload files", envie TODOS os arquivos desta pasta (soltos, sem a pasta em volta).
4. Vá em Settings > Pages > Deploy from a branch > `main` / `(root)` > Save.
5. Em alguns minutos o endereço será `https://SEU-USUARIO.github.io/meu2027/`.

O código fica público; seus dados e chaves não vão para o GitHub.

## 2. Instalar no iPhone
Abra o endereço no Safari > Compartilhar > "Adicionar à Tela de Início".
Use sempre pelo ícone: o app instalado guarda os dados separado do Safari.
No notebook, abra o mesmo endereço (Chrome e Edge oferecem "Instalar").

## 3. Sincronização (Supabase, plano Free)
1. Crie um projeto em supabase.com (plano Free, sem cartão).
2. SQL Editor > New query > cole o conteúdo de `supabase.sql` > Run.
3. Authentication > URL Configuration > em "Site URL" coloque o endereço do seu app.
4. Copie a Project URL e a Publishable key (botão Connect ou Settings > API Keys).
5. No app: Configurações > Supabase > Salvar > "Criar conta" > confirme o e-mail > "Entrar".
6. Repita o passo 5 no outro aparelho usando "Entrar".
7. Depois de criar sua conta, desligue novos cadastros em Authentication (opção "Allow new users to sign up").

Projetos gratuitos podem ser pausados após uma semana com pouco uso. O Supabase avisa por e-mail,
e você reativa no painel com "Resume project". Seus dados no aparelho continuam funcionando.

## 4. Gemini (opcional)
Crie a chave em aistudio.google.com/apikey num projeto SEM faturamento ativado, assim não há cobrança.
Cole em Configurações > Gemini. O `gemini-2.5-flash` foi aposentado em 01/12/2026, por isso o padrão é `gemini-3.8-flash`.
Na faixa gratuita o Google pode usar o conteúdo enviado para melhorar os produtos, com possível revisão humana.
Seu plano Gemini Plus é usado pelo botão "Copiar Relatório" + "Abrir Gemini".

## Cuidados
- Exporte um backup JSON de vez em quando.
- O diário e os demais dados ficam sem senha no aparelho: use bloqueio de tela.
- Ao editar o código depois, aumente `CACHE` em sw.js.
