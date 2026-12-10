-- =====================================================================
-- Costa e Silva Auto Suspensão — esquema do banco (Supabase / Postgres)
-- Rodar uma vez no SQL Editor do projeto, num banco vazio.
-- Espelha src/types/index.ts. Regras de negócio críticas (venda, estoque,
-- caixa) ficam em funções do banco para valer mesmo fora da tela.
-- =====================================================================

-- ---------- Tipos ----------
create type perfil as enum ('admin', 'gerente', 'caixa', 'fiscal', 'mecanico');
create type tipo_produto as enum ('produto', 'servico');
create type tipo_mov_estoque as enum ('entrada', 'saida', 'ajuste');
create type motivo_mov_estoque as enum ('venda', 'compra', 'ajuste', 'devolucao');
create type status_caixa as enum ('aberto', 'fechado');
create type tipo_mov_caixa as enum ('sangria', 'suprimento');
create type status_venda as enum ('finalizada', 'cancelada');
create type nfce_status as enum ('nao_emitida', 'emitida', 'erro');
create type forma_pagamento as enum ('dinheiro', 'pix', 'debito', 'credito', 'crediario');
create type tipo_conta as enum ('pagar', 'receber');
create type status_conta as enum ('aberta', 'paga', 'atrasada', 'cancelada');
create type tipo_ponto as enum ('entrada', 'saida_intervalo', 'volta_intervalo', 'saida');
create type status_os as enum ('orcamento', 'aprovada', 'em_andamento', 'pronta', 'entregue', 'cancelada');

-- ---------- Usuários (perfil ligado ao login do Supabase Auth) ----------
create table usuarios (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text not null unique,
  perfil perfil not null default 'caixa',
  pin_ponto text not null default '0000' check (pin_ponto ~ '^\d{4}$'),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Perfil de quem está logado (usado nas regras de acesso).
create or replace function meu_perfil() returns perfil
language sql stable security definer set search_path = public as $$
  select perfil from usuarios where id = auth.uid() and ativo
$$;

create or replace function tem_perfil(variadic perfis perfil[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(meu_perfil() = any (perfis), false)
$$;

-- Novo login criado no painel do Supabase vira um usuário do sistema.
-- O primeiro usuário cadastrado vira administrador.
create or replace function criar_usuario_do_login() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into usuarios (id, nome, email, perfil)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', split_part(new.email, '@', 1)),
    new.email,
    case when exists (select 1 from usuarios) then 'caixa'::perfil else 'admin'::perfil end
  );
  return new;
end $$;

create trigger ao_criar_login after insert on auth.users
  for each row execute function criar_usuario_do_login();

-- ---------- Cadastros ----------
create table clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf_cnpj text,
  telefone text,
  email text,
  endereco text,
  observacoes text,
  criado_em timestamptz not null default now()
);

create table fornecedores (
  id uuid primary key default gen_random_uuid(),
  razao_social text not null,
  nome_fantasia text,
  cnpj text not null,
  telefone text,
  email text,
  endereco text,
  criado_em timestamptz not null default now()
);

create table produtos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  codigo_barras text unique,
  nome text not null,
  descricao text,
  tipo tipo_produto not null default 'produto',
  categoria text not null default 'Geral',
  unidade text not null default 'UN',
  ncm text,
  preco_custo numeric(12, 2) not null default 0,
  preco_venda numeric(12, 2) not null default 0,
  estoque_atual numeric(12, 3) not null default 0,
  estoque_minimo numeric(12, 3) not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- ---------- Estoque ----------
create table movimentacoes_estoque (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references produtos (id),
  tipo tipo_mov_estoque not null,
  quantidade numeric(12, 3) not null, -- positivo soma, negativo subtrai
  motivo motivo_mov_estoque not null,
  referencia_id uuid,
  fornecedor_id uuid references fornecedores (id),
  usuario_id uuid not null references usuarios (id),
  observacao text,
  criado_em timestamptz not null default now()
);
create index on movimentacoes_estoque (produto_id, criado_em desc);

-- Toda movimentação atualiza o saldo (serviço não tem estoque).
create or replace function aplicar_mov_estoque() returns trigger
language plpgsql as $$
begin
  update produtos set estoque_atual = estoque_atual + new.quantidade
  where id = new.produto_id and tipo = 'produto';
  return new;
end $$;

create trigger ao_movimentar_estoque after insert on movimentacoes_estoque
  for each row execute function aplicar_mov_estoque();

-- ---------- Caixa ----------
create table caixas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios (id),
  aberto_em timestamptz not null default now(),
  fechado_em timestamptz,
  valor_abertura numeric(12, 2) not null default 0,
  valor_fechamento_informado numeric(12, 2),
  valor_fechamento_calculado numeric(12, 2),
  status status_caixa not null default 'aberto'
);
-- Só um caixa aberto por vez.
create unique index um_caixa_aberto on caixas (status) where status = 'aberto';

