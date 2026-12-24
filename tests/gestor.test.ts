import { readdirSync, readFileSync } from 'node:fs'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { CADASTRO } from '../lib/config.ts'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, mudarAcesso, redefinirSenha, temCadastro, type Sessao } from '../lib/contas.ts'
import { usarBancoDeTeste, type Banco } from '../lib/db.ts'
import { migrar } from '../lib/migrar.ts'

let b: Banco, gestor: Sessao, adm: Sessao, prof: Sessao
const senha = 'cajueiro-na-praia'
const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
const conta = (email: string, papel: 'professor' | 'gestor' | typeof CADASTRO = 'professor') => ({ nome: 'Pessoa', email, senha, papel })

beforeAll(async () => { b = await usarBancoDeTeste(); await migrar(b); gestor = await como((await criarEscola({ escola: 'Um', nome: 'Gil', email: 'g@t.br', senha })).usuarioId) })
afterAll(() => b.fechar())

test('o gestor só cria a primeira conta de quem cadastra', async () => {
  await expect(criarUsuario(gestor, conta('p0@t.br'))).rejects.toMatchObject({ status: 403 })
  expect(await temCadastro(gestor)).toBe(false)
  adm = await como((await criarUsuario(gestor, conta('adm@t.br', CADASTRO))).id)
  expect(await temCadastro(gestor)).toBe(true)
  await expect(criarUsuario(gestor, conta('adm2@t.br', CADASTRO))).rejects.toMatchObject({ status: 403 })
  prof = await como((await criarUsuario(adm, conta('p1@t.br'))).id)
})

test('o gestor não mexe em outras contas, mas consegue destrancar quem cadastra', async () => {
  await expect(redefinirSenha(gestor, prof.usuarioId)).rejects.toMatchObject({ status: 403 })
  await expect(mudarAcesso(gestor, prof.usuarioId, false)).rejects.toMatchObject({ status: 403 })
  await expect(redefinirSenha(gestor, adm.usuarioId)).resolves.toHaveProperty('senha')
})

test('quem cadastra ajuda o gestor com a senha, mas não o tira do sistema; professor não mexe em conta', async () => {
  await expect(mudarAcesso(adm, gestor.usuarioId, false)).rejects.toMatchObject({ status: 403 })
  await expect(redefinirSenha(adm, gestor.usuarioId)).resolves.toHaveProperty('senha')
  await expect(redefinirSenha(prof, adm.usuarioId)).rejects.toMatchObject({ status: 403 })
  await expect(criarUsuario(prof, conta('p2@t.br'))).rejects.toMatchObject({ status: 403 })
})

test('só estas rotas aceitam ação do gestor', () => {
  const liberadas = readdirSync('app/api', { recursive: true, encoding: 'utf8' }).map((a) => a.replaceAll('\\', '/'))
    .filter((a) => a.endsWith('route.ts') && readFileSync(`app/api/${a}`, 'utf8').includes('gestorPode'))
  expect(liberadas.sort()).toEqual(['sair/route.ts', 'senha/route.ts', 'usuarios/[id]/route.ts', 'usuarios/[id]/senha/route.ts', 'usuarios/route.ts'])
})
