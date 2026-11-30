import { useEffect, useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Loader2, Lock, Plus } from "lucide-react"
import { PERFIS, type Perfil, type Usuario } from "@/types"
import { usePermissao, useUsuario } from "@/stores/auth"
import { DESCRICAO_PERFIL, ROTULO_PERFIL } from "@/lib/permissoes"
import { data, iniciais } from "@/lib/formatters"
import { DataTable } from "@/components/data-table"
import { Cabecalho, Campo, SelectNativo } from "@/components/comum"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useSalvarUsuario, useUsuarios } from "./hooks"

const COR_PERFIL: Record<Perfil, string> = {
  admin: "bg-secondary text-secondary-foreground",
  gerente: "bg-primary/10 text-primary",
  caixa: "bg-success/10 text-success",
  fiscal: "bg-warning/15 text-foreground",
  mecanico: "bg-muted text-foreground",
}

export default function UsuariosPage() {
  const gerenciaAdmin = usePermissao("usuarios.gerenciar_admin")
  const { data: usuarios, isLoading } = useUsuarios()
  const [form, setForm] = useState<{ aberto: boolean; item: Usuario | null }>({ aberto: false, item: null })
  const podeEditar = (u: Usuario) => gerenciaAdmin || u.perfil !== "admin"

  const colunas = useMemo<ColumnDef<Usuario>[]>(
    () => [
      {
        accessorKey: "nome",
        header: "Funcionário",
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{iniciais(row.original.nome)}</span>
            <div>
              <div className="font-medium">{row.original.nome}</div>
              <div className="text-xs text-muted-foreground">{row.original.email}</div>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "perfil",
        header: "Perfil",
        cell: ({ row }) => <Badge className={COR_PERFIL[row.original.perfil]}>{ROTULO_PERFIL[row.original.perfil]}</Badge>,
      },
      { id: "acesso", header: "Acesso", cell: ({ row }) => <span className="text-muted-foreground">{DESCRICAO_PERFIL[row.original.perfil]}</span> },
      {
        accessorKey: "ativo",
        header: "Status",
        cell: ({ row }) =>
          row.original.ativo ? <Badge variant="outline" className="border-success/30 text-success">Ativo</Badge> : <Badge variant="outline" className="text-muted-foreground">Desativado</Badge>,
      },
      { accessorKey: "criado_em", header: "Desde", cell: ({ row }) => data(row.original.criado_em) },
      {
        id: "trava",
        header: "",
        cell: ({ row }) =>
          podeEditar(row.original) ? null : (
            <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
              <Lock className="size-3.5" /> só administrador
            </span>
          ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gerenciaAdmin],
  )

  return (
    <div className="space-y-4">
      <Cabecalho descricao="Funcionários, perfis de acesso e PIN do ponto. Clique para editar ou desativar.">
        <Button onClick={() => setForm({ aberto: true, item: null })}>
          <Plus /> Novo usuário
        </Button>
      </Cabecalho>
      <DataTable
        dados={usuarios}
        colunas={colunas}
        carregando={isLoading}
        busca="Buscar por nome, e-mail ou perfil"
        onLinha={(u) => (podeEditar(u) ? setForm({ aberto: true, item: u }) : toast.info("Apenas administradores editam outros administradores."))}
        destacarLinha={(u) => (u.ativo ? undefined : "opacity-60")}
      />
      <UsuarioDialog aberto={form.aberto} item={form.item} gerenciaAdmin={gerenciaAdmin} onFechar={() => setForm({ aberto: false, item: null })} />
    </div>
  )
}

const schema = z.object({
  nome: z.string().trim().min(3, "Informe o nome completo"),
  email: z.email("E-mail inválido"),
  perfil: z.enum(PERFIS),
  pin_ponto: z.string().regex(/^\d{4}$/, "PIN de 4 dígitos"),
  ativo: z.boolean(),
})
type Valores = z.infer<typeof schema>

function UsuarioDialog(props: { aberto: boolean; item: Usuario | null; gerenciaAdmin: boolean; onFechar: () => void }) {
  const eu = useUsuario()
  const salvar = useSalvarUsuario()
  const { register, handleSubmit, reset, watch, setValue, formState } = useForm<Valores>({ resolver: zodResolver(schema) })
  const e = formState.errors
  const perfis = PERFIS.filter((p) => props.gerenciaAdmin || p !== "admin")
  const souEu = props.item?.id === eu.id

  useEffect(() => {
    if (!props.aberto) return
    const u = props.item
    reset(
      u
        ? { nome: u.nome, email: u.email, perfil: u.perfil, pin_ponto: u.pin_ponto, ativo: u.ativo }
        : { nome: "", email: "", perfil: "caixa", pin_ponto: String(1000 + Math.floor(Math.random() * 9000)), ativo: true },
    )
  }, [props.aberto, props.item, reset])

  const enviar = handleSubmit((v) =>
    salvar.mutate(
      { id: props.item?.id, dados: { ...v, nome: v.nome.trim(), email: v.email.toLowerCase() } },
      {
        onSuccess: () => {
          toast.success(props.item ? "Usuário atualizado." : "Usuário cadastrado. Na versão final ele recebe um convite por e-mail.")
          props.onFechar()
        },
        onError: (err) => toast.error(err.message),
      },
    ),
  )

  return (
    <Dialog open={props.aberto} onOpenChange={(o) => !o && props.onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{props.item ? "Editar usuário" : "Novo usuário"}</DialogTitle>
            <DialogDescription>O perfil define o que o funcionário vê no menu e pode fazer.</DialogDescription>
          </DialogHeader>
          <Campo rotulo="Nome completo" id="u-nome" erro={e.nome?.message}>
            <Input id="u-nome" autoFocus {...register("nome")} />
          </Campo>
          <Campo rotulo="E-mail (login)" id="u-email" erro={e.email?.message}>
            <Input id="u-email" type="email" {...register("email")} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Perfil" id="u-perfil" erro={e.perfil?.message} dica={DESCRICAO_PERFIL[watch("perfil") ?? "caixa"]}>
              <SelectNativo id="u-perfil" disabled={souEu} {...register("perfil")}>
                {perfis.map((p) => (
                  <option key={p} value={p}>
                    {ROTULO_PERFIL[p]}
                  </option>
                ))}
              </SelectNativo>
            </Campo>
            <Campo rotulo="PIN do ponto" id="u-pin" erro={e.pin_ponto?.message}>
              <Input id="u-pin" inputMode="numeric" maxLength={4} className="font-mono tracking-widest" {...register("pin_ponto")} />
            </Campo>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={watch("ativo")} disabled={souEu} onCheckedChange={(c) => setValue("ativo", c === true)} />
            Usuário ativo {souEu && <span className="text-xs text-muted-foreground">(você não pode se desativar)</span>}
          </label>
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
