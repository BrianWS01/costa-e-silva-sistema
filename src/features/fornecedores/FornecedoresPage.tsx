import { useEffect, useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Loader2, Plus } from "lucide-react"
import type { Fornecedor } from "@/types"
import { usePermissao } from "@/stores/auth"
import { cpfCnpj, telefone } from "@/lib/formatters"
import { cnpjObrigatorio, emailOpcional, ouNulo, telefoneOpcional } from "@/lib/validacoes"
import { DataTable } from "@/components/data-table"
import { Cabecalho, Campo } from "@/components/comum"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useFornecedores, useSalvarFornecedor } from "./hooks"

export default function FornecedoresPage() {
  const podeEditar = usePermissao("fornecedores.editar")
  const { data, isLoading } = useFornecedores()
  const [form, setForm] = useState<{ aberto: boolean; item: Fornecedor | null }>({ aberto: false, item: null })

  const colunas = useMemo<ColumnDef<Fornecedor>[]>(
    () => [
      {
        accessorKey: "razao_social",
        header: "Fornecedor",
        cell: ({ row }) => (
          <div>
            <div className="font-medium">{row.original.nome_fantasia ?? row.original.razao_social}</div>
            <div className="text-xs text-muted-foreground">{row.original.razao_social}</div>
          </div>
        ),
      },
      { accessorKey: "cnpj", header: "CNPJ", cell: ({ row }) => <span className="whitespace-nowrap">{cpfCnpj(row.original.cnpj)}</span> },
      { accessorKey: "telefone", header: "Telefone", cell: ({ row }) => <span className="whitespace-nowrap">{telefone(row.original.telefone)}</span> },
      { accessorKey: "email", header: "E-mail", cell: ({ row }) => <span className="text-muted-foreground">{row.original.email ?? "—"}</span> },
      { accessorKey: "endereco", header: "Cidade", cell: ({ row }) => row.original.endereco ?? "—" },
    ],
    [],
  )

  return (
    <div className="space-y-4">
      <Cabecalho descricao="Distribuidores de peças, pneus, lubrificantes e baterias.">
        {podeEditar && (
          <Button onClick={() => setForm({ aberto: true, item: null })}>
            <Plus /> Novo fornecedor
          </Button>
        )}
      </Cabecalho>
      <DataTable
        dados={data}
        colunas={colunas}
        carregando={isLoading}
        busca="Buscar por nome ou CNPJ"
        onLinha={podeEditar ? (f) => setForm({ aberto: true, item: f }) : undefined}
      />
      <FornecedorDialog aberto={form.aberto} item={form.item} onFechar={() => setForm({ aberto: false, item: null })} />
    </div>
  )
}

const schema = z.object({
  razao_social: z.string().trim().min(3, "Informe a razão social"),
  nome_fantasia: z.string(),
  cnpj: cnpjObrigatorio,
  telefone: telefoneOpcional,
  email: emailOpcional,
  endereco: z.string(),
})
type Valores = z.infer<typeof schema>
const VAZIO: Valores = { razao_social: "", nome_fantasia: "", cnpj: "", telefone: "", email: "", endereco: "" }

function FornecedorDialog(props: { aberto: boolean; item: Fornecedor | null; onFechar: () => void }) {
  const salvar = useSalvarFornecedor()
  const { register, handleSubmit, reset, formState } = useForm<Valores>({ resolver: zodResolver(schema), defaultValues: VAZIO })
  const e = formState.errors

  useEffect(() => {
    if (!props.aberto) return
    const f = props.item
    reset(
      f
        ? { razao_social: f.razao_social, nome_fantasia: f.nome_fantasia ?? "", cnpj: f.cnpj, telefone: f.telefone ?? "", email: f.email ?? "", endereco: f.endereco ?? "" }
        : VAZIO,
    )
  }, [props.aberto, props.item, reset])

  const enviar = handleSubmit((v) =>
    salvar.mutate(
      {
        id: props.item?.id,
        dados: {
          razao_social: v.razao_social.trim(),
          nome_fantasia: ouNulo(v.nome_fantasia),
          cnpj: cpfCnpj(v.cnpj),
          telefone: ouNulo(v.telefone),
          email: ouNulo(v.email),
          endereco: ouNulo(v.endereco),
        },
      },
      {
        onSuccess: () => {
          toast.success(props.item ? "Fornecedor atualizado." : "Fornecedor cadastrado.")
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
            <DialogTitle>{props.item ? "Editar fornecedor" : "Novo fornecedor"}</DialogTitle>
            <DialogDescription>Usado nas entradas de mercadoria e nas contas a pagar.</DialogDescription>
          </DialogHeader>
          <Campo rotulo="Razão social" id="f-razao" erro={e.razao_social?.message}>
            <Input id="f-razao" autoFocus {...register("razao_social")} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Nome fantasia" id="f-fantasia">
              <Input id="f-fantasia" {...register("nome_fantasia")} />
            </Campo>
            <Campo rotulo="CNPJ" id="f-cnpj" erro={e.cnpj?.message}>
              <Input id="f-cnpj" inputMode="numeric" {...register("cnpj")} />
            </Campo>
            <Campo rotulo="Telefone" id="f-tel" erro={e.telefone?.message}>
              <Input id="f-tel" inputMode="tel" {...register("telefone")} />
            </Campo>
            <Campo rotulo="E-mail" id="f-email" erro={e.email?.message}>
              <Input id="f-email" type="email" {...register("email")} />
            </Campo>
          </div>
          <Campo rotulo="Endereço" id="f-end">
            <Input id="f-end" {...register("endereco")} />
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
