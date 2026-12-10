/**
 * Implementação mock (em memória) de todos os services. Só vale na Fase 0.
 * Cada função replica o que o Supabase fará: validações, efeitos colaterais
 * (baixa de estoque, conta a receber do crediário) e joins de leitura.
 */
import { addMonths, endOfDay, endOfMonth, format, startOfDay, startOfMonth, subDays } from "date-fns"
import type {
  Caixa,
  Conta,
  ContaDetalhada,
  FormaPagamento,
  MovimentacaoEstoque,
  MovimentacaoEstoqueDetalhada,
  OrdemServico,
  OrdemServicoDetalhada,
  Produto,
  Venda,
  VendaDetalhada,
  VendaItem,
  VendaPagamento,
} from "@/types"
import { FORMAS_PAGAMENTO } from "@/types"
import type { CaixaResumo, ResumoDashboard, Services } from "@/services/contratos"
import { agoraISO, db, falhar, noPeriodo, normalizar, novoId, r2, responder, statusEfetivo } from "./db"

// ---------- Helpers de join ----------
const nomeUsuario = (id: string) => db.usuarios.find((u) => u.id === id)?.nome ?? "—"
const nomeCliente = (id: string | null) => (id ? db.clientes.find((c) => c.id === id)?.nome ?? null : null)
const nomeFornecedor = (id: string | null) => {
  if (!id) return null
  const f = db.fornecedores.find((x) => x.id === id)
  return f ? f.nome_fantasia ?? f.razao_social : null
}

function detalharVenda(v: Venda): VendaDetalhada {
  return {
    ...v,
    itens: db.vendasItens
      .filter((i) => i.venda_id === v.id)
      .map((i) => {
        const p = db.produtos.find((x) => x.id === i.produto_id)
        return { ...i, produto_nome: p?.nome ?? i.descricao ?? "—", produto_codigo: p?.codigo ?? "", unidade: p?.unidade ?? (i.tipo === "servico" ? "SV" : "UN") }
      }),
    pagamentos: db.vendasPagamentos.filter((p) => p.venda_id === v.id),
    cliente_nome: nomeCliente(v.cliente_id),
    usuario_nome: nomeUsuario(v.usuario_id),
  }
}

function detalharOS(o: OrdemServico): OrdemServicoDetalhada {
  const itens = db.ordensItens
    .filter((i) => i.os_id === o.id)
    .map((i) => {
      const p = db.produtos.find((x) => x.id === i.produto_id)
      return { ...i, produto_codigo: p?.codigo ?? "", produto_nome: p?.nome ?? i.descricao ?? "—", tipo: p?.tipo ?? i.tipo ?? "produto" }
    })
  const veiculo = db.veiculos.find((v) => v.id === o.veiculo_id)
  if (!veiculo) throw new Error("Veículo da OS não encontrado")
  return {
    ...o,
    itens,
    total: r2(itens.reduce((s, i) => s + i.total, 0)),
    cliente_nome: nomeCliente(o.cliente_id) ?? "—",
    veiculo,
    mecanico_nome: o.mecanico_id ? nomeUsuario(o.mecanico_id) : null,
    venda_numero: o.venda_id ? db.vendas.find((v) => v.id === o.venda_id)?.numero ?? null : null,
  }
}

const limparPlaca = (placa: string) => placa.toUpperCase().replace(/[^A-Z0-9]/g, "")

function detalharConta(c: Conta): ContaDetalhada {
  return { ...c, status: statusEfetivo(c), cliente_nome: nomeCliente(c.cliente_id), fornecedor_nome: nomeFornecedor(c.fornecedor_id) }
}

function detalharMov(m: MovimentacaoEstoque): MovimentacaoEstoqueDetalhada {
  return {
    ...m,
    produto_nome: db.produtos.find((p) => p.id === m.produto_id)?.nome ?? "—",
    usuario_nome: nomeUsuario(m.usuario_id),
    fornecedor_nome: nomeFornecedor(m.fornecedor_id),
  }
}

/** Toda alteração de estoque passa por aqui (no Supabase será um trigger). */
function movimentarEstoque(mov: Omit<MovimentacaoEstoque, "id" | "criado_em">) {
  const produto = db.produtos.find((p) => p.id === mov.produto_id)
  if (!produto || produto.tipo === "servico") return
  db.movimentacoesEstoque.push({ ...mov, id: novoId("mes"), criado_em: agoraISO() })
  produto.estoque_atual = r2(produto.estoque_atual + mov.quantidade)
}

