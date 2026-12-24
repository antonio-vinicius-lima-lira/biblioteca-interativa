const TECIDOS = ['#7a2e3a', '#1f5f5b', '#b4531f', '#2f4a86', '#5b3a73', '#7a6212', '#2e6239', '#8a2f63']

/** Capa desenhada a partir do título: o mesmo livro sempre recebe a mesma cor. */
export function Capa({ titulo, autor, grande = false }: { titulo: string; autor: string; grande?: boolean }) {
  const n = [...titulo].reduce((s, l) => (s * 31 + l.codePointAt(0)!) >>> 0, 7)
  return <span className={`capa f${n % 3} ${grande ? 'grande' : ''}`} style={{ backgroundColor: TECIDOS[n % TECIDOS.length] }} aria-hidden>
    <b>{titulo}</b><i>{autor}</i></span>
}