create table movimentacoes_caixa (
  id uuid primary key default gen_random_uuid(),
  caixa_id uuid not null references caixas (id),
  tipo tipo_mov_caixa not null,
  valor numeric(12, 2) not null check (valor > 0),
  motivo text not null,
  usuario_id uuid not null references usuarios (id),
  criado_em timestamptz not null default now()
);

-- ---------- Vendas ----------
create sequence vendas_numero_seq start 1;

create table vendas (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique default nextval('vendas_numero_seq'),
  caixa_id uuid not null references caixas (id),
  cliente_id uuid references clientes (id),
  usuario_id uuid not null references usuarios (id),
  subtotal numeric(12, 2) not null,
  desconto numeric(12, 2) not null default 0,
  total numeric(12, 2) not null,
  status status_venda not null default 'finalizada',
  nfce_status nfce_status not null default 'nao_emitida',
  nfce_chave text,
  criado_em timestamptz not null default now()
);
create index on vendas (criado_em desc);

create table vendas_itens (
  id uuid primary key default gen_random_uuid(),
  venda_id uuid not null references vendas (id) on delete cascade,
  produto_id uuid references produtos (id),
  descricao text,
  tipo tipo_produto,
  quantidade numeric(12, 3) not null check (quantidade > 0),
  preco_unitario numeric(12, 2) not null,
  desconto numeric(12, 2) not null default 0,
  total numeric(12, 2) not null,
  check (produto_id is not null or coalesce(trim(descricao), '') <> '')
);

create table vendas_pagamentos (
  id uuid primary key default gen_random_uuid(),
  venda_id uuid not null references vendas (id) on delete cascade,
  forma forma_pagamento not null,
  valor numeric(12, 2) not null,
  parcelas integer not null default 1
);

-- ---------- Financeiro ----------
create table contas (
  id uuid primary key default gen_random_uuid(),
  tipo tipo_conta not null,
  descricao text not null,
  categoria text not null,
  valor numeric(12, 2) not null check (valor > 0),
  vencimento timestamptz not null,
  data_pagamento timestamptz,
  status status_conta not null default 'aberta', -- "atrasada" é calculada na leitura
  cliente_id uuid references clientes (id),
  fornecedor_id uuid references fornecedores (id),
  venda_id uuid references vendas (id),
  criado_em timestamptz not null default now()
);
create index on contas (vencimento);

-- ---------- Ponto ----------
create table ponto_registros (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references usuarios (id),
  tipo tipo_ponto not null,
  registrado_em timestamptz not null default now(),
  observacao text
);
create index on ponto_registros (usuario_id, registrado_em);

-- ---------- Oficina: veículos e ordens de serviço ----------
create table veiculos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id),
  placa text not null unique check (placa ~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$'),
  marca text not null,
  modelo text not null,
  ano integer,
  cor text,
  criado_em timestamptz not null default now()
);

create sequence ordens_numero_seq start 1;

