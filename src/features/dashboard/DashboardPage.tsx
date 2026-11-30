import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AlertTriangle, ArrowRight, CalendarClock, DollarSign, PackageX, TrendingUp } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { moeda, numero } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useResumoDashboard } from "./hooks"

export default function DashboardPage() {
  const { data, isLoading } = useResumoDashboard()

  if (isLoading || !data) return <DashboardCarregando />

  const grafico = data.ultimos_7_dias.map((d) => ({
    dia: format(new Date(d.data), "EEE dd/MM", { locale: ptBR }),
    total: d.total,
    vendas: d.quantidade,
  }))
  const media7 = data.ultimos_7_dias.reduce((s, d) => s + d.total, 0) / 7

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador
          titulo="Vendas de hoje"
          valor={moeda(data.vendas_hoje.total)}
          detalhe={`${data.vendas_hoje.quantidade} venda(s)`}
          icone={DollarSign}
          destaque
        />
        <Indicador
          titulo="Vendas do mês"
          valor={moeda(data.vendas_mes.total)}
          detalhe={`${data.vendas_mes.quantidade} vendas · ticket médio ${moeda(data.vendas_mes.quantidade ? data.vendas_mes.total / data.vendas_mes.quantidade : 0)}`}
          icone={TrendingUp}
        />
        <Indicador
          titulo="Contas vencendo hoje"
          valor={String(data.contas_vencendo_hoje.quantidade)}
          detalhe={`Pagar ${moeda(data.contas_vencendo_hoje.total_pagar)} · Receber ${moeda(data.contas_vencendo_hoje.total_receber)}`}
          icone={CalendarClock}
          alerta={data.contas_vencendo_hoje.quantidade > 0}
        />
        <Indicador
          titulo="Abaixo do mínimo"
          valor={String(data.abaixo_minimo)}
          detalhe="produtos para repor"
          icone={PackageX}
          alerta={data.abaixo_minimo > 0}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="titulo-marca text-base">Vendas dos últimos 7 dias</CardTitle>
              <p className="text-sm text-muted-foreground">Média diária de {moeda(media7)}</p>
            </div>
          </CardHeader>
          <CardContent className="h-72 pl-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={grafico} margin={{ left: 8, right: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="dia" tickLine={false} axisLine={false} fontSize={12} tick={{ fill: "var(--muted-foreground)" }} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  width={70}
                  tick={{ fill: "var(--muted-foreground)" }}
                  tickFormatter={(v: number) => `R$ ${numero(v / 1000)}k`}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 13 }}
                  formatter={(valor) => [moeda(Number(valor)), "Total"]}
                />
                <Bar dataKey="total" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Lista
          titulo="Estoque abaixo do mínimo"
          link="/estoque"
          vazio="Nenhum item abaixo do mínimo."
          itens={data.itens_abaixo_minimo.map((p) => ({
            id: p.id,
            principal: p.nome,
            secundario: `${p.codigo} · mínimo ${p.estoque_minimo} ${p.unidade}`,
            direita: (
              <Badge variant={p.estoque_atual <= p.estoque_minimo / 2 ? "destructive" : "outline"} className="tabular-nums">
                {p.estoque_atual} {p.unidade}
              </Badge>
            ),
          }))}
        />
      </div>

      <Lista
        titulo="Contas vencendo hoje"
        link="/financeiro"
        vazio="Nenhuma conta vence hoje."
        itens={data.contas_hoje.map((c) => ({
          id: c.id,
          principal: c.descricao,
          secundario: c.fornecedor_nome ?? c.cliente_nome ?? c.categoria,
          direita: (
            <div className="flex items-center gap-3">
              <Badge variant="outline" className={c.tipo === "pagar" ? "border-primary/40 text-primary" : "border-success/40 text-success"}>
                {c.tipo === "pagar" ? "A pagar" : "A receber"}
              </Badge>
              <span className="w-28 text-right font-semibold tabular-nums">{moeda(c.valor)}</span>
            </div>
          ),
        }))}
      />
    </div>
  )
}

function Indicador(props: {
  titulo: string
  valor: string
  detalhe: string
  icone: LucideIcon
  destaque?: boolean
  alerta?: boolean
}) {
  const { titulo, valor, detalhe, icone: Icone, destaque, alerta } = props
  return (
    <Card className={cn("relative overflow-hidden py-0", destaque && "fundo-carbono border-transparent text-white")}>
      {destaque && <div className="faixas-marca pointer-events-none absolute -right-12 top-0 h-full w-44 opacity-30" />}
      <CardContent className="relative flex items-start justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className={cn("text-sm font-medium", destaque ? "text-white/70" : "text-muted-foreground")}>{titulo}</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-tight">{valor}</p>
          <p className={cn("mt-1 truncate text-xs", destaque ? "text-white/55" : "text-muted-foreground")}>{detalhe}</p>
        </div>
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            destaque ? "bg-primary text-white" : alerta ? "bg-primary/10 text-primary" : "bg-muted text-foreground/70",
          )}
        >
          {alerta && !destaque ? <AlertTriangle className="size-5" /> : <Icone className="size-5" />}
        </div>
      </CardContent>
    </Card>
  )
}

function Lista(props: {
  titulo: string
  link: string
  vazio: string
  itens: { id: string; principal: string; secundario: string; direita: ReactNode }[]
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="titulo-marca text-base">{props.titulo}</CardTitle>
        <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
          <Link to={props.link}>
            Ver tudo <ArrowRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        {props.itens.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{props.vazio}</p>
        ) : (
          <ul className="divide-y">
            {props.itens.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{i.principal}</p>
                  <p className="truncate text-xs text-muted-foreground">{i.secundario}</p>
                </div>
                {i.direita}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function DashboardCarregando() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[118px] animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="h-96 animate-pulse rounded-xl bg-muted xl:col-span-2" />
        <div className="h-96 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  )
}
