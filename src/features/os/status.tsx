import type { StatusOS } from "@/types"
import { Badge } from "@/components/ui/badge"

export const ROTULO_STATUS_OS: Record<StatusOS, string> = {
  orcamento: "Orçamento",
  aprovada: "Aprovada",
  em_andamento: "Em serviço",
  pronta: "Pronta",
  entregue: "Entregue",
  cancelada: "Cancelada",
}

const CLASSE: Record<StatusOS, string> = {
  orcamento: "border-border text-foreground",
  aprovada: "border-sky-300 bg-sky-50 text-sky-700",
  em_andamento: "border-warning/40 bg-warning/15 text-foreground",
  pronta: "border-success/30 bg-success/10 text-success",
  entregue: "border-border bg-muted text-muted-foreground",
  cancelada: "border-border text-muted-foreground line-through",
}

export function StatusOSBadge({ status }: { status: StatusOS }) {
  return (
    <Badge variant="outline" className={CLASSE[status]}>
      {ROTULO_STATUS_OS[status]}
    </Badge>
  )
}

/** Próximo passo do fluxo (botão principal da OS). */
export const PROXIMO_STATUS: Partial<Record<StatusOS, { status: StatusOS; rotulo: string }>> = {
  orcamento: { status: "aprovada", rotulo: "Cliente aprovou" },
  aprovada: { status: "em_andamento", rotulo: "Iniciar serviço" },
  em_andamento: { status: "pronta", rotulo: "Serviço pronto" },
}
