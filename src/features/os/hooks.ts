import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { OrdemServicoInput } from "@/services"
import type { StatusOS } from "@/types"

export function useOrdens() {
  return useQuery({ queryKey: ["os", "lista"], queryFn: () => services.os.listar() })
}

export function useHistoricoVeiculo(veiculoId: string | undefined) {
  return useQuery({
    queryKey: ["os", "veiculo", veiculoId],
    queryFn: () => services.os.listar({ veiculoId }),
    enabled: !!veiculoId,
  })
}

export function useSalvarOS() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { dados: OrdemServicoInput; id?: string }) => services.os.salvar(v.dados, v.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["os"] }),
  })
}

export function useAlterarStatusOS() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; status: StatusOS }) => services.os.alterarStatus(v.id, v.status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["os"] }),
  })
}

export const buscarPlaca = (placa: string) => services.veiculos.buscarPlaca(placa)
