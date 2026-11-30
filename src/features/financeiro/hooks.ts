import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { ContaInput, FiltroContas } from "@/services"

export function useContas(filtro: FiltroContas = {}, habilitado = true) {
  return useQuery({ queryKey: ["contas", filtro], queryFn: () => services.contas.listar(filtro), enabled: habilitado })
}

function useInvalidarContas() {
  const qc = useQueryClient()
  return () => Promise.all([qc.invalidateQueries({ queryKey: ["contas"] }), qc.invalidateQueries({ queryKey: ["dashboard"] })])
}

export function useSalvarConta() {
  const invalidar = useInvalidarContas()
  return useMutation({ mutationFn: (v: { dados: ContaInput; id?: string }) => services.contas.salvar(v.dados, v.id), onSuccess: invalidar })
}

export function useBaixarConta() {
  const invalidar = useInvalidarContas()
  return useMutation({ mutationFn: (v: { id: string; data: string }) => services.contas.baixar(v.id, v.data), onSuccess: invalidar })
}

export function useCancelarConta() {
  const invalidar = useInvalidarContas()
  return useMutation({ mutationFn: (id: string) => services.contas.cancelar(id), onSuccess: invalidar })
}
