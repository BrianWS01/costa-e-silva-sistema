import { useState } from "react"
import { toast } from "sonner"
import { ArrowDownToLine, ArrowUpFromLine, Loader2, Lock, LockOpen, Wallet } from "lucide-react"
import type { CaixaResumo } from "@/services"
import { FORMAS_PAGAMENTO, type TipoMovCaixa } from "@/types"
import { useUsuario } from "@/stores/auth"
import { hora, moeda, ROTULO_FORMA } from "@/lib/formatters"
import { editarMoeda, lerMoeda } from "@/lib/moeda-input"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { InputMoeda } from "./InputMoeda"
import { useAbrirCaixa, useFecharCaixa, useMovimentarCaixa } from "../hooks"

// ---------- Abertura ----------
export function AbrirCaixa() {
  const usuario = useUsuario()
  const [valor, setValor] = useState("200,00")
  const abrir = useAbrirCaixa()

  const confirmar = (e: React.FormEvent) => {
    e.preventDefault()
    abrir.mutate(
      { usuarioId: usuario.id, valor: lerMoeda(valor) },
      {
        onSuccess: () => toast.success("Caixa aberto. Boas vendas!"),
        onError: (err) => toast.error(err.message),
      },
    )
  }

  return (
    <div className="flex h-full items-center justify-center py-10">
      <Card className="relative w-full max-w-sm overflow-hidden py-0">
        <div className="fundo-carbono relative px-6 py-6 text-white">
          <div className="faixas-marca pointer-events-none absolute -right-10 top-0 h-full w-40 opacity-30" />
          <div className="relative flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-lg bg-primary">
              <LockOpen className="size-5" />
            </span>
            <div>
              <h2 className="titulo-marca text-lg">Abrir caixa</h2>
              <p className="text-sm text-white/60">Informe o troco inicial na gaveta</p>
            </div>
          </div>
        </div>
        <CardContent className="p-6">
          <form onSubmit={confirmar} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="abertura">Valor de abertura</Label>
              <InputMoeda id="abertura" autoFocus value={valor} onChange={(e) => setValor(e.target.value)} className="h-12 text-lg" />
            </div>
            <p className="text-xs text-muted-foreground">
              Operador: <strong className="text-foreground">{usuario.nome}</strong>
            </p>
            <Button type="submit" size="lg" className="h-11 w-full" disabled={abrir.isPending}>
              {abrir.isPending && <Loader2 className="animate-spin" />} Abrir caixa
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------- Barra do caixa aberto ----------
export function BarraCaixa({ caixa, onDialogo }: { caixa: CaixaResumo; onDialogo: (aberto: boolean) => void }) {
  const [movimento, setMovimento] = useState<TipoMovCaixa | null>(null)
  const [fechando, setFechando] = useState(false)

  const abrirMov = (tipo: TipoMovCaixa) => {
    setMovimento(tipo)
    onDialogo(true)
  }

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border bg-card px-4 py-2 text-sm">
      <span className="flex items-center gap-2 font-medium">
        <span className="size-2 rounded-full bg-success shadow-[0_0_0_3px] shadow-success/20" />
        Caixa aberto
      </span>
      <span className="text-muted-foreground">
        {caixa.usuario_nome} · desde {hora(caixa.aberto_em)}
      </span>
      <span className="text-muted-foreground">
        Vendas: <strong className="text-foreground tabular-nums">{caixa.vendas_quantidade}</strong>
      </span>
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <Wallet className="size-4" /> Dinheiro na gaveta:{" "}
        <strong className="text-foreground tabular-nums">{moeda(caixa.saldo_dinheiro)}</strong>
      </span>
      <div className="ml-auto flex gap-2">
        <Button variant="outline" size="sm" onClick={() => abrirMov("sangria")}>
          <ArrowUpFromLine /> Sangria
        </Button>
        <Button variant="outline" size="sm" onClick={() => abrirMov("suprimento")}>
          <ArrowDownToLine /> Suprimento
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setFechando(true)
            onDialogo(true)
          }}
        >
          <Lock /> Fechar caixa
        </Button>
      </div>

      <MovimentoDialog
        caixa={caixa}
        tipo={movimento}
        onFechar={() => {
          setMovimento(null)
          onDialogo(false)
        }}
      />
      <FechamentoDialog
        caixa={caixa}
        aberto={fechando}
        onFechar={() => {
          setFechando(false)
          onDialogo(false)
        }}
      />
    </div>
  )
}

