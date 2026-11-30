import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { FiltroProdutos, ProdutoInput } from "@/services"

export function useProdutos(filtro: FiltroProdutos = {}) {
  return useQuery({ queryKey: ["produtos", "lista", filtro], queryFn: () => services.produtos.listar(filtro) })
}

export function useCategorias() {
  return useQuery({ queryKey: ["produtos", "categorias"], queryFn: () => services.produtos.categorias() })
}

export function useSalvarProduto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { dados: ProdutoInput; id?: string }) => services.produtos.salvar(v.dados, v.id),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ["produtos"] }), qc.invalidateQueries({ queryKey: ["dashboard"] })]),
  })
}
