/**
 * Implementação real dos services, no Supabase. Mesmo contrato do mock:
 * as telas não mudam. Regras críticas (venda, estoque, caixa) rodam em
 * funções do banco (supabase/schema.sql), numa transação só.
 */
import { endOfDay, endOfMonth, startOfDay, startOfMonth, subDays } from "date-fns"
import type {
  Caixa,
  Cliente,
  Conta,
  ContaDetalhada,
  FormaPagamento,
  Fornecedor,
  MovimentacaoCaixa,
  MovimentacaoEstoqueDetalhada,
  OrdemServicoDetalhada,
  PontoRegistro,
  Produto,
  StatusConta,
  Usuario,
  Veiculo,
  VendaDetalhada,
} from "@/types"
import { FORMAS_PAGAMENTO } from "@/types"
import type { CaixaResumo, ResumoDashboard, Services } from "@/services/contratos"
import { paraEmailLogin, supabase as cliente } from "@/lib/supabase"

// Só é usado quando usaSupabase = true (ver services/index.ts).
const sb = cliente as NonNullable<typeof cliente>

type Resposta<T> = { data: T | null; error: { message: string } | null }

/** Devolve os dados ou lança o erro do banco (com a mensagem em português das funções). */
async function ok<T>(consulta: PromiseLike<Resposta<T>>): Promise<T> {
  const { data, error } = await consulta
  if (error) throw new Error(traduzir(error.message))
  return data as T
}

function traduzir(msg: string): string {
  if (msg.includes("duplicate key") && msg.includes("codigo")) return "Já existe um produto com este código."
  if (msg.includes("duplicate key") && msg.includes("placa")) return "Já existe um veículo com esta placa."
  if (msg.includes("um_caixa_aberto")) return "Já existe um caixa aberto."
  if (msg.includes("row-level security")) return "Seu perfil não tem permissão para esta ação."
  if (msg.includes("Invalid login credentials")) return "Usuário ou senha inválidos."
  return msg
}

const r2 = (n: number) => Math.round(n * 100) / 100
const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
const limparPlaca = (p: string) => p.toUpperCase().replace(/[^A-Z0-9]/g, "")

function statusEfetivo(c: Pick<Conta, "status" | "vencimento">): StatusConta {
  return c.status === "aberta" && new Date(c.vencimento) < startOfDay(new Date()) ? "atrasada" : c.status
}

// ---------- Leituras com joins ----------
const SELECT_VENDA = "*, clientes(nome), usuarios(nome), vendas_itens(*, produtos(nome, codigo, unidade)), vendas_pagamentos(*)"
type VendaBruta = Omit<VendaDetalhada, "itens" | "pagamentos" | "cliente_nome" | "usuario_nome"> & {
  clientes: { nome: string } | null
  usuarios: { nome: string } | null
  vendas_itens: (VendaDetalhada["itens"][number] & { produtos: { nome: string; codigo: string; unidade: string } | null })[]
  vendas_pagamentos: VendaDetalhada["pagamentos"]
}
function venda(v: VendaBruta): VendaDetalhada {
  const { clientes, usuarios, vendas_itens, vendas_pagamentos, ...resto } = v
  return {
    ...resto,
    cliente_nome: clientes?.nome ?? null,
    usuario_nome: usuarios?.nome ?? "—",
    itens: vendas_itens.map(({ produtos, ...i }) => ({ ...i, produto_nome: produtos?.nome ?? i.descricao ?? "—", produto_codigo: produtos?.codigo ?? "", unidade: produtos?.unidade ?? (i.tipo === "servico" ? "SV" : "UN") })),
    pagamentos: vendas_pagamentos,
  }
}

const SELECT_CONTA = "*, clientes(nome), fornecedores(razao_social, nome_fantasia)"
type ContaBruta = Conta & { clientes: { nome: string } | null; fornecedores: { razao_social: string; nome_fantasia: string | null } | null }
function conta({ clientes, fornecedores, ...c }: ContaBruta): ContaDetalhada {
  return { ...c, status: statusEfetivo(c), cliente_nome: clientes?.nome ?? null, fornecedor_nome: fornecedores ? (fornecedores.nome_fantasia ?? fornecedores.razao_social) : null }
}

