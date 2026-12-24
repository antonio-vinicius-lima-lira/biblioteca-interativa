import { afterAll, beforeAll, expect, test } from 'vitest'
import { avaliar, buscarLivro, buscarLivros, criarLivro, criarPergunta, devolver, emprestar, listarPerguntas, minhasReservas, ranking, renovar, reservar, responder } from '../lib/biblioteca.ts'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, type Sessao } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { migrar } from '../lib/migrar.ts'

let b: Banco, bib: Sessao, outra: Sessao, n = 0
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const livro = async (exemplares = 1, titulo = `Livro ${++n}`, autor = 'Autor') => (await criarLivro(bib, { titulo, autor, genero: 'Romance', ano: 1900, sinopse: 'texto', exemplares })).id
const leitor = async (nome = `Leitor ${++n}`) => como((await criarUsuario(bib, { nome, email: `u${++n}@t.br`, senha: 'senha-forte', papel: 'aluno' })).id)
const pegar = (l: string, s: Sessao) => emprestar(bib, { livro: l, leitor: s.usuarioId })
beforeAll(async () => {
  b = await usarBancoDeTeste(); await migrar(b)
  const nova = async (email: string) => como((await criarEscola({ escola: 'E', nome: 'G', email, senha: 'senha-forte' })).usuarioId)
  bib = await como((await criarUsuario(await nova('a@t.br'), { nome: 'Bib', email: 'bib@t.br', senha: 'senha-forte', papel: 'bibliotecario' })).id); outra = await nova('b@t.br')
})
afterAll(() => b.fechar())

test('busca ignora acento, aceita palavra pela metade e respeita a escola', async () => {
  await livro(1, 'Memórias Póstumas', 'Machado de Assis')
  for (const q of ['memorias', 'póst', 'MACHADO']) expect((await buscarLivros(bib, q)).map((l) => l.titulo)).toEqual(['Memórias Póstumas'])
  expect(await buscarLivros(outra, 'memorias')).toEqual([])
})

test('dois empréstimos ao mesmo tempo não levam o mesmo exemplar', async () => {
  const [l, x, y] = [await livro(), await leitor(), await leitor()]
  const r = await Promise.allSettled([pegar(l, x), pegar(l, y)])
  expect(r.filter((z) => z.status === 'fulfilled')).toHaveLength(1)
  expect((await buscarLivro(bib, l)).disponiveis).toBe(0)
})

test('a fila de reserva é respeitada', async () => {
  const [l, x, y, z] = [await livro(), await leitor(), await leitor(), await leitor()]
  const e = await pegar(l, x)
  await reservar(y, l); await reservar(z, l)
  await expect(renovar(x, e.id)).rejects.toMatchObject({ status: 409 })
  await devolver(bib, e.id)
  await expect(pegar(l, z)).rejects.toMatchObject({ status: 409 })
  expect(await minhasReservas(y)).toMatchObject([{ posicao: 1, pronto: true }])
  await pegar(l, y)
  expect(await minhasReservas(z)).toMatchObject([{ posicao: 1, pronto: false }])
})

test('limite de 3 livros e bloqueio por atraso', async () => {
  const x = await leitor()
  const ids = []
  for (let i = 0; i < 3; i++) ids.push((await pegar(await livro(), x)).id)
  await expect(pegar(await livro(), x)).rejects.toMatchObject({ status: 422 })
  await devolver(bib, ids[0])
  await consultar('update emprestimos set retirado_em = hoje() - 20, devolver_ate = hoje() - 1 where id = $1', [ids[1]])
  await expect(pegar(await livro(), x)).rejects.toThrow('atrasado')
  await expect(renovar(x, ids[1])).rejects.toMatchObject({ status: 422 })
})

test('renova só uma vez e só o próprio livro', async () => {
  const [x, y] = [await leitor(), await leitor()]
  const e = await pegar(await livro(), x)
  await expect(renovar(y, e.id)).rejects.toMatchObject({ status: 403 })
  await renovar(x, e.id)
  await expect(renovar(x, e.id)).rejects.toMatchObject({ status: 409 })
})

test('o quiz só revela a resposta depois de responder, uma vez', async () => {
  const [l, x] = [await livro(), await leitor()]
  const p = await criarPergunta(bib, l, { enunciado: '?', opcoes: ['a', 'b'], correta: 1 })
  expect((await listarPerguntas(x, l))[0]).toMatchObject({ opcoes: ['a', 'b'], correta: null })
  expect(await responder(x, p.id, 0)).toEqual({ acertou: false, correta: 1 })
  await expect(responder(x, p.id, 1)).rejects.toMatchObject({ status: 409 })
  await expect(responder(outra, p.id, 1)).rejects.toMatchObject({ status: 404 })
})

test('só avalia quem pegou, e reler não dá ponto em dobro', async () => {
  const [l, x] = [await livro(), await leitor('Zeca Pontes')]
  await expect(avaliar(x, l, { estrelas: 5, comentario: '' })).rejects.toMatchObject({ status: 422 })
  for (let i = 0; i < 2; i++) await devolver(bib, (await pegar(l, x)).id)
  await avaliar(x, l, { estrelas: 5, comentario: '' }); await avaliar(x, l, { estrelas: 4, comentario: '' })
  expect((await ranking(bib)).find((r) => r.nome === 'Zeca P.')).toMatchObject({ lidos: 1, avaliacoes: 1, pontos: 15 })
})
