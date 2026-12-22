# Ligar o servidor do Formigueiro

Faça na ordem. Leva uns 15 minutos. Não mande senha nem "secret" para ninguém, nem para o Claude.

## Parte 1: criar o projeto (Supabase)

1. Entre em https://supabase.com/dashboard e toque em **New project**.
2. Nome: `formigueiro`. Região: **South America (São Paulo)**. Plano: **Free**.
3. Crie uma senha para o banco e guarde com você.
4. O plano gratuito permite 2 projetos ativos. Se avisar que passou do limite, pare e me conte. Não apague nada.

## Parte 2: criar as tabelas

1. No menu do projeto, abra **SQL Editor**.
2. Abra o arquivo `supabase/banco.sql`, copie tudo, cole ali e toque em **Run**.
3. Tem que aparecer "Success".

## Parte 3: deixar jogar sem cadastro

1. Abra **Authentication** → **Sign In / Providers**.
2. Ligue **Allow anonymous sign-ins** e salve.

## Parte 4: entrada com Google

1. Ainda em **Sign In / Providers**, abra **Google** e copie o **Callback URL**.
2. Em outra aba, entre em https://console.cloud.google.com e crie um projeto `Formigueiro`.
3. Abra https://console.cloud.google.com/auth/branding e preencha o nome do jogo e o e-mail de contato.
4. Em **Audience**, escolha **External** e depois publique (**Publish app**). Sem publicar, só pessoas de teste conseguem entrar.
5. Abra https://console.cloud.google.com/auth/clients/create e escolha **Web application**.
   - **Authorized JavaScript origins:** `https://mateusmarquestrafego.github.io`
   - **Authorized redirect URIs:** o Callback URL que você copiou no passo 1.
6. Toque em **Create**. Copie o **Client ID** e o **Client Secret** e cole os dois na tela do Google no Supabase. Ligue e salve.

## Parte 5: endereços do jogo

Em **Authentication** → **URL Configuration**:

- **Site URL:** `https://mateusmarquestrafego.github.io/formigueiro/`
- **Redirect URLs** (adicione os três):
  - `https://mateusmarquestrafego.github.io/formigueiro/`
  - `https://mateusmarquestrafego.github.io/formigueiro/painel.html`
  - `http://localhost:5179/`

## Parte 6: o que me mandar

Em **Project Settings** → **API Keys**, só estas duas coisas:

1. O endereço do projeto (`https://alguma-coisa.supabase.co`).
2. A chave **publishable** (começa com `sb_publishable_`). Ela é pública e pode ir no jogo.

**Nunca** mande a chave `secret` / `service_role`.

## Depois: liberar o painel para você

1. Entre no jogo com o seu Google uma vez.
2. No Supabase, em **Authentication** → **Users**, copie o **UID** da sua conta.
3. No **SQL Editor**, rode, trocando pelo seu UID:

   ```sql
   insert into public.admins values ('COLE-O-UID-AQUI');
   ```

4. O painel fica em `https://mateusmarquestrafego.github.io/formigueiro/painel.html`.
