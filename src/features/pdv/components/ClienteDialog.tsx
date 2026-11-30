import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Loader2, Search, UserPlus, UserX } from "lucide-react"
import type { Cliente } from "@/types"
import { cpfCnpj, telefone } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useCadastrarClienteRapido, useClientesBusca } from "../hooks"

interface Props {
  aberto: boolean
  onFechar: () => void
  onEscolher: (cliente: Cliente | null) => void
  obrigatorio?: boolean
}

export function ClienteDialog({ aberto, onFechar, onEscolher, obrigatorio }: Props) {
  const [busca, setBusca] = useState("")
  const [ativo, setAtivo] = useState(0)
  const [cadastrando, setCadastrando] = useState(false)
  const { data: clientes = [], isFetching } = useClientesBusca(busca)

  useEffect(() => setAtivo(0), [busca])
  useEffect(() => {
    if (aberto) {
      setBusca("")
      setCadastrando(false)
    }
  }, [aberto])

  const escolher = (c: Cliente | null) => {
    onEscolher(c)
    onFechar()
  }

  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setAtivo((i) => Math.min(i + 1, clientes.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setAtivo((i) => Math.max(i - 1, 0))
    } else if (e.key === "Enter" && clientes[ativo]) {
      e.preventDefault()
      escolher(clientes[ativo])
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{cadastrando ? "Cadastro rápido de cliente" : "Identificar cliente"}</DialogTitle>
          <DialogDescription>
            {obrigatorio ? "O crediário exige um cliente identificado." : "Opcional. Busque por nome ou CPF/CNPJ."}
          </DialogDescription>
        </DialogHeader>

        {cadastrando ? (
          <CadastroRapido
            nomeInicial={/\d/.test(busca) ? "" : busca}
            onCancelar={() => setCadastrando(false)}
            onCriado={escolher}
          />
        ) : (
          <>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                autoFocus
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                onKeyDown={teclas}
                placeholder="Nome ou CPF/CNPJ"
                className="h-11 pl-9"
              />
              {isFetching && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
            </div>
            <ul className="max-h-72 overflow-y-auto rounded-md border">
              {clientes.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted-foreground">Nenhum cliente encontrado.</li>}
              {clientes.map((c, i) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setAtivo(i)}
                    onClick={() => escolher(c)}
                    className={cn("flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left", i === ativo && "bg-accent")}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{c.nome}</span>
                      <span className="block text-xs text-muted-foreground">
                        {cpfCnpj(c.cpf_cnpj)} · {telefone(c.telefone)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <DialogFooter className="sm:justify-between">
              <Button variant="ghost" onClick={() => escolher(null)} disabled={obrigatorio}>
                <UserX /> Sem cliente
              </Button>
              <Button variant="outline" onClick={() => setCadastrando(true)}>
                <UserPlus /> Novo cliente
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function CadastroRapido(props: { nomeInicial: string; onCancelar: () => void; onCriado: (c: Cliente) => void }) {
  const [nome, setNome] = useState(props.nomeInicial)
  const [doc, setDoc] = useState("")
  const [tel, setTel] = useState("")
  const cadastrar = useCadastrarClienteRapido()

  const salvar = (e: React.FormEvent) => {
    e.preventDefault()
    if (nome.trim().length < 3) return toast.error("Informe o nome do cliente.")
    cadastrar.mutate(
      { nome: nome.trim(), cpf_cnpj: doc.trim() || null, telefone: tel.trim() || null },
      {
        onSuccess: (c) => {
          toast.success("Cliente cadastrado.")
          props.onCriado(c)
        },
        onError: (err) => toast.error(err.message),
      },
    )
  }

  return (
    <form onSubmit={salvar} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="cr-nome">Nome</Label>
        <Input id="cr-nome" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="cr-doc">CPF/CNPJ</Label>
          <Input id="cr-doc" value={doc} onChange={(e) => setDoc(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cr-tel">Telefone</Label>
          <Input id="cr-tel" value={tel} onChange={(e) => setTel(e.target.value)} />
        </div>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={props.onCancelar}>
          Voltar
        </Button>
        <Button type="submit" disabled={cadastrar.isPending}>
          {cadastrar.isPending && <Loader2 className="animate-spin" />} Cadastrar e usar
        </Button>
      </DialogFooter>
    </form>
  )
}
