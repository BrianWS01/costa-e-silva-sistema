import { useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { eachDayOfInterval, format } from "date-fns"
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, CheckCircle2, CircleDollarSign, Clock, MoreHorizontal, Plus, Scale } from "lucide-react"
import type { ContaDetalhada, StatusConta, TipoConta } from "@/types"
import { data, deInputData, moeda, numero } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import { DataTable, DIREITA } from "@/components/data-table"
import { CartaoNumero, SelectNativo, StatusContaBadge } from "@/components/comum"
import { FiltroPeriodo, paraFiltro, periodoPadrao, type Periodo } from "@/components/periodo"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useVendas } from "@/features/relatorios/hooks"
import { useCancelarConta, useContas } from "./hooks"
import { BaixaDialog, NovaContaDialog } from "./ContaDialogs"
import { toast } from "sonner"

export default function FinanceiroPage() {
  const [periodo, setPeriodo] = useState<Periodo>(periodoPadrao("mes"))
  const [status, setStatus] = useState<StatusConta | "">("")
  const [baixa, setBaixa] = useState<ContaDetalhada | null>(null)
  const [nova, setNova] = useState<TipoConta | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FiltroPeriodo valor={periodo} onChange={setPeriodo} />
        <SelectNativo className="w-40" value={status} onChange={(e) => setStatus(e.target.value as StatusConta | "")} aria-label="Status">
          <option value="">Todos os status</option>
          <option value="aberta">Em aberto</option>
          <option value="atrasada">Atrasadas</option>
          <option value="paga">Pagas</option>
          <option value="cancelada">Canceladas</option>
        </SelectNativo>
      </div>

      <Tabs defaultValue="receber">
        <TabsList>
          <TabsTrigger value="receber">Contas a receber</TabsTrigger>
          <TabsTrigger value="pagar">Contas a pagar</TabsTrigger>
          <TabsTrigger value="fluxo">Fluxo de caixa</TabsTrigger>
        </TabsList>
        {(["receber", "pagar"] as const).map((tipo) => (
          <TabsContent key={tipo} value={tipo} className="mt-3">
            <ListaContas tipo={tipo} periodo={periodo} status={status} onBaixar={setBaixa} onNova={() => setNova(tipo)} />
          </TabsContent>
        ))}
        <TabsContent value="fluxo" className="mt-3">
          <FluxoCaixa periodo={periodo} />
        </TabsContent>
      </Tabs>

      <BaixaDialog conta={baixa} onFechar={() => setBaixa(null)} />
      <NovaContaDialog tipo={nova} onFechar={() => setNova(null)} />
    </div>
  )
}

