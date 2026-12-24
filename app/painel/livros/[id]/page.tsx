import Link from 'next/link'
import { Apagar } from '../../../../components/Apagar.tsx'
import { Campo, num } from '../../../../components/Campo.tsx'
import { Capa } from '../../../../components/Capa.tsx'
import { Acao, Formulario } from '../../../../components/Formulario.tsx'
import { EditarPerguntas, NovaPergunta } from '../../../../components/NovaPergunta.tsx'
import { Quiz } from '../../../../components/Quiz.tsx'
import { buscarLivro, emprestimosAbertos, listarAvaliacoes, listarPerguntas, livrosLidos, minhasReservas } from '../../../../lib/biblioteca.ts'
import { CADASTRO } from '../../../../lib/config.ts'
import { conteudoDoLivro, perguntasParaEditar } from '../../../../lib/editar.ts'
import { exigir, ou404 } from '../../../../lib/web.ts'

export const metadata = { title: 'Livro' }

export default async function PaginaLivro({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir()
  const { id } = await params
  const l = await ou404(buscarLivro(s, id))
  const cadastra = s.papel === CADASTRO; const pergunta = cadastra || s.papel === 'professor'
  const [avaliacoes, perguntas, meus, reservas, lidos, tem, editaveis] = await Promise.all([listarAvaliacoes(s, id), listarPerguntas(s, id), emprestimosAbertos(s, s.usuarioId), minhasReservas(s), livrosLidos(s), cadastra ? conteudoDoLivro(s, id) : null, pergunta ? perguntasParaEditar(s, id) : []])
  const some = tem ? [[tem.emprestimos, 'empréstimo', 'empréstimos'], [tem.avaliacoes, 'avaliação', 'avaliações'], [tem.perguntas, 'pergunta', 'perguntas'], [tem.reservas, 'reserva', 'reservas']]
    .flatMap(([n, um, varios]) => n ? [`${n} ${n === 1 ? um : varios}`] : []) : []
  const gestor = s.papel === 'gestor'
  const comigo = meus.some((e) => e.livroId === id)
  const reserva = reservas.find((r) => r.livroId === id)
  const minha = avaliacoes.find((a) => a.meu)
  return (
    <><p><Link href="/painel">Acervo</Link></p>
      <section className="livro"><Capa titulo={l.titulo} autor={l.autor} grande />
        <div><h1>{l.titulo}</h1><p>{l.autor}, {l.ano}. {l.genero}</p><p className="sinopse">{l.sinopse}</p>
          <p>{l.disponiveis} de {l.exemplares} {l.exemplares === 1 ? 'exemplar' : 'exemplares'} na estante{l.fila > 0 && `, ${l.fila} na fila de reserva`}{l.estrelas !== null && `. Nota dos leitores: ${num(l.estrelas)} de 5`}</p>
          {comigo ? <p className="etiqueta boa">Está com você</p> : reserva ? <><p><strong>{reserva.pronto ? 'Separado para você. Retire no balcão.' : `Você é o ${reserva.posicao}º da fila.`}</strong></p>{!gestor && <p><Acao url={`/api/livros/${id}/reserva`} metodo="DELETE">Cancelar reserva</Acao></p>}</>
            : !gestor && <p><Acao url={`/api/livros/${id}/reserva`} className="">{l.disponiveis > l.fila ? 'Reservar para retirar' : 'Entrar na fila'}</Acao></p>}</div></section>
      {cadastra && <details className="editar"><summary>Editar ou apagar livro</summary>
        <Formulario url={`/api/livros/${id}`} metodo="PATCH" botao="Salvar">
          <Campo rotulo="Título" name="titulo" defaultValue={l.titulo} /><Campo rotulo="Autor" name="autor" defaultValue={l.autor} /><Campo rotulo="Gênero" name="genero" defaultValue={l.genero} />
          <Campo rotulo="Ano" name="ano" type="number" defaultValue={l.ano} /><Campo rotulo="Exemplares" name="exemplares" type="number" min={Math.max(1, l.exemplares - l.disponiveis)} defaultValue={l.exemplares} />
          <Campo rotulo="Sinopse"><textarea name="sinopse" rows={4} required defaultValue={l.sinopse} /></Campo></Formulario>
        {l.disponiveis < l.exemplares ? <p>Para apagar, registre antes a devolução no <Link href="/painel/balcao">balcão</Link>.</p>
          : <Apagar url={`/api/livros/${id}`} botao="Apagar livro" nome={l.titulo} irPara="/painel" digitar={some.length ? 'APAGAR' : undefined}
            aviso={`Apaga o livro${some.length ? `, com ${new Intl.ListFormat('pt-BR').format(some)}. Os leitores perdem os pontos que ganharam com ele` : ''}. Não dá para desfazer.`} />}</details>}
      <div className={gestor ? 'pilha' : 'colunas'}><div>
        <h2>Quiz do livro</h2>{perguntas.length ? <Quiz perguntas={perguntas} soOlhar={gestor} /> : <p className="vazio">Este livro ainda não tem perguntas.</p>}
        {editaveis.length > 0 && <EditarPerguntas key={editaveis.length} perguntas={editaveis} />}
        <h2>O que os leitores acharam</h2>{avaliacoes.length ? <ul className="pilha">{avaliacoes.map((a, i) => <li key={i} className="opiniao"><span aria-label={`${a.estrelas} de 5 estrelas`} className="estrelas">{'★'.repeat(a.estrelas)}<i>{'★'.repeat(5 - a.estrelas)}</i></span>{a.comentario && <p>{a.comentario}</p>}<small>{a.meu ? 'Você' : a.leitor}</small>{!gestor && a.leitorId && <Apagar url={`/api/livros/${id}/avaliacao`} dados={{ leitor: a.leitorId }} botao="Apagar avaliação" nome={a.leitor} aviso="Apaga a nota, o comentário e os pontos da avaliação." />}</li>)}</ul> : <p className="vazio">Ninguém avaliou ainda.</p>}
      </div>{!gestor && <div>
        <aside><h2>Sua avaliação</h2>{comigo || lidos.some((x) => x.id === id) ? <Formulario url={`/api/livros/${id}/avaliacao`} metodo="PUT" botao={minha ? 'Atualizar' : 'Publicar'} sucesso="Avaliação publicada">
          <Campo rotulo="Estrelas"><select name="estrelas" defaultValue={minha?.estrelas ?? 5}>{[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}</select></Campo>
          <Campo rotulo="O que você achou?"><textarea name="comentario" rows={3} defaultValue={minha?.comentario} /></Campo></Formulario> : <p>Pegue o livro emprestado para poder avaliar.</p>}</aside>
        {s.papel !== 'aluno' && <aside><h2>Nova pergunta</h2><NovaPergunta livro={id} /></aside>}
      </div>}</div></>
  )
}
