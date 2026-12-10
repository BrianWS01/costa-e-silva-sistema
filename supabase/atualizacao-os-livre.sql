-- Atualização: OS com peça e serviço escritos na hora + avaliação do mecânico.
-- Rode uma vez no SQL Editor do Supabase. Não apaga nenhum dado.
begin;

alter table ordens_servico add column if not exists avaliacao text;

alter table ordens_servico_itens alter column produto_id drop not null;
alter table ordens_servico_itens add column if not exists descricao text;
alter table ordens_servico_itens add column if not exists tipo tipo_produto;
alter table ordens_servico_itens drop constraint if exists ordens_servico_itens_tem_item;
alter table ordens_servico_itens add constraint ordens_servico_itens_tem_item check (produto_id is not null or coalesce(trim(descricao), '') <> '');

alter table vendas_itens alter column produto_id drop not null;
alter table vendas_itens add column if not exists descricao text;
alter table vendas_itens add column if not exists tipo tipo_produto;
alter table vendas_itens drop constraint if exists vendas_itens_tem_item;
alter table vendas_itens add constraint vendas_itens_tem_item check (produto_id is not null or coalesce(trim(descricao), '') <> '');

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

notify pgrst, 'reload schema';

commit;
