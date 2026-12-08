import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Banco real configurado? Sem as variáveis, o sistema roda com os dados de exemplo. */
export const usaSupabase = !!url && !!chave

export const supabase = usaSupabase ? createClient(url as string, chave as string) : null
