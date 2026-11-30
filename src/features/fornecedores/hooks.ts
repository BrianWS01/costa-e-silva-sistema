import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { FornecedorInput } from "@/services"

export function useFornecedores() {
  return useQuery({ queryKey: ["fornecedores"], queryFn: () => services.fornecedores.listar() })
}

export function useSalvarFornecedor() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { dados: FornecedorInput; id?: string }) => services.fornecedores.salvar(v.dados, v.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["fornecedores"] }),
  })
}
