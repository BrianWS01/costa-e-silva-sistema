import { Minus, PackageSearch, Plus, Trash2 } from "lucide-react"
import { totalItem, useCarrinho } from "@/stores/carrinho"
import { moeda, numero } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

export function Carrinho({ onAlterarQuantidade }: { onAlterarQuantidade: (produtoId: string, quantidade: number) => void }) {
  const { itens, selecionadoId, selecionar, remover } = useCarrinho()

  if (itens.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
        <div className="flex size-16 items-center justify-center rounded-full bg-muted">
          <PackageSearch className="size-8" />
        </div>
        <div>
          <p className="font-medium text-foreground">Nenhum item na venda</p>
          <p className="text-sm">Passe o leitor de código de barras ou digite o código ou nome do produto.</p>
        </div>
      </div>
    )
  }

  return (
    <table className="w-full table-fixed text-sm">
      <thead className="sticky top-0 z-10 bg-muted/90 text-xs uppercase tracking-wide text-muted-foreground backdrop-blur">
        <tr>
          <th className="w-10 py-2.5 pl-4 text-left font-medium">#</th>
          <th className="py-2.5 text-left font-medium">Descrição</th>
          <th className="w-36 py-2.5 text-center font-medium">Qtd.</th>
          <th className="hidden w-28 py-2.5 text-right font-medium lg:table-cell">Unitário</th>
          <th className="hidden w-24 py-2.5 text-right font-medium lg:table-cell">Desconto</th>
          <th className="w-28 py-2.5 text-right font-medium">Total</th>
          <th className="w-12 py-2.5 pr-3" />
        </tr>
      </thead>
      <tbody>
        {itens.map((item, i) => {
          const sel = item.produto.id === selecionadoId
          return (
            <tr
              key={item.produto.id}
              onClick={() => selecionar(item.produto.id)}
              className={cn("cursor-pointer border-b transition-colors", sel ? "bg-primary/[0.06]" : "hover:bg-muted/50")}
            >
              <td className="relative py-2.5 pl-4 tabular-nums text-muted-foreground">
                {sel && <span className="absolute inset-y-1 left-0 w-1 rounded-r bg-primary" />}
                {i + 1}
              </td>
              <td className="py-2.5 pr-2">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{item.produto.nome}</span>
                  {item.produto.tipo === "servico" && (
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      Serviço
                    </Badge>
                  )}
                </div>
                <div className="font-mono text-xs text-muted-foreground">{item.produto.codigo}</div>
              </td>
              <td className="py-2.5">
                <div className="mx-auto flex w-fit items-center rounded-md border bg-card" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Diminuir"
                    className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30"
                    disabled={item.quantidade <= 1}
                    onClick={() => onAlterarQuantidade(item.produto.id, item.quantidade - 1)}
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-12 text-center font-semibold tabular-nums">
                    {numero(item.quantidade)}
                    <span className="ml-0.5 text-[10px] font-normal text-muted-foreground">{item.produto.unidade}</span>
                  </span>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Aumentar"
                    className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                    onClick={() => onAlterarQuantidade(item.produto.id, item.quantidade + 1)}
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
              </td>
              <td className="hidden py-2.5 text-right tabular-nums lg:table-cell">{moeda(item.produto.preco_venda)}</td>
              <td className="hidden py-2.5 text-right tabular-nums text-primary lg:table-cell">
                {item.desconto > 0 ? `−${moeda(item.desconto)}` : <span className="text-muted-foreground">—</span>}
              </td>
              <td className="py-2.5 text-right font-semibold tabular-nums">{moeda(totalItem(item))}</td>
              <td className="py-2.5 pr-3 text-right">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Remover item"
                  onClick={(e) => {
                    e.stopPropagation()
                    remover(item.produto.id)
                  }}
                  className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
