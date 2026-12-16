# Latorre Awards 2026

Votação familiar: frontend estático (GitHub Pages) + API em Google Apps Script + planilha privada. Painel admin em projeto Apps Script separado e privado. Sem frameworks, sem dependências.

> **Status:** código pronto e testado localmente (41 testes automatizados com mocks do Apps Script). **Nada foi publicado ainda.** Planilha, Apps Script e GitHub Pages dependem de suas contas e precisam ser criados por você, seguindo abaixo. Só considere "no ar" depois do passo 14.

**Prazo:** 16/12/2026 às 23h59min59s (Brasília). Limite exclusivo: `2026-12-17T00:00:00-03:00`. O servidor decide, não o relógio do aparelho.

## Estrutura

```
index.html  css/styles.css  js/{config,api,voting}.js     frontend (GitHub Pages)
backend/public/{Code.gs,appsscript.json}                  API pública (anônima)
backend/admin/{Code.gs,Admin.html,appsscript.json}        painel privado (só Sofia)
tests/   tools/                                            testes, sincronização do catálogo, fallback
```

`js/config.js` é a fonte única de categorias/indicados. Depois de mexer nele: `node tools/sync-catalog.js` (copia o catálogo para os dois `Code.gs`). O teste falha se esquecer.

## Decisões técnicas

- **Consistência:** o estado canônico é UMA célula JSON (`Configuracoes`, chave `estado_canonico`) com participantes (voter_id → request_id) e contadores por indicação. Leitura, validação e escrita ficam dentro de `LockService.getScriptLock()` (liberado em `finally`) e usam uma única `setValue`: voto e participação são atômicos. `Votos`, `Participacao` e `Resultados` são projeções reconstruíveis (`rebuildProjections()` no editor).
- **Privacidade:** nenhum nome junto às escolhas, nenhum timestamp. `Votos` tem `ballot_id` aleatório por voto, linhas embaralhadas (a oitava escolha de um votante não é ligada às outras); `Participacao` é ordenada por nome, não por ordem de chegada. *Limitação:* quem tem acesso à planilha vê a lista de quem votou (necessário) mas não em quem.
- **Idempotência:** o cliente gera um `requestId` (UUID) guardado no aparelho até a confirmação. Reenvio do mesmo ID devolve sucesso sem duplicar; outro ID para o mesmo nome é `ALREADY_VOTED`.
- **Encerramento antecipado:** gravado pelo admin em célula própria (`encerrada_antecipadamente`), para não disputar a célula do estado entre dois projetos (locks são por projeto). Sem reabertura, sem exclusão/reinício de votos.
- **API pública:** só `getStatus`, `checkVoter`, `submitVote`. Nunca devolve resultados, totais ou lista de participantes. `checkVoter` revela apenas se *aquele* nome já votou.
- **Identificação por nome** não comprova identidade (aceito pelo projeto).

## Ordem de publicação

1 Sheets → 2 Apps Script público → 3 Apps Script admin → 4 GitHub → 5 GitHub Pages → 6 testes de integração → 7 compartilhar só o link público. Detalhes:

### 1. Planilha privada (passos 1 e 2 do escopo)
1. Em sheets.google.com crie uma planilha em branco chamada `Latorre Awards 2026`. **Não** compartilhe nem publique na web.
2. O ID é o trecho entre `/d/` e `/edit` na URL: `https://docs.google.com/spreadsheets/d/`**`ESTE_ID`**`/edit`.
3. Compartilhe como **Editor** apenas com a conta Google da Sofia (o painel admin roda como ela e grava o encerramento antecipado).

### 2. Apps Script público (passos 3 a 7)
1. Na planilha: Extensões > Apps Script. Renomeie o projeto para `Latorre Awards API`.
2. Substitua o conteúdo de `Code.gs` por `backend/public/Code.gs`. Em Configurações do projeto, marque "Mostrar arquivo de manifesto" e cole `backend/public/appsscript.json`.
3. Configurações do projeto > **Propriedades do script** > adicione `SPREADSHEET_ID` = o ID do passo 1.
4. No editor selecione a função `setupDatabase` e clique em Executar (autorize). Confira as 5 abas e os 11 votantes. Pode rodar de novo sem risco (nunca apaga votos).
5. Implantar > Nova implantação > Tipo: **App da Web** > Executar como: **Eu** > Quem tem acesso: **Qualquer pessoa** > Implantar. Copie a URL terminada em `/exec`.
6. Teste no navegador: `URL/exec?action=getStatus` deve devolver JSON com `"open":true`.
7. Qualquer alteração no código exige **Implantar > Gerenciar implantações > Editar > Nova versão** (a URL se mantém).

### 3. Frontend aponta para a API (passo 8)
Em `js/config.js` preencha `API_URL: 'https://script.google.com/macros/s/.../exec'`. A URL não é segredo (é pública por natureza); credenciais não existem no frontend.

