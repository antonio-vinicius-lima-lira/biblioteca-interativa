const papeis = ['gestor', 'bibliotecario', 'professor', 'aluno'] as const
export type Papel = (typeof papeis)[number]
export const NOME_PAPEL: Record<Papel, string> = { gestor: 'Gestor', bibliotecario: 'Bibliotecário', professor: 'Professor', aluno: 'Aluno' }
export const EQUIPE: Papel[] = ['gestor', 'bibliotecario']
export const SENHA_EXEMPLO = 'biblioteca-exemplo'

export const app = {
  nome: 'Biblioteca Interativa',
  descricao: 'Acervo da escola com busca, reserva, empréstimo, avaliações, quiz e ranking de leitura.',
  papeis,
  menu: [
    { href: '/painel', rotulo: 'Acervo' },
    { href: '/painel/minha-estante', rotulo: 'Minha estante' },
    { href: '/painel/ranking', rotulo: 'Ranking' },
    { href: '/painel/balcao', rotulo: 'Balcão', papeis: EQUIPE },
    { href: '/painel/usuarios', rotulo: 'Usuários', papeis: ['gestor'] },
  ] as { href: string; rotulo: string; papeis?: Papel[] }[],
  exemplo: [
    { rotulo: 'Aluna', email: 'aluna1@exemplo.br' },
    { rotulo: 'Bibliotecário', email: 'biblioteca@exemplo.br' },
    { rotulo: 'Gestor', email: 'gestor@exemplo.br' },
  ],
}
