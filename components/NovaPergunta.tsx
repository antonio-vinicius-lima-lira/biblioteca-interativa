'use client'
import type { PerguntaEditavel } from '../lib/editar.ts'
import { Apagar } from './Apagar.tsx'
import { Formulario } from './Formulario.tsx'

export function NovaPergunta({ livro }: { livro: string }) {
  return <Formulario url={`/api/livros/${livro}/perguntas`} botao="Adicionar pergunta" sucesso="Pergunta adicionada"><Campos /></Formulario>
}

function Campos({ p }: { p?: PerguntaEditavel }) {
  return <><label className="campo"><span>Pergunta</span><textarea name="enunciado" rows={2} required defaultValue={p?.enunciado} /></label>
    <fieldset><legend>Opções. Marque a certa</legend>{(p?.opcoes ?? ['', '', '']).map((o, i) => <div key={i} className="marcar">
      <input type="radio" name="correta" value={i} defaultChecked={i === (p?.correta ?? 0)} aria-label={`Opção ${i + 1} é a certa`} /><input name="opcoes[]" required defaultValue={o} aria-label={`Opção ${i + 1}`} /></div>)}</fieldset></>
}

export function EditarPerguntas({ perguntas }: { perguntas: PerguntaEditavel[] }) {
  return <details className="editar"><summary>Editar ou apagar perguntas</summary><div className="pilha">{perguntas.map((p) => <article key={p.id}>
    <Formulario url={`/api/perguntas/${p.id}`} metodo="PATCH" botao="Salvar" sucesso="Pergunta salva"><Campos p={p} /></Formulario>
    <Apagar url={`/api/perguntas/${p.id}`} botao="Apagar pergunta" nome={p.enunciado} aviso={`Apaga a pergunta${p.respostas ? `, ${p.respostas === 1 ? 'a resposta dada' : `as ${p.respostas} respostas dadas`} e os pontos dela` : ''}. Não dá para desfazer.`} /></article>)}</div></details>
}
