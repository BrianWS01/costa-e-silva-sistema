import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Banco real configurado? Sem as variáveis, o sistema roda com os dados de exemplo. */
export const usaSupabase = !!url && !!chave

/** Domínio interno dos logins: o funcionário digita só "caixa" e o sistema completa. */
export const DOMINIO_LOGIN = "costaesilva.local"
export const paraEmailLogin = (usuario: string) => {
  const u = usuario.trim().toLowerCase()
  return u.includes("@") ? u : `${u}@${DOMINIO_LOGIN}`
}

export const supabase = usaSupabase ? createClient(url as string, chave as string) : null
