/**
 * Ponto único de escolha da implementação dos services.
 * Fase 0: mock em memória. Fase 1: trocar por `supabaseServices`.
 */
import type { Services } from "./contratos"
import { usaSupabase } from "@/lib/supabase"
import { mockServices } from "./mock"
import { supabaseServices } from "./supabase"

/** Com VITE_SUPABASE_URL configurada usa o banco real; sem ela, os dados de exemplo (demonstração). */
export const services: Services = usaSupabase ? supabaseServices : mockServices

export type * from "./contratos"
