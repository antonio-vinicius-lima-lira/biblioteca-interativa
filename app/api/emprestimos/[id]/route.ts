import { devolver, renovar } from '../../../../lib/biblioteca.ts'
import { CADASTRO } from '../../../../lib/config.ts'
import { rota } from '../../../../lib/web.ts'

export const PATCH = rota([], ({ sessao, params }) => renovar(sessao, params.id))
export const DELETE = rota([CADASTRO], ({ sessao, params }) => devolver(sessao, params.id))
