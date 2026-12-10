import { create } from "zustand"
import type { Cliente, Produto } from "@/types"

export interface ItemCarrinho {
  produto: Produto
  /** Item escrito na OS, sem cadastro: não baixa estoque. */
  avulso?: boolean
  quantidade: number
  /** Desconto do item em R$ (sobre quantidade x preço). */
  desconto: number
}

interface CarrinhoState {
  itens: ItemCarrinho[]
  descontoGeral: number
  cliente: Cliente | null
  /** OS que está sendo cobrada (vem da tela de ordens de serviço). */
  os: { id: string; numero: number } | null
  carregarOS: (os: { id: string; numero: number }, cliente: Cliente | null, itens: ItemCarrinho[]) => void
  /** Item selecionado (alvo do F6 e do F8). */
  selecionadoId: string | null
  adicionar: (produto: Produto, quantidade?: number) => void
  alterarQuantidade: (produtoId: string, quantidade: number) => void
  definirDescontoItem: (produtoId: string, valor: number) => void
  definirDescontoGeral: (valor: number) => void
  remover: (produtoId: string) => void
  selecionar: (produtoId: string | null) => void
  definirCliente: (cliente: Cliente | null) => void
  limpar: () => void
}

const r2 = (n: number) => Math.round(n * 100) / 100

export const totalItem = (i: ItemCarrinho) => r2(i.quantidade * i.produto.preco_venda - i.desconto)

export function calcularTotais(itens: ItemCarrinho[], descontoGeral: number) {
  const bruto = r2(itens.reduce((s, i) => s + i.quantidade * i.produto.preco_venda, 0))
  const descontoItens = r2(itens.reduce((s, i) => s + i.desconto, 0))
  const subtotal = r2(bruto - descontoItens)
  const total = r2(Math.max(0, subtotal - descontoGeral))
  const quantidade = itens.reduce((s, i) => s + i.quantidade, 0)
  return { bruto, descontoItens, subtotal, descontoGeral, total, quantidade }
}

/** Carrinho do PDV (estado local da venda em andamento). */
export const useCarrinho = create<CarrinhoState>()((set) => ({
  itens: [],
  descontoGeral: 0,
  cliente: null,
  os: null,
  selecionadoId: null,

  carregarOS: (os, cliente, itens) => set({ os, cliente, itens, descontoGeral: 0, selecionadoId: itens[0]?.produto.id ?? null }),

  adicionar: (produto, quantidade = 1) =>
    set((s) => {
      const existente = s.itens.find((i) => i.produto.id === produto.id)
      const itens = existente
        ? s.itens.map((i) => (i.produto.id === produto.id ? { ...i, quantidade: i.quantidade + quantidade } : i))
        : [...s.itens, { produto, quantidade, desconto: 0 }]
      return { itens, selecionadoId: produto.id }
    }),

  alterarQuantidade: (produtoId, quantidade) =>
    set((s) => ({
      itens: s.itens.map((i) => {
        if (i.produto.id !== produtoId) return i
        const q = Math.max(1, quantidade)
        // Mantém o desconto dentro do novo total do item.
        return { ...i, quantidade: q, desconto: Math.min(i.desconto, r2(q * i.produto.preco_venda)) }
      }),
    })),

  definirDescontoItem: (produtoId, valor) =>
    set((s) => ({ itens: s.itens.map((i) => (i.produto.id === produtoId ? { ...i, desconto: r2(valor) } : i)) })),

  definirDescontoGeral: (valor) => set({ descontoGeral: r2(valor) }),

  remover: (produtoId) =>
    set((s) => {
      const itens = s.itens.filter((i) => i.produto.id !== produtoId)
      const selecionadoId = s.selecionadoId === produtoId ? (itens[itens.length - 1]?.produto.id ?? null) : s.selecionadoId
      return { itens, selecionadoId, descontoGeral: itens.length ? s.descontoGeral : 0 }
    }),

  selecionar: (produtoId) => set({ selecionadoId: produtoId }),
  definirCliente: (cliente) => set({ cliente }),
  limpar: () => set({ itens: [], descontoGeral: 0, cliente: null, os: null, selecionadoId: null }),
}))
