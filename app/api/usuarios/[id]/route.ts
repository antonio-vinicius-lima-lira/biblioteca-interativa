import { z } from 'zod'
import { CADASTRO, CONTAS } from '../../../../lib/config.ts'
import { mudarAcesso } from '../../../../lib/contas.ts'
import { edicaoLeitor, editarUsuario } from '../../../../lib/editar.ts'
import { rota } from '../../../../lib/web.ts'

export const PATCH = rota(CONTAS, async ({ sessao, params, corpo }) =>
  mudarAcesso(sessao, params.id, (await corpo(z.object({ ativo: z.boolean() }))).ativo), { gestorPode: true })
export const PUT = rota([CADASTRO], async ({ sessao, params, corpo }) => editarUsuario(sessao, params.id, await corpo(edicaoLeitor)))
