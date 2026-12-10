import { useEffect, useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Loader2, Pencil, Plus, Receipt, Wallet } from "lucide-react"
import type { Cliente } from "@/types"
import { usePermissao } from "@/stores/auth"
import { cpfCnpj, data, dataHora, moeda, telefone } from "@/lib/formatters"
import { cpfCnpjOpcional, emailOpcional, ouNulo, telefoneOpcional } from "@/lib/validacoes"
import { DataTable } from "@/components/data-table"
import { Cabecalho, Campo, StatusContaBadge } from "@/components/comum"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useContas } from "@/features/financeiro/hooks"
import { useVendas } from "@/features/relatorios/hooks"
import { useClientes, useSalvarCliente } from "./hooks"

/** Cliente criado pela OS chega só com nome e telefone. */
const incompleto = (c: Cliente) => !c.cpf_cnpj || !c.endereco

export default function ClientesPage() {
  const podeEditar = usePermissao("clientes.editar")
  const { data: clientes, isLoading } = useClientes()
  const [form, setForm] = useState<{ aberto: boolean; cliente: Cliente | null }>({ aberto: false, cliente: null })
  const [detalhe, setDetalhe] = useState<Cliente | null>(null)

  const colunas = useMemo<ColumnDef<Cliente>[]>(
    () => [
      {
        accessorKey: "nome", header: "Nome", cell: ({ row }) => (
          <span className="flex flex-wrap items-center gap-2 font-medium">
            {row.original.nome}
            {incompleto(row.original) && <Badge variant="outline">Cadastro incompleto</Badge>}
          </span>
        ),
      },
      { accessorKey: "cpf_cnpj", header: "CPF/CNPJ", cell: ({ row }) => <span className="whitespace-nowrap">{cpfCnpj(row.original.cpf_cnpj)}</span> },
      { accessorKey: "telefone", header: "Telefone", cell: ({ row }) => <span className="whitespace-nowrap">{telefone(row.original.telefone)}</span> },
      { accessorKey: "endereco", header: "Endereço", cell: ({ row }) => <span className="text-muted-foreground">{row.original.endereco ?? "—"}</span> },
      { accessorKey: "criado_em", header: "Cliente desde", cell: ({ row }) => data(row.original.criado_em) },
    ],
    [],
  )

  return (
    <div className="space-y-4">
      <Cabecalho descricao="Clique num cliente para ver histórico de compras e contas em aberto.">
        {podeEditar && (
          <Button onClick={() => setForm({ aberto: true, cliente: null })}>
            <Plus /> Novo cliente
          </Button>
        )}
      </Cabecalho>
      <DataTable dados={clientes} colunas={colunas} carregando={isLoading} busca="Buscar por nome, CPF/CNPJ ou telefone" onLinha={setDetalhe} />

      <ClienteFormDialog aberto={form.aberto} cliente={form.cliente} onFechar={() => setForm({ aberto: false, cliente: null })} />
      <ClienteDetalhe
        cliente={detalhe}
        podeEditar={podeEditar}
        onFechar={() => setDetalhe(null)}
        onEditar={(c) => {
          setDetalhe(null)
          setForm({ aberto: true, cliente: c })
        }}
      />
    </div>
  )
}

// ---------- Cadastro ----------
const schema = z.object({
  nome: z.string().trim().min(3, "Informe o nome"),
  cpf_cnpj: cpfCnpjOpcional,
  telefone: telefoneOpcional,
  email: emailOpcional,
  endereco: z.string(),
  observacoes: z.string(),
})
type Valores = z.infer<typeof schema>
const VAZIO: Valores = { nome: "", cpf_cnpj: "", telefone: "", email: "", endereco: "", observacoes: "" }

