import { criarPergunta, listarPerguntas, novaPergunta } from '../../../../../lib/biblioteca.ts'
import { CADASTRO } from '../../../../../lib/config.ts'
import { rota } from '../../../../../lib/web.ts'

export const GET = rota([], ({ sessao, params }) => listarPerguntas(sessao, params.id))
export const POST = rota([CADASTRO, 'professor'], async ({ sessao, params, corpo }) => criarPergunta(sessao, params.id, await corpo(novaPergunta)))
