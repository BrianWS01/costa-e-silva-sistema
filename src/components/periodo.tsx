import { addDays, endOfMonth, startOfMonth, subDays, subMonths } from "date-fns"
import { CalendarRange } from "lucide-react"
import { deInputData, paraInputData } from "@/lib/formatters"
import { Input } from "@/components/ui/input"
import { SelectNativo } from "@/components/comum"

export interface Periodo {
  /** yyyy-MM-dd */
  inicio: string
  fim: string
}

export const PRESETS: { id: string; rotulo: string; gerar: () => Periodo }[] = [
  { id: "hoje", rotulo: "Hoje", gerar: () => ({ inicio: paraInputData(new Date()), fim: paraInputData(new Date()) }) },
  { id: "7d", rotulo: "Últimos 7 dias", gerar: () => ({ inicio: paraInputData(subDays(new Date(), 6)), fim: paraInputData(new Date()) }) },
  { id: "30d", rotulo: "Últimos 30 dias", gerar: () => ({ inicio: paraInputData(subDays(new Date(), 29)), fim: paraInputData(new Date()) }) },
  { id: "mes", rotulo: "Este mês", gerar: () => ({ inicio: paraInputData(startOfMonth(new Date())), fim: paraInputData(endOfMonth(new Date())) }) },
  {
    id: "mes-anterior",
    rotulo: "Mês anterior",
    gerar: () => {
      const m = subMonths(new Date(), 1)
      return { inicio: paraInputData(startOfMonth(m)), fim: paraInputData(endOfMonth(m)) }
    },
  },
  { id: "prox30", rotulo: "Próximos 30 dias", gerar: () => ({ inicio: paraInputData(new Date()), fim: paraInputData(addDays(new Date(), 30)) }) },
]

export const periodoPadrao = (id = "mes") => (PRESETS.find((p) => p.id === id) ?? PRESETS[3]).gerar()

/** Converte para o filtro dos services (ISO, dia inteiro). */
export const paraFiltro = (p: Periodo) => ({ inicio: deInputData(p.inicio), fim: deInputData(p.fim, true) })

export function FiltroPeriodo({ valor, onChange, presets }: { valor: Periodo; onChange: (p: Periodo) => void; presets?: string[] }) {
  const lista = presets ? PRESETS.filter((p) => presets.includes(p.id)) : PRESETS
  const atual = lista.find((p) => {
    const g = p.gerar()
    return g.inicio === valor.inicio && g.fim === valor.fim
  })
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CalendarRange className="size-4 text-muted-foreground" />
      <SelectNativo
        className="w-40"
        aria-label="Período"
        value={atual?.id ?? ""}
        onChange={(e) => {
          const p = lista.find((x) => x.id === e.target.value)
          if (p) onChange(p.gerar())
        }}
      >
        <option value="" disabled>
          Personalizado
        </option>
        {lista.map((p) => (
          <option key={p.id} value={p.id}>
            {p.rotulo}
          </option>
        ))}
      </SelectNativo>
      <Input type="date" aria-label="De" className="w-38" value={valor.inicio} max={valor.fim} onChange={(e) => e.target.value && onChange({ ...valor, inicio: e.target.value })} />
      <span className="text-sm text-muted-foreground">até</span>
      <Input type="date" aria-label="Até" className="w-38" value={valor.fim} min={valor.inicio} onChange={(e) => e.target.value && onChange({ ...valor, fim: e.target.value })} />
    </div>
  )
}
