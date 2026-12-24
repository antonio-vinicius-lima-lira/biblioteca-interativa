import { z } from 'zod'
import { responder } from '../../../../lib/biblioteca.ts'
import { rota } from '../../../../lib/web.ts'

const resposta = z.object({ escolha: z.number().int().min(0) })
export const POST = rota([], async ({ sessao, params, corpo }) => responder(sessao, params.id, (await corpo(resposta)).escolha))