const SELECT_OS = "*, clientes(nome), veiculos(*), usuarios(nome), vendas(numero), ordens_servico_itens(*, produtos(codigo, nome, tipo))"
type OsBruta = Omit<OrdemServicoDetalhada, "itens" | "total" | "cliente_nome" | "veiculo" | "mecanico_nome" | "venda_numero"> & {
  clientes: { nome: string } | null
  veiculos: Veiculo
  usuarios: { nome: string } | null
  vendas: { numero: number } | null
  ordens_servico_itens: (OrdemServicoDetalhada["itens"][number] & { produtos: { codigo: string; nome: string; tipo: Produto["tipo"] } | null })[]
}
function os(o: OsBruta): OrdemServicoDetalhada {
  const { clientes, veiculos, usuarios, vendas, ordens_servico_itens, ...resto } = o
  const itens = ordens_servico_itens.map(({ produtos, ...i }) => ({ ...i, produto_codigo: produtos?.codigo ?? "", produto_nome: produtos?.nome ?? i.descricao ?? "—", tipo: produtos?.tipo ?? i.tipo ?? "produto" }))
  return {
    ...resto,
    itens,
    total: r2(itens.reduce((s, i) => s + Number(i.total), 0)),
    cliente_nome: clientes?.nome ?? "—",
    veiculo: veiculos,
    mecanico_nome: usuarios?.nome ?? null,
    venda_numero: vendas?.numero ?? null,
  }
}

async function usuarioLogado(): Promise<Usuario> {
  const { data } = await sb.auth.getUser()
  if (!data.user) throw new Error("Sessão expirada. Entre novamente.")
  const u = await ok<Usuario | null>(sb.from("usuarios").select("*").eq("id", data.user.id).maybeSingle())
  if (!u) throw new Error("Usuário sem cadastro no sistema.")
  if (!u.ativo) throw new Error("Usuário desativado. Fale com o administrador.")
  return u
}

async function resumirCaixa(caixa: Caixa): Promise<CaixaResumo> {
  const [vendas, movs, dono] = await Promise.all([
    ok<{ id: string; vendas_pagamentos: { forma: FormaPagamento; valor: number }[] }[]>(
      sb.from("vendas").select("id, vendas_pagamentos(forma, valor)").eq("caixa_id", caixa.id).eq("status", "finalizada"),
    ),
    ok<MovimentacaoCaixa[]>(sb.from("movimentacoes_caixa").select("*").eq("caixa_id", caixa.id).order("criado_em")),
    ok<{ nome: string } | null>(sb.from("usuarios").select("nome").eq("id", caixa.usuario_id).maybeSingle()),
  ])
  const totais = Object.fromEntries(FORMAS_PAGAMENTO.map((f) => [f, 0])) as Record<FormaPagamento, number>
  for (const v of vendas) for (const p of v.vendas_pagamentos) totais[p.forma] = r2(totais[p.forma] + Number(p.valor))
  const soma = (t: MovimentacaoCaixa["tipo"]) => movs.filter((m) => m.tipo === t).reduce((s, m) => s + Number(m.valor), 0)
  return {
    ...caixa,
    usuario_nome: dono?.nome ?? "—",
    movimentacoes: movs,
    vendas_quantidade: vendas.length,
    totais_por_forma: totais,
    saldo_dinheiro: r2(Number(caixa.valor_abertura) + totais.dinheiro + soma("suprimento") - soma("sangria")),
  }
}

async function produtosAtivos(): Promise<Produto[]> {
  return ok<Produto[]>(sb.from("produtos").select("*").eq("ativo", true).order("nome"))
}

