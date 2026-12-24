'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Pergunta } from '../lib/biblioteca.ts'

export function Quiz({ perguntas, soOlhar = false }: { perguntas: Pergunta[]; soOlhar?: boolean }) {
  return <ol className="quiz">{perguntas.map((p) => <Questao key={JSON.stringify([p.id, p.enunciado, p.opcoes, p.correta])} p={p} soOlhar={soOlhar} />)}</ol>
}

function Questao({ p, soOlhar }: { p: Pergunta; soOlhar: boolean }) {
  const router = useRouter()
  const [r, setR] = useState(p.escolha === null ? null : { escolha: p.escolha, correta: p.correta! })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  async function escolher(escolha: number) {
    setEnviando(true); setErro('')
    const res = await fetch(`/api/perguntas/${p.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ escolha }) }).catch(() => null)
    const corpo = await res?.json().catch(() => null)
    setEnviando(false)
    if (!res?.ok) return setErro(corpo?.erro ?? 'Sem conexão. Tente de novo.')
    setR({ escolha, correta: corpo.correta }); router.refresh()
  }
  return <li><p>{p.enunciado}</p>
    <div className="opcoes">{p.opcoes.map((o, i) => <button key={i} type="button" disabled={soOlhar || enviando || r !== null} onClick={() => escolher(i)}
      className={r ? (i === r.correta ? 'certa' : i === r.escolha ? 'errada' : 'outra') : ''}>{o}</button>)}</div>
    <p role="status" className={erro ? 'erro' : r?.escolha === r?.correta ? 'ok' : ''}>{erro || (r ? (r.escolha === r.correta ? 'Acertou! +3 pontos' : `A resposta certa é “${p.opcoes[r.correta]}”.`) : '')}</p></li>
}
