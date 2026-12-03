import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  Boxes,
  Clock,
  ClipboardList,
  LayoutDashboard,
  Package,
  Rocket,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
  Wallet,
} from "lucide-react"
import type { Permissao } from "@/lib/permissoes"

export interface ItemMenu {
  rota: string
  titulo: string
  icone: LucideIcon
  permissao: Permissao
}

export interface GrupoMenu {
  titulo: string
  itens: ItemMenu[]
}

/** Menu lateral. Cada item só aparece para perfis com a permissão correspondente. */
export const MENU: GrupoMenu[] = [
  {
    titulo: "Operação",
    itens: [
      { rota: "/", titulo: "Dashboard", icone: LayoutDashboard, permissao: "dashboard.ver" },
      { rota: "/pdv", titulo: "PDV", icone: ShoppingCart, permissao: "pdv.usar" },
      { rota: "/os", titulo: "Ordens de serviço", icone: ClipboardList, permissao: "os.ver" },
    ],
  },
  {
    titulo: "Cadastros",
    itens: [
      { rota: "/produtos", titulo: "Produtos e serviços", icone: Package, permissao: "produtos.ver" },
      { rota: "/estoque", titulo: "Estoque", icone: Boxes, permissao: "estoque.ver" },
      { rota: "/clientes", titulo: "Clientes", icone: Users, permissao: "clientes.ver" },
      { rota: "/fornecedores", titulo: "Fornecedores", icone: Truck, permissao: "fornecedores.ver" },
    ],
  },
  {
    titulo: "Gestão",
    itens: [
      { rota: "/financeiro", titulo: "Financeiro", icone: Wallet, permissao: "financeiro.ver" },
      { rota: "/relatorios", titulo: "Relatórios", icone: BarChart3, permissao: "relatorios.ver" },
      { rota: "/usuarios", titulo: "Usuários", icone: UserCog, permissao: "usuarios.ver" },
    ],
  },
  {
    titulo: "Equipe",
    itens: [{ rota: "/ponto", titulo: "Ponto", icone: Clock, permissao: "ponto.registrar" }],
  },
  {
    titulo: "Roadmap",
    itens: [{ rota: "/proximas-fases", titulo: "Próximas fases", icone: Rocket, permissao: "proximas_fases.ver" }],
  },
]

export function tituloDaRota(pathname: string): string {
  for (const g of MENU) for (const i of g.itens) if (i.rota === pathname) return i.titulo
  return ""
}
