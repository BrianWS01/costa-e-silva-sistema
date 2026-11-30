import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { AjusteEstoqueInput, EntradaEstoqueInput } from "@/services"

export function useMovimentacoes(produtoId?: string) {
  return useQuery({ queryKey: ["estoque", "movimentacoes", produtoId ?? "todas"], queryFn: () => services.estoque.movimentacoes(produtoId) })
}

function useInvalidarEstoque() {
  const qc = useQueryClient()
  return () => Promise.all(["estoque", "produtos", "dashboard", "contas"].map((k) => qc.invalidateQueries({ queryKey: [k] })))
}

export function useRegistrarEntrada() {
  const invalidar = useInvalidarEstoque()
  return useMutation({ mutationFn: (d: EntradaEstoqueInput) => services.estoque.registrarEntrada(d), onSuccess: invalidar })
}

export function useRegistrarAjuste() {
  const invalidar = useInvalidarEstoque()
  return useMutation({ mutationFn: (d: AjusteEstoqueInput) => services.estoque.registrarAjuste(d), onSuccess: invalidar })
}
