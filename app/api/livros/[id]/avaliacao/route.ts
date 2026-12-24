import { z } from 'zod'
import { avaliar, novaAvaliacao } from '../../../../../lib/biblioteca.ts'
import { apagarAvaliacao } from '../../../../../lib/editar.ts'
import { rota } from '../../../../../lib/web.ts'

export const PUT = rota([], async ({ sessao, params, corpo }) => avaliar(sessao, params.id, await corpo(novaAvaliacao)))
export const DELETE = rota([], async ({ sessao, params, corpo }) => apagarAvaliacao(sessao, params.id, (await corpo(z.object({ leitor: z.uuid() }))).leitor))
