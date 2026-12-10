/**
 * Agregações dos relatórios, calculadas a partir de vendas e contas.
 * Na Fase 1 podem virar views/RPCs no Supabase sem mudar as telas.
 */
import { format } from "date-fns"
import type { ContaDetalhada, FormaPagamento, VendaDetalhada } from "@/types"
import { ROTULO_FORMA } from "@/lib/formatters"

const r2 = (n: number) => Math.round(n * 100) / 100

export interface LinhaDia { dia: string; data: string; vendas: number; itens: number; descontos: number; total: number; ticket: number }
export function vendasPorDia(vendas: VendaDetalhada[]): LinhaDia[] {
  const mapa = new Map<string, LinhaDia>()
  for (const v of vendas) {
    const k = format(new Date(v.criado_em), "yyyy-MM-dd")
    const l = mapa.get(k) ?? { dia: format(new Date(v.criado_em), "dd/MM/yyyy"), data: k, vendas: 0, itens: 0, descontos: 0, total: 0, ticket: 0 }
    l.vendas += 1
    l.itens += v.itens.reduce((s, i) => s + i.quantidade, 0)
    l.descontos += v.desconto + v.itens.reduce((s, i) => s + i.desconto, 0)
    l.total += v.total
    mapa.set(k, l)
  }
  return [...mapa.values()].sort((a, b) => a.data.localeCompare(b.data)).map((l) => ({ ...l, total: r2(l.total), descontos: r2(l.descontos), ticket: r2(l.total / l.vendas) }))
}

export interface LinhaProduto { codigo: string; nome: string; tipo: string; quantidade: number; faturamento: number; participacao: number }
export function vendasPorProduto(vendas: VendaDetalhada[]): LinhaProduto[] {
  const mapa = new Map<string, LinhaProduto>()
  let total = 0
  for (const v of vendas)
    for (const i of v.itens) {
      const chave = i.produto_id ?? `avulso:${i.produto_nome.toLowerCase()}`
      const l = mapa.get(chave) ?? { codigo: i.produto_codigo, nome: i.produto_nome, tipo: i.unidade === "SV" ? "Serviço" : "Produto", quantidade: 0, faturamento: 0, participacao: 0 }
      l.quantidade += i.quantidade
      l.faturamento += i.total
      total += i.total
      mapa.set(chave, l)
    }
  return [...mapa.values()]
    .map((l) => ({ ...l, faturamento: r2(l.faturamento), participacao: total ? r2((l.faturamento / total) * 100) : 0 }))
    .sort((a, b) => b.faturamento - a.faturamento)
}

export interface LinhaVendedor { vendedor: string; vendas: number; total: number; ticket: number; participacao: number }
export function vendasPorVendedor(vendas: VendaDetalhada[]): LinhaVendedor[] {
  const mapa = new Map<string, { vendas: number; total: number }>()
  for (const v of vendas) {
    const l = mapa.get(v.usuario_nome) ?? { vendas: 0, total: 0 }
    l.vendas += 1
    l.total += v.total
    mapa.set(v.usuario_nome, l)
  }
  const geral = vendas.reduce((s, v) => s + v.total, 0)
  return [...mapa.entries()]
    .map(([vendedor, l]) => ({ vendedor, vendas: l.vendas, total: r2(l.total), ticket: r2(l.total / l.vendas), participacao: geral ? r2((l.total / geral) * 100) : 0 }))
    .sort((a, b) => b.total - a.total)
}

export interface LinhaForma { forma: string; chave: FormaPagamento; quantidade: number; valor: number; participacao: number }
export function vendasPorForma(vendas: VendaDetalhada[]): LinhaForma[] {
  const mapa = new Map<FormaPagamento, { quantidade: number; valor: number }>()
  for (const v of vendas)
    for (const p of v.pagamentos) {
      const l = mapa.get(p.forma) ?? { quantidade: 0, valor: 0 }
      l.quantidade += 1
      l.valor += p.valor
      mapa.set(p.forma, l)
    }
  const total = [...mapa.values()].reduce((s, l) => s + l.valor, 0)
  return [...mapa.entries()]
    .map(([chave, l]) => ({ forma: ROTULO_FORMA[chave], chave, quantidade: l.quantidade, valor: r2(l.valor), participacao: total ? r2((l.valor / total) * 100) : 0 }))
    .sort((a, b) => b.valor - a.valor)
}

export interface LinhaRecebimento { data: string; descricao: string; cliente: string; valor: number }
export function recebimentos(contas: ContaDetalhada[], inicio: string, fim: string): LinhaRecebimento[] {
  return contas
    .filter((c) => c.tipo === "receber" && c.status === "paga" && c.data_pagamento && c.data_pagamento >= inicio && c.data_pagamento <= fim)
    .sort((a, b) => (a.data_pagamento ?? "").localeCompare(b.data_pagamento ?? ""))
    .map((c) => ({ data: format(new Date(c.data_pagamento ?? c.vencimento), "dd/MM/yyyy"), descricao: c.descricao, cliente: c.cliente_nome ?? "—", valor: c.valor }))
}

export interface LinhaBalanco { grupo: "Receitas" | "Despesas"; categoria: string; valor: number }
export function balanco(vendas: VendaDetalhada[], contas: ContaDetalhada[], inicio: string, fim: string) {
  const vendasAvista = vendas.reduce((s, v) => s + v.pagamentos.filter((p) => p.forma !== "crediario").reduce((t, p) => t + p.valor, 0), 0)
  const pagas = contas.filter((c) => c.status === "paga" && c.data_pagamento && c.data_pagamento >= inicio && c.data_pagamento <= fim)
  const receitas = new Map<string, number>([["Vendas à vista", vendasAvista]])
  const despesas = new Map<string, number>()
  for (const c of pagas) {
    const alvo = c.tipo === "receber" ? receitas : despesas
    const cat = c.tipo === "receber" ? "Crediário recebido" : c.categoria
    alvo.set(cat, (alvo.get(cat) ?? 0) + c.valor)
  }
  const linhas: LinhaBalanco[] = [
    ...[...receitas.entries()].map(([categoria, valor]) => ({ grupo: "Receitas" as const, categoria, valor: r2(valor) })),
    ...[...despesas.entries()].sort((a, b) => b[1] - a[1]).map(([categoria, valor]) => ({ grupo: "Despesas" as const, categoria, valor: r2(valor) })),
  ]
  const totalReceitas = r2(linhas.filter((l) => l.grupo === "Receitas").reduce((s, l) => s + l.valor, 0))
  const totalDespesas = r2(linhas.filter((l) => l.grupo === "Despesas").reduce((s, l) => s + l.valor, 0))
  return { linhas, totalReceitas, totalDespesas, resultado: r2(totalReceitas - totalDespesas) }
}
