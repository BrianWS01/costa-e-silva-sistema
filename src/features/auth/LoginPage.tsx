import { useState } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import { ArrowRight, Boxes, ClipboardCheck, Loader2, ShieldCheck, ShoppingCart, Wrench } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { EMPRESA } from "@/config/empresa"
import { services } from "@/services"
import { useAuth } from "@/stores/auth"
import { DESCRICAO_PERFIL, ROTA_INICIAL, ROTULO_PERFIL } from "@/lib/permissoes"
import { PERFIS, type Perfil } from "@/types"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { usaSupabase } from "@/lib/supabase"
import type { Usuario } from "@/types"
import { Logo } from "@/components/layout/Logo"

const ICONE_PERFIL: Record<Perfil, LucideIcon> = {
  admin: ShieldCheck,
  gerente: ClipboardCheck,
  caixa: ShoppingCart,
  fiscal: Boxes,
  mecanico: Wrench,
}

export default function LoginPage() {
  const usuario = useAuth((s) => s.usuario)
  const entrar = useAuth((s) => s.entrar)
  const navigate = useNavigate()
  const [perfil, setPerfil] = useState<Perfil>("admin")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")

  const login = useMutation({
    mutationFn: (p: Perfil) => services.auth.entrarComPerfil(p),
    onSuccess: (u: Usuario) => {
      entrar(u)
      toast.success(`Bem-vindo, ${u.nome.split(" ")[0]}!`)
      navigate(ROTA_INICIAL[u.perfil], { replace: true })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const loginReal = useMutation({
    mutationFn: () => services.auth.entrar(email, senha),
    onSuccess: (u: Usuario) => {
      entrar(u)
      toast.success(`Bem-vindo, ${u.nome.split(" ")[0]}!`)
      navigate(ROTA_INICIAL[u.perfil], { replace: true })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (usuario) return <Navigate to={ROTA_INICIAL[usuario.perfil]} replace />

  return (
    <div className="fundo-carbono relative flex min-h-screen items-center justify-center overflow-hidden p-4">
      <div className="faixas-marca pointer-events-none absolute -left-24 top-0 h-28 w-[60rem] opacity-80" />
      <div className="faixas-marca pointer-events-none absolute -right-24 bottom-0 h-28 w-[60rem] rotate-180 opacity-80" />

      <div className="relative w-full max-w-[440px]">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#1f2024]/90 shadow-2xl backdrop-blur">
          <Logo className="aspect-[16/10] w-full rounded-none object-cover object-center" />

          <div className="space-y-5 p-6">
            <div>
              <h1 className="titulo-marca text-xl text-white">Entrar no sistema</h1>
              <p className="text-sm text-white/50">
                {usaSupabase ? "Digite seu usuário e senha." : "Demonstração: escolha um perfil para ver o que cada um acessa."}
              </p>
            </div>

            {usaSupabase ? (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (email && senha) loginReal.mutate()
                }}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="login-email" className="text-white/70">Usuário</Label>
                  <Input id="login-email" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="ex.: caixa" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className="border-white/15 bg-white/5 text-white" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-senha" className="text-white/70">Senha</Label>
                  <Input id="login-senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className="border-white/15 bg-white/5 text-white" />
                </div>
                <Button type="submit" size="lg" className="h-11 w-full text-base font-semibold" disabled={loginReal.isPending || !email || !senha}>
                  {loginReal.isPending ? <Loader2 className="animate-spin" /> : <ArrowRight />}
                  Entrar
                </Button>
              </form>
            ) : (
            <>

            <div className="grid gap-2" role="radiogroup" aria-label="Perfil">
              {PERFIS.map((p) => {
                const Icone = ICONE_PERFIL[p]
                const ativo = perfil === p
                return (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => setPerfil(p)}
                    onDoubleClick={() => login.mutate(p)}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-all",
                      ativo
                        ? "border-primary bg-primary/15 text-white"
                        : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/25 hover:bg-white/[0.06]",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-md",
                        ativo ? "bg-primary text-white" : "bg-white/10 text-white/60",
                      )}
                    >
                      <Icone className="size-4.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{ROTULO_PERFIL[p]}</span>
                      <span className="block truncate text-xs text-white/45">{DESCRICAO_PERFIL[p]}</span>
                    </span>
                  </button>
                )
              })}
            </div>

            <Button size="lg" className="h-11 w-full text-base font-semibold" disabled={login.isPending} onClick={() => login.mutate(perfil)}>
              {login.isPending ? <Loader2 className="animate-spin" /> : <ArrowRight />}
              Entrar como {ROTULO_PERFIL[perfil]}
            </Button>
            </>
            )}
          </div>
        </div>
        <p className="mt-4 text-center text-xs text-white/35">
          {EMPRESA.nome} {EMPRESA.subtitulo} · desenvolvido por WoodTec Company
        </p>
      </div>
    </div>
  )
}
