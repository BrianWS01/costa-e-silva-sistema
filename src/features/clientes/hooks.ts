import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { ClienteInput } from "@/services"

export function useClientes() {
  return useQuery({ queryKey: ["clientes", "todos"], queryFn: () => services.clientes.listar() })
}

export function useSalvarCliente() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { dados: ClienteInput; id?: string }) => services.clientes.salvar(v.dados, v.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["clientes"] }),
  })
}
