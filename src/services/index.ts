/**
 * Ponto único de escolha da implementação dos services.
 * Fase 0: mock em memória. Fase 1: trocar por `supabaseServices`.
 */
import type { Services } from "./contratos"
import { mockServices } from "./mock"

export const services: Services = mockServices

export type * from "./contratos"
