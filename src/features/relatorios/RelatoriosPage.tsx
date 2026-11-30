import { useMemo, useState, type ReactNode } from "react"
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { FileDown, FileSpreadsheet } from "lucide-react"
import { data as fmtData, deInputData, moeda, numero } from "@/lib/formatters"
import { exportarCsv, exportarPdf, type ColunaExport } from "@/lib/exportar"
import { cn } from "@/lib/utils"
import { CartaoNumero } from "@/components/comum"
import { FiltroPeriodo, paraFiltro, periodoPadrao, type Periodo } from "@/components/periodo"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useContas } from "@/features/financeiro/hooks"
import { useVendas } from "./hooks"
import { balanco, recebimentos, vendasPorDia, vendasPorForma, vendasPorProduto, vendasPorVendedor } from "./calculos"

type Formato = "moeda" | "numero" | "pct" | "texto"
type Coluna<T> = ColunaExport<T> & { formato?: Formato }

const fmt = (v: string | number, f: Formato = "texto") =>
  typeof v === "string" ? v : f === "moeda" ? moeda(v) : f === "pct" ? `${numero(v)}%` : numero(v)

const ABAS = [
  { id: "dia", rotulo: "Vendas por período" },
  { id: "produto", rotulo: "Por produto" },
  { id: "vendedor", rotulo: "Por vendedor" },
  { id: "forma", rotulo: "Por forma de pagamento" },
  { id: "recebimentos", rotulo: "Recebimentos" },
  { id: "balanco", rotulo: "Balanço" },
  { id: "mais", rotulo: "Mais vendidos" },
] as const
type Aba = (typeof ABAS)[number]["id"]

const CORES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]

