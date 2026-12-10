import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Loader2, Percent, UserRound, X } from "lucide-react"
import type { Produto, VendaDetalhada } from "@/types"
import type { PagamentoInput } from "@/services"
import { useUsuario } from "@/stores/auth"
import { calcularTotais, useCarrinho } from "@/stores/carrinho"
import { cpfCnpj, moeda } from "@/lib/formatters"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useCaixaAberto, useFinalizarVenda } from "./hooks"
import { AbrirCaixa, BarraCaixa } from "./components/Caixa"
import { BuscaProduto } from "./components/BuscaProduto"
import { Carrinho } from "./components/Carrinho"
import { ClienteDialog } from "./components/ClienteDialog"
import { DescontoDialog } from "./components/DescontoDialog"
import { PagamentoDialog } from "./components/PagamentoDialog"
import { VendaConcluidaDialog } from "./components/VendaConcluidaDialog"

type Dialogo = "pagamento" | "desconto" | "cancelar" | "caixa" | null

const ATALHOS: [string, string][] = [
  ["F2", "Buscar"],
  ["F3", "Cliente"],
  ["F4", "Finalizar"],
  ["F6", "Desconto"],
  ["F8", "Remover item"],
  ["ESC", "Cancelar venda"],
]

export default function PdvPage() {
  const { data: caixa, isLoading } = useCaixaAberto()

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="animate-spin" />
      </div>
    )
  }
  if (!caixa) return <AbrirCaixa />
  return <Venda caixaId={caixa.id} barra={(onDialogo) => <BarraCaixa caixa={caixa} onDialogo={onDialogo} />} />
}

