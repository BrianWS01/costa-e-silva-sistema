import { useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { Plus } from "lucide-react"
import { STATUS_OS, type OrdemServicoDetalhada, type StatusOS } from "@/types"
import { dataHora, moeda } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import { usePermissao } from "@/stores/auth"
import { DataTable, DIREITA } from "@/components/data-table"
import { Cabecalho } from "@/components/comum"
import { Button } from "@/components/ui/button"
import { useOrdens } from "./hooks"
import { OsDialog } from "./OsDialog"
import { StatusOSBadge, ROTULO_STATUS_OS } from "./status"

export default function OrdensPage() {
  const podeEditar = usePermissao("os.editar")
  const { data: ordens, isLoading } = useOrdens()
  const [filtro, setFiltro] = useState<StatusOS | "abertas" | "todas">("abertas")
  const [form, setForm] = useState<{ aberto: boolean; item: OrdemServicoDetalhada | null }>({ aberto: false, item: null })

  const contagem = (s: StatusOS) => ordens?.filter((o) => o.status === s).length ?? 0
  const abertas = (o: OrdemServicoDetalhada) => o.status !== "entregue" && o.status !== "cancelada"
  const lista = useMemo(
    () => ordens?.filter((o) => (filtro === "todas" ? true : filtro === "abertas" ? abertas(o) : o.status === filtro)),
    [ordens, filtro],
  )

  const colunas = useMemo<ColumnDef<OrdemServicoDetalhada>[]>(
    () => [
      { accessorKey: "numero", header: "Nº", cell: ({ row }) => <span className="font-semibold">#{row.original.numero}</span> },
      {
        id: "veiculo",
        accessorFn: (o) => `${o.veiculo.placa} ${o.veiculo.marca} ${o.veiculo.modelo}`,
        header: "Veículo",
        cell: ({ row }) => (
          <div>
            <span className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold">{row.original.veiculo.placa}</span>
            <span className="ml-2 text-sm">
              {row.original.veiculo.marca} {row.original.veiculo.modelo}
            </span>
          </div>
        ),
      },
      { accessorKey: "cliente_nome", header: "Cliente" },
      { accessorKey: "defeito_relatado", header: "Relato", cell: ({ row }) => <span className="line-clamp-1 text-muted-foreground">{row.original.defeito_relatado}</span> },
      { accessorKey: "mecanico_nome", header: "Mecânico", cell: ({ row }) => row.original.mecanico_nome ?? <span className="text-muted-foreground">—</span> },
      { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusOSBadge status={row.original.status} /> },
      { accessorKey: "total", header: "Total", meta: DIREITA, cell: ({ row }) => <span className="tabular-nums">{moeda(row.original.total)}</span> },
      { accessorKey: "criado_em", header: "Aberta em", cell: ({ row }) => dataHora(row.original.criado_em) },
    ],
    [],
  )

  const filtros: { valor: typeof filtro; rotulo: string; qtd?: number }[] = [
    { valor: "abertas", rotulo: "Em aberto", qtd: ordens?.filter(abertas).length },
    ...STATUS_OS.map((s) => ({ valor: s, rotulo: ROTULO_STATUS_OS[s], qtd: contagem(s) })),
    { valor: "todas", rotulo: "Todas" },
  ]

  return (
    <div className="space-y-4">
      <Cabecalho descricao="Entrada do carro, orçamento, serviço e entrega. Clique numa OS para abrir.">
        {podeEditar && (
          <Button onClick={() => setForm({ aberto: true, item: null })}>
            <Plus /> Nova OS
          </Button>
        )}
      </Cabecalho>
      <div className="flex flex-wrap gap-1.5">
        {filtros.map((f) => (
          <button
            key={f.valor}
            onClick={() => setFiltro(f.valor)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              filtro === f.valor ? "border-primary bg-primary text-white" : "bg-card hover:bg-muted",
            )}
          >
            {f.rotulo}
            {f.qtd !== undefined && <span className="ml-1.5 opacity-70">{f.qtd}</span>}
          </button>
        ))}
      </div>
      <DataTable
        dados={lista}
        colunas={colunas}
        carregando={isLoading}
        busca="Buscar por placa, cliente ou modelo"
        vazio="Nenhuma OS neste filtro."
        onLinha={(o) => setForm({ aberto: true, item: o })}
      />
      <OsDialog aberto={form.aberto} item={form.item} onFechar={() => setForm({ aberto: false, item: null })} />
    </div>
  )
}
