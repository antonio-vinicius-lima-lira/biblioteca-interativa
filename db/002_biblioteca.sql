insert into planos values ('gratis', 'Grátis', 100), ('escola', 'Escola', null);

create function sem_acento(t text) returns text language sql immutable
as $$ select translate(lower(t), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc') $$;

create table livros (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references escolas on delete cascade,
  titulo text not null,
  autor text not null,
  genero text not null,
  ano int not null check (ano between 1000 and 2100),
  sinopse text not null,
  exemplares int not null check (exemplares between 1 and 500),
  -- Título pesa mais que autor, que pesa mais que sinopse.
  busca tsvector generated always as (
    setweight(to_tsvector('portuguese', sem_acento(titulo)), 'A') ||
    setweight(to_tsvector('portuguese', sem_acento(autor)), 'B') ||
    setweight(to_tsvector('portuguese', sem_acento(genero || ' ' || sinopse)), 'C')) stored,
  unique (escola_id, id),
  unique (escola_id, titulo, autor)
);
create index livros_busca on livros using gin (busca);

create table emprestimos (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null,
  livro_id uuid not null,
  leitor_id uuid not null,
  retirado_em date not null default hoje(),
  devolver_ate date not null,
  renovado boolean not null default false,
  devolvido_em date,
  foreign key (escola_id, livro_id) references livros (escola_id, id),
  foreign key (escola_id, leitor_id) references usuarios (escola_id, id),
  check (devolver_ate >= retirado_em)
);
create unique index emprestimo_aberto on emprestimos (livro_id, leitor_id) where devolvido_em is null;
create index emprestimos_leitor on emprestimos (leitor_id);

create table reservas (
  escola_id uuid not null,
  livro_id uuid not null,
  leitor_id uuid not null,
  criada_em timestamptz not null default clock_timestamp(),
  primary key (livro_id, leitor_id),
  foreign key (escola_id, livro_id) references livros (escola_id, id) on delete cascade,
  foreign key (escola_id, leitor_id) references usuarios (escola_id, id)
);

create table avaliacoes (
  escola_id uuid not null,
  livro_id uuid not null,
  leitor_id uuid not null,
  estrelas int not null check (estrelas between 1 and 5),
  comentario text not null default '',
  criada_em timestamptz not null default now(),
  primary key (livro_id, leitor_id),
  foreign key (escola_id, livro_id) references livros (escola_id, id) on delete cascade,
  foreign key (escola_id, leitor_id) references usuarios (escola_id, id)
);

create table perguntas (
  id uuid primary key default gen_random_uuid(),
  livro_id uuid not null references livros on delete cascade,
  enunciado text not null,
  opcoes jsonb not null check (jsonb_array_length(opcoes) between 2 and 5),
  correta int not null check (correta >= 0 and correta < jsonb_array_length(opcoes)),
  criada_em timestamptz not null default clock_timestamp()
);
create index perguntas_livro on perguntas (livro_id);

create table respostas (
  pergunta_id uuid not null references perguntas on delete cascade,
  leitor_id uuid not null references usuarios,
  escolha int not null,
  acertou boolean not null,
  primary key (pergunta_id, leitor_id)
);
create index respostas_leitor on respostas (leitor_id);
