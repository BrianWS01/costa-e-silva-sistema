import { format, isValid } from "date-fns"
import { ptBR } from "date-fns/locale"
import type { FormaPagamento } from "@/types"

const moedaFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
const numeroFmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 })

export const moeda = (valor: number) => moedaFmt.format(valor)
export const numero = (valor: number) => numeroFmt.format(valor)

function paraData(valor: string | Date): Date | null {
  const d = typeof valor === "string" ? new Date(valor) : valor
  return isValid(d) ? d : null
}

/** dd/mm/aaaa */
export function data(valor: string | Date | null | undefined): string {
  const d = valor ? paraData(valor) : null
  return d ? format(d, "dd/MM/yyyy") : "—"
}

/** dd/mm/aaaa HH:mm */
export function dataHora(valor: string | Date | null | undefined): string {
  const d = valor ? paraData(valor) : null
  return d ? format(d, "dd/MM/yyyy HH:mm") : "—"
}

export function hora(valor: string | Date): string {
  const d = paraData(valor)
  return d ? format(d, "HH:mm") : "—"
}

/** Ex.: "sábado, 28 de novembro de 2026" */
export function dataExtenso(valor: Date = new Date()): string {
  return format(valor, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })
}

export function cpfCnpj(valor: string | null | undefined): string {
  if (!valor) return "—"
  const d = valor.replace(/\D/g, "")
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
  return valor
}

export function telefone(valor: string | null | undefined): string {
  if (!valor) return "—"
  const d = valor.replace(/\D/g, "")
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3")
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3")
  return valor
}

/** "2026-11-29" (input type=date) -> ISO no início do dia local. */
export function deInputData(valor: string, fimDoDia = false): string {
  const [a, m, d] = valor.split("-").map(Number)
  return (fimDoDia ? new Date(a, m - 1, d, 23, 59, 59, 999) : new Date(a, m - 1, d)).toISOString()
}

/** Date -> "2026-11-29" (input type=date). */
export function paraInputData(valor: Date | string): string {
  return format(typeof valor === "string" ? new Date(valor) : valor, "yyyy-MM-dd")
}

export const ROTULO_FORMA: Record<FormaPagamento, string> = {
  dinheiro: "Dinheiro",
  pix: "Pix",
  debito: "Débito",
  credito: "Crédito",
  crediario: "Crediário",
}

export function iniciais(nome: string): string {
  return nome
    .split(/\s+/)
    .filter((p) => p.length > 2 || /^[A-Z]/.test(p))
    .filter((p) => !["de", "da", "do", "dos", "das", "e"].includes(p.toLowerCase()))
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("")
}
