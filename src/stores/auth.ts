import { create } from "zustand"
import { createJSONStorage, persist } from "zustand/middleware"
import type { Usuario } from "@/types"
import { temPermissao, type Permissao } from "@/lib/permissoes"

interface AuthState {
  usuario: Usuario | null
  entrar: (usuario: Usuario) => void
  sair: () => void
}

/** Sessão do usuário. Na Fase 1 será alimentada pelo Supabase Auth. */
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      usuario: null,
      entrar: (usuario) => set({ usuario }),
      sair: () => set({ usuario: null }),
    }),
    { name: "auto-center-sessao", storage: createJSONStorage(() => sessionStorage) },
  ),
)

/** Usuário logado (garantido dentro das rotas protegidas). */
export function useUsuario(): Usuario {
  const usuario = useAuth((s) => s.usuario)
  if (!usuario) throw new Error("useUsuario usado fora de rota protegida")
  return usuario
}

export function usePermissao(permissao: Permissao): boolean {
  return useAuth((s) => temPermissao(s.usuario?.perfil, permissao))
}
