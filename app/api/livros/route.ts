import { buscarLivros, criarLivro, novoLivro } from '../../../lib/biblioteca.ts'
import { CADASTRO } from '../../../lib/config.ts'
import { rota } from '../../../lib/web.ts'

export const GET = rota([], ({ sessao, req }) => {
  const q = new URL(req.url).searchParams
  return buscarLivros(sessao, q.get('busca') ?? '', q.get('genero') ?? '')
})
export const POST = rota([CADASTRO], async ({ sessao, corpo }) => criarLivro(sessao, await corpo(novoLivro)))
