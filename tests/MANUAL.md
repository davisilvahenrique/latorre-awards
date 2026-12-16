# Testes manuais (não automatizáveis aqui)

Faça em uma planilha de TESTE (nunca na de produção). Antes de abrir a votação real, crie a planilha/projeto definitivos do zero.

| # | Procedimento | Esperado |
|---|---|---|
| 1 | Abrir o link do GitHub Pages no celular (iOS e Android) | Layout fluido, botões grandes, sem rolagem horizontal |
| 2 | Votar completo com um nome de teste | Tela de agradecimento + confetes; linha na aba Participacao |
| 3 | Tentar votar de novo com o mesmo nome (outro aparelho) | "Você já votou" |
| 4 | Ativar modo avião na tela de revisão e confirmar | Aviso de falha, voto NÃO dado como enviado; ao reconectar, "Tentar novamente" funciona e conta 1 voto só |
| 5 | Abrir DevTools > Network no GitHub Pages e conferir a chamada POST à URL /exec | Status 200 e resposta JSON legível (sem erro de CORS). Se houver erro de CORS: ver README, seção "Plano B" |
| 6 | Abrir a URL /exec?action=getResults numa aba anônima | `UNKNOWN_ACTION` |
| 7 | Abrir o link do admin numa aba anônima / outra conta Google | Acesso negado |
| 8 | Painel admin com a conta da Sofia: revelar, CSV (abrir no Excel: acentos corretos), modo premiação em TV | Funciona |
| 9 | Encerramento: alterar temporariamente VOTING_DEADLINE_MS (teste) ou usar "Encerrar antecipadamente" | Novos votos recusados e tela "Votação encerrada" |
| 10 | Navegação mobile: Voltar/Próxima/Editar na revisão | Escolhas preservadas |