function ListaContas(props: { tipo: TipoConta; periodo: Periodo; status: StatusConta | ""; onBaixar: (c: ContaDetalhada) => void; onNova: () => void }) {
  const { tipo, periodo, status, onBaixar } = props
  const { data: contas, isLoading } = useContas({ tipo, ...paraFiltro(periodo), status: status || undefined })
  // Atrasadas aparecem sempre, mesmo vencidas antes do período escolhido.
  const { data: atrasadasTodas = [] } = useContas({ tipo, status: "atrasada" })
  const cancelar = useCancelarConta()
  const receber = tipo === "receber"

  const lista = contas ?? []
  const somar = (s: StatusConta) => lista.filter((c) => c.status === s).reduce((t, c) => t + c.valor, 0)

  const colunas = useMemo<ColumnDef<ContaDetalhada>[]>(
    () => [
      { accessorKey: "vencimento", header: "Vencimento", cell: ({ row }) => <span className="whitespace-nowrap">{data(row.original.vencimento)}</span> },
      {
        accessorKey: "descricao",
        header: "Descrição",
        cell: ({ row }) => (
          <div className="min-w-48">
            <div className="font-medium">{row.original.descricao}</div>
            <div className="text-xs text-muted-foreground">{row.original.cliente_nome ?? row.original.fornecedor_nome ?? "—"}</div>
          </div>
        ),
      },
      { accessorKey: "categoria", header: "Categoria" },
      { accessorKey: "valor", header: "Valor", meta: DIREITA, cell: ({ row }) => <span className="font-semibold">{moeda(row.original.valor)}</span> },
      { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusContaBadge status={row.original.status} /> },
      {
        accessorKey: "data_pagamento",
        header: receber ? "Recebido em" : "Pago em",
        cell: ({ row }) => <span className="text-muted-foreground">{data(row.original.data_pagamento)}</span>,
      },
      {
        id: "acoes",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const c = row.original
          if (c.status === "paga" || c.status === "cancelada") return null
          return (
            <div className="flex justify-end gap-1">
              <Button size="sm" variant="outline" onClick={() => onBaixar(c)}>
                <CheckCircle2 /> {receber ? "Receber" : "Pagar"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="ghost" className="size-8" aria-label="Mais ações">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => cancelar.mutate(c.id, { onSuccess: () => toast("Conta cancelada."), onError: (e) => toast.error(e.message) })}
                  >
                    Cancelar conta
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [receber, onBaixar, cancelar],
  )

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoNumero titulo="Em aberto no período" valor={moeda(somar("aberta"))} icone={Clock} />
        <CartaoNumero
          titulo="Atrasadas (todas)"
          valor={moeda(atrasadasTodas.reduce((t, c) => t + c.valor, 0))}
          detalhe={`${atrasadasTodas.length} conta(s)`}
          icone={AlertTriangle}
          tom={atrasadasTodas.length ? "negativo" : "padrao"}
        />
        <CartaoNumero titulo={receber ? "Recebidas no período" : "Pagas no período"} valor={moeda(somar("paga"))} icone={CheckCircle2} tom="positivo" />
        <CartaoNumero titulo="Total do período" valor={moeda(lista.filter((c) => c.status !== "cancelada").reduce((t, c) => t + c.valor, 0))} detalhe={`${lista.length} lançamento(s)`} icone={CircleDollarSign} />
      </div>
      <DataTable
        dados={contas}
        colunas={colunas}
        carregando={isLoading}
        busca={receber ? "Buscar por cliente ou descrição" : "Buscar por fornecedor ou descrição"}
        destacarLinha={(c) => (c.status === "atrasada" ? "bg-primary/[0.04]" : undefined)}
        vazio="Nenhuma conta neste período."
        barra={
          <Button className="ml-auto" onClick={props.onNova}>
            <Plus /> {receber ? "Nova conta a receber" : "Nova conta a pagar"}
          </Button>
        }
      />
    </div>
  )
}

function FluxoCaixa({ periodo }: { periodo: Periodo }) {
  const filtro = paraFiltro(periodo)
  const { data: vendas = [] } = useVendas(filtro)
  const { data: contas = [] } = useContas()

  const dados = useMemo(() => {
    const dias = eachDayOfInterval({ start: new Date(filtro.inicio), end: new Date(filtro.fim) })
    const chave = (iso: string) => format(new Date(iso), "yyyy-MM-dd")
    const mapa = new Map(dias.map((d) => [format(d, "yyyy-MM-dd"), { dia: format(d, "dd/MM"), vendas: 0, recebimentos: 0, pagamentos: 0 }]))

    for (const v of vendas) {
      const avista = v.pagamentos.filter((p) => p.forma !== "crediario").reduce((s, p) => s + p.valor, 0)
      const linha = mapa.get(chave(v.criado_em))
      if (linha) linha.vendas += avista
    }
    for (const c of contas) {
      if (c.status !== "paga" || !c.data_pagamento) continue
      const linha = mapa.get(chave(c.data_pagamento))
      if (!linha) continue
      if (c.tipo === "receber") linha.recebimentos += c.valor
      else linha.pagamentos += c.valor
    }
    const linhas = [...mapa.values()].map((l) => ({ ...l, entradas: l.vendas + l.recebimentos, saidas: l.pagamentos }))

    const dentro = (iso: string) => iso >= filtro.inicio && iso <= filtro.fim
    const previstoReceber = contas.filter((c) => c.tipo === "receber" && (c.status === "aberta" || c.status === "atrasada") && dentro(c.vencimento))
    const previstoPagar = contas.filter((c) => c.tipo === "pagar" && (c.status === "aberta" || c.status === "atrasada") && dentro(c.vencimento))
    return {
      linhas,
      entradas: linhas.reduce((s, l) => s + l.entradas, 0),
      saidas: linhas.reduce((s, l) => s + l.saidas, 0),
      vendas: linhas.reduce((s, l) => s + l.vendas, 0),
      recebimentos: linhas.reduce((s, l) => s + l.recebimentos, 0),
      aReceber: previstoReceber.reduce((s, c) => s + c.valor, 0),
      aPagar: previstoPagar.reduce((s, c) => s + c.valor, 0),
    }
  }, [vendas, contas, filtro.inicio, filtro.fim])

  const saldo = dados.entradas - dados.saidas

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoNumero titulo="Entradas realizadas" valor={moeda(dados.entradas)} detalhe={`Vendas ${moeda(dados.vendas)} · crediário ${moeda(dados.recebimentos)}`} icone={ArrowDownCircle} tom="positivo" />
        <CartaoNumero titulo="Saídas realizadas" valor={moeda(dados.saidas)} icone={ArrowUpCircle} tom="negativo" />
        <CartaoNumero titulo="Saldo do período" valor={moeda(saldo)} icone={Scale} tom={saldo >= 0 ? "positivo" : "negativo"} />
        <CartaoNumero
          titulo="Previsto em aberto"
          valor={moeda(dados.aReceber - dados.aPagar)}
          detalhe={`Receber ${moeda(dados.aReceber)} · Pagar ${moeda(dados.aPagar)}`}
          icone={Clock}
          tom="alerta"
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="titulo-marca text-base">Entradas x saídas por dia</CardTitle>
          <p className="text-sm text-muted-foreground">
            Entradas = vendas à vista (dinheiro, Pix, cartões) + crediário recebido. Saídas = contas pagas.
          </p>
        </CardHeader>
        <CardContent className="h-80 pl-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dados.linhas} margin={{ left: 8, right: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="dia" tickLine={false} axisLine={false} fontSize={11} tick={{ fill: "var(--muted-foreground)" }} minTickGap={12} />
              <YAxis tickLine={false} axisLine={false} fontSize={11} width={64} tick={{ fill: "var(--muted-foreground)" }} tickFormatter={(v: number) => `${numero(v / 1000)}k`} />
              <Tooltip cursor={{ fill: "var(--muted)" }} contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 13 }} formatter={(v) => moeda(Number(v))} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="entradas" name="Entradas" fill="var(--success)" radius={[3, 3, 0, 0]} maxBarSize={28} />
              <Bar dataKey="saidas" name="Saídas" fill="var(--chart-1)" radius={[3, 3, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <p className={cn("text-xs text-muted-foreground")}>
        Período: {data(deInputData(periodo.inicio))} a {data(deInputData(periodo.fim))}
      </p>
    </div>
  )
}
