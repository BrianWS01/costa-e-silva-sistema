import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"
import type { ContaDetalhada, TipoConta } from "@/types"
import { data, deInputData, moeda, paraInputData } from "@/lib/formatters"
import { Campo, SelectNativo } from "@/components/comum"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useClientes } from "@/features/clientes/hooks"
import { useFornecedores } from "@/features/fornecedores/hooks"
import { useBaixarConta, useSalvarConta } from "./hooks"

// ---------- Baixa ----------
export function BaixaDialog({ conta, onFechar }: { conta: ContaDetalhada | null; onFechar: () => void }) {
  const [dia, setDia] = useState(paraInputData(new Date()))
  const baixar = useBaixarConta()
  useEffect(() => {
    if (conta) setDia(paraInputData(new Date()))
  }, [conta])

  const receber = conta?.tipo === "receber"
  const confirmar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!conta) return
    baixar.mutate(
      { id: conta.id, data: deInputData(dia) },
      {
        onSuccess: () => {
          toast.success(`${receber ? "Recebimento" : "Pagamento"} de ${moeda(conta.valor)} registrado.`)
          onFechar()
        },
        onError: (err) => toast.error(err.message),
      },
    )
  }

  return (
    <Dialog open={conta !== null} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-sm">
        <form onSubmit={confirmar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{receber ? "Registrar recebimento" : "Registrar pagamento"}</DialogTitle>
            <DialogDescription>{conta?.descricao}</DialogDescription>
          </DialogHeader>
          <div className="rounded-lg bg-muted px-4 py-3">
            <p className="text-xs text-muted-foreground">
              {conta?.cliente_nome ?? conta?.fornecedor_nome ?? conta?.categoria} · vence {data(conta?.vencimento)}
            </p>
            <p className="text-2xl font-bold tabular-nums">{moeda(conta?.valor ?? 0)}</p>
          </div>
          <Campo rotulo={receber ? "Data do recebimento" : "Data do pagamento"} id="baixa-data">
            <Input id="baixa-data" type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
          </Campo>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={baixar.isPending || !dia}>
              {baixar.isPending && <Loader2 className="animate-spin" />} Confirmar baixa
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Nova conta ----------
const schema = z.object({
  descricao: z.string().trim().min(3, "Descreva a conta"),
  categoria: z.string().trim().min(2, "Informe a categoria"),
  valor: z.number({ error: "Informe o valor" }).positive("Valor deve ser maior que zero"),
  vencimento: z.string().min(1, "Informe o vencimento"),
  pessoa_id: z.string(),
})
type Valores = z.infer<typeof schema>

const CATEGORIAS: Record<TipoConta, string[]> = {
  pagar: ["Fornecedores", "Aluguel", "Utilidades", "Serviços", "Impostos", "Salários", "Outros"],
  receber: ["Vendas", "Serviços", "Outros"],
}

export function NovaContaDialog({ tipo, onFechar }: { tipo: TipoConta | null; onFechar: () => void }) {
  const salvar = useSalvarConta()
  const { data: clientes = [] } = useClientes()
  const { data: fornecedores = [] } = useFornecedores()
  const { register, handleSubmit, reset, formState } = useForm<Valores>({ resolver: zodResolver(schema) })
  const e = formState.errors
  const pagar = tipo === "pagar"

  useEffect(() => {
    if (tipo) reset({ descricao: "", categoria: CATEGORIAS[tipo][0], valor: Number.NaN, vencimento: paraInputData(new Date()), pessoa_id: "" })
  }, [tipo, reset])

  const enviar = handleSubmit((v) => {
    if (!tipo) return
    salvar.mutate(
      {
        dados: {
          tipo,
          descricao: v.descricao.trim(),
          categoria: v.categoria.trim(),
          valor: v.valor,
          vencimento: deInputData(v.vencimento),
          cliente_id: !pagar && v.pessoa_id ? v.pessoa_id : null,
          fornecedor_id: pagar && v.pessoa_id ? v.pessoa_id : null,
          venda_id: null,
        },
      },
      {
        onSuccess: () => {
          toast.success("Conta lançada.")
          onFechar()
        },
        onError: (err) => toast.error(err.message),
      },
    )
  })

  return (
    <Dialog open={tipo !== null} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={enviar} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{pagar ? "Nova conta a pagar" : "Nova conta a receber"}</DialogTitle>
          </DialogHeader>
          <Campo rotulo="Descrição" id="nc-desc" erro={e.descricao?.message}>
            <Input id="nc-desc" autoFocus placeholder={pagar ? "Ex.: Boleto DPK - NF 1234" : "Ex.: Serviço faturado - frota"} {...register("descricao")} />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Categoria" id="nc-cat" erro={e.categoria?.message}>
              <Input id="nc-cat" list="nc-categorias" {...register("categoria")} />
              <datalist id="nc-categorias">
                {tipo && CATEGORIAS[tipo].map((c) => <option key={c} value={c} />)}
              </datalist>
            </Campo>
            <Campo rotulo="Valor (R$)" id="nc-valor" erro={e.valor?.message}>
              <Input id="nc-valor" type="number" step="0.01" min="0" {...register("valor", { valueAsNumber: true })} />
            </Campo>
            <Campo rotulo="Vencimento" id="nc-venc" erro={e.vencimento?.message}>
              <Input id="nc-venc" type="date" {...register("vencimento")} />
            </Campo>
            <Campo rotulo={pagar ? "Fornecedor" : "Cliente"} id="nc-pessoa">
              <SelectNativo id="nc-pessoa" {...register("pessoa_id")}>
                <option value="">Nenhum</option>
                {pagar
                  ? fornecedores.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.nome_fantasia ?? f.razao_social}
                      </option>
                    ))
                  : clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
              </SelectNativo>
            </Campo>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvar.isPending}>
              {salvar.isPending && <Loader2 className="animate-spin" />} Lançar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
