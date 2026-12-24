import Link from 'next/link'
import { data } from '../../../components/Campo.tsx'
import { Capa } from '../../../components/Capa.tsx'
import { Acao } from '../../../components/Formulario.tsx'
import { emprestimosAbertos, livrosLidos, minhasReservas } from '../../../lib/biblioteca.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Minha estante' }

export default async function Estante() {
  const s = await exigir()
  const [comigo, reservas, lidos] = await Promise.all([emprestimosAbertos(s, s.usuarioId), minhasReservas(s), livrosLidos(s)])
  return (
    <><h1>Minha estante</h1>
      <section className="pilha"><h2>Comigo agora</h2>{comigo.length ? <ul className="lista">{comigo.map((e) => <li key={e.id}><div><Link href={`/painel/livros/${e.livroId}`}>{e.titulo}</Link><br /><small>Devolver até {data(e.devolver_ate)}</small></div>
        {e.atrasado ? <span className="etiqueta ruim">Atrasado</span> : e.renovado ? <span className="etiqueta">Já renovado</span> : <Acao url={`/api/emprestimos/${e.id}`} metodo="PATCH">Renovar</Acao>}</li>)}</ul> : <p className="vazio">Nenhum livro com você. Escolha um no <Link href="/painel">acervo</Link>.</p>}</section>
      {reservas.length > 0 && <section className="pilha"><h2>Reservas</h2><ul className="lista">{reservas.map((r) => <li key={r.livroId}><div><Link href={`/painel/livros/${r.livroId}`}>{r.titulo}</Link></div><span className={`etiqueta ${r.pronto ? 'boa' : ''}`}>{r.pronto ? 'Retire no balcão' : `${r.posicao}º da fila`}</span><Acao url={`/api/livros/${r.livroId}/reserva`} metodo="DELETE">Cancelar</Acao></li>)}</ul></section>}
      <section className="pilha"><h2>Já li</h2>{lidos.length ? <ul className="acervo">{lidos.map((l) => <li key={l.id}><Link href={`/painel/livros/${l.id}`}><Capa titulo={l.titulo} autor={l.autor} /><strong>{l.titulo}</strong></Link></li>)}</ul> : <p className="vazio">Os livros devolvidos aparecem aqui.</p>}</section></>
  )
}
