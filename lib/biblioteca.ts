import { z } from 'zod'
import { CADASTRO } from './config.ts'
import { conferirLimite, texto, type Sessao } from './contas.ts'
import { banco, consultar, type Conexao } from './db.ts'
import { ErroHttp, naoEncontrado, proibido } from './erros.ts'

export const REGRAS = { dias: 14, maximo: 3, pontos: { leitura: 10, avaliacao: 5, acerto: 3 } }

export const novoLivro = z.object({ titulo: texto(160), autor: texto(), genero: texto(60), ano: z.coerce.number().int().min(1000).max(2100), sinopse: texto(2000), exemplares: z.coerce.number().int().min(1).max(500) })
export const novaAvaliacao = z.object({ estrelas: z.coerce.number().int().min(1).max(5), comentario: z.string().trim().max(1000).default('') })
export const novaPergunta = z.object({ enunciado: texto(400), opcoes: z.array(texto(200)).min(2).max(5), correta: z.coerce.number().int().min(0) })
  .refine((p) => p.correta < p.opcoes.length, 'Marque uma opção que existe')
export const novoEmprestimo = z.object({ livro: z.uuid(), leitor: z.uuid() })

export interface Livro { id: string; titulo: string; autor: string; genero: string; ano: number; sinopse: string; exemplares: number; disponiveis: number; fila: number; estrelas: number | null; avaliacoes: number }
const LIVRO = `select l.id, l.titulo, l.autor, l.genero, l.ano, l.sinopse, l.exemplares,
    l.exemplares - (select count(*) from emprestimos e where e.livro_id = l.id and e.devolvido_em is null) disponiveis,
    (select count(*) from reservas r where r.livro_id = l.id) fila,
    (select round(avg(estrelas), 1) from avaliacoes a where a.livro_id = l.id) estrelas,
    (select count(*) from avaliacoes a where a.livro_id = l.id) avaliacoes
  from livros l where l.escola_id = $1`

/** Busca com e sem acento. O "like" cobre palavra digitada pela metade. */
export function buscarLivros(s: Sessao, busca = '', genero = '') {
  const q = busca.trim()
  return consultar<Livro>(
    `${LIVRO} and ($2 = '' or l.busca @@ websearch_to_tsquery('portuguese', sem_acento($2)) or sem_acento(l.titulo || ' ' || l.autor) like sem_acento($3))
       and ($4 = '' or l.genero = $4)
     order by case when $2 = '' then 0 else ts_rank(l.busca, websearch_to_tsquery('portuguese', sem_acento($2))) end desc, l.titulo limit 200`,
    [s.escolaId, q, `%${q.replace(/[\\%_]/g, '\\$&')}%`, genero])
}
export const listarGeneros = async (s: Sessao) =>
  (await consultar<{ genero: string }>('select distinct genero from livros where escola_id = $1 order by genero', [s.escolaId])).map((g) => g.genero)

export async function buscarLivro(s: Sessao, id: string) {
  const [l] = await consultar<Livro>(`${LIVRO} and l.id = $2`, [s.escolaId, id])
  if (!l) throw naoEncontrado('Livro')
  return l
}

export async function criarLivro(s: Sessao, d: z.infer<typeof novoLivro>) {
  return (await banco()).tx(async (c) => {
    await conferirLimite(c, s, 'livros')
    const [l] = await c.query<{ id: string }>(
      'insert into livros (escola_id, titulo, autor, genero, ano, sinopse, exemplares) values ($1, $2, $3, $4, $5, $6, $7) returning id',
      [s.escolaId, d.titulo, d.autor, d.genero, d.ano, d.sinopse, d.exemplares])
    return l
  })
}

async function travarLivro(c: Conexao, s: Sessao, livro: string) {
  const [l] = await c.query<{ exemplares: number }>('select exemplares from livros where escola_id = $1 and id = $2 for update', [s.escolaId, livro])
  if (!l) throw naoEncontrado('Livro')
  const [{ n }] = await c.query<{ n: number }>('select count(*) n from emprestimos where livro_id = $1 and devolvido_em is null', [livro])
  return l.exemplares - n
}