function ClienteFormDialog(props: { aberto: boolean; cliente: Cliente | null; onFechar: () => void }) {
  const salvar = useSalvarCliente()
  const { register, handleSubmit, reset, formState } = useForm<Valores>({ resolver: zodResolver(schema), defaultValues: VAZIO })
  const e = formState.errors

  useEffect(() => {
    if (!props.aberto) return
    const c = props.cliente
    reset(
      c
        ? { nome: c.nome, cpf_cnpj: c.cpf_cnpj ?? "", telefone: c.telefone ?? "", email: c.email ?? "", endereco: c.endereco ?? "", observacoes: c.observacoes ?? "" }
        : VAZIO,
    )
  }, [props.aberto, props.cliente, reset])

  const enviar = handleSubmit((v) =>
    salvar.mutate(
      {
        id: props.cliente?.id,
        dados: {
          nome: v.nome.trim(),
          cpf_cnpj: ouNulo(v.cpf_cnpj),
          telefone: ouNulo(v.telefone),
          email: ouNulo(v.email),
          endereco: ouNulo(v.endereco),
          observacoes: ouNulo(v.observacoes),
        },
      },
      {
        onSuccess: () => {
          toast.success(props.cliente ? "Cliente atualizado." : "Cliente cadastrado.")
          props.onFechar()
        },
        onError: (err) => toast.error(err.message),
      },
    ),
  )

  return (
    <Dialog open={props.aberto} onOpenChange={(o) => !o && props.onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{props.cliente ? "Editar cliente" : "Novo cliente"}</DialogTitle>
          </DialogHeader>
          <Campo rotulo="Nome / razão social" id="c-nome" erro={e.nome?.message}>
            <Input id="c-nome" autoFocus {...register("nome")} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="CPF/CNPJ" id="c-doc" erro={e.cpf_cnpj?.message}>
              <Input id="c-doc" inputMode="numeric" {...register("cpf_cnpj")} />
            </Campo>
            <Campo rotulo="Telefone / WhatsApp" id="c-tel" erro={e.telefone?.message}>
              <Input id="c-tel" inputMode="tel" placeholder="(11) 90000-0000" {...register("telefone")} />
            </Campo>
          </div>
          <Campo rotulo="E-mail" id="c-email" erro={e.email?.message}>
            <Input id="c-email" type="email" {...register("email")} />
          </Campo>
          <Campo rotulo="Endereço" id="c-end">
            <Input id="c-end" {...register("endereco")} />
          </Campo>
          <Campo rotulo="Observações" id="c-obs">
            <Textarea id="c-obs" rows={2} placeholder="Ex.: veículos, preferências, condições de pagamento" {...register("observacoes")} />
          </Campo>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={props.onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending && <Loader2 className="animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Detalhe: compras e contas em aberto ----------
function ClienteDetalhe(props: { cliente: Cliente | null; podeEditar: boolean; onFechar: () => void; onEditar: (c: Cliente) => void }) {
  const c = props.cliente
  const { data: vendas = [], isLoading: cv } = useVendas({ clienteId: c?.id }, !!c)
  const { data: contas = [], isLoading: cc } = useContas({ clienteId: c?.id, tipo: "receber" }, !!c)
  const emAberto = contas.filter((x) => x.status === "aberta" || x.status === "atrasada")
  const totalComprado = vendas.reduce((s, v) => s + v.total, 0)
  const totalAberto = emAberto.reduce((s, x) => s + x.valor, 0)

  return (
    <Sheet open={c !== null} onOpenChange={(o) => !o && props.onFechar()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="text-lg">{c?.nome}</SheetTitle>
          <SheetDescription>
            {cpfCnpj(c?.cpf_cnpj)} · {telefone(c?.telefone)}
            {c?.endereco ? ` · ${c.endereco}` : ""}
          </SheetDescription>
          {c?.observacoes && <p className="rounded-md bg-muted px-3 py-2 text-sm">{c.observacoes}</p>}
          {props.podeEditar && c && (
            <Button variant="outline" size="sm" className="w-fit" onClick={() => props.onEditar(c)}>
              <Pencil /> Editar cadastro
            </Button>
          )}
        </SheetHeader>

        <div className="grid grid-cols-2 gap-3 px-4">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Total comprado</p>
            <p className="text-lg font-bold tabular-nums">{moeda(totalComprado)}</p>
            <p className="text-xs text-muted-foreground">{vendas.length} compra(s)</p>
          </div>
          <div className={"rounded-lg border p-3 " + (totalAberto ? "border-primary/30 bg-primary/5" : "")}>
            <p className="text-xs text-muted-foreground">Em aberto</p>
            <p className={"text-lg font-bold tabular-nums " + (totalAberto ? "text-primary" : "")}>{moeda(totalAberto)}</p>
            <p className="text-xs text-muted-foreground">{emAberto.length} conta(s)</p>
          </div>
        </div>

        <section className="px-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Wallet className="size-4" /> Contas em aberto
          </h3>
          {cc ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : emAberto.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma conta em aberto.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {emAberto.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate">{x.descricao}</p>
                    <p className="text-xs text-muted-foreground">Vence {data(x.vencimento)}</p>
                  </div>
                  <StatusContaBadge status={x.status} />
                  <span className="w-24 text-right font-semibold tabular-nums">{moeda(x.valor)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="px-4 pb-6">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Receipt className="size-4" /> Histórico de compras
          </h3>
          {cv ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : vendas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma compra registrada.</p>
          ) : (
            <ul className="space-y-2">
              {vendas.map((v) => (
                <li key={v.id} className="rounded-lg border px-3 py-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">Venda nº {v.numero}</span>
                    <span className="font-semibold tabular-nums">{moeda(v.total)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{dataHora(v.criado_em)}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{v.itens.map((i) => `${i.quantidade}× ${i.produto_nome}`).join(" · ")}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </SheetContent>
    </Sheet>
  )
}
