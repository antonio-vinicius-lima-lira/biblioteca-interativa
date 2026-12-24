import { emprestar, emprestimosAbertos, novoEmprestimo } from '../../../lib/biblioteca.ts'
import { CADASTRO, EQUIPE } from '../../../lib/config.ts'
import { rota } from '../../../lib/web.ts'

export const GET = rota(EQUIPE, ({ sessao }) => emprestimosAbertos(sessao))
export const POST = rota([CADASTRO], async ({ sessao, corpo }) => emprestar(sessao, await corpo(novoEmprestimo)))
