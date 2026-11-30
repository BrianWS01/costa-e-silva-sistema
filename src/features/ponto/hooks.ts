import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { TipoPonto } from "@/types"

export function usePontoRegistros(filtro: { usuarioId?: string; inicio: string; fim: string }, habilitado = true) {
  return useQuery({ queryKey: ["ponto", filtro], queryFn: () => services.ponto.listar(filtro), enabled: habilitado })
}

export function useRegistrarPonto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { usuarioId: string; tipo: TipoPonto }) => services.ponto.registrar(v.usuarioId, v.tipo),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["ponto"] }),
  })
}
