# Painel do Adriano

O painel fica em **/admin** (por exemplo, `https://www.adrianonoronhapasseios.com.br/admin`). Com ele, o Adriano entra com e-mail e senha e, em todos os passeios, separados pelas mesmas abas do site (Terra, Mar, Lanchas, Experiências e Aluguéis), pode:

- mostrar ou esconder (arquivar) um passeio inteiro ou só uma das opções dele, como uma lancha privativa ou o Ilha Tour coletivo;
- mudar os textos em português, inglês e espanhol: o resumo, a descrição, o texto de cada opção, o que está incluso e a observação do preço;
- escolher qual foto é a capa, que aparece no card da página inicial e no topo da página do passeio, entre as fotos do passeio ou enviando uma nova;
- adicionar, remover e mudar a ordem das fotos da galeria e de cada opção;
- mudar os valores da tabela de preços.

As mudanças ficam guardadas no [Supabase](https://supabase.com/). O site continua usando as informações do código como base: se o banco estiver fora do ar ou ainda não estiver configurado, o site mostra os passeios como estão no código.

## Configuração (feita uma única vez)

### 1. Criar o projeto no Supabase

1. Crie uma conta em [supabase.com](https://supabase.com/) e clique em **New project**.
2. Dê um nome (por exemplo, `adriano-noronha`), crie uma senha forte para o banco e guarde em um lugar seguro.
3. Em **Region**, escolha **South America (São Paulo)**.

### 2. Criar a tabela, as regras de segurança e a pasta de fotos

No projeto, abra **SQL Editor**, clique em **New query**, cole o código abaixo e clique em **Run**.

```sql
create table public.boat_settings (
  boat_id text primary key,
  archived boolean,
  prices jsonb,
  photos jsonb,
  texts jsonb,
  updated_at timestamptz not null default now()
);

alter table public.boat_settings enable row level security;

grant select on public.boat_settings to anon, authenticated;
grant insert, update, delete on public.boat_settings to authenticated;

create policy "Todos podem ver os ajustes das lanchas"
  on public.boat_settings for select
  to anon, authenticated
  using (true);

create policy "Administradores podem criar ajustes"
  on public.boat_settings for insert
  to authenticated
  with check (true);

create policy "Administradores podem mudar ajustes"
  on public.boat_settings for update
  to authenticated
  using (true)
  with check (true);

create policy "Administradores podem apagar ajustes"
  on public.boat_settings for delete
  to authenticated
  using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('boat-photos', 'boat-photos', true, 5242880, array['image/webp']);

create policy "Administradores podem ver as fotos enviadas"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'boat-photos');

create policy "Administradores podem enviar fotos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'boat-photos');

create policy "Administradores podem apagar fotos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'boat-photos');
```

Se o projeto já tinha sido criado antes de os textos entrarem no painel, rode também esta linha, uma única vez, para criar o lugar onde os textos ficam guardados:

```sql
alter table public.boat_settings add column if not exists texts jsonb;
```

### 3. Impedir que qualquer pessoa crie conta

Em **Authentication**, abra as configurações de login (**Sign In / Providers**) e **desative** a opção **Allow new users to sign up**. Assim, só entra no painel quem você cadastrar.

### 4. Cadastrar o Adriano

Em **Authentication** → **Users**, clique em **Add user** → **Create new user**, coloque o e-mail e uma senha para o Adriano e marque **Auto Confirm User**. Passe o e-mail e a senha para ele.

### 5. Copiar o endereço e a chave do projeto

Em **Project Settings** → **API Keys** (ou no botão **Connect**), copie:

- o **Project URL** (algo como `https://abcdefgh.supabase.co`);
- a **Publishable key** (começa com `sb_publishable_`).

A publishable key pode aparecer no site sem problema: quem protege os dados são as regras do passo 2. **Nunca** use a _secret key_ no site.

### 6. Colocar o endereço e a chave na Vercel

Na Vercel, abra o projeto → **Settings** → **Environment Variables** e crie as duas variáveis abaixo para **Production** e **Preview**:

| Nome                            | Valor           |
| ------------------------------- | --------------- |
| `VITE_SUPABASE_URL`             | Project URL     |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key |

Depois, em **Deployments**, abra o último deploy e clique em **Redeploy** para o site passar a usar o banco.

### 7. Colocar o endereço e a chave no GitHub

No repositório do GitHub, abra **Settings** → **Secrets and variables** → **Actions** → aba **Variables** e crie as mesmas duas variáveis (`VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`). Elas são usadas pelo espelho no GitHub Pages e pela verificação diária que evita a pausa do projeto.

### 8. Testar

1. Abra `/admin`, entre com o e-mail e a senha do Adriano.
2. Abra um passeio, desmarque **Mostrar este passeio no site** e clique em **Salvar alterações**.
3. Atualize a página inicial do site: o passeio deve ter sumido.
4. Volte ao painel, clique em **Voltar ao original** e confira se o passeio voltou.

## Pausa do plano gratuito

No plano gratuito, o Supabase pausa projetos que ficam cerca de uma semana sem uso. As visitas ao site contam como uso e, além disso, o workflow `.github/workflows/keep-supabase-active.yml` consulta o banco uma vez por dia. Se mesmo assim o projeto for pausado, o site continua no ar com as informações do código e o Supabase manda um e-mail; basta reativar o projeto pelo painel do Supabase.

## Como o Adriano usa

1. Entra em `/admin` com o e-mail e a senha.
2. Escolhe a aba da categoria ou digita o nome em **Buscar passeio** (vale o nome do passeio ou de uma opção, como "Victa Maris") e toca no passeio para abrir. Cada passeio mostra a data e a hora da última alteração feita pelo painel, no horário de Noronha.
3. No passeio:
   - **Mostrar este passeio no site**: desmarcar esconde o passeio sem apagar nada;
   - **Resumo** e **Descrição**: cada texto tem um campo para português, inglês e espanhol, e os três precisam estar preenchidos;
   - **Foto de capa**: **Trocar foto** envia uma foto nova, **Usar como capa**, embaixo de qualquer foto da galeria ou das opções, escolhe uma foto que já existe, e **Usar a foto original** volta para a de antes;
   - **Galeria** e **Fotos**: as setas mudam a ordem, **Remover** tira a foto e **Adicionar fotos** envia fotos do celular, que são reduzidas automaticamente antes de subir;
   - nas opções (como cada lancha privativa), **Mostrar esta opção no site** esconde só aquela opção;
   - em cada opção também dá para mudar o texto, a lista do que está incluso (um item por linha) e a observação do preço;
   - **Preços**: muda os valores da tabela. Depois de mudar um preço, confira se a observação do preço continua certa.
4. Clica em **Salvar alterações**. A mudança aparece para quem abrir ou atualizar o site.
5. **Voltar ao original** desfaz tudo o que foi mudado naquele passeio.

Enquanto houver mudanças sem salvar, o passeio mostra o selo **Não salvo** e o painel pergunta antes de fechar a página ou de sair. As mudanças continuam guardadas ao trocar de aba ou fazer uma busca.

Quando todas as opções de um passeio ficam escondidas, o passeio inteiro sai do site.
