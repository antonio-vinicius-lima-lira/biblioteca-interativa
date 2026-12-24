import { cancelarReserva, reservar } from '../../../../../lib/biblioteca.ts'
import { rota } from '../../../../../lib/web.ts'

export const POST = rota([], ({ sessao, params }) => reservar(sessao, params.id))
export const DELETE = rota([], async ({ sessao, params }) => { await cancelarReserva(sessao, params.id) })
