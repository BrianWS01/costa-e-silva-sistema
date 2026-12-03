import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { addDays } from "date-fns"
import { toast } from "sonner"
import { ArrowDownToLine, ArrowUpFromLine, Loader2, SlidersHorizontal } from "lucide-react"
import type { Produto } from "@/types"
import { usePermissao, useUsuario } from "@/stores/auth"
import { dataHora, deInputData, moeda, paraInputData } from "@/lib/formatters"
import { Campo, SelectNativo } from "@/components/comum"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useFornecedores } from "@/features/fornecedores/hooks"
import { useMovimentacoes, useRegistrarAjuste, useRegistrarEntrada } from "./hooks"

// ---------- Entrada de mercadoria ----------
const schemaEntrada = z
  .object({
    produto_id: z.string().min(1, "Escolha o produto"),
    fornecedor_id: z.string(),
    quantidade: z.number({ error: "Informe a quantidade" }).positive("Quantidade deve ser maior que zero"),
    preco_custo: z.number({ error: "Informe o custo" }).min(0, "Custo inválido"),
    observacao: z.string().trim(),
    gerar_conta: z.boolean(),
    vencimento: z.string(),
  })
  .refine((v) => !v.gerar_conta || v.fornecedor_id, { path: ["fornecedor_id"], message: "Conta a pagar exige fornecedor" })
  .refine((v) => !v.gerar_conta || v.vencimento, { path: ["vencimento"], message: "Informe o vencimento" })

type ValoresEntrada = z.infer<typeof schemaEntrada>

