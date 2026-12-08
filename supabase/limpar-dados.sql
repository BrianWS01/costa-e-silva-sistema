-- Apaga TODO o movimento e os cadastros (produtos, clientes, vendas, OS, caixa,
-- financeiro, ponto) e zera a numeração. Mantém os usuários/logins.
-- Usar antes da inauguração, para começar do zero. NÃO dá para desfazer.
truncate table
  ordens_servico_itens, ordens_servico, veiculos,
  vendas_pagamentos, vendas_itens, vendas,
  movimentacoes_caixa, caixas,
  movimentacoes_estoque, contas, ponto_registros,
  produtos, clientes, fornecedores
restart identity cascade;

alter sequence vendas_numero_seq restart with 1;
alter sequence ordens_numero_seq restart with 1;
