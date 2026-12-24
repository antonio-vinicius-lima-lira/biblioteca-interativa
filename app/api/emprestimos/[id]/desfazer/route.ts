import { CADASTRO } from '../../../../../lib/config.ts'
import { desfazerEmprestimo } from '../../../../../lib/editar.ts'
import { rota } from '../../../../../lib/web.ts'

export const DELETE = rota([CADASTRO], ({ sessao, params }) => desfazerEmprestimo(sessao, params.id))
