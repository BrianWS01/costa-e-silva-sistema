/**
 * Matriz de permissões por perfil (ESCOPO.md, seção 4).
 * O front usa isto para esconder menus e bloquear rotas; na Fase 1 o RLS do Supabase é quem garante.
 */
import type { Perfil } from "@/types"

export type Permissao =
  | "dashboard.ver"
  | "pdv.usar"
  | "os.ver"
  | "os.editar"
  | "produtos.ver"
  | "produtos.editar"
  /** Preço de custo e margem: só o dono. */
  | "produtos.ver_custo"
  | "estoque.ver"
  | "estoque.movimentar"
  | "clientes.ver"
  | "clientes.editar"
  | "fornecedores.ver"
  | "fornecedores.editar"
  | "financeiro.ver"
  | "relatorios.ver"
  | "ponto.registrar"
  | "ponto.espelho"
  | "usuarios.ver"
  | "usuarios.gerenciar_admin"
  | "proximas_fases.ver"

const TODAS: Permissao[] = [
  "dashboard.ver",
  "pdv.usar",
  "os.ver",
  "os.editar",
  "produtos.ver",
  "produtos.editar",
  "produtos.ver_custo",
  "estoque.ver",
  "estoque.movimentar",
  "clientes.ver",
  "clientes.editar",
  "fornecedores.ver",
  "fornecedores.editar",
  "financeiro.ver",
  "relatorios.ver",
  "ponto.registrar",
  "ponto.espelho",
  "usuarios.ver",
  "usuarios.gerenciar_admin",
  "proximas_fases.ver",
]

export const PERMISSOES_POR_PERFIL: Record<Perfil, ReadonlySet<Permissao>> = {
  admin: new Set(TODAS),
  gerente: new Set(TODAS.filter((p) => p !== "usuarios.gerenciar_admin" && p !== "produtos.ver_custo")),
  caixa: new Set(["pdv.usar", "os.ver", "os.editar", "produtos.ver", "clientes.ver", "clientes.editar", "ponto.registrar"]),
  fiscal: new Set(["produtos.ver", "produtos.editar", "estoque.ver", "estoque.movimentar", "fornecedores.ver", "fornecedores.editar", "ponto.registrar"]),
  mecanico: new Set(["os.ver", "os.editar", "produtos.ver", "ponto.registrar"]),
}

export function temPermissao(perfil: Perfil | undefined, permissao: Permissao): boolean {
  return !!perfil && PERMISSOES_POR_PERFIL[perfil].has(permissao)
}

export const ROTULO_PERFIL: Record<Perfil, string> = {
  admin: "Administrador",
  gerente: "Gerente",
  caixa: "Caixa",
  fiscal: "Fiscal de estoque",
  mecanico: "Mecânico",
}

export const DESCRICAO_PERFIL: Record<Perfil, string> = {
  admin: "Acesso total, inclusive usuários",
  gerente: "Tudo, exceto administradores",
  caixa: "PDV, OS, clientes e ponto",
  fiscal: "Estoque, produtos e fornecedores",
  mecanico: "Ordens de serviço, peças e ponto",
}

/** Tela inicial de cada perfil após o login. */
export const ROTA_INICIAL: Record<Perfil, string> = {
  admin: "/",
  gerente: "/",
  caixa: "/pdv",
  fiscal: "/estoque",
  mecanico: "/os",
}
