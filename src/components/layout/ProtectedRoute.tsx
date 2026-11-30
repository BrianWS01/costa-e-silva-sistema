import type { ReactNode } from "react"
import { Link, Navigate, useLocation } from "react-router-dom"
import { ShieldAlert } from "lucide-react"
import { useAuth } from "@/stores/auth"
import { ROTA_INICIAL, temPermissao, type Permissao } from "@/lib/permissoes"
import { Button } from "@/components/ui/button"

interface Props {
  children: ReactNode
  /** Sem permissão informada, basta estar logado. */
  permissao?: Permissao
}

export function ProtectedRoute({ children, permissao }: Props) {
  const usuario = useAuth((s) => s.usuario)
  const location = useLocation()

  if (!usuario) return <Navigate to="/login" replace state={{ de: location.pathname }} />
  if (permissao && !temPermissao(usuario.perfil, permissao)) return <AcessoNegado inicio={ROTA_INICIAL[usuario.perfil]} />
  return <>{children}</>
}

function AcessoNegado({ inicio }: { inicio: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
      <div className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ShieldAlert className="size-7" />
      </div>
      <div>
        <h2 className="text-lg font-semibold">Acesso não permitido</h2>
        <p className="text-sm text-muted-foreground">Seu perfil não tem permissão para acessar esta área.</p>
      </div>
      <Button asChild variant="outline">
        <Link to={inicio}>Voltar ao início</Link>
      </Button>
    </div>
  )
}