// ---------- Services ----------
export const supabaseServices: Services = {
  auth: {
    entrarComPerfil: () => Promise.reject(new Error("Entre com e-mail e senha.")),
    async entrar(email, senha) {
      const { error } = await sb.auth.signInWithPassword({ email: paraEmailLogin(email), password: senha })
      if (error) throw new Error(traduzir(error.message))
      try {
        return await usuarioLogado()
      } catch (e) {
        await sb.auth.signOut()
        throw e
      }
    },
    async sair() {
      await sb.auth.signOut()
    },
  },

  usuarios: {
    listar: () => ok<Usuario[]>(sb.from("usuarios").select("*").order("nome")),
    async salvar(dados, id) {
      // Login novo é criado no painel do Supabase (Authentication → Add user);
      // aqui só se ajusta nome, perfil, PIN e status.
      if (!id) throw new Error("Crie o login do funcionário no painel do Supabase (Authentication → Add user). Depois ele aparece aqui para ajustar o perfil.")
      return ok<Usuario>(
        sb.from("usuarios").update({ nome: dados.nome, perfil: dados.perfil, pin_ponto: dados.pin_ponto, ativo: dados.ativo }).eq("id", id).select().single(),
      )
    },
  },

  clientes: {
    async listar(busca) {
      const lista = await ok<Cliente[]>(sb.from("clientes").select("*").order("nome"))
      if (!busca) return lista
      const t = normalizar(busca)
      const digitos = busca.replace(/\D/g, "")
      return lista.filter((c) => normalizar(c.nome).includes(t) || (!!digitos && (c.cpf_cnpj ?? "").replace(/\D/g, "").includes(digitos)))
    },
    obter: (id) => ok<Cliente | null>(sb.from("clientes").select("*").eq("id", id).maybeSingle()),
    salvar: (dados, id) =>
      ok<Cliente>(id ? sb.from("clientes").update(dados).eq("id", id).select().single() : sb.from("clientes").insert(dados).select().single()),
  },

  fornecedores: {
    async listar(busca) {
      const lista = await ok<Fornecedor[]>(sb.from("fornecedores").select("*").order("razao_social"))
      if (!busca) return lista
      const t = normalizar(busca)
      return lista.filter((f) => normalizar(`${f.razao_social} ${f.nome_fantasia ?? ""}`).includes(t) || f.cnpj.includes(busca))
    },
    salvar: (dados, id) =>
      ok<Fornecedor>(id ? sb.from("fornecedores").update(dados).eq("id", id).select().single() : sb.from("fornecedores").insert(dados).select().single()),
  },

  produtos: {
    async listar(filtro = {}) {
      let q = sb.from("produtos").select("*").order("nome")
      if (filtro.apenasAtivos) q = q.eq("ativo", true)
      if (filtro.tipo) q = q.eq("tipo", filtro.tipo)
      if (filtro.categoria) q = q.eq("categoria", filtro.categoria)
      let lista = await ok<Produto[]>(q)
      if (filtro.abaixoMinimo) lista = lista.filter((p) => p.tipo === "produto" && Number(p.estoque_atual) < Number(p.estoque_minimo))
      if (filtro.busca) {
        const t = normalizar(filtro.busca)
        lista = lista.filter((p) => normalizar(`${p.codigo} ${p.codigo_barras ?? ""} ${p.nome}`).includes(t))
      }
      return lista
    },
    obter: (id) => ok<Produto | null>(sb.from("produtos").select("*").eq("id", id).maybeSingle()),
    async buscar(termo) {
      const bruto = termo.trim()
      const t = normalizar(bruto)
      if (!t) return []
      const ativos = await produtosAtivos()
      const exato = ativos.filter((p) => normalizar(p.codigo) === t || p.codigo_barras === bruto)
      if (exato.length) return exato
      const palavras = t.split(/\s+/)
      return ativos.filter((p) => palavras.every((w) => normalizar(`${p.codigo} ${p.nome}`).includes(w))).slice(0, 12)
    },
    async categorias() {
      const lista = await ok<{ categoria: string }[]>(sb.from("produtos").select("categoria"))
      return [...new Set(lista.map((p) => p.categoria))].sort()
    },
    salvar: (dados, id) =>
      ok<Produto>(id ? sb.from("produtos").update(dados).eq("id", id).select().single() : sb.from("produtos").insert(dados).select().single()),
  },

  estoque: {
    async movimentacoes(produtoId) {
      let q = sb.from("movimentacoes_estoque").select("*, produtos(nome), usuarios(nome), fornecedores(razao_social, nome_fantasia)").order("criado_em", { ascending: false }).limit(500)
      if (produtoId) q = q.eq("produto_id", produtoId)
      type Bruta = MovimentacaoEstoqueDetalhada & { produtos: { nome: string } | null; usuarios: { nome: string } | null; fornecedores: { razao_social: string; nome_fantasia: string | null } | null }
      const lista = await ok<Bruta[]>(q)
      return lista.map(({ produtos, usuarios, fornecedores, ...m }) => ({
        ...m,
        produto_nome: produtos?.nome ?? "—",
        usuario_nome: usuarios?.nome ?? "—",
        fornecedor_nome: fornecedores ? (fornecedores.nome_fantasia ?? fornecedores.razao_social) : null,
      }))
    },
    async registrarEntrada(dados) {
      await ok(sb.rpc("registrar_entrada", { dados }))
    },
    async registrarAjuste(dados) {
      await ok(sb.rpc("registrar_ajuste", { produto: dados.produto_id, novo_saldo: dados.novo_saldo, motivo: dados.motivo.trim() }))
    },
  },

  caixa: {
    async obterAberto() {
      const c = await ok<Caixa | null>(sb.from("caixas").select("*").eq("status", "aberto").maybeSingle())
      return c ? resumirCaixa(c) : null
    },
    abrir: (usuarioId, valorAbertura) => ok<Caixa>(sb.from("caixas").insert({ usuario_id: usuarioId, valor_abertura: r2(valorAbertura) }).select().single()),
    async movimentar(dados) {
      if (dados.tipo === "sangria") {
        const c = await ok<Caixa | null>(sb.from("caixas").select("*").eq("id", dados.caixa_id).maybeSingle())
        if (!c) throw new Error("Caixa não está aberto.")
        if (dados.valor > (await resumirCaixa(c)).saldo_dinheiro) throw new Error("Sangria maior que o dinheiro disponível no caixa.")
      }
      return ok<MovimentacaoCaixa>(sb.from("movimentacoes_caixa").insert({ ...dados, valor: r2(dados.valor) }).select().single())
    },
    async fechar(caixaId, valorInformado) {
      await ok(sb.rpc("fechar_caixa", { caixa: caixaId, valor_informado: r2(valorInformado) }))
      return ok<Caixa>(sb.from("caixas").select("*").eq("id", caixaId).single())
    },
  },

  vendas: {
    async listar(filtro = {}) {
      let q = sb.from("vendas").select(SELECT_VENDA).order("criado_em", { ascending: false })
      if (filtro.inicio) q = q.gte("criado_em", filtro.inicio)
      if (filtro.fim) q = q.lte("criado_em", filtro.fim)
      if (filtro.clienteId) q = q.eq("cliente_id", filtro.clienteId)
      if (filtro.usuarioId) q = q.eq("usuario_id", filtro.usuarioId)
      return (await ok<VendaBruta[]>(q)).map(venda)
    },
    async finalizar(dados) {
      const id = await ok<string>(sb.rpc("finalizar_venda", { dados }))
      return venda(await ok<VendaBruta>(sb.from("vendas").select(SELECT_VENDA).eq("id", id).single()))
    },
  },

  contas: {
    async listar(filtro = {}) {
      let q = sb.from("contas").select(SELECT_CONTA).order("vencimento")
      if (filtro.tipo) q = q.eq("tipo", filtro.tipo)
      if (filtro.clienteId) q = q.eq("cliente_id", filtro.clienteId)
      if (filtro.inicio) q = q.gte("vencimento", filtro.inicio)
      if (filtro.fim) q = q.lte("vencimento", filtro.fim)
      const lista = (await ok<ContaBruta[]>(q)).map(conta)
      return filtro.status ? lista.filter((c) => c.status === filtro.status) : lista
    },
    salvar: (dados, id) => ok<Conta>(id ? sb.from("contas").update(dados).eq("id", id).select().single() : sb.from("contas").insert(dados).select().single()),
    async baixar(id, dataPagamento) {
      const c = await ok<Conta>(sb.from("contas").select("status").eq("id", id).single())
      if (c.status === "paga") throw new Error("Conta já está paga.")
      await ok(sb.from("contas").update({ status: "paga", data_pagamento: dataPagamento }).eq("id", id))
    },
    async cancelar(id) {
      await ok(sb.from("contas").update({ status: "cancelada" }).eq("id", id))
    },
  },

  ponto: {
    async listar(filtro) {
      let q = sb.from("ponto_registros").select("*").order("registrado_em")
      if (filtro.usuarioId) q = q.eq("usuario_id", filtro.usuarioId)
      if (filtro.inicio) q = q.gte("registrado_em", filtro.inicio)
      if (filtro.fim) q = q.lte("registrado_em", filtro.fim)
      return ok<PontoRegistro[]>(q)
    },
    registrar: (usuarioId, tipo) => ok<PontoRegistro>(sb.from("ponto_registros").insert({ usuario_id: usuarioId, tipo }).select().single()),
  },

  veiculos: {
    buscarPlaca: (placa) => ok<Veiculo | null>(sb.from("veiculos").select("*").eq("placa", limparPlaca(placa)).maybeSingle()),
  },

  os: {
    async listar(filtro = {}) {
      let q = sb.from("ordens_servico").select(SELECT_OS).order("numero", { ascending: false })
      if (filtro.status) q = q.eq("status", filtro.status)
      if (filtro.veiculoId) q = q.eq("veiculo_id", filtro.veiculoId)
      return (await ok<OsBruta[]>(q)).map(os)
    },
    async salvar(dados, id) {
      const placa = limparPlaca(dados.veiculo.placa)
      if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa)) throw new Error("Placa inválida.")
      if (!dados.defeito_relatado.trim()) throw new Error("Informe o que o cliente relatou.")

      // A placa identifica o carro; o cadastro fica no nome de quem trouxe.
      const veiculo = await ok<Veiculo>(
        sb.from("veiculos").upsert({ ...dados.veiculo, placa, cliente_id: dados.cliente_id }, { onConflict: "placa" }).select().single(),
      )
      const campos = {
        cliente_id: dados.cliente_id,
        veiculo_id: veiculo.id,
        mecanico_id: dados.mecanico_id,
        km: dados.km,
        defeito_relatado: dados.defeito_relatado.trim(),
        avaliacao: dados.avaliacao,
        observacoes: dados.observacoes,
        atualizado_em: new Date().toISOString(),
      }
      const salva = await ok<{ id: string }>(
        id ? sb.from("ordens_servico").update(campos).eq("id", id).select("id").single() : sb.from("ordens_servico").insert(campos).select("id").single(),
      )
      await ok(sb.from("ordens_servico_itens").delete().eq("os_id", salva.id))
      const itens = dados.itens.map((i) => ({ ...i, os_id: salva.id, total: r2(i.quantidade * i.preco_unitario) }))
      if (itens.length) await ok(sb.from("ordens_servico_itens").insert(itens))
      return os(await ok<OsBruta>(sb.from("ordens_servico").select(SELECT_OS).eq("id", salva.id).single()))
    },
    async alterarStatus(id, status) {
      if (status === "entregue") throw new Error("A OS é entregue ao ser cobrada no PDV.")
      await ok(sb.from("ordens_servico").update({ status, atualizado_em: new Date().toISOString() }).eq("id", id).neq("status", "entregue"))
    },
  },

  dashboard: {
    async resumo() {
      const hoje = startOfDay(new Date())
      const inicio = new Date(Math.min(subDays(hoje, 6).getTime(), startOfMonth(hoje).getTime()))
      const [vendas, contasHoje, produtos] = await Promise.all([
        ok<{ total: number; criado_em: string }[]>(sb.from("vendas").select("total, criado_em").eq("status", "finalizada").gte("criado_em", inicio.toISOString())),
        ok<ContaBruta[]>(sb.from("contas").select(SELECT_CONTA).eq("status", "aberta").gte("vencimento", hoje.toISOString()).lte("vencimento", endOfDay(hoje).toISOString())),
        produtosAtivos(),
      ])
      const somar = (de: Date, ate: Date) => {
        const l = vendas.filter((v) => new Date(v.criado_em) >= de && new Date(v.criado_em) <= ate)
        return { total: r2(l.reduce((s, v) => s + Number(v.total), 0)), quantidade: l.length }
      }
      const contas = contasHoje.map(conta)
      const abaixo = produtos
        .filter((p) => p.tipo === "produto" && Number(p.estoque_atual) < Number(p.estoque_minimo))
        .sort((a, b) => a.estoque_atual / (a.estoque_minimo || 1) - b.estoque_atual / (b.estoque_minimo || 1))
      const resumo: ResumoDashboard = {
        vendas_hoje: somar(hoje, endOfDay(hoje)),
        vendas_mes: somar(startOfMonth(hoje), endOfMonth(hoje)),
        contas_vencendo_hoje: {
          quantidade: contas.length,
          total_pagar: r2(contas.filter((c) => c.tipo === "pagar").reduce((s, c) => s + Number(c.valor), 0)),
          total_receber: r2(contas.filter((c) => c.tipo === "receber").reduce((s, c) => s + Number(c.valor), 0)),
        },
        abaixo_minimo: abaixo.length,
        ultimos_7_dias: Array.from({ length: 7 }, (_, i) => {
          const dia = subDays(hoje, 6 - i)
          return { data: dia.toISOString(), ...somar(dia, endOfDay(dia)) }
        }),
        itens_abaixo_minimo: abaixo.slice(0, 6),
        contas_hoje: contas,
      }
      return resumo
    },
  },
}
