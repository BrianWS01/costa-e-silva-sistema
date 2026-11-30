# ESCOPO — Sistema Auto Center (MVP)

> Arquivo de referência para o Claude Code. Siga este escopo, construa **por fases** e só avance para a próxima fase quando a atual estiver funcionando.

## 1. Contexto
- Cliente: auto center pequeno, **uma loja**, começando agora.
- Objetivo: MVP **simples, leve e fácil de usar**. Nada de complexidade antes da hora.
- Desenvolvido pela WoodTec Company.

## 2. Stack
- **Front:** React + Vite + TypeScript
- **UI:** Tailwind CSS + shadcn/ui (componentes) + lucide-react (ícones)
- **Rotas:** React Router
- **Formulários e validação:** React Hook Form + Zod
- **Dados do servidor:** TanStack Query (cache, loading, refetch)
- **Estado local (carrinho do PDV, sessão):** Zustand
- **Tabelas:** TanStack Table (via componente DataTable do shadcn)
- **Gráficos:** Recharts
- **PDF (cupom e relatórios):** jsPDF + jspdf-autotable
- **Datas e moeda:** date-fns (locale pt-BR) + `Intl.NumberFormat`
- **Back:** Supabase (Postgres, Auth, Row Level Security, Storage), com tipos gerados via `supabase gen types typescript`
- **Regras gerais:**
  - **Zero dados mock no sistema final.** Tudo lê e grava no Supabase.
  - Interface 100% em português (pt-BR), valores em R$, datas em dd/mm/aaaa.
  - Layout responsivo, mas pensado primeiro para desktop (balcão).
  - Organização por módulo (feature folders). Componentes pequenos e reutilizáveis.
  - Acesso a dados **sempre via camada de serviços** (`services/`), nunca chamando o Supabase direto dos componentes. Isso permite trocar dados de exemplo por Supabase sem mexer nas telas.
  - Variáveis do Supabase em `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
  - TypeScript estrito, sem `any`.

## 3. Estrutura de pastas sugerida
```
/
├── index.html
├── .env.example
├── src/
│   ├── main.tsx
│   ├── App.tsx                  (rotas)
│   ├── config/
│   │   └── empresa.ts           (nome, logo, cores, CNPJ, endereço do cliente)
│   ├── lib/
│   │   ├── supabase.ts
│   │   ├── formatters.ts        (moeda, data, CPF/CNPJ)
│   │   └── pdf.ts               (cupom e relatórios)
│   ├── types/                   (tipos do domínio + database.types.ts gerado)
│   ├── services/                (uma interface por módulo; implementação mock ou Supabase)
│   ├── stores/                  (Zustand: auth, carrinho, caixa)
│   ├── components/
│   │   ├── ui/                  (shadcn)
│   │   └── layout/              (Sidebar, Topbar, ProtectedRoute)
│   └── features/
│       ├── auth/
│       ├── dashboard/
│       ├── pdv/
│       ├── produtos/
│       ├── estoque/
│       ├── clientes/
│       ├── fornecedores/
│       ├── financeiro/
│       ├── relatorios/
│       ├── ponto/
│       ├── usuarios/
│       └── proximas-fases/
└── supabase/
    └── migrations/              (schema + RLS)
