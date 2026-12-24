import { devolver, renovar } from '../../../../lib/biblioteca.ts'
import { EQUIPE } from '../../../../lib/config.ts'
import { rota } from '../../../../lib/web.ts'

export const PATCH = rota([], ({ sessao, params }) => renovar(sessao, params.id))
export const DELETE = rota(EQUIPE, ({ sessao, params }) => devolver(sessao, params.id))
