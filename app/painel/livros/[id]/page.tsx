import Link from 'next/link'
import { Campo, num } from '../../../../components/Campo.tsx'
import { Capa } from '../../../../components/Capa.tsx'
import { Acao, Formulario } from '../../../../components/Formulario.tsx'
import { NovaPergunta } from '../../../../components/NovaPergunta.tsx'
import { Quiz } from '../../../../components/Quiz.tsx'
import { buscarLivro, emprestimosAbertos, listarAvaliacoes, listarPerguntas, livrosLidos, minhasReservas } from '../../../../lib/biblioteca.ts'
import { exigir, ou404 } from '../../../../lib/web.ts'

export const metadata = { title: 'Livro' }

export default async function PaginaLivro({ params }: { params: Promise<{ id: string }> }) {
  const s = await exigir()
  const { id } = await params
  const l = await ou404(buscarLivro(s, id))
  const [avaliacoes, perguntas, meus, reservas, lidos] = await Promise.all([listarAvaliacoes(s, id), listarPerguntas(s, id), emprestimosAbertos(s, s.usuarioId), minhasReservas(s), livrosLidos(s)])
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
      <div className={gestor ? 'pilha' : 'colunas'}><div>
        <h2>Quiz do livro</h2>{perguntas.length ? <Quiz perguntas={perguntas} soOlhar={gestor} /> : <p className="vazio">Este livro ainda não tem perguntas.</p>}
        <h2>O que os leitores acharam</h2>{avaliacoes.length ? <ul className="pilha">{avaliacoes.map((a, i) => <li key={i} className="opiniao"><span aria-label={`${a.estrelas} de 5 estrelas`} className="estrelas">{'★'.repeat(a.estrelas)}<i>{'★'.repeat(5 - a.estrelas)}</i></span>{a.comentario && <p>{a.comentario}</p>}<small>{a.meu ? 'Você' : a.leitor}</small></li>)}</ul> : <p className="vazio">Ninguém avaliou ainda.</p>}
      </div>{!gestor && <div>
        <aside><h2>Sua avaliação</h2>{comigo || lidos.some((x) => x.id === id) ? <Formulario url={`/api/livros/${id}/avaliacao`} metodo="PUT" botao={minha ? 'Atualizar' : 'Publicar'} sucesso="Avaliação publicada">
          <Campo rotulo="Estrelas"><select name="estrelas" defaultValue={minha?.estrelas ?? 5}>{[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}</select></Campo>
          <Campo rotulo="O que você achou?"><textarea name="comentario" rows={3} defaultValue={minha?.comentario} /></Campo></Formulario> : <p>Pegue o livro emprestado para poder avaliar.</p>}</aside>
        {s.papel !== 'aluno' && <aside><h2>Nova pergunta</h2><NovaPergunta livro={id} /></aside>}
      </div>}</div></>
  )
}