export function EntradaDialog(props: { aberto: boolean; produtos: Produto[]; produtoInicial: Produto | null; onFechar: () => void }) {
  const usuario = useUsuario()
  const { data: fornecedores = [] } = useFornecedores()
  const registrar = useRegistrarEntrada()
  // Sem permissão, o custo da nota é digitado, mas o custo cadastrado não aparece.
  const verCusto = usePermissao("produtos.ver_custo")
  const { register, handleSubmit, reset, watch, setValue, formState } = useForm<ValoresEntrada>({ resolver: zodResolver(schemaEntrada) })
  const erros = formState.errors
  const produtoId = watch("produto_id")
  const produto = props.produtos.find((p) => p.id === produtoId)
  const total = (watch("quantidade") || 0) * (watch("preco_custo") || 0)

  useEffect(() => {
    if (!props.aberto) return
    reset({
      produto_id: props.produtoInicial?.id ?? "",
      fornecedor_id: "",
      quantidade: 1,
      preco_custo: verCusto ? (props.produtoInicial?.preco_custo ?? 0) : (undefined as unknown as number),
      observacao: "",
      gerar_conta: false,
      vencimento: paraInputData(addDays(new Date(), 28)),
    })
  }, [props.aberto, props.produtoInicial, reset, verCusto])

  const enviar = handleSubmit((v) => {
    registrar.mutate(
      {
        produto_id: v.produto_id,
        quantidade: v.quantidade,
        preco_custo: v.preco_custo,
        fornecedor_id: v.fornecedor_id || null,
        usuario_id: usuario.id,
        observacao: v.observacao || null,
        gerar_conta_pagar: v.gerar_conta ? { vencimento: deInputData(v.vencimento) } : null,
      },
      {
        onSuccess: () => {
          toast.success(`Entrada de ${v.quantidade} ${produto?.unidade ?? ""} registrada${v.gerar_conta ? " e conta a pagar criada" : ""}.`)
          props.onFechar()
        },
        onError: (e) => toast.error(e.message),
      },
    )
  })

  return (
    <Dialog open={props.aberto} onOpenChange={(o) => !o && props.onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowDownToLine className="size-5 text-success" /> Entrada de mercadoria
            </DialogTitle>
            <DialogDescription>Compra de fornecedor. O custo informado atualiza o cadastro do produto.</DialogDescription>
          </DialogHeader>

          <Campo rotulo="Produto" id="ent-produto" erro={erros.produto_id?.message}>
            <SelectNativo
              id="ent-produto"
              {...register("produto_id", {
                onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
                  const p = props.produtos.find((x) => x.id === e.target.value)
                  if (p && verCusto) setValue("preco_custo", p.preco_custo)
                },
              })}
            >
              <option value="">Selecione…</option>
              {props.produtos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} · {p.nome} (saldo {p.estoque_atual})
                </option>
              ))}
            </SelectNativo>
          </Campo>

          <Campo rotulo="Fornecedor" id="ent-fornecedor" erro={erros.fornecedor_id?.message}>
            <SelectNativo id="ent-fornecedor" {...register("fornecedor_id")}>
              <option value="">Sem fornecedor</option>
              {fornecedores.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome_fantasia ?? f.razao_social}
                </option>
              ))}
            </SelectNativo>
          </Campo>

          <div className="grid grid-cols-3 gap-3">
            <Campo rotulo="Quantidade" id="ent-qtd" erro={erros.quantidade?.message}>
              <Input id="ent-qtd" type="number" min="1" step="1" {...register("quantidade", { valueAsNumber: true })} />
            </Campo>
            <Campo rotulo="Custo unitário" id="ent-custo" erro={erros.preco_custo?.message}>
              <Input id="ent-custo" type="number" min="0" step="0.01" {...register("preco_custo", { valueAsNumber: true })} />
            </Campo>
            <Campo rotulo="Nota fiscal" id="ent-obs">
              <Input id="ent-obs" placeholder="NF 12345" {...register("observacao")} />
            </Campo>
          </div>

          <div className="rounded-lg border p-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <Checkbox checked={watch("gerar_conta")} onCheckedChange={(c) => setValue("gerar_conta", c === true)} />
              Gerar conta a pagar de {moeda(total)}
            </label>
            {watch("gerar_conta") && (
              <Campo rotulo="Vencimento" id="ent-venc" erro={erros.vencimento?.message} className="mt-3 w-48">
                <Input id="ent-venc" type="date" {...register("vencimento")} />
              </Campo>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={props.onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={registrar.isPending}>
              {registrar.isPending && <Loader2 className="animate-spin" />} Registrar entrada
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Ajuste ----------
const schemaAjuste = z.object({
  novo_saldo: z.number({ error: "Informe o saldo contado" }).min(0, "Saldo não pode ser negativo"),
  motivo: z.string().trim().min(5, "Descreva o motivo (obrigatório)"),
})
type ValoresAjuste = z.infer<typeof schemaAjuste>

export function AjusteDialog(props: { produto: Produto | null; onFechar: () => void }) {
  const usuario = useUsuario()
  const ajustar = useRegistrarAjuste()
  const { register, handleSubmit, reset, watch, formState } = useForm<ValoresAjuste>({ resolver: zodResolver(schemaAjuste) })
  const p = props.produto
  const diferenca = p ? (watch("novo_saldo") || 0) - p.estoque_atual : 0

  useEffect(() => {
    if (p) reset({ novo_saldo: p.estoque_atual, motivo: "" })
  }, [p, reset])

  const enviar = handleSubmit((v) => {
    if (!p) return
    ajustar.mutate(
      { produto_id: p.id, novo_saldo: v.novo_saldo, motivo: v.motivo, usuario_id: usuario.id },
      {
        onSuccess: () => {
          toast.success("Ajuste registrado.")
          props.onFechar()
        },
        onError: (e) => toast.error(e.message),
      },
    )
  })

  return (
    <Dialog open={p !== null} onOpenChange={(o) => !o && props.onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="size-5" /> Ajuste de estoque
            </DialogTitle>
            <DialogDescription>{p ? `${p.codigo} · ${p.nome}` : ""}</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted px-3 py-2">
              <p className="text-xs text-muted-foreground">Saldo no sistema</p>
              <p className="text-lg font-semibold tabular-nums">
                {p?.estoque_atual} {p?.unidade}
              </p>
            </div>
            <Campo rotulo="Saldo contado" id="aj-saldo" erro={formState.errors.novo_saldo?.message}>
              <Input id="aj-saldo" type="number" min="0" autoFocus {...register("novo_saldo", { valueAsNumber: true })} />
            </Campo>
          </div>
          {diferenca !== 0 && Number.isFinite(diferenca) && (
            <p className={diferenca > 0 ? "text-sm font-medium text-success" : "text-sm font-medium text-primary"}>
              Diferença: {diferenca > 0 ? "+" : ""}
              {diferenca} {p?.unidade}
            </p>
          )}
          <Campo rotulo="Motivo (obrigatório)" id="aj-motivo" erro={formState.errors.motivo?.message}>
            <Input id="aj-motivo" placeholder="Ex.: inventário mensal, avaria, devolução ao fornecedor" {...register("motivo")} />
          </Campo>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={props.onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={ajustar.isPending}>
              {ajustar.isPending && <Loader2 className="animate-spin" />} Confirmar ajuste
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Histórico por produto ----------
const ROTULO_MOTIVO = { venda: "Venda", compra: "Compra", ajuste: "Ajuste", devolucao: "Devolução" } as const

export function HistoricoSheet(props: { produto: Produto | null; onFechar: () => void }) {
  const { data: movs = [], isLoading } = useMovimentacoes(props.produto?.id)
  const p = props.produto

  return (
    <Sheet open={p !== null} onOpenChange={(o) => !o && props.onFechar()}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Histórico de movimentações</SheetTitle>
          <SheetDescription>
            {p?.codigo} · {p?.nome} · saldo atual <strong>{p?.estoque_atual} {p?.unidade}</strong>
          </SheetDescription>
        </SheetHeader>
        <ul className="flex-1 divide-y overflow-y-auto px-4">
          {isLoading && <li className="py-6 text-center text-sm text-muted-foreground">Carregando…</li>}
          {!isLoading && movs.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Sem movimentações.</li>}
          {movs.map((m) => (
            <li key={m.id} className="flex items-start gap-3 py-3">
              <span
                className={
                  "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full " +
                  (m.quantidade > 0 ? "bg-success/15 text-success" : "bg-primary/10 text-primary")
                }
              >
                {m.quantidade > 0 ? <ArrowDownToLine className="size-4" /> : <ArrowUpFromLine className="size-4" />}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{ROTULO_MOTIVO[m.motivo]}</Badge>
                  <span className="text-xs text-muted-foreground">{dataHora(m.criado_em)}</span>
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {[m.fornecedor_nome, m.observacao, m.usuario_nome].filter(Boolean).join(" · ")}
                </p>
              </div>
              <span className={"font-semibold tabular-nums " + (m.quantidade > 0 ? "text-success" : "text-primary")}>
                {m.quantidade > 0 ? "+" : ""}
                {m.quantidade}
              </span>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  )
}

export { ROTULO_MOTIVO }
