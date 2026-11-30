import { NavLink } from "react-router-dom"
import { useAuth } from "@/stores/auth"
import { temPermissao } from "@/lib/permissoes"
import { cn } from "@/lib/utils"
import { EMPRESA } from "@/config/empresa"
import { Logo, NomeMarca } from "./Logo"
import { MENU } from "./navegacao"

export function Sidebar({ onNavegar }: { onNavegar?: () => void }) {
  const perfil = useAuth((s) => s.usuario?.perfil)
  const grupos = MENU.map((g) => ({ ...g, itens: g.itens.filter((i) => temPermissao(perfil, i.permissao)) })).filter(
    (g) => g.itens.length > 0,
  )

  return (
    <div className="fundo-carbono flex h-full flex-col text-sidebar-foreground">
      <div className="relative overflow-hidden border-b border-sidebar-border px-4 py-5">
        <div className="faixas-marca pointer-events-none absolute -right-10 top-0 h-full w-40 opacity-25" />
        <div className="relative flex items-center gap-3">
          <Logo className="size-11 shrink-0 ring-1 ring-white/10" />
          <NomeMarca />
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {grupos.map((g) => (
          <div key={g.titulo}>
            <div className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">{g.titulo}</div>
            <ul className="space-y-0.5">
              {g.itens.map((item) => (
                <li key={item.rota}>
                  <NavLink
                    to={item.rota}
                    end={item.rota === "/"}
                    onClick={onNavegar}
                    className={({ isActive }) =>
                      cn(
                        "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-sidebar-accent text-white"
                          : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-white",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={cn(
                            "absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 -skew-x-12 rounded-full bg-primary transition-opacity",
                            isActive ? "opacity-100" : "opacity-0",
                          )}
                        />
                        <item.icone className={cn("size-4.5 shrink-0", isActive ? "text-primary" : "text-white/45 group-hover:text-white/80")} />
                        {item.titulo}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border px-4 py-3 text-[11px] italic text-white/35">{EMPRESA.slogan}</div>
    </div>
  )
}
