import { app, NOME_PAPEL } from './config.ts'
import type { Sessao } from './contas.ts'
import { banco } from './db.ts'
import type { Aba, Celula } from './excel.ts'

type Consulta = [nome: string, colunas: string[], sql: string]

// Troca o código guardado no banco pelo nome que aparece na tela.
const caso = (campo: string, nomes: Record<string, string>) => `case ${campo} ${Object.entries(nomes).map(([k, v]) => `when '${k}' then '${v}'`).join(' ')} end`
const PERFIL = caso('papel', NOME_PAPEL)

export const FORA = ['Senhas.']
const LIVRO = 'l.titulo, l.autor'
const LEITOR = 'u.nome leitor, u.email'
const CONSULTAS: Consulta[] = [
  ['Livros', ['Título', 'Autor', 'Gênero', 'Ano', 'Exemplares', 'Sinopse'], 'select titulo, autor, genero, ano, exemplares, sinopse from livros where escola_id = $1 order by lower(titulo), id'],
  ['Empréstimos', ['Título', 'Autor', 'Leitor', 'E-mail', 'Retirado em', 'Devolver até', 'Renovado', 'Devolvido em'], `select ${LIVRO}, ${LEITOR}, e.retirado_em, e.devolver_ate, e.renovado, e.devolvido_em from emprestimos e join livros l on l.id = e.livro_id join usuarios u on u.id = e.leitor_id where e.escola_id = $1 order by e.retirado_em, e.id`],
  ['Reservas', ['Título', 'Autor', 'Leitor', 'E-mail', 'Pedida em'], `select ${LIVRO}, ${LEITOR}, r.criada_em from reservas r join livros l on l.id = r.livro_id join usuarios u on u.id = r.leitor_id where r.escola_id = $1 order by lower(l.titulo), r.criada_em`],
  ['Avaliações', ['Título', 'Autor', 'Leitor', 'E-mail', 'Estrelas', 'Comentário', 'Data'], `select ${LIVRO}, ${LEITOR}, a.estrelas, a.comentario, a.criada_em from avaliacoes a join livros l on l.id = a.livro_id join usuarios u on u.id = a.leitor_id where a.escola_id = $1 order by a.criada_em`],
  ['Perguntas do quiz', ['Título', 'Autor', 'Pergunta', 'Opções', 'Resposta certa'], `select ${LIVRO}, p.enunciado, (select string_agg(o, ' | ' order by n) from jsonb_array_elements_text(p.opcoes) with ordinality x(o, n)) opcoes, p.opcoes ->> p.correta certa from perguntas p join livros l on l.id = p.livro_id where l.escola_id = $1 order by lower(l.titulo), p.criada_em`],
  ['Respostas do quiz', ['Título', 'Pergunta', 'Leitor', 'E-mail', 'Resposta', 'Acertou'], `select l.titulo, p.enunciado, ${LEITOR}, p.opcoes ->> r.escolha resposta, r.acertou from respostas r join perguntas p on p.id = r.pergunta_id join livros l on l.id = p.livro_id join usuarios u on u.id = r.leitor_id where l.escola_id = $1 order by lower(l.titulo), p.criada_em, lower(u.nome)`],
  ['Usuários', ['Nome', 'E-mail', 'Perfil', 'Acesso liberado'], `select nome, email, ${PERFIL} perfil, ativo from usuarios where escola_id = $1 order by lower(nome), id`],
]
export const ABAS = CONSULTAS.map(([nome]) => nome)

/** Tudo o que a escola cadastrou, uma aba por assunto. Senhas nunca saem. */
export async function reunirDados(s: Sessao): Promise<Aba[]> {
  const abas = await (await banco()).tx(async (c) => {
    // As consultas enxergam o mesmo instante: ninguém muda nada no meio do backup.
    await c.query('set transaction isolation level repeatable read, read only')
    const r: Aba[] = []
    for (const [nome, colunas, sql] of CONSULTAS) {
      const linhas = await c.query<Record<string, Celula>>(sql, [s.escolaId])
      r.push({ nome, colunas, linhas: linhas.map((l) => Object.values(l)) })
    }
    return r
  })
  return [{ nome: 'Resumo', colunas: ['Item', 'Valor'], linhas: [['Sistema', app.nome], ['Escola', s.escola], ['Gerado em', new Date()], ['Gerado por', s.nome], ...abas.map((a): Celula[] => [a.nome, a.linhas.length]), ...FORA.map((f): Celula[] => ['Não entra no backup', f])] }, ...abas]
}
