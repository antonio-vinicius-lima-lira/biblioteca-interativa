'use client'
import { Formulario } from './Formulario.tsx'

export function NovaPergunta({ livro }: { livro: string }) {
  return <Formulario url={`/api/livros/${livro}/perguntas`} botao="Adicionar pergunta" sucesso="Pergunta adicionada">
    <label className="campo"><span>Pergunta</span><textarea name="enunciado" rows={2} required /></label>
    <fieldset><legend>Opções. Marque a certa</legend>{[0, 1, 2].map((i) => <div key={i} className="marcar">
      <input type="radio" name="correta" value={i} defaultChecked={i === 0} aria-label={`Opção ${i + 1} é a certa`} /><input name="opcoes[]" required aria-label={`Opção ${i + 1}`} /></div>)}</fieldset>
  </Formulario>
}
