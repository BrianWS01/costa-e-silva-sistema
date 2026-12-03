import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Ban, Car, FileDown, Loader2, Plus, ShoppingCart, Trash2 } from "lucide-react"
import type { OrdemServicoDetalhada, StatusOS } from "@/types"
import type { ItemOSInput, OrdemServicoInput } from "@/services"
import { dataHora, moeda } from "@/lib/formatters"
import { baixarOsPdf } from "@/lib/pdf-os"
import { usePermissao } from "@/stores/auth"
import { useCarrinho } from "@/stores/carrinho"
import { Campo, SelectNativo } from "@/components/comum"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useClientes } from "@/features/clientes/hooks"
import { useProdutos } from "@/features/produtos/hooks"
import { useUsuarios } from "@/features/usuarios/hooks"
import { buscarPlaca, useAlterarStatusOS, useHistoricoVeiculo, useSalvarOS } from "./hooks"
import { PROXIMO_STATUS, StatusOSBadge } from "./status"

interface Form {
  placa: string
  marca: string
  modelo: string
  ano: string
  cor: string
  cliente_id: string
  mecanico_id: string
  km: string
  defeito_relatado: string
  observacoes: string
  itens: ItemOSInput[]
}

const VAZIO: Form = { placa: "", marca: "", modelo: "", ano: "", cor: "", cliente_id: "", mecanico_id: "", km: "", defeito_relatado: "", observacoes: "", itens: [] }

const r2 = (n: number) => Math.round(n * 100) / 100