```

## 4. Perfis e permissões
| Perfil   | Acesso |
|----------|--------|
| admin    | Tudo, inclusive usuários e configurações |
| gerente  | Tudo, exceto gerenciar usuários admin |
| caixa    | PDV, caixa, consulta de produtos e clientes, próprio ponto |
| fiscal   | Estoque (entradas/saídas), produtos, fornecedores, próprio ponto |
| mecanico | Consulta de produtos, próprio ponto |

- Permissões aplicadas **no front (esconder menus)** e **no banco (RLS)**. O RLS é o que vale.

## 5. Banco de dados (Supabase)

### usuarios
id (uuid, = auth.users.id), nome, email, perfil (admin|gerente|caixa|fiscal|mecanico), pin_ponto, ativo, criado_em

### clientes
id, nome, cpf_cnpj, telefone, email, endereco, observacoes, criado_em

### fornecedores
id, razao_social, nome_fantasia, cnpj, telefone, email, endereco, criado_em

### produtos
id, codigo, codigo_barras, nome, descricao, tipo (produto|servico), categoria, unidade, ncm, preco_custo, preco_venda, estoque_atual, estoque_minimo, ativo, criado_em

### movimentacoes_estoque
id, produto_id, tipo (entrada|saida|ajuste), quantidade, motivo (venda|compra|ajuste|devolucao), referencia_id, fornecedor_id (nullable), usuario_id, criado_em
- Toda alteração de estoque passa por aqui. `estoque_atual` é atualizado por trigger ou função.

### caixas
id, usuario_id, aberto_em, fechado_em, valor_abertura, valor_fechamento_informado, valor_fechamento_calculado, status (aberto|fechado)

### movimentacoes_caixa
id, caixa_id, tipo (sangria|suprimento), valor, motivo, usuario_id, criado_em

### vendas
id, numero, caixa_id, cliente_id (nullable), usuario_id, subtotal, desconto, total, status (finalizada|cancelada), nfce_status (nao_emitida|emitida|erro), nfce_chave, criado_em

### vendas_itens
id, venda_id, produto_id, quantidade, preco_unitario, desconto, total

### vendas_pagamentos
id, venda_id, forma (dinheiro|pix|debito|credito|crediario), valor, parcelas

### contas
id, tipo (pagar|receber), descricao, categoria, valor, vencimento, data_pagamento, status (aberta|paga|atrasada|cancelada), cliente_id, fornecedor_id, venda_id, criado_em
- Venda no crediário gera conta a **receber** automaticamente.
- Entrada de estoque com fornecedor pode gerar conta a **pagar** (opcional no lançamento).

### ponto_registros
id, usuario_id, tipo (entrada|saida_intervalo|volta_intervalo|saida), registrado_em, observacao
- Controle **interno** (não segue Portaria 671 neste MVP).

## 6. Módulos e telas

### 6.1 Login e dashboard
- Login via Supabase Auth (email + senha).
- Dashboard: vendas do dia, total do mês, contas vencendo hoje, produtos abaixo do mínimo.

### 6.2 PDV (prioridade de usabilidade)
- Tela única, sem rolagem.
- Busca por código, código de barras ou nome (campo sempre focado).
- Carrinho com quantidade, desconto por item e desconto geral.
- Múltiplas formas de pagamento na mesma venda + cálculo de troco.
- Cliente opcional (obrigatório no crediário).
- Atalhos: **F2** buscar produto · **F4** finalizar · **F6** desconto · **F8** cancelar item · **ESC** cancelar venda.
- Exige caixa aberto. Abertura, sangria, suprimento e fechamento de caixa.
- Ao finalizar: grava venda, itens, pagamentos, baixa estoque e (se crediário) gera conta a receber.
- Impressão de **cupom não fiscal** (layout 80mm via `window.print`).

### 6.3 Produtos e estoque
- CRUD de produtos e serviços (serviço não controla estoque).
- Entrada manual de mercadoria (com fornecedor, quantidade e custo).
- Ajuste de estoque com motivo obrigatório.
- Histórico de movimentações por produto.
- Lista de produtos abaixo do estoque mínimo.

### 6.4 Clientes e fornecedores
- CRUD simples, com busca.
- Na tela do cliente: histórico de compras e contas em aberto.

### 6.5 Financeiro
- Contas a pagar e a receber: listar, filtrar (período, status, tipo), cadastrar, dar baixa.
- Status `atrasada` calculado pela data de vencimento.
- Visão de fluxo de caixa simples (entradas x saídas no período).

### 6.6 Relatórios
- Vendas por período, por produto, por vendedor e por forma de pagamento.
- Recebimentos no período.
- Balanço simples: receitas x despesas = resultado.
- Produtos mais vendidos.
- Exportar para CSV.

### 6.7 Ponto (controle interno)
- Funcionário registra com login ou PIN.
- Botões: entrada, saída para intervalo, volta do intervalo, saída.
- Admin/gerente veem o espelho mensal por funcionário e total de horas.

### 6.8 Usuários
- Admin cadastra, edita, define perfil e desativa usuários.

## 7. Fases de construção
0. **Protótipo (atual):** todas as telas com dados de exemplo via `services/` mock, para validação com o cliente.
1. **Base:** migrations + RLS, login real, troca dos services mock por Supabase, usuários.
2. **Cadastros:** produtos, clientes, fornecedores.
3. **Estoque:** entradas, ajustes, histórico, alerta de mínimo.
4. **PDV e caixa:** venda completa + cupom não fiscal.
5. **Financeiro:** contas a pagar/receber e integração com vendas.
6. **Relatórios + dashboard.**
7. **Ponto.**

## 8. Fora do MVP (fases futuras)
- **NFC-e:** integração com API emissora (Focus NFe, PlugNotas ou NFE.io). Requer certificado A1 e CSC na SEFAZ. O campo `nfce_status` já existe em `vendas` para facilitar.
- Importação de XML de nota de fornecedor (entrada automática de estoque).
- **Ordem de serviço** (peças + mão de obra + mecânico, convertida em venda).
- Cadastro de veículos por placa e lembrete de revisão via WhatsApp.
- Comissão por mecânico/vendedor.
- Multi-loja e transferência de estoque entre lojas.
- Ponto em conformidade com a Portaria 671.
