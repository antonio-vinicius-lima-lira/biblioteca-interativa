// Corrigir e apagar o que já foi cadastrado. Criar e consultar ficam em biblioteca.ts.
import { z } from 'zod'
import { novaPergunta, novoLivro } from './biblioteca.ts'
import { CADASTRO } from './config.ts'
import { conferirEscolaAberta, email, texto, type Sessao } from './contas.ts'
import { banco, consultar, type Conexao } from './db.ts'
import { ErroHttp, naoEncontrado, proibido } from './erros.ts'

export const edicaoLeitor = z.object({ nome: texto(), email })

async function travar(c: Conexao, s: Sessao, livro: string) {
  const [l] = await c.query('select 1 from livros where escola_id = $1 and id = $2 for update', [s.escolaId, livro])
  if (!l) throw naoEncontrado('Livro')
  const [{ n }] = await c.query<{ n: number }>('select count(*) n from emprestimos where livro_id = $1 and devolvido_em is null', [livro])
  return n
}

export async function editarLivro(s: Sessao, id: string, d: z.infer<typeof novoLivro>) {
  await conferirEscolaAberta(s)
  return (await banco()).tx(async (c) => {
    const fora = await travar(c, s, id)
    if (d.exemplares < fora) throw new ErroHttp(422, `Há ${fora} ${fora === 1 ? 'exemplar emprestado' : 'exemplares emprestados'}. O total não pode ser menor que isso.`)
    await c.query('update livros set titulo = $2, autor = $3, genero = $4, ano = $5, sinopse = $6, exemplares = $7 where id = $1', [id, d.titulo, d.autor, d.genero, d.ano, d.sinopse, d.exemplares])
  })
}

/** O que some junto, para avisar antes de apagar. */
export async function conteudoDoLivro(s: Sessao, id: string) {
  const [n] = await consultar<{ emprestimos: number; avaliacoes: number; perguntas: number; reservas: number }>(
    `select (select count(*) from emprestimos where livro_id = l.id) emprestimos, (select count(*) from avaliacoes where livro_id = l.id) avaliacoes,
            (select count(*) from perguntas where livro_id = l.id) perguntas, (select count(*) from reservas where livro_id = l.id) reservas
       from livros l where escola_id = $1 and id = $2`, [s.escolaId, id])
  if (!n) throw naoEncontrado('Livro')
  return n
}

export async function apagarLivro(s: Sessao, id: string) {
  await conferirEscolaAberta(s)
  return (await banco()).tx(async (c) => {
    if (await travar(c, s, id)) throw new ErroHttp(409, 'Este livro está emprestado. Registre a devolução antes de apagar.')
    await c.query('delete from emprestimos where livro_id = $1', [id])
    await c.query('delete from livros where id = $1', [id])
  })
}

/** Empréstimo registrado para a pessoa errada. "Devolver" contaria como lido e daria pontos. */
export async function desfazerEmprestimo(s: Sessao, id: string) {
  await conferirEscolaAberta(s)
  const [e] = await consultar<{ aberto: boolean; hoje: boolean }>('select devolvido_em is null aberto, retirado_em = hoje() hoje from emprestimos where escola_id = $1 and id = $2', [s.escolaId, id])
  if (!e) throw naoEncontrado('Empréstimo')
  if (!e.aberto || !e.hoje) throw new ErroHttp(422, 'Só dá para desfazer no mesmo dia. Agora registre a devolução.')
  await consultar('delete from emprestimos where id = $1 and devolvido_em is null', [id])
}

export interface PerguntaEditavel { id: string; enunciado: string; opcoes: string[]; correta: number; respostas: number }
/** Traz a resposta certa, então é só para quem cria perguntas. */
export const perguntasParaEditar = (s: Sessao, livro: string) => consultar<PerguntaEditavel>(
  `select p.id, p.enunciado, p.opcoes, p.correta, (select count(*) from respostas r where r.pergunta_id = p.id) respostas
     from perguntas p join livros l on l.id = p.livro_id where l.escola_id = $1 and l.id = $2 order by p.criada_em`, [s.escolaId, livro])

const DA_ESCOLA = 'exists (select 1 from livros l where l.id = p.livro_id and l.escola_id = $1)'

/** Se a resposta certa mudar, os acertos de quem já respondeu são refeitos. */
export async function editarPergunta(s: Sessao, id: string, d: z.infer<typeof novaPergunta>) {
  await conferirEscolaAberta(s)
  return (await banco()).tx(async (c) => {
    const [p] = await c.query<{ n: number }>(`select jsonb_array_length(p.opcoes) n from perguntas p where ${DA_ESCOLA} and p.id = $2 for update`, [s.escolaId, id])
    if (!p) throw naoEncontrado('Pergunta')
    if (d.opcoes.length !== p.n) throw new ErroHttp(422, `Mantenha as ${p.n} opções`)
    await c.query('update perguntas set enunciado = $2, opcoes = $3, correta = $4 where id = $1', [id, d.enunciado, JSON.stringify(d.opcoes), d.correta])
    await c.query('update respostas set acertou = (escolha = $2) where pergunta_id = $1', [id, d.correta])
  })
}

export async function apagarPergunta(s: Sessao, id: string) {
  await conferirEscolaAberta(s)
  const [p] = await consultar(`delete from perguntas p where ${DA_ESCOLA} and p.id = $2 returning id`, [s.escolaId, id])
  if (!p) throw naoEncontrado('Pergunta')
}

/** Cada um apaga a própria avaliação. O bibliotecário tira comentário ofensivo de qualquer pessoa. */
export async function apagarAvaliacao(s: Sessao, livro: string, leitor: string) {
  if (leitor !== s.usuarioId && s.papel !== CADASTRO) throw proibido()
  await conferirEscolaAberta(s)
  const [a] = await consultar('delete from avaliacoes where escola_id = $1 and livro_id = $2 and leitor_id = $3 returning 1', [s.escolaId, livro, leitor])
  if (!a) throw naoEncontrado('Avaliação')
}

/** Corrige nome e e-mail digitados errado. A senha não muda. */
export async function editarUsuario(s: Sessao, id: string, d: z.infer<typeof edicaoLeitor>) {
  await conferirEscolaAberta(s)
  const [u] = await consultar<{ papel: string }>('select papel from usuarios where escola_id = $1 and id = $2', [s.escolaId, id])
  if (!u) throw naoEncontrado('Usuário')
  if (u.papel === 'gestor') throw new ErroHttp(403, 'A conta do gestor não pode ser alterada')
  await consultar('update usuarios set nome = $2, email = $3 where id = $1', [id, d.nome, d.email])
}
