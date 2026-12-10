import { useEffect, useState, type KeyboardEvent } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"
import { Ban, Car, FileDown, Loader2, Plus, ShoppingCart, Trash2 } from "lucide-react"
import type { Cliente, OrdemServicoDetalhada, Produto, StatusOS, TipoProduto } from "@/types"
import type { ItemOSInput, OrdemServicoInput } from "@/services"
import { dataHora, moeda, telefone } from "@/lib/formatters"
import { baixarOsPdf } from "@/lib/pdf-os"
import { usePermissao } from "@/stores/auth"
import { useCarrinho, type ItemCarrinho } from "@/stores/carrinho"
import { Campo, SelectNativo } from "@/components/comum"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useClientes, useSalvarCliente } from "@/features/clientes/hooks"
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
  /** Nome e telefone digitados: se não for cliente do cadastro, é criado ao salvar. */
  cliente_nome: string
  cliente_telefone: string
  mecanico_id: string
  km: string
  defeito_relatado: string
  avaliacao: string
  observacoes: string
  itens: ItemOSInput[]
}

const VAZIO: Form = { placa: "", marca: "", modelo: "", ano: "", cor: "", cliente_id: "", cliente_nome: "", cliente_telefone: "", mecanico_id: "", km: "", defeito_relatado: "", avaliacao: "", observacoes: "", itens: [] }