export default function RelatoriosPage() {
  const [periodo, setPeriodo] = useState<Periodo>(periodoPadrao("30d"))
  const [aba, setAba] = useState<Aba>("dia")
  const filtro = paraFiltro(periodo)
  const { data: vendas = [], isLoading } = useVendas(filtro)
  const { data: contas = [] } = useContas()
  const textoPeriodo = `Período: ${fmtData(deInputData(periodo.inicio))} a ${fmtData(deInputData(periodo.fim))}`

  const total = vendas.reduce((s, v) => s + v.total, 0)
  const calculado = useMemo(
    () => ({
      dia: vendasPorDia(vendas),
      produto: vendasPorProduto(vendas),
      vendedor: vendasPorVendedor(vendas),
      forma: vendasPorForma(vendas),
      recebimentos: recebimentos(contas, filtro.inicio, filtro.fim),
      balanco: balanco(vendas, contas, filtro.inicio, filtro.fim),
    }),
    [vendas, contas, filtro.inicio, filtro.fim],
  )
  const maisVendidos = calculado.produto
    .filter((p) => p.tipo === "Produto")
    .sort((a, b) => b.quantidade - a.quantidade)
    .slice(0, 15)

  return (
    <div className="space-y-4">
      <FiltroPeriodo valor={periodo} onChange={setPeriodo} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoNumero titulo="Faturamento" valor={moeda(total)} />
        <CartaoNumero titulo="Vendas" valor={String(vendas.length)} />
        <CartaoNumero titulo="Ticket médio" valor={moeda(vendas.length ? total / vendas.length : 0)} />
        <CartaoNumero titulo="Resultado (balanço)" valor={moeda(calculado.balanco.resultado)} tom={calculado.balanco.resultado >= 0 ? "positivo" : "negativo"} />
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setAba(a.id)}
            className={cn(
              "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              aba === a.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      {aba === "dia" && (
        <Relatorio
          titulo="Vendas por período"
          nome="vendas-por-dia"
          periodo={textoPeriodo}
          carregando={isLoading}
          linhas={calculado.dia}
          colunas={[
            { titulo: "Data", valor: (l) => l.dia },
            { titulo: "Vendas", valor: (l) => l.vendas, numerico: true, formato: "numero" },
            { titulo: "Itens", valor: (l) => l.itens, numerico: true, formato: "numero" },
            { titulo: "Descontos", valor: (l) => l.descontos, numerico: true, formato: "moeda" },
            { titulo: "Ticket médio", valor: (l) => l.ticket, numerico: true, formato: "moeda" },
            { titulo: "Total", valor: (l) => l.total, numerico: true, formato: "moeda" },
          ]}
          resumo={[
            ["Vendas", String(vendas.length)],
            ["Faturamento", moeda(total)],
          ]}
          grafico={
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={calculado.dia}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="dia" tickFormatter={(d: string) => d.slice(0, 5)} fontSize={11} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }} minTickGap={10} />
                <YAxis fontSize={11} width={60} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }} tickFormatter={(v: number) => `${numero(v / 1000)}k`} />
                <Tooltip cursor={{ fill: "var(--muted)" }} formatter={(v) => [moeda(Number(v)), "Total"]} contentStyle={{ borderRadius: 8, fontSize: 13 }} />
                <Bar dataKey="total" fill="var(--chart-1)" radius={[3, 3, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          }
        />
      )}

      {aba === "produto" && (
        <Relatorio
          titulo="Vendas por produto e serviço"
          nome="vendas-por-produto"
          periodo={textoPeriodo}
          carregando={isLoading}
          linhas={calculado.produto}
          colunas={[
            { titulo: "Código", valor: (l) => l.codigo },
            { titulo: "Descrição", valor: (l) => l.nome },
            { titulo: "Tipo", valor: (l) => l.tipo },
            { titulo: "Quantidade", valor: (l) => l.quantidade, numerico: true, formato: "numero" },
            { titulo: "Faturamento", valor: (l) => l.faturamento, numerico: true, formato: "moeda" },
            { titulo: "% do total", valor: (l) => l.participacao, numerico: true, formato: "pct" },
          ]}
          resumo={[["Faturamento", moeda(total)]]}
        />
      )}

      {aba === "vendedor" && (
        <Relatorio
          titulo="Vendas por vendedor"
          nome="vendas-por-vendedor"
          periodo={textoPeriodo}
          carregando={isLoading}
          linhas={calculado.vendedor}
          colunas={[
            { titulo: "Vendedor", valor: (l) => l.vendedor },
            { titulo: "Vendas", valor: (l) => l.vendas, numerico: true, formato: "numero" },
            { titulo: "Ticket médio", valor: (l) => l.ticket, numerico: true, formato: "moeda" },
            { titulo: "Total", valor: (l) => l.total, numerico: true, formato: "moeda" },
            { titulo: "% do total", valor: (l) => l.participacao, numerico: true, formato: "pct" },
          ]}
          resumo={[["Faturamento", moeda(total)]]}
        />
      )}

      {aba === "forma" && (
        <Relatorio
          titulo="Vendas por forma de pagamento"
          nome="vendas-por-forma"
          periodo={textoPeriodo}
          carregando={isLoading}
          linhas={calculado.forma}
          colunas={[
            { titulo: "Forma", valor: (l) => l.forma },
            { titulo: "Pagamentos", valor: (l) => l.quantidade, numerico: true, formato: "numero" },
            { titulo: "Valor", valor: (l) => l.valor, numerico: true, formato: "moeda" },
            { titulo: "% do total", valor: (l) => l.participacao, numerico: true, formato: "pct" },
          ]}
          grafico={
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={calculado.forma} dataKey="valor" nameKey="forma" innerRadius="55%" outerRadius="85%" paddingAngle={2} label={({ name }) => String(name)}>
                  {calculado.forma.map((f, i) => (
                    <Cell key={f.chave} fill={CORES[i % CORES.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => moeda(Number(v))} contentStyle={{ borderRadius: 8, fontSize: 13 }} />
              </PieChart>
            </ResponsiveContainer>
          }
        />
      )}

      {aba === "recebimentos" && (
        <Relatorio
          titulo="Recebimentos de crediário"
          nome="recebimentos"
          periodo={textoPeriodo}
          linhas={calculado.recebimentos}
          colunas={[
            { titulo: "Recebido em", valor: (l) => l.data },
            { titulo: "Descrição", valor: (l) => l.descricao },
            { titulo: "Cliente", valor: (l) => l.cliente },
            { titulo: "Valor", valor: (l) => l.valor, numerico: true, formato: "moeda" },
          ]}
          resumo={[["Total recebido", moeda(calculado.recebimentos.reduce((s, l) => s + l.valor, 0))]]}
          vazio="Nenhum recebimento de crediário no período."
        />
      )}

      {aba === "balanco" && (
        <Relatorio
          titulo="Balanço simples (receitas x despesas)"
          nome="balanco"
          periodo={textoPeriodo}
          linhas={calculado.balanco.linhas}
          colunas={[
            { titulo: "Grupo", valor: (l) => l.grupo },
            { titulo: "Categoria", valor: (l) => l.categoria },
            { titulo: "Valor", valor: (l) => l.valor, numerico: true, formato: "moeda" },
          ]}
          destacar={(l) => (l.grupo === "Despesas" ? "text-primary" : "text-success")}
          resumo={[
            ["Receitas", moeda(calculado.balanco.totalReceitas)],
            ["Despesas", moeda(calculado.balanco.totalDespesas)],
            ["Resultado", moeda(calculado.balanco.resultado)],
          ]}
        />
      )}

      {aba === "mais" && (
        <Relatorio
          titulo="Produtos mais vendidos (quantidade)"
          nome="mais-vendidos"
          periodo={textoPeriodo}
          carregando={isLoading}
          linhas={maisVendidos}
          colunas={[
            { titulo: "Posição", valor: (l) => `${maisVendidos.indexOf(l) + 1}º` },
            { titulo: "Código", valor: (l) => l.codigo },
            { titulo: "Produto", valor: (l) => l.nome },
            { titulo: "Quantidade", valor: (l) => l.quantidade, numerico: true, formato: "numero" },
            { titulo: "Faturamento", valor: (l) => l.faturamento, numerico: true, formato: "moeda" },
          ]}
          grafico={
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={maisVendidos.slice(0, 8)} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" fontSize={11} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }} />
                <YAxis type="category" dataKey="codigo" width={56} fontSize={11} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }} />
                <Tooltip cursor={{ fill: "var(--muted)" }} formatter={(v) => [numero(Number(v)), "Quantidade"]} labelFormatter={(c) => maisVendidos.find((m) => m.codigo === c)?.nome ?? String(c)} contentStyle={{ borderRadius: 8, fontSize: 13 }} />
                <Bar dataKey="quantidade" fill="var(--chart-1)" radius={[0, 3, 3, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          }
        />
      )}
    </div>
  )
}

function Relatorio<T>(props: {
  titulo: string
  nome: string
  periodo: string
  linhas: T[]
  colunas: Coluna<T>[]
  resumo?: [string, string][]
  grafico?: ReactNode
  carregando?: boolean
  vazio?: string
  destacar?: (l: T) => string
}) {
  const { titulo, nome, periodo, linhas, colunas, resumo, grafico } = props
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="titulo-marca text-base">{titulo}</CardTitle>
          <p className="text-sm text-muted-foreground">{periodo}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={!linhas.length} onClick={() => exportarCsv(nome, colunas, linhas)}>
            <FileSpreadsheet /> CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!linhas.length}
            onClick={() => exportarPdf({ nome, titulo, subtitulo: periodo, colunas, linhas, resumo, paisagem: colunas.length > 5 })}
          >
            <FileDown /> PDF
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {grafico && linhas.length > 0 && <div className="h-64">{grafico}</div>}
        <div className="max-h-[28rem] overflow-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                {colunas.map((c) => (
                  <th key={c.titulo} className={cn("whitespace-nowrap px-3 py-2 font-medium", c.numerico ? "text-right" : "text-left")}>
                    {c.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {props.carregando ? (
                <tr>
                  <td colSpan={colunas.length} className="px-3 py-10 text-center text-muted-foreground">
                    Carregando…
                  </td>
                </tr>
              ) : linhas.length === 0 ? (
                <tr>
                  <td colSpan={colunas.length} className="px-3 py-10 text-center text-muted-foreground">
                    {props.vazio ?? "Sem dados no período."}
                  </td>
                </tr>
              ) : (
                linhas.map((l, i) => (
                  <tr key={i} className="border-t">
                    {colunas.map((c) => (
                      <td key={c.titulo} className={cn("px-3 py-2", c.numerico && "text-right tabular-nums", c.formato === "moeda" && props.destacar?.(l))}>
                        {fmt(c.valor(l), c.formato)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {resumo && linhas.length > 0 && (
          <dl className="ml-auto w-full max-w-xs space-y-1 text-sm">
            {resumo.map(([r, v], i) => (
              <div key={r} className={cn("flex justify-between", i === resumo.length - 1 && "border-t pt-1 font-semibold")}>
                <dt className="text-muted-foreground">{r}</dt>
                <dd className="tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  )
}
