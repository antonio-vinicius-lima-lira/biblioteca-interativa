import { ranking, REGRAS } from '../../../lib/biblioteca.ts'
import { exigir } from '../../../lib/web.ts'

export const metadata = { title: 'Ranking' }

export default async function Ranking() {
  const s = await exigir()
  const lista = await ranking(s)
  const p = REGRAS.pontos
  return <><h1>Ranking de leitura</h1><p>Livro lido vale {p.leitura} pontos, avaliação vale {p.avaliacao} e cada acerto no quiz vale {p.acerto}.</p>
    {lista.length ? <div className="rolar"><table><thead><tr><th className="n">Lugar</th><th>Leitor</th><th className="n">Lidos</th><th className="n">Avaliações</th><th className="n">Acertos</th><th className="n">Pontos</th></tr></thead>
      <tbody>{lista.map((l, i) => <tr key={l.id} className={l.id === s.usuarioId ? 'eu' : ''}><td className="n">{i + 1}º</td><td>{l.nome}{l.id === s.usuarioId && ' (você)'}</td><td className="n">{l.lidos}</td><td className="n">{l.avaliacoes}</td><td className="n">{l.acertos}</td><td className="n"><strong>{l.pontos}</strong></td></tr>)}</tbody></table></div> : <p className="vazio">Nenhum aluno cadastrado.</p>}</>
}
