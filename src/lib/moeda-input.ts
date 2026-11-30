/** Converte texto digitado em reais ("1.234,56", "12,5", "12.5") para número. */
export function lerMoeda(texto: string): number {
  const limpo = texto.replace(/[^\d,.-]/g, "").trim()
  if (!limpo) return 0
  const normalizado = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo
  const n = Number(normalizado)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}

/** Formata número para edição ("1234.5" -> "1234,50"). */
export function editarMoeda(valor: number): string {
  return valor.toFixed(2).replace(".", ",")
}