### 4. Apps Script admin (passos 9 e 10)
1. **Logada como Sofia** (ou como a conta que será a administradora), acesse script.google.com > Novo projeto `Latorre Awards Admin` (projeto **separado**, não o da planilha).
2. Crie `Code.gs` (cole `backend/admin/Code.gs`), `Admin.html` (arquivo HTML, cole `backend/admin/Admin.html`) e cole `backend/admin/appsscript.json` no manifesto.
3. Propriedades do script: `SPREADSHEET_ID` (mesmo ID) e `ADMIN_EMAIL` (e-mail Google da Sofia). Sem `ADMIN_EMAIL` ninguém entra.
4. Implantar > App da Web > Executar como: **Eu** > Quem tem acesso: **Somente eu** > Implantar. Autorize os escopos.
5. O link `/exec` desta implantação é o **link administrativo privado**. Cada função valida o e-mail no servidor; quem abrir sem ser a Sofia vê "Acesso negado" ou é barrado pelo Google.

### 5. GitHub (passos 11 e 12)
```bash
git add . && git commit -m "Latorre Awards 2026"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/latorre-awards.git
git push -u origin main
```
O repositório não contém credenciais. Pode ser público (o Pages gratuito exige isso em contas Free); o conteúdo do site é público de qualquer forma. A pasta `backend/` e `tests/` vão junto, sem problema: não há segredos.

### 6. GitHub Pages (passo 13)
Settings > Pages > Source: Deploy from a branch > `main` > `/ (root)` > Save. Em ~1 min o site fica em `https://SEU_USUARIO.github.io/latorre-awards/`. Os caminhos são relativos, funciona em subdiretório.

### 7. Testes de integração reais (passo 14)
Use uma planilha/implantação de TESTE (nunca vote de teste na produção; se votar, refaça a planilha do zero antes de divulgar). Siga `tests/MANUAL.md`: persistência, duplicidade, privacidade (`?action=getResults` deve dar `UNKNOWN_ACTION`), encerramento, falha de conexão e leitura da resposta no navegador a partir da origem `github.io`.

### 8. Links (passos 15 e 16) e compartilhamento
- **Link público:** `https://SEU_USUARIO.github.io/latorre-awards/` (só este vai para o WhatsApp).
- **Link privado:** URL `/exec` do projeto admin (só Sofia).

## Plano B: se o CORS impedir ler a resposta
Esperado: `ContentService` + `fetch` com redirect funciona de `github.io`. Se, no teste real, a resposta não puder ser lida (erro de CORS no console), **não** use `no-cors` (não confirmaria o voto). Em vez disso:
1. `node tools/build-fallback.js` gera `backend/public/Frontend.html` (site inteiro em um arquivo).
2. Adicione-o ao projeto público como arquivo HTML `Frontend`, crie nova versão da implantação.
3. Compartilhe `URL/exec?app=1` no lugar do link do GitHub Pages. O `api.js` detecta `google.script.run` e usa esse canal automaticamente.

## Testes
```bash
npm test          # 41 testes (node --test), sem dependências
npm run dev       # servidor local com mock em memória: http://localhost:8080
```
Cobertos automaticamente (inclui a aba Apuracao legível): 11 votantes/8 categorias/31 indicações e fidelidade ao `index.html` original; votação completa; incompleta; nome, indicação e categoria inválidos; categoria duplicada; voto duplicado; concorrência e rajada; retry idempotente; prazo (23:59:59 aceita, 00:00:00 rejeita); encerramento antecipado; acesso não autorizado ao admin; ausência de credenciais no frontend; vencedores, empates, categoria sem votos; CSV; falha de rede no cliente. 

**Limites honestos dos testes:** os mocks são síncronos (o Apps Script real também executa cada chamada em sequência dentro do lock, mas a exclusão mútua real só pode ser comprovada na plataforma); navegação mobile e integração real com GitHub Pages/CORS são manuais (`tests/MANUAL.md`). O fluxo completo, a falha de rede e o retry foram exercitados no navegador contra o mock local.

## Pendências suas
Criar planilha, projetos Apps Script e repositório; preencher `API_URL`; rodar os testes manuais; trocar o `ADMIN_EMAIL` pelo e-mail real da Sofia.

## Zerar a votação (depois dos testes)
No projeto Apps Script público: Configurações do projeto > Propriedades do script > adicione `CONFIRMAR_RESET` = `SIM`. Depois selecione a função `resetVotacao` e Executar. Ela grava um backup (aba `Backup_AAAAMMDD_HHMMSS`), zera votos, participação, encerramento antecipado e as abas de resultado, e apaga a propriedade (cada reset exige nova confirmação). Só roda no editor, nunca pela web. Faça isso antes de divulgar o link.
