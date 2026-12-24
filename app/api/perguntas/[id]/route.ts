import { z } from 'zod'
import { novaPergunta, responder } from '../../../../lib/biblioteca.ts'
import { CADASTRO } from '../../../../lib/config.ts'
import { apagarPergunta, editarPergunta } from '../../../../lib/editar.ts'
import { rota } from '../../../../lib/web.ts'

const resposta = z.object({ escolha: z.number().int().min(0) })
export const POST = rota([], async ({ sessao, params, corpo }) => responder(sessao, params.id, (await corpo(resposta)).escolha))
export const PATCH = rota([CADASTRO, 'professor'], async ({ sessao, params, corpo }) => editarPergunta(sessao, params.id, await corpo(novaPergunta)))
export const DELETE = rota([CADASTRO, 'professor'], ({ sessao, params }) => apagarPergunta(sessao, params.id))