export function OsDialog(props: { aberto: boolean; item: OrdemServicoDetalhada | null; onFechar: () => void }) {
  const { item } = props
  const navigate = useNavigate()
  const podeEditar = usePermissao("os.editar")
  const podeCobrar = usePermissao("pdv.usar")
  const { data: clientes = [] } = useClientes()
  const { data: produtos = [] } = useProdutos({ apenasAtivos: true })
  const { data: usuarios = [] } = useUsuarios()
  const mecanicos = usuarios.filter((u) => u.ativo && u.perfil === "mecanico")
  const salvar = useSalvarOS()
  const alterarStatus = useAlterarStatusOS()

  const [f, setF] = useState<Form>(VAZIO)
  const [veiculoId, setVeiculoId] = useState<string | undefined>()
  const [novoProduto, setNovoProduto] = useState("")
  const [novaQtd, setNovaQtd] = useState("1")
  const { data: historico = [] } = useHistoricoVeiculo(veiculoId)
  const anteriores = historico.filter((o) => o.id !== item?.id)

  const encerrada = item?.status === "entregue" || item?.status === "cancelada"
  const somenteLeitura = encerrada || !podeEditar
  const total = r2(f.itens.reduce((s, i) => s + i.quantidade * i.preco_unitario, 0))
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))

  useEffect(() => {
    if (!props.aberto) return
    setNovoProduto("")
    setNovaQtd("1")
    if (!item) {
      setF(VAZIO)
      setVeiculoId(undefined)
      return
    }
    const v = item.veiculo
    setVeiculoId(v.id)
    setF({
      placa: v.placa,
      marca: v.marca,
      modelo: v.modelo,
      ano: v.ano ? String(v.ano) : "",
      cor: v.cor ?? "",
      cliente_id: item.cliente_id,
      mecanico_id: item.mecanico_id ?? "",
      km: item.km ? String(item.km) : "",
      defeito_relatado: item.defeito_relatado,
      observacoes: item.observacoes ?? "",
      itens: item.itens.map((i) => ({ produto_id: i.produto_id, quantidade: i.quantidade, preco_unitario: i.preco_unitario })),
    })
  }, [props.aberto, item])

  /** Ao sair do campo placa: se o carro já veio antes, preenche os dados e mostra o histórico. */
  const conferirPlaca = async () => {
    if (f.placa.length < 7) return
    const v = await buscarPlaca(f.placa)
    if (!v) return setVeiculoId(undefined)
    setVeiculoId(v.id)
    setF((x) => ({ ...x, placa: v.placa, marca: v.marca, modelo: v.modelo, ano: v.ano ? String(v.ano) : "", cor: v.cor ?? "", cliente_id: x.cliente_id || v.cliente_id }))
  }

  const adicionarItem = () => {
    const p = produtos.find((x) => x.id === novoProduto)
    const qtd = Number(novaQtd.replace(",", "."))
    if (!p || !(qtd > 0)) return
    setF((x) => {
      const existe = x.itens.find((i) => i.produto_id === p.id)
      const itens = existe
        ? x.itens.map((i) => (i.produto_id === p.id ? { ...i, quantidade: i.quantidade + qtd } : i))
        : [...x.itens, { produto_id: p.id, quantidade: qtd, preco_unitario: p.preco_venda }]
      return { ...x, itens }
    })
    setNovoProduto("")
    setNovaQtd("1")
  }

  const alterarItem = (idx: number, campo: "quantidade" | "preco_unitario", valor: string) => {
    const n = Number(valor.replace(",", "."))
    if (Number.isNaN(n) || n < 0) return
    setF((x) => ({ ...x, itens: x.itens.map((i, j) => (j === idx ? { ...i, [campo]: n } : i)) }))
  }

  const montarDados = (): OrdemServicoInput | null => {
    if (!f.cliente_id) return toast.error("Escolha o cliente."), null
    if (!f.marca.trim() || !f.modelo.trim()) return toast.error("Informe marca e modelo do veículo."), null
    return {
      cliente_id: f.cliente_id,
      veiculo: { placa: f.placa, marca: f.marca.trim(), modelo: f.modelo.trim(), ano: f.ano ? Number(f.ano) : null, cor: f.cor.trim() || null },
      mecanico_id: f.mecanico_id || null,
      km: f.km ? Number(f.km) : null,
      defeito_relatado: f.defeito_relatado,
      observacoes: f.observacoes.trim() || null,
      itens: f.itens.filter((i) => i.quantidade > 0),
    }
  }

  const gravar = (depois?: (os: OrdemServicoDetalhada) => void) => {
    const dados = montarDados()
    if (!dados) return
    salvar.mutate(
      { dados, id: item?.id },
      {
        onSuccess: (os) => {
          if (depois) return depois(os)
          toast.success(item ? `OS nº ${os.numero} atualizada.` : `OS nº ${os.numero} aberta.`)
          props.onFechar()
        },
        onError: (e) => toast.error(e.message),
      },
    )
  }

  const mudarStatus = (status: StatusOS, mensagem: string) =>
    gravar((os) =>
      alterarStatus.mutate(
        { id: os.id, status },
        {
          onSuccess: () => {
            toast.success(`OS nº ${os.numero}: ${mensagem}.`)
            props.onFechar()
          },
          onError: (e) => toast.error(e.message),
        },
      ),
    )

  /** Leva peças e serviços para o PDV, onde o caixa recebe o pagamento. */
  const cobrar = () =>
    gravar((os) => {
      const cliente = clientes.find((c) => c.id === os.cliente_id) ?? null
      const itens = os.itens.flatMap((i) => {
        const p = produtos.find((x) => x.id === i.produto_id)
        return p ? [{ produto: { ...p, preco_venda: i.preco_unitario }, quantidade: i.quantidade, desconto: 0 }] : []
      })
      useCarrinho.getState().carregarOS({ id: os.id, numero: os.numero }, cliente, itens)
      props.onFechar()
      navigate("/pdv")
    })

  /** Salva antes (se ainda dá) para o PDF sair com o que está na tela. */
  const pdf = () => {
    const gerar = (os: OrdemServicoDetalhada) => baixarOsPdf(os, clientes.find((c) => c.id === os.cliente_id) ?? null)
    if (item && somenteLeitura) return gerar(item)
    gravar(gerar)
  }

  const proximo = item ? PROXIMO_STATUS[item.status] : undefined
  const ocupado = salvar.isPending || alterarStatus.isPending

  return (
    <Dialog open={props.aberto} onOpenChange={(o) => !o && props.onFechar()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {item ? `OS nº ${item.numero}` : "Nova ordem de serviço"}
            {item && <StatusOSBadge status={item.status} />}
          </DialogTitle>
          <DialogDescription>
            {item ? `Aberta em ${dataHora(item.criado_em)}${item.venda_numero ? ` · cobrada na venda nº ${item.venda_numero}` : ""}` : "Comece pela placa: se o carro já veio, os dados aparecem sozinhos."}
          </DialogDescription>
        </DialogHeader>

        <fieldset disabled={somenteLeitura} className="space-y-5">
          {/* Veículo */}
          <section className="space-y-3">
            <h3 className="titulo-marca flex items-center gap-2 text-sm">
              <Car className="size-4 text-primary" /> Veículo
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
              <Campo rotulo="Placa" id="os-placa" className="col-span-2 sm:col-span-2">
                <Input
                  id="os-placa"
                  autoFocus={!item}
                  maxLength={8}
                  placeholder="ABC1D23"
                  className="font-mono text-base font-semibold uppercase tracking-widest"
                  value={f.placa}
                  onChange={(e) => set("placa", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  onBlur={conferirPlaca}
                />
              </Campo>
              <Campo rotulo="Marca" id="os-marca" className="sm:col-span-2">
                <Input id="os-marca" value={f.marca} onChange={(e) => set("marca", e.target.value)} />
              </Campo>
              <Campo rotulo="Modelo" id="os-modelo" className="sm:col-span-2">
                <Input id="os-modelo" value={f.modelo} onChange={(e) => set("modelo", e.target.value)} />
              </Campo>
              <Campo rotulo="Ano" id="os-ano">
                <Input id="os-ano" inputMode="numeric" maxLength={4} value={f.ano} onChange={(e) => set("ano", e.target.value.replace(/\D/g, ""))} />
              </Campo>
              <Campo rotulo="Cor" id="os-cor">
                <Input id="os-cor" value={f.cor} onChange={(e) => set("cor", e.target.value)} />
              </Campo>
              <Campo rotulo="KM" id="os-km" className="sm:col-span-2">
                <Input id="os-km" inputMode="numeric" value={f.km} onChange={(e) => set("km", e.target.value.replace(/\D/g, ""))} />
              </Campo>
              <Campo rotulo="Cliente (quem trouxe)" id="os-cliente" className="col-span-2">
                <SelectNativo id="os-cliente" value={f.cliente_id} onChange={(e) => set("cliente_id", e.target.value)}>
                  <option value="">Selecione…</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </SelectNativo>
              </Campo>
            </div>
            {anteriores.length > 0 && (
              <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                <p className="mb-1.5 font-medium">Este carro já passou aqui {anteriores.length}x:</p>
                <ul className="space-y-1 text-muted-foreground">
                  {anteriores.slice(0, 4).map((o) => (
                    <li key={o.id} className="flex justify-between gap-3">
                      <span className="truncate">
                        #{o.numero} · {dataHora(o.criado_em).slice(0, 10)} · {o.itens.map((i) => i.produto_nome).join(", ")}
                      </span>
                      <span className="shrink-0 tabular-nums">{moeda(o.total)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Serviço */}
          <section className="grid gap-3 sm:grid-cols-[1fr_14rem]">
            <Campo rotulo="O que o cliente relatou" id="os-defeito">
              <Textarea id="os-defeito" rows={2} value={f.defeito_relatado} onChange={(e) => set("defeito_relatado", e.target.value)} />
            </Campo>
            <Campo rotulo="Mecânico responsável" id="os-mecanico">
              <SelectNativo id="os-mecanico" value={f.mecanico_id} onChange={(e) => set("mecanico_id", e.target.value)}>
                <option value="">A definir</option>
                {mecanicos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </SelectNativo>
            </Campo>
          </section>

          {/* Peças e mão de obra */}
          <section className="space-y-2">
            <h3 className="titulo-marca text-sm">Peças e mão de obra</h3>
            {!somenteLeitura && (
              <div className="flex gap-2">
                <SelectNativo aria-label="Peça ou serviço" value={novoProduto} onChange={(e) => setNovoProduto(e.target.value)}>
                  <option value="">Adicionar peça ou serviço (por código)…</option>
                  {[...produtos]
                    .sort((a, b) => a.codigo.localeCompare(b.codigo))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.codigo} · {p.nome} — {moeda(p.preco_venda)}
                      </option>
                    ))}
                </SelectNativo>
                <Input aria-label="Quantidade" className="w-20" inputMode="decimal" value={novaQtd} onChange={(e) => setNovaQtd(e.target.value)} />
                <Button type="button" variant="outline" onClick={adicionarItem} disabled={!novoProduto}>
                  <Plus /> Adicionar
                </Button>
              </div>
            )}
            <div className="overflow-hidden rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Item</th>
                    <th className="w-20 px-2 py-2 text-center font-medium">Qtd</th>
                    <th className="w-28 px-2 py-2 text-right font-medium">Unitário</th>
                    <th className="w-28 px-3 py-2 text-right font-medium">Total</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {f.itens.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-muted-foreground">
                        Nenhum item ainda.
                      </td>
                    </tr>
                  )}
                  {f.itens.map((i, idx) => {
                    const p = produtos.find((x) => x.id === i.produto_id)
                    return (
                      <tr key={i.produto_id} className="border-t">
                        <td className="px-3 py-1.5">
                          <span className="font-mono text-xs text-muted-foreground">{p?.codigo}</span> {p?.nome}
                          {p?.tipo === "servico" && <span className="ml-1.5 text-xs text-muted-foreground">(mão de obra)</span>}
                        </td>
                        <td className="px-2 py-1.5">
                          <Input className="h-8 text-center" inputMode="decimal" value={i.quantidade} onChange={(e) => alterarItem(idx, "quantidade", e.target.value)} />
                        </td>
                        <td className="px-2 py-1.5">
                          <Input className="h-8 text-right" inputMode="decimal" value={i.preco_unitario} onChange={(e) => alterarItem(idx, "preco_unitario", e.target.value)} />
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{moeda(r2(i.quantidade * i.preco_unitario))}</td>
                        <td className="pr-2">
                          {!somenteLeitura && (
                            <Button type="button" size="icon" variant="ghost" aria-label="Remover" onClick={() => set("itens", f.itens.filter((_, j) => j !== idx))}>
                              <Trash2 className="size-4" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-muted/40">
                    <td colSpan={3} className="px-3 py-2 text-right font-medium">
                      Total da OS
                    </td>
                    <td className="px-3 py-2 text-right text-base font-bold tabular-nums">{moeda(total)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          <Campo rotulo="Observações internas" id="os-obs">
            <Textarea id="os-obs" rows={2} value={f.observacoes} onChange={(e) => set("observacoes", e.target.value)} />
          </Campo>
        </fieldset>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div>
            {item && !encerrada && podeEditar && (
              <Button type="button" variant="ghost" className="text-muted-foreground" disabled={ocupado} onClick={() => mudarStatus("cancelada", "cancelada")}>
                <Ban /> Cancelar OS
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={props.onFechar}>
              Fechar
            </Button>
            {(item || !somenteLeitura) && (
              <Button type="button" variant="outline" disabled={ocupado} onClick={pdf}>
                <FileDown /> PDF
              </Button>
            )}
            {!somenteLeitura && (
              <Button type="button" variant="outline" disabled={ocupado} onClick={() => gravar()}>
                {salvar.isPending && <Loader2 className="animate-spin" />} Salvar
              </Button>
            )}
            {!somenteLeitura && proximo && (
              <Button type="button" disabled={ocupado} onClick={() => mudarStatus(proximo.status, proximo.rotulo.toLowerCase())}>
                {proximo.rotulo}
              </Button>
            )}
            {item && !encerrada && item.status !== "orcamento" && podeCobrar && (
              <Button type="button" disabled={ocupado || f.itens.length === 0} onClick={cobrar} className="bg-success text-white hover:bg-success/90">
                <ShoppingCart /> Cobrar no PDV
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
