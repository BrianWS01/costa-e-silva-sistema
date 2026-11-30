import { useState, type ReactNode } from "react"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type FilterFn,
  type SortingState,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from "lucide-react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"

const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

/** Busca em todos os campos do registro, sem diferenciar acentos. */
const filtroGlobal: FilterFn<unknown> = (row, _coluna, valor: string) =>
  normalizar(JSON.stringify(row.original)).includes(normalizar(valor))

interface Props<T> {
  dados: T[] | undefined
  colunas: ColumnDef<T>[]
  carregando?: boolean
  /** Placeholder da busca; sem ele, a busca não aparece. */
  busca?: string
  /** Filtros e botões à direita da busca. */
  barra?: ReactNode
  porPagina?: number
  vazio?: string
  onLinha?: (item: T) => void
  destacarLinha?: (item: T) => string | undefined
}

export function DataTable<T>({
  dados,
  colunas,
  carregando,
  busca,
  barra,
  porPagina = 12,
  vazio = "Nenhum registro encontrado.",
  onLinha,
  destacarLinha,
}: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [globalFilter, setGlobalFilter] = useState("")

  const tabela = useReactTable({
    data: dados ?? [],
    columns: colunas,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: filtroGlobal as FilterFn<T>,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: porPagina } },
    autoResetPageIndex: true,
  })

  const total = tabela.getFilteredRowModel().rows.length
  const { pageIndex, pageSize } = tabela.getState().pagination
  const inicio = total === 0 ? 0 : pageIndex * pageSize + 1
  const fim = Math.min(total, (pageIndex + 1) * pageSize)

  return (
    <div className="space-y-3">
      {(busca || barra) && (
        <div className="flex flex-wrap items-center gap-2">
          {busca && (
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} placeholder={busca} className="pl-9" />
            </div>
          )}
          {barra}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
            {tabela.getHeaderGroups().map((g) => (
              <tr key={g.id}>
                {g.headers.map((h) => {
                  const ordem = h.column.getIsSorted()
                  const alinhar = (h.column.columnDef.meta as { alinhar?: string } | undefined)?.alinhar
                  return (
                    <th key={h.id} className={cn("whitespace-nowrap px-4 py-2.5 text-left font-medium", alinhar === "direita" && "text-right")}>
                      {h.isPlaceholder ? null : h.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={h.column.getToggleSortingHandler()}
                          className={cn("inline-flex items-center gap-1 uppercase hover:text-foreground", alinhar === "direita" && "flex-row-reverse")}
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {ordem === "asc" ? <ArrowUp className="size-3" /> : ordem === "desc" ? <ArrowDown className="size-3" /> : null}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {carregando ? (
              Array.from({ length: 6 }, (_, i) => (
                <tr key={i} className="border-t">
                  <td colSpan={colunas.length} className="px-4 py-3">
                    <div className="h-4 animate-pulse rounded bg-muted" />
                  </td>
                </tr>
              ))
            ) : tabela.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={colunas.length} className="px-4 py-12 text-center text-muted-foreground">
                  {vazio}
                </td>
              </tr>
            ) : (
              tabela.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onLinha ? () => onLinha(row.original) : undefined}
                  className={cn("border-t transition-colors hover:bg-muted/40", onLinha && "cursor-pointer", destacarLinha?.(row.original))}
                >
                  {row.getVisibleCells().map((cell) => {
                    const alinhar = (cell.column.columnDef.meta as { alinhar?: string } | undefined)?.alinhar
                    return (
                      <td key={cell.id} className={cn("px-4 py-2.5", alinhar === "direita" && "text-right tabular-nums")}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    )
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total ? `${inicio}–${fim} de ${total}` : ""}</span>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="size-8" onClick={() => tabela.previousPage()} disabled={!tabela.getCanPreviousPage()} aria-label="Página anterior">
            <ChevronLeft />
          </Button>
          <span className="px-2 tabular-nums">
            {pageIndex + 1} / {Math.max(1, tabela.getPageCount())}
          </span>
          <Button variant="outline" size="icon" className="size-8" onClick={() => tabela.nextPage()} disabled={!tabela.getCanNextPage()} aria-label="Próxima página">
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Meta para alinhar coluna numérica à direita. */
export const DIREITA = { alinhar: "direita" } as const
