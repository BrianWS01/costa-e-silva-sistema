import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Banknote, CreditCard, HandCoins, Loader2, QrCode, Trash2, UserRound, Wallet } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import type { PagamentoInput } from "@/services"
import { FORMAS_PAGAMENTO, type FormaPagamento } from "@/types"
import { useCarrinho } from "@/stores/carrinho"
import { moeda, ROTULO_FORMA } from "@/lib/formatters"
import { editarMoeda, lerMoeda } from "@/lib/moeda-input"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { InputMoeda } from "./InputMoeda"

const ICONE: Record<FormaPagamento, LucideIcon> = {
  dinheiro: Banknote,
  pix: QrCode,
  debito: CreditCard,
  credito: Wallet,
  crediario: HandCoins,
}

const r2 = (n: number) => Math.round(n * 100) / 100

interface Props {
  aberto: boolean
  total: number
  finalizando: boolean
  onFechar: () => void
  onPedirCliente: () => void
  onConfirmar: (pagamentos: PagamentoInput[], troco: number) => void
}

export function PagamentoDialog({ aberto, total, finalizando, onFechar, onPedirCliente, onConfirmar }: Props) {
  const cliente = useCarrinho((s) => s.cliente)
  const [pagamentos, setPagamentos] = useState<PagamentoInput[]>([])
  const [forma, setForma] = useState<FormaPagamento>("dinheiro")
  const [valor, setValor] = useState("")
  const [parcelas, setParcelas] = useState(1)
  const inputRef = useRef<HTMLInputElement>(null)
  const finalizarRef = useRef<HTMLButtonElement>(null)

  const pago = r2(pagamentos.reduce((s, p) => s + p.valor, 0))
  const restante = r2(Math.max(0, total - pago))
  const troco = r2(Math.max(0, pago - total))
  const concluido = pago >= total && total > 0

  useEffect(() => {
    if (!aberto) return
    setPagamentos([])
    setForma("dinheiro")
    setParcelas(1)
    setValor(editarMoeda(total))
  }, [aberto, total])

  // Pagamento completo: foco vai para "Finalizar" (Enter ou F4 concluem).
  useEffect(() => {
    if (concluido) requestAnimationFrame(() => finalizarRef.current?.focus())
    else if (aberto) requestAnimationFrame(() => inputRef.current?.focus())
  }, [concluido, aberto])

  const escolherForma = (f: FormaPagamento) => {
    setForma(f)
    setParcelas(1)
    setValor(editarMoeda(restante))
    if (f === "crediario" && !cliente) onPedirCliente()
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const adicionar = () => {
    const v = lerMoeda(valor)
    if (v <= 0) return toast.error("Informe o valor.")
    if (forma !== "dinheiro" && v > restante) return toast.error("Só pagamento em dinheiro pode ultrapassar o total (troco).")
    if (forma === "crediario" && !cliente) {
      onPedirCliente()
      return toast.error("Crediário exige cliente identificado.")
    }
    const novos = [...pagamentos, { forma, valor: v, parcelas }]
    setPagamentos(novos)
    const novoRestante = r2(Math.max(0, total - novos.reduce((s, p) => s + p.valor, 0)))
    setValor(editarMoeda(novoRestante))
    setParcelas(1)
    if (novoRestante > 0 && forma !== "dinheiro") setForma("dinheiro")
  }

  const confirmar = () => {
    if (!concluido) return toast.error(`Falta receber ${moeda(restante)}.`)
    onConfirmar(pagamentos, troco)
  }

  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === "F4") {
      e.preventDefault()
      if (concluido) confirmar()
      else adicionar()
      return
    }
    const atalho = ["F5", "F6", "F7", "F8", "F9"].indexOf(e.key)
    if (atalho >= 0) {
      e.preventDefault()
      escolherForma(FORMAS_PAGAMENTO[atalho])
    }
  }

  const permiteParcelas = forma === "credito" || forma === "crediario"

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && !finalizando && onFechar()}>
      <DialogContent className="sm:max-w-2xl" onKeyDown={teclas}>
        <DialogHeader>
          <DialogTitle>Pagamento</DialogTitle>
          <DialogDescription>Combine várias formas de pagamento. F5 a F9 trocam a forma; F4 confirma.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-[1fr_15rem]">
          <div className="space-y-4">
            <div className="grid grid-cols-5 gap-2">
              {FORMAS_PAGAMENTO.map((f, i) => {
                const Icone = ICONE[f]
                return (
                  <button
                    key={f}
                    type="button"
                    disabled={concluido}
                    onClick={() => escolherForma(f)}
                    className={cn(
                      "relative flex flex-col items-center gap-1 rounded-lg border px-1 py-3 text-xs font-medium transition-colors disabled:opacity-40",
                      forma === f ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent",
                    )}
                  >
                    <Icone className="size-5" />
                    {ROTULO_FORMA[f]}
                    <kbd className="absolute right-1 top-1 text-[9px] text-muted-foreground">F{i + 5}</kbd>
                  </button>
                )
              })}
            </div>

            {forma === "crediario" && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-dashed px-3 py-2 text-sm">
                <span className="flex items-center gap-2 truncate">
                  <UserRound className="size-4 shrink-0" />
                  {cliente ? cliente.nome : <span className="text-destructive">Nenhum cliente identificado</span>}
                </span>
                <Button size="sm" variant="ghost" onClick={onPedirCliente}>
                  {cliente ? "Trocar" : "Identificar"}
                </Button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (concluido) confirmar()
                else adicionar()
              }}
              className="flex items-end gap-2"
            >
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="pg-valor">Valor em {ROTULO_FORMA[forma]}</Label>
                <InputMoeda
                  id="pg-valor"
                  ref={inputRef}
                  autoFocus
                  disabled={concluido}
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  className="h-12 text-xl font-semibold"
                />
              </div>
              {permiteParcelas && (
                <div className="w-24 space-y-1.5">
                  <Label htmlFor="pg-parcelas">Parcelas</Label>
                  <select
                    id="pg-parcelas"
                    value={parcelas}
                    onChange={(e) => setParcelas(Number(e.target.value))}
                    className="h-12 w-full rounded-md border bg-transparent px-2 text-sm"
                  >
                    {Array.from({ length: forma === "credito" ? 12 : 6 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}x
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <Button type="submit" variant="secondary" className="h-12" disabled={concluido}>
                Adicionar
              </Button>
            </form>

            <ul className="space-y-1.5">
              {pagamentos.map((p, i) => {
                const Icone = ICONE[p.forma]
                return (
                  <li key={i} className="flex items-center gap-3 rounded-md bg-muted/70 px-3 py-2 text-sm">
                    <Icone className="size-4 text-muted-foreground" />
                    <span className="flex-1">
                      {ROTULO_FORMA[p.forma]}
                      {p.parcelas > 1 && <span className="text-muted-foreground"> · {p.parcelas}x</span>}
                    </span>
                    <span className="font-medium tabular-nums">{moeda(p.valor)}</span>
                    <button
                      type="button"
                      aria-label="Remover pagamento"
                      onClick={() => setPagamentos(pagamentos.filter((_, j) => j !== i))}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="flex flex-col gap-3">
            <div className="fundo-carbono relative overflow-hidden rounded-xl p-4 text-white">
              <div className="faixas-marca pointer-events-none absolute -right-10 top-0 h-full w-32 opacity-30" />
              <p className="relative text-xs uppercase tracking-wider text-white/60">Total da venda</p>
              <p className="relative text-3xl font-bold tabular-nums">{moeda(total)}</p>
            </div>
            <Resumo rotulo="Recebido" valor={pago} />
            <Resumo rotulo="Falta" valor={restante} destaque={restante > 0 ? "text-primary" : "text-muted-foreground"} />
            <Resumo rotulo="Troco" valor={troco} destaque={troco > 0 ? "text-success" : "text-muted-foreground"} grande />
            <Button
              ref={finalizarRef}
              size="lg"
              className="mt-auto h-12 text-base font-semibold"
              disabled={!concluido || finalizando}
              onClick={confirmar}
            >
              {finalizando && <Loader2 className="animate-spin" />} Finalizar venda <kbd className="ml-1 text-xs opacity-70">F4</kbd>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Resumo(props: { rotulo: string; valor: number; destaque?: string; grande?: boolean }) {
  return (
    <div className="flex items-baseline justify-between border-b pb-2">
      <span className="text-sm text-muted-foreground">{props.rotulo}</span>
      <span className={cn("font-semibold tabular-nums", props.grande ? "text-2xl" : "text-lg", props.destaque)}>{moeda(props.valor)}</span>
    </div>
  )
}
