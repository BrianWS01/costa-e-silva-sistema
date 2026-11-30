import { useQuery } from "@tanstack/react-query"
import { services } from "@/services"

export const chavesDashboard = {
  resumo: ["dashboard", "resumo"] as const,
}

export function useResumoDashboard() {
  return useQuery({ queryKey: chavesDashboard.resumo, queryFn: () => services.dashboard.resumo() })
}
