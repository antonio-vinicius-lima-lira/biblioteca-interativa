import { afterAll, beforeAll, expect, test } from 'vitest'
import { avaliar, buscarLivro, buscarLivros, criarLivro, criarPergunta, devolver, emprestar, emprestimosAbertos, listarAvaliacoes, listarPerguntas, ranking, reservar, responder } from '../lib/biblioteca.ts'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, listarUsuarios, type Sessao } from '../lib/contas.ts'
import { consultar, usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { apagarAvaliacao, apagarLivro, apagarPergunta, conteudoDoLivro, desfazerEmprestimo, editarLivro, editarPergunta, editarUsuario, perguntasParaEditar } from '../lib/editar.ts'
import { criarExemplo } from '../lib/exemplo.ts'
import { migrar } from '../lib/migrar.ts'

let b: Banco, gestor: Sessao, bib: Sessao, fora: Sessao, n = 0
const senha = 'cajueiro-na-praia'
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const dados = (titulo: string, exemplares = 1) => ({ titulo, autor: 'Autora', genero: 'Romance', ano: 1900, sinopse: 'texto', exemplares })
const livro = async (exemplares = 1) => (await criarLivro(bib, dados(`Livro ${++n}`, exemplares))).id
const leitor = async () => como((await criarUsuario(bib, { nome: `Leitor ${++n}`, email: `l${n}@t.br`, senha, papel: 'aluno' })).id)
const pontos = async (s: Sessao) => (await ranking(bib)).find((r) => r.id === s.usuarioId)!.pontos
beforeAll(async () => {
  b = await usarBancoDeTeste(); await migrar(b)
  const escola = async (e: string) => {
    const g = await como((await criarEscola({ escola: e, nome: 'G', email: `g${e}@t.br`, senha })).usuarioId)
    return [g, await como((await criarUsuario(g, { nome: 'Bib', email: `b${e}@t.br`, senha, papel: 'bibliotecario' })).id)]
  }
  ;[gestor, bib] = await escola('um'); fora = (await escola('dois'))[1]
})
afterAll(() => b.fechar())

test('editar o livro atualiza a busca e respeita os exemplares emprestados', async () => {
  const [l, x, y] = [await livro(3), await leitor(), await leitor()]
  await emprestar(bib, { livro: l, leitor: x.usuarioId }); await emprestar(bib, { livro: l, leitor: y.usuarioId })
  await expect(editarLivro(bib, l, dados('Carcará', 1))).rejects.toMatchObject({ status: 422 })
  await editarLivro(bib, l, dados('Carcará', 2))
  expect((await buscarLivros(bib, 'carcara')).map((z) => [z.id, z.disponiveis])).toEqual([[l, 0]])
})

test('livro emprestado não é apagado; devolvido, sai com o histórico e os pontos', async () => {
  const [l, x, y] = [await livro(), await leitor(), await leitor()]
  const e = await emprestar(bib, { livro: l, leitor: x.usuarioId }); await reservar(y, l); await criarPergunta(bib, l, { enunciado: 'a', opcoes: ['1', '2'], correta: 0 })
  await expect(apagarLivro(bib, l)).rejects.toMatchObject({ status: 409 })
  await devolver(bib, e.id); await avaliar(x, l, { estrelas: 4, comentario: '' })
  expect(await conteudoDoLivro(bib, l)).toEqual({ emprestimos: 1, avaliacoes: 1, perguntas: 1, reservas: 1 })
  expect(await pontos(x)).toBe(15)
  await apagarLivro(bib, l)
  await expect(buscarLivro(bib, l)).rejects.toMatchObject({ status: 404 })
  expect(await pontos(x)).toBe(0)
})

test('desfazer o empréstimo errado não dá pontos, e só vale no mesmo dia', async () => {
  const [l, x] = [await livro(), await leitor()]
  const e = await emprestar(bib, { livro: l, leitor: x.usuarioId })
  await desfazerEmprestimo(bib, e.id)
  expect([await pontos(x), (await buscarLivro(bib, l)).disponiveis, (await emprestimosAbertos(bib, x.usuarioId)).length]).toEqual([0, 1, 0])
  const velho = await emprestar(bib, { livro: l, leitor: x.usuarioId })
  await consultar('update emprestimos set retirado_em = hoje() - 1 where id = $1', [velho.id])
  await expect(desfazerEmprestimo(bib, velho.id)).rejects.toMatchObject({ status: 422 })
})

test('trocar a resposta certa refaz os acertos', async () => {
  const [l, x] = [await livro(), await leitor()]
  const { id } = await criarPergunta(bib, l, { enunciado: 'a', opcoes: ['1', '2'], correta: 0 })
  await responder(x, id, 1); expect(await pontos(x)).toBe(0)
  await editarPergunta(bib, id, { enunciado: 'b', opcoes: ['um', 'dois'], correta: 1 })
  expect(await pontos(x)).toBe(3)
  expect((await listarPerguntas(x, l))[0]).toMatchObject({ enunciado: 'b', escolha: 1, correta: 1 })
  await expect(editarPergunta(bib, id, { enunciado: 'b', opcoes: ['1', '2', '3'], correta: 1 })).rejects.toMatchObject({ status: 422 })
  expect((await perguntasParaEditar(bib, l))[0].respostas).toBe(1)
  await apagarPergunta(bib, id); expect(await pontos(x)).toBe(0)
})

test('avaliação: cada um apaga a sua, e o bibliotecário apaga qualquer uma', async () => {
  const [l, x, y] = [await livro(2), await leitor(), await leitor()]
  for (const p of [x, y]) { await emprestar(bib, { livro: l, leitor: p.usuarioId }); await avaliar(p, l, { estrelas: 1, comentario: 'c' }) }
  expect((await listarAvaliacoes(x, l)).filter((a) => a.leitorId).map((a) => a.leitorId)).toEqual([x.usuarioId]) // o aluno não recebe o código dos outros
  await expect(apagarAvaliacao(x, l, y.usuarioId)).rejects.toMatchObject({ status: 403 })
  await apagarAvaliacao(x, l, x.usuarioId); await apagarAvaliacao(bib, l, y.usuarioId)
  expect(await listarAvaliacoes(bib, l)).toEqual([])
})

test('nome e e-mail são corrigidos, menos os do gestor', async () => {
  const x = await leitor()
  await editarUsuario(bib, x.usuarioId, { nome: 'Certo', email: 'certo@t.br' })
  expect((await listarUsuarios(bib)).find((u) => u.id === x.usuarioId)).toMatchObject({ nome: 'Certo', email: 'certo@t.br' })
  await expect(editarUsuario(bib, x.usuarioId, { nome: 'Certo', email: 'bum@t.br' })).rejects.toMatchObject({ code: '23505' })
  await expect(editarUsuario(bib, gestor.usuarioId, { nome: 'x', email: 'x@t.br' })).rejects.toMatchObject({ status: 403 })
})

test('outra escola não alcança nada', async () => {
  const [l, x] = [await livro(2), await leitor()]
  const e = await emprestar(bib, { livro: l, leitor: x.usuarioId }); await avaliar(x, l, { estrelas: 1, comentario: '' })
  const p = await criarPergunta(bib, l, { enunciado: 'a', opcoes: ['1', '2'], correta: 0 })
  for (const f of [() => editarLivro(fora, l, dados('x')), () => apagarLivro(fora, l), () => conteudoDoLivro(fora, l), () => desfazerEmprestimo(fora, e.id), () => editarPergunta(fora, p.id, { enunciado: 'a', opcoes: ['1', '2'], correta: 0 }),
    () => apagarPergunta(fora, p.id), () => apagarAvaliacao(fora, l, x.usuarioId), () => editarUsuario(fora, x.usuarioId, { nome: 'x', email: 'x@t.br' })]) await expect(f()).rejects.toMatchObject({ status: 404 })
  expect(await perguntasParaEditar(fora, l)).toEqual([])
})

test('na demonstração pública, a escola de exemplo não pode ser desmontada; as outras podem', async () => {
  await criarExemplo()
  const demo = await como((await consultar<{ id: string }>(`select id from usuarios where email = 'biblioteca@exemplo.br'`))[0].id)
  const meu = await livro()
  process.env.DEMO = '1'
  try {
    await expect(apagarLivro(demo, (await buscarLivros(demo, 'Iracema'))[0].id)).rejects.toMatchObject({ status: 403 })
    await apagarLivro(bib, meu)
  } finally { delete process.env.DEMO }
})
