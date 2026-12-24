// Leitores inventados e obras em domínio público, com vários autores maranhenses.
import { avaliar, criarLivro, criarPergunta, devolver, emprestar, reservar, responder } from './biblioteca.ts'
import { SENHA_EXEMPLO as senha, type Papel } from './config.ts'
import { abrirSessao, buscarSessao, criarEscola, criarUsuario, type Sessao } from './contas.ts'
import { consultar } from './db.ts'

type Quiz = [pergunta: string, opcoes: string[], correta: number]
const LIVROS: [titulo: string, autor: string, genero: string, ano: number, exemplares: number, sinopse: string, quiz: Quiz[]][] = [
  ['Úrsula', 'Maria Firmina dos Reis', 'Romance', 1859, 2, 'Um amor impossível em que as pessoas escravizadas têm voz e contam a própria história. Marco da literatura maranhense e brasileira.', [['Como a autora assinou a primeira edição?', ['Uma Maranhense', 'Firmina Reis', 'Sem assinatura'], 0]]],
  ['O Mulato', 'Aluísio Azevedo', 'Romance', 1881, 3, 'Raimundo volta da Europa e enfrenta o preconceito da sociedade em que nasceu.', [['Em que cidade se passa a história?', ['Recife', 'São Luís', 'Salvador'], 1], ['O livro é ligado ao início de qual movimento no Brasil?', ['Naturalismo', 'Arcadismo', 'Modernismo'], 0]]],
  ['O Cortiço', 'Aluísio Azevedo', 'Romance', 1890, 3, 'A vida de muita gente em uma habitação coletiva do Rio de Janeiro, e a ambição do dono.', [['Quem é o dono do cortiço?', ['Jerônimo', 'João Romão', 'Miranda'], 1]]],
  ['Casa de Pensão', 'Aluísio Azevedo', 'Romance', 1884, 1, 'Um estudante maranhense chega ao Rio de Janeiro e se perde nas relações de uma pensão.', []],
  ['Primeiros Cantos', 'Gonçalves Dias', 'Poesia', 1846, 2, 'Estreia do poeta de Caxias, com poemas sobre a natureza, a saudade e os povos indígenas.', [['Qual poema famoso está neste livro?', ['Navio Negreiro', 'Canção do Exílio', 'Vou-me embora pra Pasárgada'], 1]]],
  ['Canaã', 'Graça Aranha', 'Romance', 1902, 1, 'Dois imigrantes alemães discutem o futuro do Brasil em uma colônia no Espírito Santo.', []],
  ['Dom Casmurro', 'Machado de Assis', 'Romance', 1899, 2, 'Bentinho relembra o amor por Capitu e a dúvida que carregou a vida toda.', [['Quem conta a história?', ['Capitu', 'Escobar', 'Bento Santiago'], 2]]],
  ['Memórias Póstumas de Brás Cubas', 'Machado de Assis', 'Romance', 1881, 2, 'Um defunto resolve escrever as memórias, sem pressa e sem pudor.', [['A quem o narrador dedica o livro?', ['Ao verme', 'À Virgília', 'Ao leitor'], 0]]],
  ['Triste Fim de Policarpo Quaresma', 'Lima Barreto', 'Romance', 1915, 1, 'Um funcionário público leva o patriotismo ao pé da letra e paga caro.', [['Que língua Policarpo quer tornar oficial?', ['Latim', 'Tupi', 'Francês'], 1]]],
  ['Iracema', 'José de Alencar', 'Romance', 1865, 2, 'O encontro de uma jovem tabajara com um guerreiro português no litoral do Ceará.', []],
  ['Os Sertões', 'Euclides da Cunha', 'História', 1902, 1, 'A terra, o homem e a luta: o relato da guerra de Canudos.', [['Que conflito o livro conta?', ['Guerra de Canudos', 'Balaiada', 'Cabanagem'], 0]]],
  ['A Moreninha', 'Joaquim Manuel de Macedo', 'Romance', 1844, 1, 'Uma aposta entre estudantes, uma ilha e uma promessa de infância.', []],
]

export async function criarExemplo() {
  const como = async (id: string) => (await buscarSessao(await abrirSessao(id)))!
  const gestor = await como((await criarEscola({ escola: 'Escola Técnica Modelo', nome: 'Gustavo Prado', email: 'gestor@exemplo.br', senha })).usuarioId)
  const bib = await como((await criarUsuario(gestor, { nome: 'Otávio Braga', email: 'biblioteca@exemplo.br', senha, papel: 'bibliotecario' }, false)).id)
  const novo = async (nome: string, email: string, papel: Papel) => como((await criarUsuario(bib, { nome, email, senha, papel }, false)).id)
  const alunos: Sessao[] = []
  for (const [i, nome] of ['Beatriz Nunes', 'Caio Ferreira', 'Lara Pinheiro', 'Davi Moura', 'Yasmin Alves'].entries()) alunos.push(await novo(nome, `aluna${i + 1}@exemplo.br`, 'aluno'))

  const id: Record<string, string> = {}; const perguntas: Record<string, [string, number][]> = {}
  for (const [titulo, autor, genero, ano, exemplares, sinopse, quiz] of LIVROS) {
    id[titulo] = (await criarLivro(bib, { titulo, autor, genero, ano, exemplares, sinopse })).id
    perguntas[titulo] = []
    for (const [enunciado, opcoes, correta] of quiz) perguntas[titulo].push([(await criarPergunta(bib, id[titulo], { enunciado, opcoes, correta })).id, correta])
  }
  const ler = async (i: number, titulo: string, estrelas?: number, comentario = '') => {
    const e = await emprestar(bib, { livro: id[titulo], leitor: alunos[i].usuarioId })
    await devolver(bib, e.id)
    if (estrelas) await avaliar(alunos[i], id[titulo], { estrelas, comentario })
    for (const [p, certa] of perguntas[titulo]) await responder(alunos[i], p, certa)
  }
  await ler(0, 'O Mulato', 5, 'Reconheci as ruas do centro. Dá raiva e não dá para parar de ler.')
  await ler(0, 'Dom Casmurro', 4, 'Terminei e fui discutir com a turma inteira.')
  await ler(1, 'Úrsula', 5, 'Devia ser leitura obrigatória no Maranhão.')
  await ler(1, 'O Mulato', 4, 'O final surpreende.')
  await ler(1, 'Os Sertões'); await ler(2, 'O Cortiço', 4, 'Parece que o cortiço é o personagem principal.'); await ler(3, 'Primeiros Cantos')
  await emprestar(bib, { livro: id['Úrsula'], leitor: alunos[0].usuarioId })
  await emprestar(bib, { livro: id['Canaã'], leitor: alunos[2].usuarioId })
  const atraso = await emprestar(bib, { livro: id['A Moreninha'], leitor: alunos[4].usuarioId })
  await consultar('update emprestimos set retirado_em = hoje() - 20, devolver_ate = hoje() - 6 where id = $1', [atraso.id])
  await reservar(alunos[0], id['Canaã']); await reservar(alunos[3], id['Canaã'])
}
