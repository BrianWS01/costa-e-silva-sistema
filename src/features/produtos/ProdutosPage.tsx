import { useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { Plus } from "lucide-react"
import type { Produto, TipoProduto } from "@/types"
import { usePermissao } from "@/stores/auth"
import { moeda } from "@/lib/formatters"
import { DataTable, DIREITA } from "@/components/data-table"
import { Cabecalho, SelectNativo } from "@/components/comum"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { useCategorias, useProdutos } from "./hooks"
import { ProdutoDialog } from "./ProdutoDialog"

export default function ProdutosPage() {
  const podeEditar = usePermissao("produtos.editar")
  const verCusto = usePermissao("produtos.ver_custo")
  const [tipo, setTipo] = useState<TipoProduto | "">("")
  const [categoria, setCategoria] = useState("")
  const [abaixoMinimo, setAbaixoMinimo] = useState(false)
  const [editando, setEditando] = useState<Produto | null>(null)
  const [aberto, setAberto] = useState(false)

  const { data: produtos, isLoading } = useProdutos({ tipo: tipo || undefined, categoria: categoria || undefined, abaixoMinimo })
  const { data: categorias = [] } = useCategorias()

  const colunas = useMemo<ColumnDef<Produto>[]>(
    () => ([
      { accessorKey: "codigo", header: "Código", cell: ({ row }) => <span className="font-mono text-xs">{row.original.codigo}</span> },
      {
        accessorKey: "nome",
        header: "Produto / serviço",
        cell: ({ row }) => (
          <div className="min-w-56">
            <div className="font-medium">{row.original.nome}</div>
            <div className="text-xs text-muted-foreground">{row.original.categoria}</div>
          </div>
        ),
      },
      {
        accessorKey: "tipo",
        header: "Tipo",
        cell: ({ row }) => <Badge variant="outline">{row.original.tipo === "servico" ? "Serviço" : "Produto"}</Badge>,
      },
      {
        accessorKey: "estoque_atual",
        header: "Estoque",
        meta: DIREITA,
        cell: ({ row }) => {
          const p = row.original
          if (p.tipo === "servico") return <span className="text-muted-foreground">—</span>
          const baixo = p.estoque_atual < p.estoque_minimo
          return (
            <span className={baixo ? "font-semibold text-primary" : ""}>
              {p.estoque_atual} {p.unidade}
              {baixo && <span className="ml-1 text-[10px] font-normal">(mín. {p.estoque_minimo})</span>}
            </span>
          )
        },
      },
      { accessorKey: "preco_custo", header: "Custo", meta: DIREITA, cell: ({ row }) => moeda(row.original.preco_custo) },
      {
        accessorKey: "preco_venda",
        header: "Venda",
        meta: DIREITA,
        cell: ({ row }) => <span className="font-semibold">{moeda(row.original.preco_venda)}</span>,
      },
      {
        id: "margem",
        header: "Margem",
        meta: DIREITA,
        accessorFn: (p) => (p.preco_custo ? (p.preco_venda - p.preco_custo) / p.preco_venda : 1),
        cell: ({ getValue }) => <span className="text-muted-foreground">{Math.round(Number(getValue()) * 100)}%</span>,
      },
      {
        accessorKey: "ativo",
        header: "Status",
        cell: ({ row }) =>
          row.original.ativo ? <Badge variant="outline" className="border-success/30 text-success">Ativo</Badge> : <Badge variant="secondary">Inativo</Badge>,
      },
    ] satisfies ColumnDef<Produto>[]).filter((c) => verCusto || (c.id !== "margem" && !("accessorKey" in c && c.accessorKey === "preco_custo"))),
    [verCusto],
  )

  const abrir = (p: Produto | null) => {
    setEditando(p)
    setAberto(true)
  }

  return (
    <div className="space-y-4">
      <Cabecalho descricao={podeEditar ? "Cadastro de peças, insumos e serviços. Clique numa linha para editar." : "Consulta de peças, preços e estoque."}>
        {podeEditar && (
          <Button onClick={() => abrir(null)}>
            <Plus /> Novo cadastro
          </Button>
        )}
      </Cabecalho>

      <DataTable
        dados={produtos}
        colunas={colunas}
        carregando={isLoading}
        busca="Buscar por código, nome ou código de barras"
        onLinha={podeEditar ? abrir : undefined}
        barra={
          <>
            <SelectNativo className="w-36" value={tipo} onChange={(e) => setTipo(e.target.value as TipoProduto | "")} aria-label="Tipo">
              <option value="">Todos os tipos</option>
              <option value="produto">Produtos</option>
              <option value="servico">Serviços</option>
            </SelectNativo>
            <SelectNativo className="w-48" value={categoria} onChange={(e) => setCategoria(e.target.value)} aria-label="Categoria">
              <option value="">Todas as categorias</option>
              {categorias.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectNativo>
            <label className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
              <Checkbox checked={abaixoMinimo} onCheckedChange={(c) => setAbaixoMinimo(c === true)} />
              Abaixo do mínimo
            </label>
          </>
        }
      />

      <ProdutoDialog aberto={aberto} produto={editando} onFechar={() => setAberto(false)} />
    </div>
  )
}
