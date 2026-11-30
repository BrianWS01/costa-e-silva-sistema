import { useQuery } from "@tanstack/react-query"
import { services } from "@/services"
import type { FiltroVendas } from "@/services"

export function useVendas(filtro: FiltroVendas = {}, habilitado = true) {
  return useQuery({ queryKey: ["vendas", filtro], queryFn: () => services.vendas.listar(filtro), enabled: habilitado })
}
