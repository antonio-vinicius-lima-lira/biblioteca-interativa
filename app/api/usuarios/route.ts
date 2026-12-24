import { CONTAS } from '../../../lib/config.ts'
import { criarUsuario, listarUsuarios, novoUsuario } from '../../../lib/contas.ts'
import { rota } from '../../../lib/web.ts'

export const GET = rota(CONTAS, ({ sessao }) => listarUsuarios(sessao))
export const POST = rota(CONTAS, async ({ sessao, corpo }) => criarUsuario(sessao, await corpo(novoUsuario)), { gestorPode: true })