function resumirCaixa(caixa: Caixa): CaixaResumo {
  const vendas = db.vendas.filter((v) => v.caixa_id === caixa.id && v.status === "finalizada")
  const ids = new Set(vendas.map((v) => v.id))
  const totais = Object.fromEntries(FORMAS_PAGAMENTO.map((f) => [f, 0])) as Record<FormaPagamento, number>
  for (const p of db.vendasPagamentos) if (ids.has(p.venda_id)) totais[p.forma] = r2(totais[p.forma] + p.valor)
  const movs = db.movimentacoesCaixa.filter((m) => m.caixa_id === caixa.id)
  const suprimentos = movs.filter((m) => m.tipo === "suprimento").reduce((s, m) => s + m.valor, 0)
  const sangrias = movs.filter((m) => m.tipo === "sangria").reduce((s, m) => s + m.valor, 0)
  return {
    ...caixa,
    usuario_nome: nomeUsuario(caixa.usuario_id),
    movimentacoes: movs,
    vendas_quantidade: vendas.length,
    totais_por_forma: totais,
    saldo_dinheiro: r2(caixa.valor_abertura + totais.dinheiro + suprimentos - sangrias),
  }
}

// ---------- Services ----------
export const mockServices: Services = {
  auth: {
    entrarComPerfil(perfil) {
      const u = db.usuarios.find((x) => x.perfil === perfil && x.ativo)
      return u ? responder(u, 400) : falhar("Nenhum usuário ativo com este perfil.")
    },
    entrar(email) {
      const u = db.usuarios.find((x) => x.email === email.trim().toLowerCase() && x.ativo)
      return u ? responder(u, 400) : falhar("E-mail ou senha inválidos.")
    },
    sair: () => responder(undefined),
  },

  usuarios: {
    listar: () => responder([...db.usuarios].sort((a, b) => a.nome.localeCompare(b.nome))),
    salvar(dados, id) {
      const emailEmUso = db.usuarios.some((u) => u.email === dados.email && u.id !== id)
      if (emailEmUso) return falhar("Já existe um usuário com este e-mail.")
      if (id) {
        const u = db.usuarios.find((x) => x.id === id)
        if (!u) return falhar("Usuário não encontrado.")
        Object.assign(u, dados)
        return responder(u)
      }
      const novo = { ...dados, id: novoId("usr"), criado_em: agoraISO() }
      db.usuarios.push(novo)
      return responder(novo)
    },
  },

  clientes: {
    listar(busca) {
      const t = busca ? normalizar(busca) : ""
      const lista = db.clientes.filter(
        (c) => !t || normalizar(c.nome).includes(t) || (c.cpf_cnpj ?? "").replace(/\D/g, "").includes(t.replace(/\D/g, "") || "§"),
      )
      return responder(lista.sort((a, b) => a.nome.localeCompare(b.nome)))
    },
    obter: (id) => responder(db.clientes.find((c) => c.id === id) ?? null),
    salvar(dados, id) {
      if (id) {
        const c = db.clientes.find((x) => x.id === id)
        if (!c) return falhar("Cliente não encontrado.")
        Object.assign(c, dados)
        return responder(c)
      }
      const novo = { ...dados, id: novoId("cli"), criado_em: agoraISO() }
      db.clientes.push(novo)
      return responder(novo)
    },
  },

  fornecedores: {
    listar(busca) {
      const t = busca ? normalizar(busca) : ""
      const lista = db.fornecedores.filter(
        (f) => !t || normalizar(`${f.razao_social} ${f.nome_fantasia ?? ""}`).includes(t) || f.cnpj.includes(busca ?? ""),
      )
      return responder(lista.sort((a, b) => a.razao_social.localeCompare(b.razao_social)))
    },
    salvar(dados, id) {
      if (id) {
        const f = db.fornecedores.find((x) => x.id === id)
        if (!f) return falhar("Fornecedor não encontrado.")
        Object.assign(f, dados)
        return responder(f)
      }
      const novo = { ...dados, id: novoId("for"), criado_em: agoraISO() }
      db.fornecedores.push(novo)
      return responder(novo)
    },
  },

  produtos: {
    listar(filtro = {}) {
      const t = filtro.busca ? normalizar(filtro.busca) : ""
      const lista = db.produtos.filter((p) => {
        if (filtro.apenasAtivos && !p.ativo) return false
        if (filtro.tipo && p.tipo !== filtro.tipo) return false
        if (filtro.categoria && p.categoria !== filtro.categoria) return false
        if (filtro.abaixoMinimo && !(p.tipo === "produto" && p.estoque_atual < p.estoque_minimo)) return false
        if (t && !normalizar(`${p.codigo} ${p.codigo_barras ?? ""} ${p.nome}`).includes(t)) return false
        return true
      })
      return responder(lista.sort((a, b) => a.nome.localeCompare(b.nome)))
    },
    obter: (id) => responder(db.produtos.find((p) => p.id === id) ?? null),
    buscar(termo) {
      const t = normalizar(termo.trim())
      if (!t) return responder([], 60)
      const exato = db.produtos.filter((p) => p.ativo && (normalizar(p.codigo) === t || p.codigo_barras === termo.trim()))
      if (exato.length) return responder(exato, 60)
      const palavras = t.split(/\s+/)
      const lista = db.produtos.filter((p) => p.ativo && palavras.every((w) => normalizar(`${p.codigo} ${p.nome}`).includes(w)))
      return responder(lista.slice(0, 12), 60)
    },
    categorias: () => responder([...new Set(db.produtos.map((p) => p.categoria))].sort()),
    salvar(dados, id) {
      const codigoEmUso = db.produtos.some((p) => p.codigo.toLowerCase() === dados.codigo.toLowerCase() && p.id !== id)
      if (codigoEmUso) return falhar("Já existe um produto com este código.")
      if (id) {
        const p = db.produtos.find((x) => x.id === id)
        if (!p) return falhar("Produto não encontrado.")
        Object.assign(p, dados)
        return responder(p)
      }
      const novo: Produto = { ...dados, id: novoId("prd"), estoque_atual: 0, criado_em: agoraISO() }
      db.produtos.push(novo)
      return responder(novo)
    },
  },

  estoque: {
    movimentacoes(produtoId) {
      const lista = db.movimentacoesEstoque
        .filter((m) => !produtoId || m.produto_id === produtoId)
        .sort((a, b) => b.criado_em.localeCompare(a.criado_em))
        .map(detalharMov)
      return responder(lista)
    },
    registrarEntrada(dados) {
      const produto = db.produtos.find((p) => p.id === dados.produto_id)
      if (!produto) return falhar("Produto não encontrado.")
      if (produto.tipo === "servico") return falhar("Serviços não controlam estoque.")
      movimentarEstoque({
        produto_id: produto.id,
        tipo: "entrada",
        quantidade: dados.quantidade,
        motivo: "compra",
        referencia_id: null,
        fornecedor_id: dados.fornecedor_id,
        usuario_id: dados.usuario_id,
        observacao: dados.observacao,
      })
      produto.preco_custo = dados.preco_custo
      if (dados.gerar_conta_pagar && dados.fornecedor_id) {
        db.contas.push({
          id: novoId("cnt"),
          tipo: "pagar",
          descricao: `Compra: ${dados.quantidade} ${produto.unidade} ${produto.nome}`,
          categoria: "Fornecedores",
          valor: r2(dados.quantidade * dados.preco_custo),
          vencimento: dados.gerar_conta_pagar.vencimento,
          data_pagamento: null,
          status: "aberta",
          cliente_id: null,
          fornecedor_id: dados.fornecedor_id,
          venda_id: null,
          criado_em: agoraISO(),
        })
      }
      return responder(undefined)
    },
    registrarAjuste(dados) {
      const produto = db.produtos.find((p) => p.id === dados.produto_id)
      if (!produto) return falhar("Produto não encontrado.")
      if (!dados.motivo.trim()) return falhar("Informe o motivo do ajuste.")
      const diferenca = r2(dados.novo_saldo - produto.estoque_atual)
      if (diferenca === 0) return falhar("O novo saldo é igual ao atual.")
      movimentarEstoque({
        produto_id: produto.id,
        tipo: "ajuste",
        quantidade: diferenca,
        motivo: "ajuste",
        referencia_id: null,
        fornecedor_id: null,
        usuario_id: dados.usuario_id,
        observacao: dados.motivo.trim(),
      })
      return responder(undefined)
    },
  },

  caixa: {
    obterAberto() {
      const c = db.caixas.find((x) => x.status === "aberto")
      return responder(c ? resumirCaixa(c) : null)
    },
    abrir(usuarioId, valorAbertura) {
      if (db.caixas.some((c) => c.status === "aberto")) return falhar("Já existe um caixa aberto.")
      const caixa: Caixa = {
        id: novoId("cxa"),
        usuario_id: usuarioId,
        aberto_em: agoraISO(),
        fechado_em: null,
        valor_abertura: r2(valorAbertura),
        valor_fechamento_informado: null,
        valor_fechamento_calculado: null,
        status: "aberto",
      }
      db.caixas.push(caixa)
      return responder(caixa)
    },
    movimentar(dados) {
      const caixa = db.caixas.find((c) => c.id === dados.caixa_id && c.status === "aberto")
      if (!caixa) return falhar("Caixa não está aberto.")
      if (dados.tipo === "sangria" && dados.valor > resumirCaixa(caixa).saldo_dinheiro)
        return falhar("Sangria maior que o dinheiro disponível no caixa.")
      const mov = { ...dados, valor: r2(dados.valor), id: novoId("mcx"), criado_em: agoraISO() }
      db.movimentacoesCaixa.push(mov)
      return responder(mov)
    },
    fechar(caixaId, valorInformado) {
      const caixa = db.caixas.find((c) => c.id === caixaId && c.status === "aberto")
      if (!caixa) return falhar("Caixa não está aberto.")
      caixa.valor_fechamento_calculado = resumirCaixa(caixa).saldo_dinheiro
      caixa.valor_fechamento_informado = r2(valorInformado)
      caixa.fechado_em = agoraISO()
      caixa.status = "fechado"
      return responder(caixa)
    },
  },

  vendas: {
    listar(filtro = {}) {
      const lista = db.vendas
        .filter(
          (v) =>
            noPeriodo(v.criado_em, filtro.inicio, filtro.fim) &&
            (!filtro.clienteId || v.cliente_id === filtro.clienteId) &&
            (!filtro.usuarioId || v.usuario_id === filtro.usuarioId),
        )
        .sort((a, b) => b.criado_em.localeCompare(a.criado_em))
        .map(detalharVenda)
      return responder(lista)
    },
    finalizar(dados) {
      const caixa = db.caixas.find((c) => c.id === dados.caixa_id && c.status === "aberto")
      if (!caixa) return falhar("Abra o caixa antes de vender.")
      if (!dados.itens.length) return falhar("A venda não tem itens.")
      const crediario = dados.pagamentos.filter((p) => p.forma === "crediario")
      if (crediario.length && !dados.cliente_id) return falhar("Crediário exige um cliente.")

      const vendaId = novoId("vda")
      const itens: VendaItem[] = dados.itens.map((i) => ({
        id: novoId("vit"),
        venda_id: vendaId,
        produto_id: i.produto_id,
        descricao: i.descricao ?? null,
        tipo: i.tipo ?? null,
        quantidade: i.quantidade,
        preco_unitario: i.preco_unitario,
        desconto: r2(i.desconto),
        total: r2(i.quantidade * i.preco_unitario - i.desconto),
      }))
      const subtotal = r2(itens.reduce((s, i) => s + i.total, 0))
      const total = r2(subtotal - dados.desconto_geral)
      const pago = r2(dados.pagamentos.reduce((s, p) => s + p.valor, 0))
      if (pago < total) return falhar("Pagamento insuficiente.")
      const troco = r2(pago - total)
      const dinheiro = dados.pagamentos.filter((p) => p.forma === "dinheiro").reduce((s, p) => s + p.valor, 0)
      if (troco > dinheiro + 0.001) return falhar("Troco só pode sair de pagamento em dinheiro.")

      // Troco é descontado do dinheiro: o registro guarda o valor que ficou no caixa.
      let trocoRestante = troco
      const pagamentos: VendaPagamento[] = dados.pagamentos
        .map((p) => {
          let valor = p.valor
          if (p.forma === "dinheiro" && trocoRestante > 0) {
            const abate = Math.min(valor, trocoRestante)
            valor = r2(valor - abate)
            trocoRestante = r2(trocoRestante - abate)
          }
          return { id: novoId("vpg"), venda_id: vendaId, forma: p.forma, valor, parcelas: p.parcelas }
        })
        .filter((p) => p.valor > 0)

      const venda: Venda = {
        id: vendaId,
        numero: db.proximoNumeroVenda++,
        caixa_id: caixa.id,
        cliente_id: dados.cliente_id,
        usuario_id: dados.usuario_id,
        subtotal,
        desconto: r2(dados.desconto_geral),
        total,
        status: "finalizada",
        nfce_status: "nao_emitida",
        nfce_chave: null,
        criado_em: agoraISO(),
      }
      if (dados.os_id) {
        const os = db.ordens.find((o) => o.id === dados.os_id)
        if (os) Object.assign(os, { status: "entregue", venda_id: vendaId, atualizado_em: agoraISO() })
      }
      db.vendas.push(venda)
      db.vendasItens.push(...itens)
      db.vendasPagamentos.push(...pagamentos)

      for (const item of itens) {
        if (!item.produto_id) continue
        movimentarEstoque({
          produto_id: item.produto_id,
          tipo: "saida",
          quantidade: -item.quantidade,
          motivo: "venda",
          referencia_id: vendaId,
          fornecedor_id: null,
          usuario_id: dados.usuario_id,
          observacao: null,
        })
      }

      for (const p of pagamentos.filter((x) => x.forma === "crediario")) {
        const parcelas = Math.max(1, p.parcelas)
        const valorParcela = r2(p.valor / parcelas)
        for (let n = 1; n <= parcelas; n++) {
          const valor = n === parcelas ? r2(p.valor - valorParcela * (parcelas - 1)) : valorParcela
          db.contas.push({
            id: novoId("cnt"),
            tipo: "receber",
            descricao: `Venda nº ${venda.numero} - crediário ${n}/${parcelas}`,
            categoria: "Vendas",
            valor,
            vencimento: startOfDay(addMonths(new Date(), n)).toISOString(),
            data_pagamento: null,
            status: "aberta",
            cliente_id: dados.cliente_id,
            fornecedor_id: null,
            venda_id: vendaId,
            criado_em: agoraISO(),
          })
        }
      }
      return responder(detalharVenda(venda))
    },
  },

  contas: {
    listar(filtro = {}) {
      const lista = db.contas
        .map(detalharConta)
        .filter(
          (c) =>
            (!filtro.tipo || c.tipo === filtro.tipo) &&
            (!filtro.status || c.status === filtro.status) &&
            (!filtro.clienteId || c.cliente_id === filtro.clienteId) &&
            noPeriodo(c.vencimento, filtro.inicio, filtro.fim),
        )
        .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
      return responder(lista)
    },
    salvar(dados, id) {
      if (id) {
        const c = db.contas.find((x) => x.id === id)
        if (!c) return falhar("Conta não encontrada.")
        Object.assign(c, dados)
        return responder(c)
      }
      const nova: Conta = { ...dados, id: novoId("cnt"), status: "aberta", data_pagamento: null, criado_em: agoraISO() }
      db.contas.push(nova)
      return responder(nova)
    },
    baixar(id, dataPagamento) {
      const c = db.contas.find((x) => x.id === id)
      if (!c) return falhar("Conta não encontrada.")
      if (c.status === "paga") return falhar("Conta já está paga.")
      c.status = "paga"
      c.data_pagamento = dataPagamento
      return responder(undefined)
    },
    cancelar(id) {
      const c = db.contas.find((x) => x.id === id)
      if (!c) return falhar("Conta não encontrada.")
      c.status = "cancelada"
      return responder(undefined)
    },
  },

  ponto: {
    listar(filtro) {
      const lista = db.pontoRegistros
        .filter((r) => (!filtro.usuarioId || r.usuario_id === filtro.usuarioId) && noPeriodo(r.registrado_em, filtro.inicio, filtro.fim))
        .sort((a, b) => a.registrado_em.localeCompare(b.registrado_em))
      return responder(lista)
    },
    registrar(usuarioId, tipo) {
      const registro = { id: novoId("pto"), usuario_id: usuarioId, tipo, registrado_em: agoraISO(), observacao: null }
      db.pontoRegistros.push(registro)
      return responder(registro)
    },
  },

  veiculos: {
    buscarPlaca(placa) {
      const p = limparPlaca(placa)
      return responder(db.veiculos.find((v) => v.placa === p) ?? null)
    },
  },

  os: {
    listar(filtro = {}) {
      const lista = db.ordens
        .filter((o) => (!filtro.status || o.status === filtro.status) && (!filtro.veiculoId || o.veiculo_id === filtro.veiculoId))
        .sort((a, b) => b.numero - a.numero)
        .map(detalharOS)
      return responder(lista)
    },
    salvar(dados, id) {
      const placa = limparPlaca(dados.veiculo.placa)
      if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(placa)) return falhar("Placa inválida.")
      if (!dados.defeito_relatado.trim()) return falhar("Informe o que o cliente relatou.")
      const existente = id ? db.ordens.find((o) => o.id === id) : undefined
      if (id && !existente) return falhar("OS não encontrada.")
      if (existente && (existente.status === "entregue" || existente.status === "cancelada")) return falhar("OS encerrada não pode ser alterada.")

      // Veículo: a placa identifica o carro; o cadastro fica no nome de quem trouxe.
      let veiculo = db.veiculos.find((v) => v.placa === placa)
      if (veiculo) Object.assign(veiculo, { ...dados.veiculo, placa, cliente_id: dados.cliente_id })
      else {
        veiculo = { ...dados.veiculo, placa, cliente_id: dados.cliente_id, id: novoId("vei"), criado_em: agoraISO() }
        db.veiculos.push(veiculo)
      }

      const campos = {
        cliente_id: dados.cliente_id,
        veiculo_id: veiculo.id,
        mecanico_id: dados.mecanico_id,
        km: dados.km,
        defeito_relatado: dados.defeito_relatado.trim(),
        avaliacao: dados.avaliacao,
        observacoes: dados.observacoes,
        atualizado_em: agoraISO(),
      }
      let os: OrdemServico
      if (existente) os = Object.assign(existente, campos)
      else {
        os = { ...campos, id: novoId("os"), numero: db.proximoNumeroOS++, status: "orcamento", venda_id: null, criado_em: agoraISO() }
        db.ordens.push(os)
      }
      db.ordensItens = db.ordensItens.filter((i) => i.os_id !== os.id)
      db.ordensItens.push(
        ...dados.itens.map((i) => ({ ...i, id: novoId("osi"), os_id: os.id, total: r2(i.quantidade * i.preco_unitario) })),
      )
      return responder(detalharOS(os))
    },
    alterarStatus(id, status) {
      const os = db.ordens.find((o) => o.id === id)
      if (!os) return falhar("OS não encontrada.")
      if (status === "entregue") return falhar("A OS é entregue ao ser cobrada no PDV.")
      if (os.status === "entregue") return falhar("OS já entregue.")
      Object.assign(os, { status, atualizado_em: agoraISO() })
      return responder(undefined)
    },
  },

  dashboard: {
    resumo() {
      const hoje = startOfDay(new Date())
      const finalizadas = db.vendas.filter((v) => v.status === "finalizada")
      const somar = (lista: Venda[]) => ({ total: r2(lista.reduce((s, v) => s + v.total, 0)), quantidade: lista.length })
      const doDia = (dia: Date) => finalizadas.filter((v) => noPeriodo(v.criado_em, dia.toISOString(), endOfDay(dia).toISOString()))

      const contasHoje = db.contas
        .filter((c) => c.status === "aberta" && format(new Date(c.vencimento), "yyyy-MM-dd") === format(hoje, "yyyy-MM-dd"))
        .map(detalharConta)
      const abaixo = db.produtos
        .filter((p) => p.ativo && p.tipo === "produto" && p.estoque_atual < p.estoque_minimo)
        .sort((a, b) => a.estoque_atual / a.estoque_minimo - b.estoque_atual / b.estoque_minimo)

      const resumo: ResumoDashboard = {
        vendas_hoje: somar(doDia(hoje)),
        vendas_mes: somar(
          finalizadas.filter((v) => noPeriodo(v.criado_em, startOfMonth(hoje).toISOString(), endOfMonth(hoje).toISOString())),
        ),
        contas_vencendo_hoje: {
          quantidade: contasHoje.length,
          total_pagar: r2(contasHoje.filter((c) => c.tipo === "pagar").reduce((s, c) => s + c.valor, 0)),
          total_receber: r2(contasHoje.filter((c) => c.tipo === "receber").reduce((s, c) => s + c.valor, 0)),
        },
        abaixo_minimo: abaixo.length,
        ultimos_7_dias: Array.from({ length: 7 }, (_, i) => {
          const dia = subDays(hoje, 6 - i)
          return { data: dia.toISOString(), ...somar(doDia(dia)) }
        }),
        itens_abaixo_minimo: abaixo.slice(0, 6),
        contas_hoje: contasHoje,
      }
      return responder(resumo)
    },
  },
}
