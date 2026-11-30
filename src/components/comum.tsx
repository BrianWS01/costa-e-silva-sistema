import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import type { StatusConta } from "@/types"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"

/** Linha de título da página com ações à direita. */
export function Cabecalho({ descricao, children }: { descricao: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground">{descricao}</p>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function CartaoNumero(props: { titulo: string; valor: string; detalhe?: string; icone?: LucideIcon; tom?: "padrao" | "positivo" | "negativo" | "alerta" }) {
  const { titulo, valor, detalhe, icone: Icone, tom = "padrao" } = props
  const cor = { padrao: "text-foreground", positivo: "text-success", negativo: "text-primary", alerta: "text-warning" }[tom]
  return (
    <Card className="py-0">
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{titulo}</p>
          <p className={cn("mt-1 text-xl font-bold tabular-nums", cor)}>{valor}</p>
          {detalhe && <p className="mt-0.5 truncate text-xs text-muted-foreground">{detalhe}</p>}
        </div>
        {Icone && (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
            <Icone className={cn("size-4.5", cor)} />
          </span>
        )}
      </CardContent>
    </Card>
  )
}

const ESTILO_STATUS: Record<StatusConta, { rotulo: string; classe: string }> = {
  aberta: { rotulo: "Aberta", classe: "border-border text-foreground" },
  paga: { rotulo: "Paga", classe: "border-success/30 bg-success/10 text-success" },
  atrasada: { rotulo: "Atrasada", classe: "border-primary/30 bg-primary/10 text-primary" },
  cancelada: { rotulo: "Cancelada", classe: "border-border text-muted-foreground line-through" },
}

export function StatusContaBadge({ status }: { status: StatusConta }) {
  const s = ESTILO_STATUS[status]
  return (
    <Badge variant="outline" className={s.classe}>
      {s.rotulo}
    </Badge>
  )
}

/** Campo de formulário: rótulo + controle + mensagem de erro. */
export function Campo(props: { rotulo: string; id: string; erro?: string; className?: string; children: ReactNode; dica?: string }) {
  return (
    <div className={cn("space-y-1.5", props.className)}>
      <Label htmlFor={props.id}>{props.rotulo}</Label>
      {props.children}
      {props.erro ? (
        <p className="text-xs font-medium text-destructive">{props.erro}</p>
      ) : (
        props.dica && <p className="text-xs text-muted-foreground">{props.dica}</p>
      )}
    </div>
  )
}

/** Select nativo com o visual dos inputs (leve e acessível). */
export function SelectNativo({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
        className,
      )}
      {...props}
    />
  )
}