// ---------- Sangria / suprimento ----------
function MovimentoDialog({ caixa, tipo, onFechar }: { caixa: CaixaResumo; tipo: TipoMovCaixa | null; onFechar: () => void }) {
  const usuario = useUsuario()
  const [valor, setValor] = useState("")
  const [motivo, setMotivo] = useState("")
  const movimentar = useMovimentarCaixa()
  const sangria = tipo === "sangria"

  const fechar = () => {
    setValor("")
    setMotivo("")
    onFechar()
  }

  const confirmar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!tipo) return
    const v = lerMoeda(valor)
    if (v <= 0) return toast.error("Informe um valor maior que zero.")
    if (!motivo.trim()) return toast.error("Informe o motivo.")
    movimentar.mutate(
      { caixa_id: caixa.id, tipo, valor: v, motivo: motivo.trim(), usuario_id: usuario.id },
      {
        onSuccess: () => {
          toast.success(`${sangria ? "Sangria" : "Suprimento"} de ${moeda(v)} registrado.`)
          fechar()
        },
        onError: (err) => toast.error(err.message),
      },
    )
  }

  return (
    <Dialog open={tipo !== null} onOpenChange={(o) => !o && fechar()}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={confirmar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{sangria ? "Sangria" : "Suprimento"}</DialogTitle>
            <DialogDescription>
              {sangria
                ? `Retirada de dinheiro da gaveta. Disponível: ${moeda(caixa.saldo_dinheiro)}.`
                : "Entrada de dinheiro na gaveta (ex.: reforço de troco)."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="mov-valor">Valor</Label>
            <InputMoeda id="mov-valor" autoFocus value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mov-motivo">Motivo</Label>
            <Input
              id="mov-motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder={sangria ? "Ex.: depósito no cofre" : "Ex.: reforço de troco"}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={fechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={movimentar.isPending}>
              {movimentar.isPending && <Loader2 className="animate-spin" />} Confirmar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Fechamento com conferência ----------
function FechamentoDialog({ caixa, aberto, onFechar }: { caixa: CaixaResumo; aberto: boolean; onFechar: () => void }) {
  const [contado, setContado] = useState("")
  const fechar = useFecharCaixa()
  const valorContado = lerMoeda(contado)
  const diferenca = Math.round((valorContado - caixa.saldo_dinheiro) * 100) / 100
  const sangrias = caixa.movimentacoes.filter((m) => m.tipo === "sangria").reduce((s, m) => s + m.valor, 0)
  const suprimentos = caixa.movimentacoes.filter((m) => m.tipo === "suprimento").reduce((s, m) => s + m.valor, 0)
  const totalVendido = Object.values(caixa.totais_por_forma).reduce((s, v) => s + v, 0)

  const confirmar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!contado.trim()) return toast.error("Informe o valor contado na gaveta.")
    fechar.mutate(
      { caixaId: caixa.id, valorInformado: valorContado },
      {
        onSuccess: () => {
          toast.success(
            diferenca === 0 ? "Caixa fechado e conferido." : `Caixa fechado com diferença de ${moeda(diferenca)}.`,
          )
          setContado("")
          onFechar()
        },
        onError: (err) => toast.error(err.message),
      },
    )
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={confirmar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Fechamento de caixa</DialogTitle>
            <DialogDescription>Conte o dinheiro da gaveta e informe o valor para conferência.</DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border">
            <div className="border-b px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Vendas por forma ({caixa.vendas_quantidade})
            </div>
            <dl className="space-y-1 px-4 py-3 text-sm">
              {FORMAS_PAGAMENTO.map((f) => (
                <div key={f} className="flex justify-between">
                  <dt className="text-muted-foreground">{ROTULO_FORMA[f]}</dt>
                  <dd className="tabular-nums">{moeda(caixa.totais_por_forma[f])}</dd>
                </div>
              ))}
              <div className="flex justify-between border-t pt-1 font-semibold">
                <dt>Total vendido</dt>
                <dd className="tabular-nums">{moeda(totalVendido)}</dd>
              </div>
            </dl>
          </div>

          <dl className="space-y-1 rounded-lg bg-muted/60 px-4 py-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Abertura</dt>
              <dd className="tabular-nums">{moeda(caixa.valor_abertura)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">+ Vendas em dinheiro</dt>
              <dd className="tabular-nums">{moeda(caixa.totais_por_forma.dinheiro)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">+ Suprimentos</dt>
              <dd className="tabular-nums">{moeda(suprimentos)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">− Sangrias</dt>
              <dd className="tabular-nums">{moeda(sangrias)}</dd>
            </div>
            <div className="flex justify-between border-t pt-1 font-semibold">
              <dt>Esperado na gaveta</dt>
              <dd className="tabular-nums">{moeda(caixa.saldo_dinheiro)}</dd>
            </div>
          </dl>

          <div className="space-y-2">
            <Label htmlFor="contado">Valor contado</Label>
            <InputMoeda
              id="contado"
              autoFocus
              value={contado}
              onChange={(e) => setContado(e.target.value)}
              placeholder={editarMoeda(caixa.saldo_dinheiro)}
              className="h-11 text-base"
            />
            {contado.trim() && (
              <p
                className={cn(
                  "text-sm font-medium",
                  diferenca === 0 ? "text-success" : diferenca > 0 ? "text-warning" : "text-destructive",
                )}
              >
                {diferenca === 0 ? "Caixa confere." : diferenca > 0 ? `Sobra de ${moeda(diferenca)}` : `Falta de ${moeda(-diferenca)}`}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={fechar.isPending}>
              {fechar.isPending && <Loader2 className="animate-spin" />} Fechar caixa
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