/** Só empresta se sobrar exemplar depois de separar um para cada pessoa que reservou antes. */
export async function emprestar(s: Sessao, d: z.infer<typeof novoEmprestimo>) {
  return (await banco()).tx(async (c) => {
    // A trava no leitor impede passar do máximo com dois empréstimos ao mesmo tempo.
    const [leitor] = await c.query('select nome from usuarios where escola_id = $1 and id = $2 and ativo for update', [s.escolaId, d.leitor])
    if (!leitor) throw naoEncontrado('Leitor')
    const livres = await travarLivro(c, s, d.livro)
    const [a] = await c.query<{ n: number; atrasados: number }>(
      'select count(*) n, count(*) filter (where devolver_ate < hoje()) atrasados from emprestimos where leitor_id = $1 and devolvido_em is null', [d.leitor])
    if (a.atrasados) throw new ErroHttp(422, `${leitor.nome} tem livro atrasado para devolver`)
    if (a.n >= REGRAS.maximo) throw new ErroHttp(422, `${leitor.nome} já está com ${REGRAS.maximo} livros`)
    if (livres < 1) throw new ErroHttp(409, 'Todos os exemplares estão emprestados')
    const [{ frente }] = await c.query<{ frente: number }>(
      `select count(*) frente from reservas where livro_id = $1 and leitor_id <> $2
          and criada_em < coalesce((select criada_em from reservas where livro_id = $1 and leitor_id = $2), 'infinity')`, [d.livro, d.leitor])
    if (livres <= frente) throw new ErroHttp(409, 'Os exemplares livres estão separados para quem reservou antes')
    await c.query('delete from reservas where livro_id = $1 and leitor_id = $2', [d.livro, d.leitor])
    const [e] = await c.query<{ id: string }>(
      'insert into emprestimos (escola_id, livro_id, leitor_id, devolver_ate) values ($1, $2, $3, hoje() + $4::int) returning id', [s.escolaId, d.livro, d.leitor, REGRAS.dias])
    return e
  })
}

export async function devolver(s: Sessao, id: string) {
  const [e] = await consultar('update emprestimos set devolvido_em = hoje() where escola_id = $1 and id = $2 and devolvido_em is null returning id', [s.escolaId, id])
  if (!e) throw new ErroHttp(409, 'Este empréstimo já foi encerrado')
}

export async function renovar(s: Sessao, id: string) {
  const [e] = await consultar('select leitor_id, livro_id, renovado, devolver_ate < hoje() atrasado from emprestimos where escola_id = $1 and id = $2 and devolvido_em is null', [s.escolaId, id])
  if (!e) throw naoEncontrado('Empréstimo')
  if (e.leitor_id !== s.usuarioId && s.papel !== CADASTRO) throw proibido()
  if (e.atrasado) throw new ErroHttp(422, 'Livro atrasado não pode ser renovado')
  const [ok] = await consultar(
    `update emprestimos set devolver_ate = hoje() + $2::int, renovado = true where id = $1 and not renovado and devolvido_em is null
        and not exists (select 1 from reservas where livro_id = $3) returning id`, [id, REGRAS.dias, e.livro_id])
  if (!ok) throw new ErroHttp(409, e.renovado ? 'Este livro já foi renovado uma vez' : 'Há gente esperando este livro')
}

export async function reservar(s: Sessao, livro: string) {
  await buscarLivro(s, livro)
  const [com] = await consultar('select 1 from emprestimos where livro_id = $1 and leitor_id = $2 and devolvido_em is null', [livro, s.usuarioId])
  if (com) throw new ErroHttp(409, 'Você já está com este livro')
  await consultar('insert into reservas (escola_id, livro_id, leitor_id) values ($1, $2, $3)', [s.escolaId, livro, s.usuarioId])
}
export const cancelarReserva = (s: Sessao, livro: string) =>
  consultar('delete from reservas where escola_id = $1 and livro_id = $2 and leitor_id = $3', [s.escolaId, livro, s.usuarioId])

export async function avaliar(s: Sessao, livro: string, d: z.infer<typeof novaAvaliacao>) {
  const [leu] = await consultar('select 1 from emprestimos where escola_id = $1 and livro_id = $2 and leitor_id = $3 limit 1', [s.escolaId, livro, s.usuarioId])
  if (!leu) throw new ErroHttp(422, 'Só avalia quem já pegou o livro emprestado')
  await consultar(
    `insert into avaliacoes (escola_id, livro_id, leitor_id, estrelas, comentario) values ($1, $2, $3, $4, $5)
     on conflict (livro_id, leitor_id) do update set estrelas = excluded.estrelas, comentario = excluded.comentario`, [s.escolaId, livro, s.usuarioId, d.estrelas, d.comentario])
}

/** Nome curto: a escola toda vê avaliações e ranking. */
const CURTO = `split_part(u.nome, ' ', 1) || case when position(' ' in u.nome) > 0 then ' ' || left(split_part(u.nome, ' ', 2), 1) || '.' else '' end`

export const listarAvaliacoes = (s: Sessao, livro: string) => consultar<{ leitorId: string | null; leitor: string; meu: boolean; estrelas: number; comentario: string }>(
  `select ${CURTO} leitor, case when a.leitor_id = $3 or $4 then a.leitor_id end "leitorId", a.leitor_id = $3 meu, a.estrelas, a.comentario from avaliacoes a join usuarios u on u.id = a.leitor_id
    where a.escola_id = $1 and a.livro_id = $2 order by a.criada_em desc limit 50`, [s.escolaId, livro, s.usuarioId, s.papel === CADASTRO])

