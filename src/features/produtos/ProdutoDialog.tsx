import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"
import type { Produto } from "@/types"
import { usePermissao } from "@/stores/auth"
import { Campo, SelectNativo } from "@/components/comum"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useCategorias, useSalvarProduto } from "./hooks"

const numero = (msg: string) => z.number({ error: msg }).min(0, "Não pode ser negativo")

const schema = z
  .object({
    tipo: z.enum(["produto", "servico"]),
    codigo: z.string().trim().min(1, "Informe o código").max(20),
    codigo_barras: z.string().trim().regex(/^\d{0,14}$/, "Apenas números (até 14 dígitos)"),
    nome: z.string().trim().min(3, "Informe o nome (mín. 3 letras)"),
    descricao: z.string().trim(),
    categoria: z.string().trim().min(1, "Informe a categoria"),
    unidade: z.string().trim().min(1, "Informe a unidade").max(4),
    ncm: z.string().trim().regex(/^(\d{8})?$/, "NCM tem 8 dígitos"),
    preco_custo: numero("Informe o custo"),
    preco_venda: z.number({ error: "Informe o preço" }).positive("Preço deve ser maior que zero"),
    estoque_minimo: numero("Informe o mínimo").int("Use número inteiro"),
    ativo: z.boolean(),
  })
  .refine((d) => d.tipo === "servico" || d.preco_venda >= d.preco_custo, {
    path: ["preco_venda"],
    message: "Preço de venda abaixo do custo",
  })

type Valores = z.infer<typeof schema>

const VAZIO: Valores = {
  tipo: "produto",
  codigo: "",
  codigo_barras: "",
  nome: "",
  descricao: "",
  categoria: "",
  unidade: "UN",
  ncm: "",
  preco_custo: 0,
  preco_venda: 0,
  estoque_minimo: 0,
  ativo: true,
}

interface Props {
  aberto: boolean
  produto: Produto | null
  onFechar: () => void
}

export function ProdutoDialog({ aberto, produto, onFechar }: Props) {
  const { data: categorias = [] } = useCategorias()
  const salvar = useSalvarProduto()
  const form = useForm<Valores>({ resolver: zodResolver(schema), defaultValues: VAZIO })
  const { register, handleSubmit, watch, setValue, reset, formState } = form
  const verCusto = usePermissao("produtos.ver_custo")
  const erros = formState.errors
  const tipo = watch("tipo")

  useEffect(() => {
    if (!aberto) return
    reset(
      produto
        ? {
            ...produto,
            codigo_barras: produto.codigo_barras ?? "",
            descricao: produto.descricao ?? "",
            ncm: produto.ncm ?? "",
          }
        : VAZIO,
    )
  }, [aberto, produto, reset])

  const enviar = handleSubmit((v) => {
    const servico = v.tipo === "servico"
    salvar.mutate(
      {
        id: produto?.id,
        dados: {
          ...v,
          codigo: v.codigo.toUpperCase(),
          codigo_barras: v.codigo_barras || null,
          descricao: v.descricao || null,
          ncm: v.ncm || null,
          estoque_minimo: servico ? 0 : v.estoque_minimo,
        },
      },
      {
        onSuccess: () => {
          toast.success(produto ? "Produto atualizado." : "Produto cadastrado.")
          onFechar()
        },
        onError: (e) => toast.error(e.message),
      },
    )
  })

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={enviar} className="space-y-5" noValidate>
          <DialogHeader>
            <DialogTitle>{produto ? "Editar produto" : "Novo produto ou serviço"}</DialogTitle>
            <DialogDescription>
              {produto ? `${produto.codigo} · cadastrado em ${new Date(produto.criado_em).toLocaleDateString("pt-BR")}` : "Serviços não controlam estoque."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2">
            {(["produto", "servico"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setValue("tipo", t)
                  if (t === "servico") {
                    setValue("unidade", "SV")
                    setValue("categoria", "Serviços")
                  }
                }}
                className={
                  "rounded-md border px-3 py-2 text-sm font-medium transition-colors " +
                  (tipo === t ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")
                }
              >
                {t === "produto" ? "Produto (com estoque)" : "Serviço (mão de obra)"}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-6">
            <Campo rotulo="Código" id="codigo" erro={erros.codigo?.message} className="sm:col-span-2">
              <Input id="codigo" className="uppercase" {...register("codigo")} />
            </Campo>
            <Campo rotulo="Nome" id="nome" erro={erros.nome?.message} className="sm:col-span-4">
              <Input id="nome" {...register("nome")} />
            </Campo>
            <Campo rotulo="Categoria" id="categoria" erro={erros.categoria?.message} className="sm:col-span-3">
              <Input id="categoria" list="categorias" {...register("categoria")} />
              <datalist id="categorias">
                {categorias.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Campo>
            <Campo rotulo="Unidade" id="unidade" erro={erros.unidade?.message} className="sm:col-span-1">
              <SelectNativo id="unidade" {...register("unidade")}>
                {["UN", "PAR", "JG", "KIT", "L", "CX", "SV"].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </SelectNativo>
            </Campo>
            <Campo rotulo="Código de barras" id="codigo_barras" erro={erros.codigo_barras?.message} className="sm:col-span-2">
              <Input id="codigo_barras" inputMode="numeric" disabled={tipo === "servico"} {...register("codigo_barras")} />
            </Campo>

            {verCusto && (
              <Campo rotulo="Preço de custo (R$)" id="preco_custo" erro={erros.preco_custo?.message} className="sm:col-span-2">
                <Input id="preco_custo" type="number" step="0.01" min="0" {...register("preco_custo", { valueAsNumber: true })} />
              </Campo>
            )}
            <Campo rotulo="Preço de venda (R$)" id="preco_venda" erro={erros.preco_venda?.message} className="sm:col-span-2">
              <Input id="preco_venda" type="number" step="0.01" min="0" {...register("preco_venda", { valueAsNumber: true })} />
            </Campo>
            <Campo
              rotulo="Estoque mínimo"
              id="estoque_minimo"
              erro={erros.estoque_minimo?.message}
              className="sm:col-span-2"
              dica={produto && tipo === "produto" ? `Saldo atual: ${produto.estoque_atual} ${produto.unidade} (altere pelo Estoque)` : undefined}
            >
              <Input id="estoque_minimo" type="number" min="0" disabled={tipo === "servico"} {...register("estoque_minimo", { valueAsNumber: true })} />
            </Campo>

            <Campo rotulo="NCM" id="ncm" erro={erros.ncm?.message} className="sm:col-span-2" dica="Usado na NFC-e (fase futura)">
              <Input id="ncm" inputMode="numeric" {...register("ncm")} />
            </Campo>
            <Campo rotulo="Descrição / aplicação" id="descricao" className="sm:col-span-4">
              <Textarea id="descricao" rows={2} placeholder="Ex.: HB20 2012 a 2019" {...register("descricao")} />
            </Campo>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={watch("ativo")} onCheckedChange={(c) => setValue("ativo", c === true)} />
            Ativo (aparece no PDV)
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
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
