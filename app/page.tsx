import Link from 'next/link'

const ESTANTE: [string, number, number, string][] = [['Úrsula', 58, 330, '#ef7b45'], ['O Mulato', 74, 390, '#4cb5a5'], ['Primeiros Cantos', 50, 350, '#f2c14e'], ['O Cortiço', 86, 300, '#e9e3f2'], ['Canaã', 54, 370, '#d95d74'], ['Dom Casmurro', 70, 340, '#8fb8ed'], ['Iracema', 46, 300, '#f2c14e'], ['Os Sertões', 96, 400, '#ef7b45'], ['Casa de Pensão', 60, 345, '#4cb5a5']]

export default function Inicio() {
  return (
    <main className="inicio">
      <section><p className="marca">Biblioteca Interativa</p>
        <h1>O próximo livro da sua turma está nesta estante</h1>
        <p>Reserve pelo celular, responda ao quiz, conte o que achou e suba no ranking de leitura da escola.</p>
        <p><Link className="botao" href="/entrar">Entrar na biblioteca</Link></p>
        <p><small>A escola ainda não usa? <Link href="/cadastro">Criar conta da escola</Link>, grátis até 100 títulos.</small></p></section>
      <div className="estante" aria-hidden>{ESTANTE.map(([t, l, a, c]) => <span key={t} style={{ width: l, height: a, background: c }}>{t}</span>)}</div>
      <footer>Projeto de portfólio de Antônio Vinicius Lima Lira. Leitores de exemplo fictícios, obras em domínio público.</footer>
    </main>
  )
}
