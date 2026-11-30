# Prompt para o Claude Code — Sistema Auto Center

> Coloque este arquivo e o `ESCOPO.md` na pasta do projeto e cole o texto abaixo no Claude Code.

---

Você vai me ajudar a construir um sistema de gestão para um **auto center pequeno** (uma loja, começando agora). O projeto é da minha empresa, a WoodTec Company.

## Visão final (contexto: guia as decisões, mas NÃO construa o back-end agora)
O sistema completo está descrito no `ESCOPO.md` desta pasta: PDV, estoque, financeiro (contas a pagar e receber), usuários com perfis e permissões, clientes, fornecedores, relatórios, ponto interno e, em fases futuras, NFC-e, ordem de serviço, veículos por placa, multi-loja etc.

**Stack definitiva (já use agora no protótipo):**
- React + Vite + TypeScript (estrito, sem `any`)
- Tailwind CSS + shadcn/ui + lucide-react
- React Router, React Hook Form + Zod, TanStack Query, Zustand, TanStack Table
- Recharts (gráficos), jsPDF + jspdf-autotable (cupom e relatórios), date-fns pt-BR
- Supabase (Postgres, Auth, RLS) no sistema final

Leia o `ESCOPO.md` inteiro antes de começar. O protótipo deve seguir as telas, os campos, os perfis e os fluxos do sistema final, porque **este código vai virar a base do produto**, não é descartável.

## O que fazer AGORA: protótipo navegável (Fase 0)
Vou apresentar ao cliente um protótipo clicável para ele ver e sentir o sistema antes de fechar. Por isso:

- **Sem Supabase por enquanto.** Nada de banco, migrations ou login real nesta fase.
- **Arquitetura pronta para trocar mock por Supabase:**
  - Defina os tipos do domínio em `src/types/` seguindo as tabelas do `ESCOPO.md`.
  - Crie em `src/services/` uma interface por módulo (ex.: `ProdutosService`, `VendasService`) e uma implementação **mock** em memória, com latência simulada curta.
  - Os componentes só usam os services através de hooks com TanStack Query. Nunca acessam dados direto.
  - Depois, trocar para Supabase deve exigir apenas uma nova implementação dos services.
- **Dados de exemplo realistas de auto center** em `src/services/mock/dados.ts`: peças, óleos, filtros, pastilhas, pneus, serviços (alinhamento, balanceamento, troca de óleo), clientes, fornecedores, vendas dos últimos 30 dias, contas a pagar/receber e registros de ponto. Ao recarregar, volta ao estado inicial. O mock vale só nesta fase.
- Interface 100% pt-BR, R$, dd/mm/aaaa. Foco em desktop (balcão), sem quebrar no celular.

### Marca do cliente
Crie `src/config/empresa.ts`:
```ts
export const EMPRESA = {
  nome: "Auto Center Exemplo",
  logo: "/logo.png",          // se não existir, mostrar as iniciais do nome
  corPrimaria: "#1E40AF",
  corSecundaria: "#F59E0B",
  cnpj: "00.000.000/0001-00",
  endereco: "Rua Exemplo, 123 - São Paulo/SP",
  telefone: "(11) 0000-0000",
};
```
As cores devem alimentar as variáveis CSS do tema do shadcn/Tailwind. Nome e logo aparecem no login, na sidebar e no cupom. Quero personalizar o sistema trocando só esse arquivo.

### Telas
1. **Login:** logo e nome. Seletor de perfil (admin, gerente, caixa, fiscal, mecânico) para simular a entrada e mostrar que o menu e as rotas mudam conforme o perfil (`ProtectedRoute` com checagem de permissão, já como ficará no final).
2. **Dashboard:** cards (vendas do dia, mês, contas vencendo hoje, itens abaixo do mínimo) + gráfico de vendas dos últimos 7 dias.
3. **PDV (prioridade máxima, capriche):**
   - Tela única, campo de busca sempre focado (código, código de barras ou nome).
   - Carrinho (Zustand) com quantidade, desconto por item e desconto geral.
   - Pagamento com múltiplas formas (dinheiro, Pix, débito, crédito, crediário) e troco. Crediário exige cliente.
   - Abrir caixa, sangria, suprimento e fechamento com conferência.
   - Atalhos: F2 buscar, F4 finalizar, F6 desconto, F8 remover item, ESC cancelar. Legenda visível na tela.
   - Ao finalizar: baixa o estoque, registra a venda, gera conta a receber se for crediário e **gera o cupom não fiscal em PDF** (80mm, dados da EMPRESA, itens, total, pagamento, "Documento sem valor fiscal"), com opção de imprimir.
4. **Produtos:** DataTable com busca, filtros e paginação; cadastro e edição em dialog com validação Zod; produto x serviço.
5. **Estoque:** entrada de mercadoria (com fornecedor e custo), ajuste com motivo obrigatório, histórico por produto, destaque para itens abaixo do mínimo.
6. **Clientes e fornecedores:** listas e cadastros; no cliente, histórico de compras e contas em aberto.
7. **Financeiro:** abas de pagar e receber, filtros por período e status, dar baixa, status "atrasada" automático e resumo do fluxo de caixa.
8. **Relatórios:** vendas por período, produto, vendedor e forma de pagamento; recebimentos; balanço (receitas x despesas); mais vendidos. Exportar PDF e CSV.
9. **Ponto:** relógio ao vivo e botões de entrada, saída e volta do intervalo e saída; para admin/gerente, espelho mensal por funcionário com total de horas.
10. **Usuários:** lista de funcionários com perfil e status, cadastro e edição.
11. **Próximas fases:** página de apresentação com o que vem depois do MVP (NFC-e, ordem de serviço, veículos por placa, lembrete de revisão no WhatsApp, comissão por mecânico, multi-loja, ponto conforme a Portaria 671).

### Como trabalhar
1. Leia o `ESCOPO.md` e me diga em poucas linhas o que entendeu e o plano.
2. Setup: Vite + React + TS, Tailwind, shadcn/ui, dependências, aliases (`@/`), estrutura de pastas do `ESCOPO.md`, tema com as cores da EMPRESA.
3. Base: tipos, services mock, layout (sidebar + topbar), login por perfil, rotas protegidas, dashboard. Me mostre.
4. PDV completo com cupom em PDF. Me mostre.
5. Demais telas.
6. Revisão final: `npm run build` sem erros, sem erros de TypeScript e sem erros no console, navegação testada em todos os perfis.
7. Me entregue um **roteiro curto de demonstração** (o que clicar e em que ordem) para a reunião com o cliente e um `README.md` explicando como rodar e como trocar a marca.

Prioridade: **visual profissional, rápido e simples de usar**, com código limpo o suficiente para virar o sistema final.
