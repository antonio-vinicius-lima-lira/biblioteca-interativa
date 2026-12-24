import { avaliar, novaAvaliacao } from '../../../../../lib/biblioteca.ts'
import { rota } from '../../../../../lib/web.ts'

export const PUT = rota([], async ({ sessao, params, corpo }) => avaliar(sessao, params.id, await corpo(novaAvaliacao)))