function Venda({ caixaId, barra }: { caixaId: string; barra: (onDialogo: (aberto: boolean) => void) => React.ReactNode }) {
  const usuario = useUsuario()
  const carrinho = useCarrinho()
  const { itens, descontoGeral, cliente, selecionadoId, os } = carrinho
  const totais = calcularTotais(itens, descontoGeral)
  const finalizar = useFinalizarVenda()

  const buscaRef = useRef<HTMLInputElement>(null)
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [clienteAberto, setClienteAberto] = useState(false)
  const [clienteObrigatorio, setClienteObrigatorio] = useState(false)
  const [concluida, setConcluida] = useState<{ venda: VendaDetalhada; troco: number } | null>(null)

  const algumDialogo = dialogo !== null || clienteAberto || concluida !== null
  const focarBusca = useCallback(() => requestAnimationFrame(() => buscaRef.current?.focus()), [])

  useEffect(() => {
    if (!algumDialogo) focarBusca()
  }, [algumDialogo, focarBusca])

  const adicionar = useCallback(
    (produto: Produto, quantidade: number) => {
      const noCarrinho = useCarrinho.getState().itens.find((i) => i.produto.id === produto.id)?.quantidade ?? 0
      if (produto.tipo === "produto" && noCarrinho + quantidade > produto.estoque_atual) {
        toast.error(`Estoque insuficiente: ${produto.nome} tem ${produto.estoque_atual} ${produto.unidade} disponível(is).`)
        return
      }
      useCarrinho.getState().adicionar(produto, quantidade)
    },
    [],
  )

  const alterarQuantidade = (produtoId: string, quantidade: number) => {
    const item = itens.find((i) => i.produto.id === produtoId)
    if (!item?.avulso && item?.produto.tipo === "produto" && quantidade > item.produto.estoque_atual) {
      toast.error(`Estoque disponível: ${item.produto.estoque_atual} ${item.produto.unidade}.`)
      return
    }
    carrinho.alterarQuantidade(produtoId, quantidade)
  }

  const abrirPagamento = useCallback(() => {
    if (!useCarrinho.getState().itens.length) return toast.info("Adicione itens antes de finalizar.")
    setDialogo("pagamento")
  }, [])

  const pedirCliente = (obrigatorio: boolean) => {
    setClienteObrigatorio(obrigatorio)
    setClienteAberto(true)
  }

  // Atalhos globais do PDV (desligados enquanto há diálogo aberto).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (algumDialogo) return
      const estado = useCarrinho.getState()
      switch (e.key) {
        case "F2":
          e.preventDefault()
          buscaRef.current?.focus()
          buscaRef.current?.select()
          break
        case "F3":
          e.preventDefault()
          pedirCliente(false)
          break
        case "F4":
          e.preventDefault()
          abrirPagamento()
          break
        case "F6":
          e.preventDefault()
          if (estado.itens.length) setDialogo("desconto")
          break
        case "F8":
          e.preventDefault()
          if (estado.selecionadoId) {
            const item = estado.itens.find((i) => i.produto.id === estado.selecionadoId)
            estado.remover(estado.selecionadoId)
            if (item) toast(`${item.produto.nome} removido.`)
          }
          break
        case "Escape":
          if (estado.itens.length) {
            e.preventDefault()
            setDialogo("cancelar")
          }
          break
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [algumDialogo, abrirPagamento])

  const confirmarPagamento = (pagamentos: PagamentoInput[], troco: number) => {
    finalizar.mutate(
      {
        caixa_id: caixaId,
        usuario_id: usuario.id,
        cliente_id: cliente?.id ?? null,
        os_id: os?.id ?? null,
        desconto_geral: descontoGeral,
        itens: itens.map((i) => ({
          produto_id: i.avulso ? null : i.produto.id,
          descricao: i.avulso ? i.produto.nome : null,
          tipo: i.avulso ? i.produto.tipo : null,
          quantidade: i.quantidade,
          preco_unitario: i.produto.preco_venda,
          desconto: i.desconto,
        })),
        pagamentos,
      },
      {
        onSuccess: (venda) => {
          setDialogo(null)
          carrinho.limpar()
          setConcluida({ venda, troco })
        },
        onError: (err) => toast.error(err.message),
      },
    )
  }

  return (
    <div className="flex flex-col gap-3 md:h-[calc(100dvh-7rem)]">
      {barra((aberto) => setDialogo(aberto ? "caixa" : null))}

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[minmax(0,1fr)_21rem]">
        {/* Esquerda: busca + itens */}
        <div className="flex min-h-0 flex-col gap-3">
          {os && (
            <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
              <span>
                Cobrando a <strong>OS nº {os.numero}</strong>. Ao finalizar, ela fica como entregue.
              </span>
            </div>
          )}
          <BuscaProduto
            ref={buscaRef}
            onAdicionar={adicionar}
            onEscVazio={() => itens.length && setDialogo("cancelar")}
          />
          <div
            className="min-h-[16rem] flex-1 overflow-y-auto rounded-xl border bg-card"
            onMouseUp={() => {
              if (!window.getSelection()?.toString()) focarBusca()
            }}
          >
            <Carrinho onAlterarQuantidade={alterarQuantidade} />
          </div>
        </div>

        {/* Direita: cliente + totais */}
        <aside className="flex min-h-0 flex-col gap-3">
          <button
            type="button"
            onClick={() => pedirCliente(false)}
            className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left transition-colors hover:bg-accent"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
              <UserRound className="size-5 text-muted-foreground" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">Cliente · F3</span>
              <span className="block truncate font-medium">{cliente ? cliente.nome : "Consumidor (não identificado)"}</span>
              {cliente?.cpf_cnpj && <span className="block text-xs text-muted-foreground">{cpfCnpj(cliente.cpf_cnpj)}</span>}
            </span>
            {cliente && (
              <span
                role="button"
                aria-label="Remover cliente"
                onClick={(e) => {
                  e.stopPropagation()
                  carrinho.definirCliente(null)
                }}
                className="rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </span>
            )}
          </button>

          <div className="space-y-2 rounded-xl border bg-card p-4 text-sm">
            <Linha rotulo="Itens" valor={String(totais.quantidade)} />
            <Linha rotulo="Subtotal" valor={moeda(totais.bruto)} />
            <Linha rotulo="Desconto nos itens" valor={totais.descontoItens ? `−${moeda(totais.descontoItens)}` : moeda(0)} />
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Desconto na venda</span>
              <span className="flex items-center gap-1">
                <span className="tabular-nums">{descontoGeral ? `−${moeda(descontoGeral)}` : moeda(0)}</span>
                <Button variant="ghost" size="icon" className="size-7" disabled={!itens.length} onClick={() => setDialogo("desconto")} aria-label="Desconto (F6)">
                  <Percent className="size-3.5" />
                </Button>
              </span>
            </div>
          </div>

          <div className="fundo-carbono relative overflow-hidden rounded-xl px-5 py-5 text-white">
            <div className="faixas-marca pointer-events-none absolute -right-12 top-0 h-full w-44 opacity-30" />
            <p className="relative text-xs font-medium uppercase tracking-[0.15em] text-white/60">Total a pagar</p>
            <p className="relative mt-1 text-4xl font-bold tabular-nums tracking-tight">{moeda(totais.total)}</p>
          </div>

          <div className="mt-auto grid gap-2">
            <Button size="lg" className="h-14 text-lg font-semibold" disabled={!itens.length} onClick={abrirPagamento}>
              Finalizar venda <kbd className="ml-2 rounded bg-white/20 px-1.5 text-xs">F4</kbd>
            </Button>
            <Button variant="outline" disabled={!itens.length} onClick={() => setDialogo("cancelar")}>
              Cancelar venda <kbd className="ml-1 text-xs text-muted-foreground">ESC</kbd>
            </Button>
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg bg-secondary px-4 py-2 text-xs text-secondary-foreground">
        {ATALHOS.map(([tecla, acao]) => (
          <span key={tecla} className="flex items-center gap-1.5">
            <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold">{tecla}</kbd>
            <span className="text-white/75">{acao}</span>
          </span>
        ))}
        <span className="ml-auto hidden text-white/50 xl:inline">
          {selecionadoId ? "F6 e F8 agem no item destacado · clique numa linha para trocar" : "Dica: 4*SP001 lança 4 unidades"}
        </span>
      </div>

      <PagamentoDialog
        aberto={dialogo === "pagamento"}
        total={totais.total}
        finalizando={finalizar.isPending}
        onFechar={() => setDialogo(null)}
        onPedirCliente={() => pedirCliente(true)}
        onConfirmar={confirmarPagamento}
      />
      <DescontoDialog aberto={dialogo === "desconto"} onFechar={() => setDialogo(null)} />
      <ClienteDialog
        aberto={clienteAberto}
        obrigatorio={clienteObrigatorio}
        onFechar={() => setClienteAberto(false)}
        onEscolher={(c) => carrinho.definirCliente(c)}
      />
      <AlertDialog open={dialogo === "cancelar"} onOpenChange={(o) => !o && setDialogo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar a venda?</AlertDialogTitle>
            <AlertDialogDescription>
              Os {itens.length} item(ns) e descontos serão descartados. Nada foi registrado ainda.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              autoFocus
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                carrinho.limpar()
                toast("Venda cancelada.")
              }}
            >
              Cancelar venda
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <VendaConcluidaDialog venda={concluida?.venda ?? null} troco={concluida?.troco ?? 0} onNovaVenda={() => setConcluida(null)} />
    </div>
  )
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{rotulo}</span>
      <span className="tabular-nums">{valor}</span>
    </div>
  )
}
