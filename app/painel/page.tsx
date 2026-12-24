import Link from 'next/link'
import { Campo, num } from '../../components/Campo.tsx'
import { Capa } from '../../components/Capa.tsx'
import { Formulario } from '../../components/Formulario.tsx'
import { buscarLivros, listarGeneros } from '../../lib/biblioteca.ts'
import { CADASTRO } from '../../lib/config.ts'
import { temCadastro } from '../../lib/contas.ts'
import { exigir } from '../../lib/web.ts'

export const metadata = { title: 'Acervo' }

export default async function Acervo({ searchParams }: { searchParams: Promise<{ busca?: string; genero?: string }> }) {
  const s = await exigir()
  const q = await searchParams
  const busca = String(q.busca ?? ''); const genero = String(q.genero ?? '')
  const [livros, generos, pronto] = await Promise.all([buscarLivros(s, busca, genero), listarGeneros(s), s.papel === 'gestor' ? temCadastro(s) : true])
  return (
    <><h1>Acervo</h1>
      {!pronto && <aside className="pilha"><h2>Falta criar a conta do bibliotecário</h2><p>É ele quem cadastra livros, leitores e empréstimos.</p><p><Link className="botao" href="/painel/usuarios">Criar conta</Link></p></aside>}
      <form className="busca" role="search"><input type="search" name="busca" defaultValue={busca} placeholder="Título, autor ou assunto" aria-label="Buscar no acervo" />
        <select name="genero" defaultValue={genero} aria-label="Gênero"><option value="">Todos os gêneros</option>{generos.map((g) => <option key={g}>{g}</option>)}</select><button>Buscar</button></form>
      {livros.length ? <ul className="acervo">{livros.map((l) => <li key={l.id}><Link href={`/painel/livros/${l.id}`}><Capa titulo={l.titulo} autor={l.autor} />
        <strong>{l.titulo}</strong><small>{l.autor}</small><small>{l.estrelas !== null && `★ ${num(l.estrelas)} · `}{l.disponiveis > 0 ? `${l.disponiveis} de ${l.exemplares} na estante` : 'Emprestado'}</small></Link></li>)}</ul>
        : <p className="vazio">{busca || genero ? 'Nenhum livro encontrado. Tente uma palavra só ou outro gênero.' : 'O acervo ainda está vazio.'}</p>}
      {s.papel === CADASTRO && <aside><h2>Cadastrar livro</h2><Formulario className="grade" url="/api/livros" botao="Cadastrar livro" sucesso="Livro cadastrado">
        <Campo rotulo="Título" name="titulo" /><Campo rotulo="Autor" name="autor" /><Campo rotulo="Gênero" name="genero" list="generos" /><datalist id="generos">{generos.map((g) => <option key={g} value={g} />)}</datalist>
        <Campo rotulo="Ano" name="ano" type="number" /><Campo rotulo="Exemplares" name="exemplares" type="number" min={1} defaultValue={1} /><Campo rotulo="Sinopse"><textarea name="sinopse" rows={2} required /></Campo></Formulario></aside>}
    </>
  )
}
