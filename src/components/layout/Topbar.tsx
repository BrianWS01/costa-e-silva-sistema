import { useLocation, useNavigate } from "react-router-dom"
import { ChevronDown, LogOut, Menu, Repeat } from "lucide-react"
import { useUsuario, useAuth } from "@/stores/auth"
import { ROTULO_PERFIL } from "@/lib/permissoes"
import { dataExtenso, iniciais } from "@/lib/formatters"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { services } from "@/services"
import { usaSupabase } from "@/lib/supabase"
import { tituloDaRota } from "./navegacao"

export function Topbar({ onAbrirMenu }: { onAbrirMenu: () => void }) {
  const usuario = useUsuario()
  const sair = useAuth((s) => s.sair)
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const encerrar = async () => {
    await services.auth.sair()
    sair()
    navigate("/login", { replace: true })
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur md:px-6">
      <Button variant="ghost" size="icon" className="md:hidden" onClick={onAbrirMenu} aria-label="Abrir menu">
        <Menu className="size-5" />
      </Button>
      <div className="min-w-0 flex-1">
        <h1 className="titulo-marca truncate text-lg text-foreground">{tituloDaRota(pathname)}</h1>
        <p className="hidden text-xs capitalize text-muted-foreground sm:block">{dataExtenso()}</p>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-11 gap-2.5 px-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground">
              {iniciais(usuario.nome)}
            </span>
            <span className="hidden text-left leading-tight sm:block">
              <span className="block text-sm font-medium">{usuario.nome}</span>
              <span className="block text-xs text-muted-foreground">{ROTULO_PERFIL[usuario.perfil]}</span>
            </span>
            <ChevronDown className="size-4 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <div className="text-sm font-medium">{usuario.nome}</div>
            <div className="text-xs text-muted-foreground">{usuario.email}</div>
            <Badge variant="outline" className="mt-2">
              {ROTULO_PERFIL[usuario.perfil]}
            </Badge>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {!usaSupabase && (
            <DropdownMenuItem onClick={encerrar}>
              <Repeat /> Trocar perfil
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={encerrar} variant="destructive">
            <LogOut /> Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  )
}
