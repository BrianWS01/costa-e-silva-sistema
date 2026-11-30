import { useEffect, useState } from "react"
import { toast } from "sonner"
import { calcularTotais, useCarrinho } from "@/stores/carrinho"
import { moeda } from "@/lib/formatters"
import { editarMoeda, lerMoeda } from "@/lib/moeda-input"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Alvo = "item" | "geral"
type Modo = "valor" | "percentual"

export function DescontoDialog({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const { itens, selecionadoId, descontoGeral, definirDescontoItem, definirDescontoGeral } = useCarrinho()
  const item = itens.find((i) => i.produto.id === selecionadoId) ?? null
  const totais = calcularTotais(itens, descontoGeral)

  const [alvo, setAlvo] = useState<Alvo>("item")
  const [modo, setModo] = useState<Modo>("percentual")
  const [texto, setTexto] = useState("")

  useEffect(() => {
    if (!aberto) return
    setAlvo(item ? "item" : "geral")
    setModo("percentual")
    setTexto("")
    // Reinicia só ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  const base = alvo === "item" && item ? Math.round(item.quantidade * item.produto.preco_venda * 100) / 100 : totais.subtotal
  const digitado = lerMoeda(texto)
  const valor = Math.round((modo === "percentual" ? (base * digitado) / 100 : digitado) * 100) / 100
  const atual = alvo === "item" && item ? item.desconto : descontoGeral

  const aplicar = (e: React.FormEvent) => {
    e.preventDefault()
    if (valor < 0 || valor > base) return toast.error(`O desconto deve ficar entre ${moeda(0)} e ${moeda(base)}.`)
    if (alvo === "item" && item) definirDescontoItem(item.produto.id, valor)
    else definirDescontoGeral(valor)
    toast.success(valor > 0 ? `Desconto de ${moeda(valor)} aplicado.` : "Desconto removido.")
    onFechar()
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={aplicar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Desconto</DialogTitle>
            <DialogDescription>Aplique no item selecionado ou na venda toda.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2">
            <Opcao ativo={alvo === "item"} disabled={!item} onClick={() => setAlvo("item")}>
              Item selecionado
            </Opcao>
            <Opcao ativo={alvo === "geral"} onClick={() => setAlvo("geral")}>
              Venda toda
            </Opcao>
          </div>
          <p className="truncate rounded-md bg-muted px-3 py-2 text-sm">
            {alvo === "item" && item ? (
              <>
                <strong>{item.produto.nome}</strong> · {moeda(base)}
              </>
            ) : (
              <>
                Subtotal da venda: <strong>{moeda(base)}</strong>
              </>
            )}
            {atual > 0 && <span className="text-muted-foreground"> · atual −{moeda(atual)}</span>}
          </p>

          <div className="flex gap-2">
            <div className="grid w-28 shrink-0 grid-cols-2 rounded-md border p-0.5">
              {(["percentual", "valor"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModo(m)}
                  className={cn("rounded-sm text-sm font-medium", modo === m ? "bg-secondary text-secondary-foreground" : "text-muted-foreground")}
                >
                  {m === "percentual" ? "%" : "R$"}
                </button>
              ))}
            </div>
            <div className="flex-1 space-y-1">
              <Label htmlFor="desc-valor" className="sr-only">
                Desconto
              </Label>
              <Input
                id="desc-valor"
                autoFocus
                inputMode="decimal"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={modo === "percentual" ? "Ex.: 5" : `Ex.: ${editarMoeda(10)}`}
                className="h-10 text-right tabular-nums"
              />
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Desconto: <strong className="text-foreground">{moeda(valor)}</strong> · fica{" "}
            <strong className="text-foreground">{moeda(Math.max(0, base - valor))}</strong>
          </p>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit">Aplicar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function Opcao(props: { ativo: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onClick}
      className={cn(
        "rounded-md border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-40",
        props.ativo ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent",
      )}
    >
      {props.children}
    </button>
  )
}
