import { CheckCircle2, Download, Eye, Printer, ShoppingCart } from "lucide-react"
import type { VendaDetalhada } from "@/types"
import { cupomNomeArquivo, gerarCupomPdf, imprimirPdf } from "@/lib/pdf"
import { moeda } from "@/lib/formatters"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface Props {
  venda: VendaDetalhada | null
  troco: number
  onNovaVenda: () => void
}

export function VendaConcluidaDialog({ venda, troco, onNovaVenda }: Props) {
  if (!venda) return null
  const cupom = () => gerarCupomPdf(venda, troco)

  return (
    <Dialog open onOpenChange={(o) => !o && onNovaVenda()}>
      <DialogContent
        className="sm:max-w-md"
        onKeyDown={(e) => {
          if (e.key.toLowerCase() === "p") {
            e.preventDefault()
            imprimirPdf(cupom())
          }
        }}
      >
        <DialogHeader className="items-center text-center">
          <div className="mb-2 flex size-14 items-center justify-center rounded-full bg-success/15 text-success">
            <CheckCircle2 className="size-8" />
          </div>
          <DialogTitle className="text-xl">Venda nº {venda.numero} concluída</DialogTitle>
          <DialogDescription>
            {venda.itens.length} item(ns) · {venda.cliente_nome ?? "consumidor"}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-lg bg-muted px-3 py-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Total</p>
            <p className="text-2xl font-bold tabular-nums">{moeda(venda.total)}</p>
          </div>
          <div className={troco > 0 ? "rounded-lg bg-success/15 px-3 py-3 text-success" : "rounded-lg bg-muted px-3 py-3"}>
            <p className="text-xs uppercase tracking-wide opacity-70">Troco</p>
            <p className="text-2xl font-bold tabular-nums">{moeda(troco)}</p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Button variant="outline" onClick={() => imprimirPdf(cupom())}>
            <Printer /> Imprimir <kbd className="text-[10px] opacity-60">P</kbd>
          </Button>
          <Button variant="outline" onClick={() => window.open(cupom().output("bloburl").toString(), "_blank")}>
            <Eye /> Visualizar
          </Button>
          <Button variant="outline" onClick={() => cupom().save(cupomNomeArquivo(venda))}>
            <Download /> Baixar
          </Button>
        </div>
        <Button size="lg" className="h-11" autoFocus onClick={onNovaVenda}>
          <ShoppingCart /> Nova venda <kbd className="text-xs opacity-70">Enter</kbd>
        </Button>
      </DialogContent>
    </Dialog>
  )
}