export async function criarPergunta(s: Sessao, livro: string, d: z.infer<typeof novaPergunta>) {
  await buscarLivro(s, livro)
  const [p] = await consultar<{ id: string }>('insert into perguntas (livro_id, enunciado, opcoes, correta) values ($1, $2, $3, $4) returning id',
    [livro, d.enunciado, JSON.stringify(d.opcoes), d.correta])
  return p
}

export interface Pergunta { id: string; enunciado: string; opcoes: string[]; escolha: number | null; correta: number | null }
/** A resposta certa só sai do servidor depois que a pessoa respondeu. */
export async function listarPerguntas(s: Sessao, livro: string) {
  await buscarLivro(s, livro)
  return consultar<Pergunta>(
    `select p.id, p.enunciado, p.opcoes, r.escolha, case when r.escolha is not null then p.correta end correta
       from perguntas p left join respostas r on r.pergunta_id = p.id and r.leitor_id = $2 where p.livro_id = $1 order by p.criada_em`, [livro, s.usuarioId])
}

export async function responder(s: Sessao, pergunta: string, escolha: number) {
  const [p] = await consultar<{ correta: number; n: number }>(
    'select p.correta, jsonb_array_length(p.opcoes) n from perguntas p join livros l on l.id = p.livro_id where l.escola_id = $1 and p.id = $2', [s.escolaId, pergunta])
  if (!p) throw naoEncontrado('Pergunta')
  if (escolha >= p.n) throw new ErroHttp(422, 'Escolha uma das opções')
  const [r] = await consultar('insert into respostas values ($1, $2, $3, $4) on conflict do nothing returning acertou', [pergunta, s.usuarioId, escolha, escolha === p.correta])
  if (!r) throw new ErroHttp(409, 'Você já respondeu esta pergunta')
  return { acertou: r.acertou as boolean, correta: p.correta }
}

export interface Emprestimo { id: string; livroId: string; titulo: string; leitor: string; devolver_ate: string; atrasado: boolean; renovado: boolean; hoje: boolean }
export const emprestimosAbertos = (s: Sessao, leitor?: string) => consultar<Emprestimo>(
  `select e.id, l.id "livroId", l.titulo, u.nome leitor, e.devolver_ate, e.devolver_ate < hoje() atrasado, e.renovado, e.retirado_em = hoje() hoje
     from emprestimos e join livros l on l.id = e.livro_id join usuarios u on u.id = e.leitor_id
    where e.escola_id = $1 and e.devolvido_em is null and ($2::uuid is null or e.leitor_id = $2::uuid) order by e.devolver_ate`, [s.escolaId, leitor ?? null])

export const minhasReservas = (s: Sessao) => consultar<{ livroId: string; titulo: string; posicao: number; pronto: boolean }>(
  `select l.id "livroId", l.titulo, f.posicao,
          f.posicao <= l.exemplares - (select count(*) from emprestimos e where e.livro_id = l.id and e.devolvido_em is null) pronto
     from (select livro_id, leitor_id, row_number() over (partition by livro_id order by criada_em) posicao from reservas where escola_id = $1) f
     join livros l on l.id = f.livro_id where f.leitor_id = $2 order by l.titulo`, [s.escolaId, s.usuarioId])

export const livrosLidos = (s: Sessao) => consultar<{ id: string; titulo: string; autor: string; genero: string }>(
  `select distinct l.id, l.titulo, l.autor, l.genero from emprestimos e join livros l on l.id = e.livro_id
    where e.leitor_id = $1 and e.devolvido_em is not null order by l.titulo`, [s.usuarioId])

// Conta livros diferentes: pegar o mesmo livro várias vezes não rende pontos.
export const ranking = (s: Sessao) => consultar<{ id: string; nome: string; lidos: number; avaliacoes: number; acertos: number; pontos: number }>(
  `select *, lidos * $2::int + avaliacoes * $3::int + acertos * $4::int pontos from (
     select u.id, ${CURTO} nome,
            (select count(distinct livro_id) from emprestimos e where e.leitor_id = u.id and e.devolvido_em is not null) lidos,
            (select count(*) from avaliacoes a where a.leitor_id = u.id) avaliacoes,
            (select count(*) from respostas r where r.leitor_id = u.id and r.acertou) acertos
       from usuarios u where u.escola_id = $1 and u.papel = 'aluno' and u.ativo) x
    order by pontos desc, nome`, [s.escolaId, REGRAS.pontos.leitura, REGRAS.pontos.avaliacao, REGRAS.pontos.acerto])

export const listarLeitores = (s: Sessao) => consultar<{ id: string; nome: string }>('select id, nome from usuarios where escola_id = $1 and ativo order by nome', [s.escolaId])
