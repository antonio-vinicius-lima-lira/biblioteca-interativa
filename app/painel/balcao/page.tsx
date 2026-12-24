import { Apagar } from '../../../components/Apagar.tsx'
import { Campo, data } from '../../../components/Campo.tsx'
import { Acao, Formulario } from '../../../components/Formulario.tsx'
import { buscarLivros, emprestimosAbertos, listarLeitores, REGRAS } from '../../../lib/biblioteca.ts'
import { CADASTRO, EQUIPE } from '../../../lib/config.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Balcão' }

export default async function Balcao() {
  const s = await exigir(...EQUIPE)
  const [abertos, livros, leitores] = await Promise.all([emprestimosAbertos(s), buscarLivros(s), listarLeitores(s)])
  const cadastra = s.papel === CADASTRO
  const naEstante = livros.filter((l) => l.disponiveis > 0)
  return (
    <><h1>Balcão</h1><div className={cadastra ? 'colunas' : 'pilha'}><section><h2>Livros emprestados</h2>
      {abertos.length ? <div className="rolar"><table><thead><tr><th>Livro</th><th>Leitor</th><th>Devolver até</th>{cadastra && <th>Baixa</th>}</tr></thead>
        <tbody>{abertos.map((e) => <tr key={e.id}><td>{e.titulo}</td><td>{e.leitor}</td><td>{data(e.devolver_ate)} {e.atrasado && <span className="etiqueta ruim">Atrasado</span>}</td>{cadastra && <td><Acao url={`/api/emprestimos/${e.id}`} metodo="DELETE">Devolver</Acao> {e.hoje && <Apagar url={`/api/emprestimos/${e.id}/desfazer`} botao="Desfazer" nome={e.titulo} aviso="Cancela este empréstimo, como se não tivesse acontecido." />}</td>}</tr>)}</tbody></table></div> : <p className="vazio">Todos os livros estão na estante.</p>}</section>
      {cadastra && <aside><h2>Emprestar</h2><Formulario url="/api/emprestimos" botao="Emprestar" sucesso="Empréstimo registrado">
        <Campo rotulo="Leitor"><select name="leitor">{leitores.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select></Campo>
        <Campo rotulo="Livro na estante"><select name="livro">{naEstante.map((l) => <option key={l.id} value={l.id}>{l.titulo}</option>)}</select></Campo>
        <small>Prazo de {REGRAS.dias} dias, até {REGRAS.maximo} livros por pessoa.</small></Formulario></aside>}</div></>
  )
}