const r2 = (n: number) => Math.round(n * 100) / 100
const semAcento = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase()
const soDigitos = (t: string | null) => (t ?? "").replace(/\D/g, "")
const rotuloProduto = (p: Produto) => `${p.codigo} · ${p.nome}`
const paraNumero = (t: string) => Number(t.trim().replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."))

/** Campo numérico que aceita vírgula enquanto a pessoa digita. */
function CampoNumero(props: { valor: number; rotulo: string; className: string; onMudar: (n: number) => void }) {
  const [texto, setTexto] = useState<string | null>(null)
  return (
    <Input
      aria-label={props.rotulo}
      className={props.className}
      inputMode="decimal"
      value={texto ?? String(props.valor).replace(".", ",")}
      onChange={(e) => {
        setTexto(e.target.value)
        const n = paraNumero(e.target.value)
        if (n >= 0) props.onMudar(n)
      }}
      onBlur={() => setTexto(null)}
    />
  )
}

/** Item sem cadastro, no formato que o PDV entende. */
function itemAvulso(i: OrdemServicoDetalhada["itens"][number]): ItemCarrinho {
  const produto: Produto = {
    id: `avulso:${i.id}`,
    codigo: "",
    codigo_barras: null,
    nome: i.produto_nome,
    descricao: null,
    tipo: i.tipo,
    categoria: "",
    unidade: i.tipo === "servico" ? "SV" : "UN",
    ncm: null,
    preco_custo: 0,
    preco_venda: i.preco_unitario,
    estoque_atual: i.quantidade,
    estoque_minimo: 0,
    ativo: true,
    criado_em: "",
  }
  return { produto, avulso: true, quantidade: i.quantidade, desconto: 0 }
}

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
  const salvarCliente = useSalvarCliente()
  const alterarStatus = useAlterarStatusOS()

  const [f, setF] = useState<Form>(VAZIO)
  const [veiculoId, setVeiculoId] = useState<string | undefined>()
  const [novoItem, setNovoItem] = useState("")
  const [novoTipo, setNovoTipo] = useState<TipoProduto>("produto")
  const [novoValor, setNovoValor] = useState("")
  const [novaQtd, setNovaQtd] = useState("1")
  const { data: historico = [] } = useHistoricoVeiculo(veiculoId)
  const [duplicadoIgnorado, setDuplicadoIgnorado] = useState("")
  const anteriores = historico.filter((o) => o.id !== item?.id)

  const encerrada = item?.status === "entregue" || item?.status === "cancelada"
  const somenteLeitura = encerrada || !podeEditar
  const total = r2(f.itens.reduce((s, i) => s + i.quantidade * i.preco_unitario, 0))
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))

  const clienteSel = clientes.find((c) => c.id === f.cliente_id)
  const nomeNovo = f.cliente_id ? "" : semAcento(f.cliente_nome)
  const foneNovo = f.cliente_id ? "" : soDigitos(f.cliente_telefone)
  /** Mesmo telefone ou mesmo nome: provavelmente é a mesma pessoa. */
  const duplicado = clientes.find((c) => foneNovo.length >= 10 && soDigitos(c.telefone) === foneNovo) ?? clientes.find((c) => nomeNovo !== "" && semAcento(c.nome) === nomeNovo)
  const perguntarDuplicado = !!duplicado && duplicadoIgnorado !== `${duplicado.id}|${nomeNovo}|${foneNovo}`
  const sugestoes = nomeNovo.length >= 2 ? clientes.filter((c) => c.id !== duplicado?.id && semAcento(c.nome).includes(nomeNovo)).slice(0, 4) : []
  const escolherCliente = (c: Cliente) => setF((x) => ({ ...x, cliente_id: c.id, cliente_nome: c.nome, cliente_telefone: "" }))

  const limparNovoItem = () => {
    setNovoItem("")
    setNovoTipo("produto")
    setNovoValor("")
    setNovaQtd("1")
  }

  useEffect(() => {
    if (!props.aberto) return
    limparNovoItem()
    setDuplicadoIgnorado("")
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
      cliente_nome: item.cliente_nome,
      cliente_telefone: "",
      mecanico_id: item.mecanico_id ?? "",
      km: item.km ? String(item.km) : "",
      defeito_relatado: item.defeito_relatado,
      avaliacao: item.avaliacao ?? "",
      observacoes: item.observacoes ?? "",
      itens: item.itens.map((i) => ({ produto_id: i.produto_id, descricao: i.produto_id ? null : i.produto_nome, tipo: i.produto_id ? null : i.tipo, quantidade: i.quantidade, preco_unitario: i.preco_unitario })),
    })
  }, [props.aberto, item])

  /** Ao sair do campo placa: se o carro já veio antes, preenche os dados e mostra o histórico. */
  const conferirPlaca = async () => {
    if (f.placa.length < 7) return
    const v = await buscarPlaca(f.placa)
    if (!v) return setVeiculoId(undefined)
    setVeiculoId(v.id)
    setF((x) => ({ ...x, placa: v.placa, marca: v.marca, modelo: v.modelo, ano: v.ano ? String(v.ano) : "", cor: v.cor ?? "", cliente_id: x.cliente_id || (x.cliente_nome.trim() ? "" : v.cliente_id) }))
  }

  /** Item do cadastro quando o texto bate com um código, nome ou sugestão da lista. */
  const acharProduto = (texto: string) => {
    const x = texto.trim().toLowerCase()
    return produtos.find((p) => [p.codigo, p.nome, rotuloProduto(p)].some((r) => r.toLowerCase() === x))
  }

  const digitarItem = (texto: string) => {
    setNovoItem(texto)
    const p = acharProduto(texto)
    if (p) {
      setNovoTipo(p.tipo)
      setNovoValor(String(p.preco_venda).replace(".", ","))
    } else if (produtoNovo) setNovoValor("")
  }
  const produtoNovo = acharProduto(novoItem)

  const adicionarItem = () => {
    const descricao = novoItem.trim()
    const qtd = paraNumero(novaQtd)
    const preco = novoValor.trim() ? paraNumero(novoValor) : 0
    if (!descricao) return
    if (!(qtd > 0)) return toast.error("Quantidade inválida.")
    if (!(preco >= 0)) return toast.error("Valor inválido.")
    const p = acharProduto(descricao)
    const novo: ItemOSInput = p
      ? { produto_id: p.id, descricao: null, tipo: null, quantidade: qtd, preco_unitario: preco }
      : { produto_id: null, descricao, tipo: novoTipo, quantidade: qtd, preco_unitario: preco }
    setF((x) => {
      const existe = p && x.itens.some((i) => i.produto_id === p.id)
      const itens = existe ? x.itens.map((i) => (i.produto_id === p.id ? { ...i, quantidade: i.quantidade + qtd } : i)) : [...x.itens, novo]
      return { ...x, itens }
    })
    limparNovoItem()
    document.getElementById("os-novo-item")?.focus()
  }

  const enterAdiciona = (e: KeyboardEvent) => {
    if (e.key !== "Enter") return
    e.preventDefault()
    adicionarItem()
  }

  const alterarItem = (idx: number, campo: "quantidade" | "preco_unitario", n: number) => {
    setF((x) => ({ ...x, itens: x.itens.map((i, j) => (j === idx ? { ...i, [campo]: n } : i)) }))
  }

  const montarDados = (): OrdemServicoInput | null => {
    if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(f.placa)) return toast.error("Confira a placa: são 3 letras e 4 caracteres, como ABC1D23."), null
    if (!f.cliente_id) {
      if (f.cliente_nome.trim().length < 3) return toast.error("Informe o nome do cliente."), null
      if (foneNovo && foneNovo.length !== 10 && foneNovo.length !== 11) return toast.error("Telefone inválido: use DDD + número."), null
      if (perguntarDuplicado) return toast.error("Confirme se o cliente é o que já está cadastrado."), null
    }
    if (!f.marca.trim() || !f.modelo.trim()) return toast.error("Informe marca e modelo do veículo."), null
    if (!f.defeito_relatado.trim()) return toast.error("Informe o que o cliente relatou."), null
    return {
      cliente_id: f.cliente_id,
      veiculo: { placa: f.placa, marca: f.marca.trim(), modelo: f.modelo.trim(), ano: f.ano ? Number(f.ano) : null, cor: f.cor.trim() || null },
      mecanico_id: f.mecanico_id || null,
      km: f.km ? Number(f.km) : null,
      defeito_relatado: f.defeito_relatado,
      avaliacao: f.avaliacao.trim() || null,
      observacoes: f.observacoes.trim() || null,
      itens: f.itens.filter((i) => i.quantidade > 0),
    }
  }

  const gravar = async (depois?: (os: OrdemServicoDetalhada, cliente: Cliente | null) => void) => {
    const dados = montarDados()
    if (!dados) return
    let cliente = clienteSel ?? null
    if (!dados.cliente_id) {
      try {
        cliente = await salvarCliente.mutateAsync({
          dados: { nome: f.cliente_nome.trim(), telefone: foneNovo || null, cpf_cnpj: null, email: null, endereco: null, observacoes: null },
        })
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Não foi possível cadastrar o cliente.")
        return
      }
      // Se a OS falhar, a nova tentativa usa este cadastro em vez de criar outro.
      escolherCliente(cliente)
      dados.cliente_id = cliente.id
    }
    salvar.mutate(
      { dados, id: item?.id },
      {
        onSuccess: (os) => {
          if (depois) return depois(os, cliente)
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
  const cobrar = () => {
    const semPreco = f.itens.find((i) => i.quantidade > 0 && !(i.preco_unitario > 0))
    if (semPreco) return toast.error(`Falta o preço de: ${semPreco.descricao ?? produtos.find((p) => p.id === semPreco.produto_id)?.nome ?? "um item"}.`)
    gravar((os, cliente) => {
      const itens = os.itens.flatMap((i) => {
        if (!i.produto_id) return [itemAvulso(i)]
        const p = produtos.find((x) => x.id === i.produto_id)
        return p ? [{ produto: { ...p, preco_venda: i.preco_unitario }, quantidade: i.quantidade, desconto: 0 }] : []
      })
      useCarrinho.getState().carregarOS({ id: os.id, numero: os.numero }, cliente, itens)
      props.onFechar()
      navigate("/pdv")
    })
  }

  /** Salva antes (se ainda dá) para o PDF sair com o que está na tela. */
  const pdf = () => {
    if (item && somenteLeitura) return baixarOsPdf(item, clienteSel ?? null)
    gravar(baixarOsPdf)
  }

  const proximo = item ? PROXIMO_STATUS[item.status] : undefined
  const ocupado = salvar.isPending || salvarCliente.isPending || alterarStatus.isPending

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
                                    placeholder="ABC1D23"
                  className="font-mono text-base font-semibold uppercase tracking-widest"
                  value={f.placa}
                  onChange={(e) => set("placa", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7))}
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
              <Campo rotulo="Cliente (quem trouxe)" id="os-cliente" className="col-span-2 sm:col-span-4">
                <Input
                  id="os-cliente"
                  autoComplete="off"
                  placeholder="Digite o nome…"
                  value={clienteSel?.nome ?? f.cliente_nome}
                  onChange={(e) => {
                    const nome = e.target.value
                    setF((x) => ({ ...x, cliente_id: "", cliente_nome: nome }))
                  }}
                />
              </Campo>
              <Campo rotulo="Telefone / WhatsApp" id="os-telefone" className="col-span-2">
                <Input
                  id="os-telefone"
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="(11) 90000-0000"
                  disabled={!!f.cliente_id}
                  value={f.cliente_id ? telefone(clienteSel?.telefone) : f.cliente_telefone}
                  onChange={(e) => set("cliente_telefone", e.target.value)}
                />
              </Campo>
              {!somenteLeitura && sugestoes.length > 0 && (
                <div className="col-span-full flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="text-muted-foreground">Já cadastrados:</span>
                  {sugestoes.map((c) => (
                    <Button key={c.id} type="button" size="sm" variant="outline" onClick={() => escolherCliente(c)}>
                      {c.nome} {c.telefone && <span className="text-muted-foreground">{telefone(c.telefone)}</span>}
                    </Button>
                  ))}
                </div>
              )}
              {!somenteLeitura && perguntarDuplicado && duplicado && (
                <div className="col-span-full flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
                  <span className="mr-auto">
                    É <strong>{duplicado.nome}</strong>{duplicado.telefone && `, ${telefone(duplicado.telefone)}`}? Já está cadastrado.
                  </span>
                  <Button type="button" size="sm" onClick={() => escolherCliente(duplicado)}>
                    Sim, usar este
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setDuplicadoIgnorado(`${duplicado.id}|${nomeNovo}|${foneNovo}`)}>
                    Não, é outra pessoa
                  </Button>
                </div>
              )}
              {!somenteLeitura && !perguntarDuplicado && nomeNovo.length >= 3 && (
                <p className="col-span-full text-xs text-muted-foreground">Cliente novo: será cadastrado ao salvar a OS.</p>
              )}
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

          <Campo rotulo="Avaliação do mecânico (o que precisa ser feito)" id="os-avaliacao">
            <Textarea
              id="os-avaliacao"
              rows={3}
              placeholder="Escreva à vontade. Ex.: trocar o pivô e os amortecedores dianteiros, mola quebrada…"
              value={f.avaliacao}
              onChange={(e) => set("avaliacao", e.target.value)}
            />
          </Campo>

          {/* Peças e mão de obra */}
          <section className="space-y-2">
            <h3 className="titulo-marca text-sm">Peças e mão de obra</h3>
            {!somenteLeitura && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_6rem_8rem_auto]">
                <Input
                  id="os-novo-item"
                  aria-label="Peça ou serviço"
                  className="col-span-full"
                  list="os-sugestoes"
                  autoComplete="off"
                  placeholder="Escreva a peça ou o serviço…"
                  value={novoItem}
                  onChange={(e) => digitarItem(e.target.value)}
                  onKeyDown={enterAdiciona}
                />
                <datalist id="os-sugestoes">
                  {produtos.map((p) => (
                    <option key={p.id} value={rotuloProduto(p)} />
                  ))}
                </datalist>
                <SelectNativo aria-label="Tipo" value={novoTipo} disabled={!!produtoNovo} onChange={(e) => setNovoTipo(e.target.value === "servico" ? "servico" : "produto")}>
                  <option value="produto">Peça</option>
                  <option value="servico">Mão de obra</option>
                </SelectNativo>
                <Input aria-label="Quantidade" inputMode="decimal" value={novaQtd} onChange={(e) => setNovaQtd(e.target.value)} onKeyDown={enterAdiciona} />
                <Input aria-label="Valor" inputMode="decimal" placeholder="Valor R$" value={novoValor} onChange={(e) => setNovoValor(e.target.value)} onKeyDown={enterAdiciona} />
                <Button type="button" variant="outline" onClick={adicionarItem} disabled={!novoItem.trim()}>
                  <Plus /> Adicionar
                </Button>
                <p className="col-span-full text-xs text-muted-foreground">
                  Não precisa estar cadastrado: escreva e adicione. O valor pode ficar para depois. Só os itens do cadastro baixam do estoque.
                </p>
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
                    const tipo = p?.tipo ?? i.tipo
                    return (
                      <tr key={i.produto_id ?? `avulso-${idx}`} className="border-t">
                        <td className="px-3 py-1.5">
                          <span className="font-mono text-xs text-muted-foreground">{p?.codigo}</span> {p?.nome ?? i.descricao}
                          {tipo === "servico" && <span className="ml-1.5 text-xs text-muted-foreground">(mão de obra)</span>}
                        </td>
                        <td className="px-2 py-1.5">
                          <CampoNumero rotulo="Quantidade do item" className="h-8 text-center" valor={i.quantidade} onMudar={(n) => alterarItem(idx, "quantidade", n)} />
                        </td>
                        <td className="px-2 py-1.5">
                          <CampoNumero rotulo="Preço do item" className="h-8 text-right" valor={i.preco_unitario} onMudar={(n) => alterarItem(idx, "preco_unitario", n)} />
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