create table ordens_servico (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique default nextval('ordens_numero_seq'),
  cliente_id uuid not null references clientes (id),
  veiculo_id uuid not null references veiculos (id),
  mecanico_id uuid references usuarios (id),
  status status_os not null default 'orcamento',
  km integer,
  defeito_relatado text not null,
  avaliacao text,
  observacoes text,
  venda_id uuid references vendas (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index on ordens_servico (veiculo_id);

create table ordens_servico_itens (
  id uuid primary key default gen_random_uuid(),
  os_id uuid not null references ordens_servico (id) on delete cascade,
  produto_id uuid references produtos (id),
  descricao text,
  tipo tipo_produto,
  quantidade numeric(12, 3) not null check (quantidade > 0),
  preco_unitario numeric(12, 2) not null,
  total numeric(12, 2) not null,
  check (produto_id is not null or coalesce(trim(descricao), '') <> '')
);

-- =====================================================================
-- Funções de negócio (chamadas pelo sistema via supabase.rpc)
-- =====================================================================

-- Finaliza a venda numa transação só: itens, pagamentos, baixa de estoque,
-- parcelas do crediário e OS entregue. Devolve o id da venda.
create or replace function finalizar_venda(dados jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_caixa uuid := (dados ->> 'caixa_id')::uuid;
  v_cliente uuid := nullif(dados ->> 'cliente_id', '')::uuid;
  v_usuario uuid := auth.uid();
  v_venda uuid := gen_random_uuid();
  v_numero integer;
  v_subtotal numeric(12, 2);
  v_desconto numeric(12, 2) := coalesce((dados ->> 'desconto_geral')::numeric, 0);
  v_total numeric(12, 2);
  v_pago numeric(12, 2);
  v_dinheiro numeric(12, 2);
  v_troco numeric(12, 2);
  v_abate numeric(12, 2);
  p record;
  n integer;
  v_parcela numeric(12, 2);
begin
  if not tem_perfil('admin', 'gerente', 'caixa') then raise exception 'Sem permissão para vender.'; end if;
  if not exists (select 1 from caixas where id = v_caixa and status = 'aberto') then
    raise exception 'Abra o caixa antes de vender.';
  end if;
  if jsonb_array_length(coalesce(dados -> 'itens', '[]')) = 0 then raise exception 'A venda não tem itens.'; end if;

  select round(sum((i ->> 'quantidade')::numeric * (i ->> 'preco_unitario')::numeric - coalesce((i ->> 'desconto')::numeric, 0)), 2)
    into v_subtotal from jsonb_array_elements(dados -> 'itens') i;
  v_total := v_subtotal - v_desconto;
  select coalesce(sum((x ->> 'valor')::numeric), 0) into v_pago from jsonb_array_elements(dados -> 'pagamentos') x;
  select coalesce(sum((x ->> 'valor')::numeric), 0) into v_dinheiro from jsonb_array_elements(dados -> 'pagamentos') x where x ->> 'forma' = 'dinheiro';
  if v_pago < v_total then raise exception 'Pagamento insuficiente.'; end if;
  v_troco := v_pago - v_total;
  if v_troco > v_dinheiro + 0.001 then raise exception 'Troco só pode sair de pagamento em dinheiro.'; end if;
  if v_cliente is null and exists (select 1 from jsonb_array_elements(dados -> 'pagamentos') x where x ->> 'forma' = 'crediario') then
    raise exception 'Crediário exige um cliente.';
  end if;

  insert into vendas (id, caixa_id, cliente_id, usuario_id, subtotal, desconto, total)
  values (v_venda, v_caixa, v_cliente, v_usuario, v_subtotal, v_desconto, v_total)
  returning numero into v_numero;

  insert into vendas_itens (venda_id, produto_id, descricao, tipo, quantidade, preco_unitario, desconto, total)
  select v_venda, nullif(i ->> 'produto_id', '')::uuid, nullif(trim(i ->> 'descricao'), ''), nullif(i ->> 'tipo', '')::tipo_produto, (i ->> 'quantidade')::numeric, (i ->> 'preco_unitario')::numeric,
         coalesce((i ->> 'desconto')::numeric, 0),
         round((i ->> 'quantidade')::numeric * (i ->> 'preco_unitario')::numeric - coalesce((i ->> 'desconto')::numeric, 0), 2)
  from jsonb_array_elements(dados -> 'itens') i;

  -- Troco sai do dinheiro: o registro guarda o que ficou no caixa.
  for p in select x ->> 'forma' as forma, (x ->> 'valor')::numeric as valor, coalesce((x ->> 'parcelas')::int, 1) as parcelas
           from jsonb_array_elements(dados -> 'pagamentos') x loop
    if p.forma = 'dinheiro' and v_troco > 0 then
      v_abate := least(p.valor, v_troco);
      p.valor := p.valor - v_abate;
      v_troco := v_troco - v_abate;
    end if;
    if p.valor > 0 then
      insert into vendas_pagamentos (venda_id, forma, valor, parcelas) values (v_venda, p.forma::forma_pagamento, p.valor, p.parcelas);
      if p.forma = 'crediario' then
        v_parcela := round(p.valor / greatest(p.parcelas, 1), 2);
        for n in 1 .. greatest(p.parcelas, 1) loop
          insert into contas (tipo, descricao, categoria, valor, vencimento, cliente_id, venda_id)
          values ('receber', format('Venda nº %s - crediário %s/%s', v_numero, n, greatest(p.parcelas, 1)), 'Vendas',
                  case when n = greatest(p.parcelas, 1) then p.valor - v_parcela * (greatest(p.parcelas, 1) - 1) else v_parcela end,
                  date_trunc('day', now()) + make_interval(months => n), v_cliente, v_venda);
        end loop;
      end if;
    end if;
  end loop;

  insert into movimentacoes_estoque (produto_id, tipo, quantidade, motivo, referencia_id, usuario_id)
  select produto_id, 'saida', -quantidade, 'venda', v_venda, v_usuario from vendas_itens where venda_id = v_venda and produto_id is not null;

  if nullif(dados ->> 'os_id', '') is not null then
    update ordens_servico set status = 'entregue', venda_id = v_venda, atualizado_em = now()
    where id = (dados ->> 'os_id')::uuid;
  end if;

  return v_venda;
end $$;

-- Entrada de mercadoria: estoque, custo do produto e conta a pagar opcional.
create or replace function registrar_entrada(dados jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_produto produtos;
  v_qtd numeric := (dados ->> 'quantidade')::numeric;
  v_custo numeric := (dados ->> 'preco_custo')::numeric;
  v_fornecedor uuid := nullif(dados ->> 'fornecedor_id', '')::uuid;
begin
  if not tem_perfil('admin', 'gerente', 'fiscal') then raise exception 'Sem permissão para movimentar estoque.'; end if;
  if v_qtd is null or v_qtd <= 0 then raise exception 'Quantidade inválida.'; end if;
  select * into v_produto from produtos where id = (dados ->> 'produto_id')::uuid;
  if v_produto.id is null then raise exception 'Produto não encontrado.'; end if;

  insert into movimentacoes_estoque (produto_id, tipo, quantidade, motivo, fornecedor_id, usuario_id, observacao)
  values (v_produto.id, 'entrada', v_qtd, 'compra', v_fornecedor, auth.uid(), nullif(dados ->> 'observacao', ''));
  update produtos set preco_custo = v_custo where id = v_produto.id;

  if dados -> 'gerar_conta_pagar' is not null and jsonb_typeof(dados -> 'gerar_conta_pagar') = 'object' then
    insert into contas (tipo, descricao, categoria, valor, vencimento, fornecedor_id)
    values ('pagar', format('Compra: %s %s %s', v_qtd, v_produto.unidade, v_produto.nome), 'Fornecedores',
            round(v_qtd * v_custo, 2), (dados -> 'gerar_conta_pagar' ->> 'vencimento')::timestamptz, v_fornecedor);
  end if;
end $$;

-- Ajuste de inventário: grava a diferença para chegar ao saldo contado.
create or replace function registrar_ajuste(produto uuid, novo_saldo numeric, motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare v_atual numeric;
begin
  if not tem_perfil('admin', 'gerente', 'fiscal') then raise exception 'Sem permissão para movimentar estoque.'; end if;
  if coalesce(trim(motivo), '') = '' then raise exception 'Informe o motivo do ajuste.'; end if;
  select estoque_atual into v_atual from produtos where id = produto;
  if novo_saldo = v_atual then raise exception 'O saldo informado é igual ao atual.'; end if;
  insert into movimentacoes_estoque (produto_id, tipo, quantidade, motivo, usuario_id, observacao)
  values (produto, 'ajuste', novo_saldo - v_atual, 'ajuste', auth.uid(), motivo);
end $$;

-- Fecha o caixa calculando o dinheiro esperado na gaveta.
create or replace function fechar_caixa(caixa uuid, valor_informado numeric) returns void
language plpgsql security definer set search_path = public as $$
declare v_calc numeric;
begin
  if not tem_perfil('admin', 'gerente', 'caixa') then raise exception 'Sem permissão.'; end if;
  select c.valor_abertura
       + coalesce((select sum(p.valor) from vendas_pagamentos p join vendas v on v.id = p.venda_id
                   where v.caixa_id = c.id and v.status = 'finalizada' and p.forma = 'dinheiro'), 0)
       + coalesce((select sum(valor) from movimentacoes_caixa where caixa_id = c.id and tipo = 'suprimento'), 0)
       - coalesce((select sum(valor) from movimentacoes_caixa where caixa_id = c.id and tipo = 'sangria'), 0)
    into v_calc from caixas c where c.id = caixa and c.status = 'aberto';
  if v_calc is null then raise exception 'Caixa não está aberto.'; end if;
  update caixas set status = 'fechado', fechado_em = now(), valor_fechamento_informado = valor_informado,
                    valor_fechamento_calculado = v_calc
  where id = caixa;
end $$;

-- =====================================================================
-- Regras de acesso (RLS): o banco confere o perfil em toda leitura/escrita
-- =====================================================================
alter table usuarios enable row level security;
alter table clientes enable row level security;
alter table fornecedores enable row level security;
alter table produtos enable row level security;
alter table movimentacoes_estoque enable row level security;
alter table caixas enable row level security;
alter table movimentacoes_caixa enable row level security;
alter table vendas enable row level security;
alter table vendas_itens enable row level security;
alter table vendas_pagamentos enable row level security;
alter table contas enable row level security;
alter table ponto_registros enable row level security;
alter table veiculos enable row level security;
alter table ordens_servico enable row level security;
alter table ordens_servico_itens enable row level security;

-- Leitura: qualquer funcionário ativo logado.
do $$
declare t text;
begin
  foreach t in array array['usuarios','clientes','fornecedores','produtos','movimentacoes_estoque','caixas',
    'movimentacoes_caixa','vendas','vendas_itens','vendas_pagamentos','veiculos','ordens_servico','ordens_servico_itens']
  loop
    execute format('create policy "ler" on %I for select to authenticated using (meu_perfil() is not null)', t);
  end loop;
end $$;

-- Usuários: admin gerencia todos; gerente gerencia quem não é admin.
create policy "gerenciar" on usuarios for update to authenticated
  using (tem_perfil('admin') or (tem_perfil('gerente') and perfil <> 'admin'))
  with check (tem_perfil('admin') or (tem_perfil('gerente') and perfil <> 'admin'));

create policy "editar" on clientes for all to authenticated using (tem_perfil('admin', 'gerente', 'caixa')) with check (tem_perfil('admin', 'gerente', 'caixa'));
create policy "editar" on fornecedores for all to authenticated using (tem_perfil('admin', 'gerente', 'fiscal')) with check (tem_perfil('admin', 'gerente', 'fiscal'));
create policy "editar" on produtos for all to authenticated using (tem_perfil('admin', 'gerente', 'fiscal')) with check (tem_perfil('admin', 'gerente', 'fiscal'));

create policy "abrir" on caixas for insert to authenticated with check (tem_perfil('admin', 'gerente', 'caixa') and usuario_id = auth.uid());
create policy "movimentar" on movimentacoes_caixa for insert to authenticated with check (tem_perfil('admin', 'gerente', 'caixa') and usuario_id = auth.uid());

-- Financeiro: só admin e gerente.
create policy "financeiro" on contas for all to authenticated using (tem_perfil('admin', 'gerente')) with check (tem_perfil('admin', 'gerente'));

-- Ponto: cada um vê e marca o próprio; admin e gerente veem todos.
create policy "ler" on ponto_registros for select to authenticated using (usuario_id = auth.uid() or tem_perfil('admin', 'gerente'));
create policy "marcar" on ponto_registros for insert to authenticated with check (usuario_id = auth.uid() and meu_perfil() is not null);

-- Oficina: admin, gerente, caixa e mecânico. O mecânico pode cadastrar cliente novo pela OS.
create policy "cadastrar na OS" on clientes for insert to authenticated with check (tem_perfil('mecanico'));
create policy "editar" on veiculos for all to authenticated using (tem_perfil('admin', 'gerente', 'caixa', 'mecanico')) with check (tem_perfil('admin', 'gerente', 'caixa', 'mecanico'));
create policy "editar" on ordens_servico for all to authenticated using (tem_perfil('admin', 'gerente', 'caixa', 'mecanico')) with check (tem_perfil('admin', 'gerente', 'caixa', 'mecanico'));
create policy "editar" on ordens_servico_itens for all to authenticated using (tem_perfil('admin', 'gerente', 'caixa', 'mecanico')) with check (tem_perfil('admin', 'gerente', 'caixa', 'mecanico'));

-- Preço de custo: só o administrador lê (os demais leem pela visão sem custo).
-- A tela já esconde; esta visão é para a Fase 2, se precisar travar no banco.
create view produtos_publicos with (security_invoker = true) as
  select id, codigo, codigo_barras, nome, descricao, tipo, categoria, unidade, ncm,
         preco_venda, estoque_atual, estoque_minimo, ativo, criado_em
  from produtos;
