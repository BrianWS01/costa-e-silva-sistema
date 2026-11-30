import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { UsuarioInput } from "@/services"

export function useUsuarios() {
  return useQuery({ queryKey: ["usuarios"], queryFn: () => services.usuarios.listar() })
}

export function useSalvarUsuario() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { dados: UsuarioInput; id?: string }) => services.usuarios.salvar(v.dados, v.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["usuarios"] }),
  })
}
