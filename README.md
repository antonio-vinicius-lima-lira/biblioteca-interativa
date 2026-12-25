# Biblioteca Interativa

Biblioteca escolar com acervo, empréstimos, fila de reserva, avaliações, quiz e ranking de leitura.

Projeto de portfólio de Antônio Vinicius Lima Lira, inspirado na rotina de uma escola técnica. Não é um sistema oficial de nenhuma instituição. Pessoas e contatos de exemplo são fictícios.

![Tela do sistema](docs/tela.png)

**Tecnologias:** Next.js (App Router e Route Handlers), TypeScript, React, PostgreSQL, Zod e Vitest.

## O que faz

- **Leitor:** busca, reserva, renova, avalia, responde ao quiz e soma pontos.
- **Professor:** também cria perguntas para o quiz.
- **Bibliotecário:** cadastra livros, empresta e recebe devoluções no balcão e cria as contas dos leitores.
- **Gestor:** acompanha tudo e não altera nada. A exceção é a conta do bibliotecário: ele cria a primeira e pode gerar senha ou bloquear.
- O acervo de exemplo tem 12 obras brasileiras em domínio público, várias de autores maranhenses.

É um SaaS: cada escola cria a própria conta, tem um plano com limite e só enxerga os próprios dados. A cobrança do plano pago ainda não foi implementada.

## Rodar no computador

Precisa só do Node.js 22.18 ou mais novo. Não precisa instalar banco: sem configuração, o sistema usa um PostgreSQL embutido (PGlite).

```
npm install
npm run dev
```

Abra http://localhost:3000 e entre com aluna1@exemplo.br, biblioteca@exemplo.br, gestor@exemplo.br. A senha é `biblioteca-exemplo`.

Para recomeçar do zero, pare o sistema e apague a pasta `.dados`.

## Testes

```
npm test
```

São 42 testes, que rodam em um PostgreSQL de verdade: embutido no computador e versão 16 no GitHub Actions.

## Como foi organizado

| Pasta | O que tem |
|---|---|
| `db/` | Tabelas e índices em SQL, aplicados em ordem por `lib/migrar.ts` |
| `lib/biblioteca.ts` | Regras do sistema e consultas SQL |
| `lib/editar.ts` | Corrigir e apagar livro, pergunta, avaliação, empréstimo e conta |
| `lib/backup.ts`, `lib/excel.ts` | Reúne os dados da escola e gera o arquivo Excel, sem biblioteca |
| `lib/contas.ts` | Escolas, usuários, login e limite do plano |
| `lib/web.ts` | Sessão, permissão, validação e erros de todas as rotas |
| `app/api/` | Rotas da API |
| `app/painel/` | Telas |

## API

Todas pedem login e recebem JSON.

| Método | Rota |
|---|---|
| GET | `/api/backup` (Excel) |
| GET, POST | `/api/livros?busca=&genero=` |
| PATCH, DELETE | `/api/livros/:id` |
| POST, DELETE | `/api/livros/:id/reserva` |
| PUT, DELETE | `/api/livros/:id/avaliacao` |
| GET, POST | `/api/livros/:id/perguntas` |
| POST, PATCH, DELETE | `/api/perguntas/:id` |
| GET, POST | `/api/emprestimos` |
| PATCH, DELETE | `/api/emprestimos/:id` |
| DELETE | `/api/emprestimos/:id/desfazer` |
| GET, POST | `/api/usuarios` |
| PUT, PATCH | `/api/usuarios/:id` |
| POST | `/api/usuarios/:id/senha` |

## Decisões

- **Busca em português no próprio PostgreSQL** (`tsvector` com índice GIN), sem depender de acento.
- **A fila de reserva vale no balcão:** só empresta se sobrar exemplar depois de separar um para cada pessoa que chegou antes.
- **Livro emprestado não pode ser apagado**, e a tela avisa antes o que some junto. Corrigir a resposta certa do quiz refaz os acertos.
- **O mesmo exemplar não sai duas vezes**, mesmo com dois atendentes ao mesmo tempo.
- **A resposta certa do quiz só sai do servidor depois que a pessoa responde.**
- **Uma escola não acessa dados da outra.** As consultas filtram pela escola da sessão, e chaves estrangeiras compostas (`escola_id, id`) ligam os cadastros principais, então o banco recusa misturas nelas.
- **Senha com scrypt, sessão em cookie `HttpOnly` com prefixo `__Host-`** e só o hash do token no banco. Sem "manter conectado", a sessão cai com duas horas parada ou ao fechar o navegador.
- **Limite de tentativas por conta e por rede**, registrado antes de conferir a senha, para pedidos simultâneos não furarem. Errar a senha de alguém não trava a pessoa em outra rede, até 30 erros.
- **Senhas comuns, com o próprio nome ou com menos de 10 caracteres são recusadas.**

## Publicar

1. Crie um banco PostgreSQL, por exemplo no Neon.
2. Importe este repositório na Vercel e cadastre a variável `DATABASE_URL` com o endereço do banco. Para uma demonstração pública, cadastre também `DEMO=1`.
3. Publique. O comando `vercel-build` cria as tabelas e, em um banco vazio, os dados fictícios.

Antes de usar com alunos reais, a escola precisa autorizar e definir as regras de LGPD: quem acessa, por quanto tempo guarda e como apaga.
