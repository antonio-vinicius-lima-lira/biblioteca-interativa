import { novoLivro } from '../../../../lib/biblioteca.ts'
import { CADASTRO } from '../../../../lib/config.ts'
import { apagarLivro, editarLivro } from '../../../../lib/editar.ts'
import { rota } from '../../../../lib/web.ts'

export const PATCH = rota([CADASTRO], async ({ sessao, params, corpo }) => editarLivro(sessao, params.id, await corpo(novoLivro)))
export const DELETE = rota([CADASTRO], ({ sessao, params }) => apagarLivro(sessao, params.id))
