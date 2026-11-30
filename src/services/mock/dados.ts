/**
 * Dados de exemplo da Fase 0 (protótipo). Gerados em memória a cada carregamento,
 * com semente fixa: ao recarregar a página, tudo volta ao estado inicial.
 * Este arquivo é descartado quando os services passarem a usar o Supabase.
 */
import { addDays, addMinutes, isSunday, isSaturday, setHours, setMinutes, startOfDay, subDays, subMonths, setDate } from "date-fns"
import type {
  Caixa,
  Cliente,
  Conta,
  FormaPagamento,
  Fornecedor,
  MovimentacaoCaixa,
  MovimentacaoEstoque,
  PontoRegistro,
  Produto,
  TipoPonto,
  Usuario,
  Venda,
  VendaItem,
  VendaPagamento,
} from "@/types"

export interface BancoMock {
  usuarios: Usuario[]
  clientes: Cliente[]
  fornecedores: Fornecedor[]
  produtos: Produto[]
  movimentacoesEstoque: MovimentacaoEstoque[]
  caixas: Caixa[]
  movimentacoesCaixa: MovimentacaoCaixa[]
  vendas: Venda[]
  vendasItens: VendaItem[]
  vendasPagamentos: VendaPagamento[]
  contas: Conta[]
  pontoRegistros: PontoRegistro[]
  proximoNumeroVenda: number
}

// ---------- Aleatório determinístico ----------
function criarRng(semente: number) {
  let a = semente
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100

export function gerarDadosIniciais(): BancoMock {
  const rnd = criarRng(20261128)
  const int = (min: number, max: number) => Math.floor(rnd() * (max - min + 1)) + min
  const chance = (p: number) => rnd() < p
  const escolher = <T,>(lista: readonly T[]): T => lista[Math.floor(rnd() * lista.length)]
  let seq = 0
  const id = (prefixo: string) => `${prefixo}_${(++seq).toString(36).padStart(5, "0")}`

  const agora = new Date()
  const hoje = startOfDay(agora)
  const ha90dias = subDays(hoje, 90).toISOString()
  const em = (dia: Date, h: number, m: number) => setMinutes(setHours(dia, h), m)

  // ---------- Usuários ----------
  const usuarios: Usuario[] = [
    ["Roberto Costa e Silva", "roberto", "admin", "1001", true],
    ["Marcos Andrade", "marcos", "gerente", "1002", true],
    ["Juliana Pereira", "juliana", "caixa", "1003", true],
    ["Fernanda Lima", "fernanda", "fiscal", "1004", true],
    ["André Souza", "andre", "mecanico", "1005", true],
    ["Paulo Ribeiro", "paulo", "mecanico", "1006", true],
    ["Lucas Martins", "lucas", "caixa", "1007", false],
  ].map(([nome, login, perfil, pin, ativo]) => ({
    id: id("usr"),
    nome: nome as string,
    email: `${login as string}@costaesilva.com.br`,
    perfil: perfil as Usuario["perfil"],
    pin_ponto: pin as string,
    ativo: ativo as boolean,
    criado_em: ha90dias,
  }))
  const [, gerente, caixaUsr, fiscal] = usuarios

  // ---------- Clientes ----------
  const clientes: Cliente[] = (
    [
      ["Ricardo Almeida", "123.456.789-09", "(11) 98765-4321", "Rua das Flores, 45 - Mooca"],
      ["Patrícia Gomes", "234.567.890-12", "(11) 97654-3210", "Av. Paes de Barros, 1200 - Mooca"],
      ["José Carlos Ferreira", "345.678.901-23", "(11) 96543-2109", "Rua Taquari, 300 - Mooca"],
      ["Ana Beatriz Santos", "456.789.012-34", "(11) 95432-1098", null],
      ["Transportes Rápido Ltda", "12.345.678/0001-90", "(11) 3456-7890", "Rua dos Trilhos, 880 - Brás"],
      ["Eduardo Nascimento", "567.890.123-45", "(11) 94321-0987", null],
      ["Cláudia Rocha", "678.901.234-56", "(11) 93210-9876", "Rua Javari, 77 - Mooca"],
      ["Marcelo Tavares", "789.012.345-67", "(11) 92109-8765", null],
      ["Uber Frota SP - Gilberto Dias", "890.123.456-78", "(11) 91098-7654", null],
      ["Sandra Oliveira", "901.234.567-89", "(11) 99876-5432", "Rua Visconde de Laguna, 150"],
      ["Auto Escola Direção Certa", "23.456.789/0001-01", "(11) 3344-5566", "Av. Álvaro Ramos, 990"],
      ["Felipe Moura", "012.345.678-90", "(11) 98123-4567", null],
      ["Renata Carvalho", "135.246.357-80", "(11) 97234-5678", null],
      ["Thiago Barbosa", "246.357.468-91", "(11) 96345-6789", "Rua Cassandoca, 23"],
    ] as const
  ).map(([nome, doc, tel, end]) => ({
    id: id("cli"),
    nome,
    cpf_cnpj: doc,
    telefone: tel,
    email: null,
    endereco: end,
    observacoes: null,
    criado_em: ha90dias,
  }))
  clientes[4].observacoes = "Frota com 6 vans. Faturar no crediário, vencimento 30 dias."
  clientes[8].observacoes = "Motorista de aplicativo. Revisão de suspensão a cada 3 meses."

  // ---------- Fornecedores ----------
  const fornecedores: Fornecedor[] = (
    [
      ["DPK Distribuidora de Autopeças S.A.", "DPK", "11.222.333/0001-44", "(11) 4002-1000"],
      ["Sama Autopeças Ltda", "Sama", "22.333.444/0001-55", "(11) 4003-2000"],
      ["Comercial de Pneus Paulista Ltda", "Pneus Paulista", "33.444.555/0001-66", "(11) 3222-3000"],
      ["Lubrificantes Ipiranga Distribuição", "Lub Ipiranga", "44.555.666/0001-77", "(11) 3333-4000"],
      ["Baterias Center Distribuidora", "Baterias Center", "55.666.777/0001-88", "(11) 3444-5000"],
      ["Nakata Suspensão Distribuição", "Nakata Distrib.", "66.777.888/0001-99", "(11) 3555-6000"],
    ] as const
  ).map(([razao, fantasia, cnpj, tel]) => ({
    id: id("for"),
    razao_social: razao,
    nome_fantasia: fantasia,
    cnpj,
    telefone: tel,
    email: `vendas@${fantasia.toLowerCase().replace(/[^a-z]/g, "")}.com.br`,
    endereco: "São Paulo/SP",
    criado_em: ha90dias,
  }))

  // ---------- Produtos e serviços ----------
  // [código, nome, categoria, unidade, custo, venda, estoque, mínimo, ncm]
  type LinhaProduto = [string, string, string, string, number, number, number, number, string | null]
  const catalogo: LinhaProduto[] = [
    ["OL001", "Óleo Lubrax Supera 5W30 Sintético 1L", "Óleos e Lubrificantes", "UN", 28.9, 49.9, 46, 20, "27101932"],
    ["OL002", "Óleo Mobil Super 10W40 Semissintético 1L", "Óleos e Lubrificantes", "UN", 24.5, 42.9, 38, 20, "27101932"],
    ["OL003", "Óleo Castrol GTX 20W50 Mineral 1L", "Óleos e Lubrificantes", "UN", 19.9, 34.9, 8, 15, "27101932"],
    ["OL004", "Fluido de Freio DOT 4 500ml", "Óleos e Lubrificantes", "UN", 14.5, 29.9, 22, 10, "38190000"],
    ["OL005", "Aditivo para Radiador Concentrado 1L", "Óleos e Lubrificantes", "UN", 12.9, 27.9, 18, 8, "38200000"],
    ["FT001", "Filtro de Óleo Tecfil PSL55", "Filtros", "UN", 11.9, 26.9, 30, 12, "84212300"],
    ["FT002", "Filtro de Ar do Motor Tecfil ARL6079", "Filtros", "UN", 21.5, 44.9, 14, 8, "84213100"],
    ["FT003", "Filtro de Combustível Mann WK58", "Filtros", "UN", 18.9, 39.9, 4, 6, "84212300"],
    ["FT004", "Filtro de Cabine Antipólen", "Filtros", "UN", 16.5, 39.9, 12, 6, "84213990"],
    ["FR001", "Pastilha de Freio Dianteira Cobreq (Gol/Voyage)", "Freios", "JG", 68, 139.9, 10, 6, "68138110"],
    ["FR002", "Pastilha de Freio Dianteira Fras-le (Onix/Prisma)", "Freios", "JG", 74, 149.9, 3, 6, "68138110"],
    ["FR003", "Disco de Freio Ventilado Fremax (par)", "Freios", "PAR", 189, 349.9, 6, 4, "87083090"],
    ["FR004", "Lona de Freio Traseira (jogo)", "Freios", "JG", 52, 109.9, 7, 4, "68138110"],
    ["SP001", "Amortecedor Dianteiro Cofap Turbogás (HB20)", "Suspensão", "UN", 215, 389.9, 12, 6, "87088000"],
    ["SP002", "Amortecedor Traseiro Cofap Turbogás (HB20)", "Suspensão", "UN", 168, 309.9, 10, 6, "87088000"],
    ["SP003", "Amortecedor Dianteiro Monroe (Onix)", "Suspensão", "UN", 238, 429.9, 5, 6, "87088000"],
    ["SP004", "Amortecedor Traseiro Nakata (Gol G5/G6)", "Suspensão", "UN", 142, 269.9, 14, 6, "87088000"],
    ["SP005", "Kit Batente e Coifa Dianteiro Sampel", "Suspensão", "KIT", 48, 99.9, 20, 10, "87088000"],
    ["SP006", "Coxim do Amortecedor Dianteiro Axios", "Suspensão", "UN", 56, 119.9, 9, 6, "87088000"],
    ["SP007", "Mola Helicoidal Dianteira Fabrini (par)", "Suspensão", "PAR", 210, 399.9, 4, 3, "73202010"],
    ["SP008", "Bandeja Dianteira com Pivô Nakata", "Suspensão", "UN", 165, 319.9, 6, 4, "87088000"],
    ["SP009", "Pivô de Suspensão Viemar", "Suspensão", "UN", 38, 84.9, 2, 6, "87088000"],
    ["SP010", "Bieleta da Barra Estabilizadora Nakata", "Suspensão", "UN", 32, 74.9, 16, 8, "87088000"],
    ["SP011", "Bucha da Bandeja (jogo)", "Suspensão", "JG", 28, 64.9, 18, 8, "40169990"],
    ["SP012", "Terminal de Direção Viemar", "Suspensão", "UN", 34, 79.9, 12, 6, "87089490"],
    ["SP013", "Barra Axial Nakata", "Suspensão", "UN", 41, 89.9, 8, 6, "87089490"],
    ["PN001", "Pneu Pirelli Cinturato P1 175/70 R14", "Pneus", "UN", 289, 429.9, 16, 8, "40111000"],
    ["PN002", "Pneu Goodyear Direction Touring 185/65 R15", "Pneus", "UN", 318, 469.9, 12, 8, "40111000"],
    ["PN003", "Pneu Michelin Primacy 4 205/55 R16", "Pneus", "UN", 489, 699.9, 6, 4, "40111000"],
    ["BT001", "Bateria Moura 60Ah", "Baterias", "UN", 389, 599.9, 5, 3, "85071000"],
    ["BT002", "Bateria Heliar 45Ah", "Baterias", "UN", 319, 489.9, 2, 3, "85071000"],
    ["IL001", "Lâmpada H4 Philips 12V 60/55W", "Iluminação", "UN", 22, 49.9, 24, 10, "85392110"],
    ["IL002", "Lâmpada Pingo T10 LED (par)", "Iluminação", "PAR", 9.5, 24.9, 40, 10, "85395200"],
    ["AC001", 'Palheta Limpador Dyna 20"', "Acessórios", "UN", 18, 39.9, 20, 8, "85129000"],
    ["AC002", "Aromatizante Automotivo", "Acessórios", "UN", 4.5, 14.9, 35, 10, "33074900"],
    ["SV001", "Alinhamento 3D", "Serviços", "SV", 0, 80, 0, 0, null],
    ["SV002", "Balanceamento (por roda)", "Serviços", "SV", 0, 15, 0, 0, null],
    ["SV003", "Cambagem e Caster", "Serviços", "SV", 0, 60, 0, 0, null],
    ["SV004", "Troca de Óleo (mão de obra)", "Serviços", "SV", 0, 30, 0, 0, null],
    ["SV005", "Instalação de Amortecedores (par)", "Serviços", "SV", 0, 150, 0, 0, null],
    ["SV006", "Revisão de Suspensão", "Serviços", "SV", 0, 90, 0, 0, null],
    ["SV007", "Troca de Pastilhas (mão de obra)", "Serviços", "SV", 0, 60, 0, 0, null],
    ["SV008", "Montagem de Pneu (por roda)", "Serviços", "SV", 0, 20, 0, 0, null],
  ]
  const produtos: Produto[] = catalogo.map(([codigo, nome, categoria, unidade, custo, venda, estoque, minimo, ncm]) => {
    const servico = categoria === "Serviços"
    return {
      id: id("prd"),
      codigo,
      codigo_barras: servico ? null : `789${Math.floor(rnd() * 1e10).toString().padStart(10, "0")}`,
      nome,
      descricao: null,
      tipo: servico ? "servico" : "produto",
      categoria,
      unidade,
      ncm,
      preco_custo: custo,
      preco_venda: venda,
      estoque_atual: estoque,
      estoque_minimo: minimo,
      ativo: true,
      criado_em: ha90dias,
    }
  })
  const porCodigo = (codigo: string): Produto => {
    const p = produtos.find((x) => x.codigo === codigo)
    if (!p) throw new Error(`Produto ${codigo} não encontrado no mock`)
    return p
  }

  // ---------- Vendas dos últimos 30 dias ----------
  type ItemModelo = [codigo: string, quantidade: number]
  const modelos: { peso: number; gerar: () => ItemModelo[] }[] = [
    { peso: 22, gerar: () => [[escolher(["OL001", "OL002", "OL003"]), 4], ["FT001", 1], ["SV004", 1], ...(chance(0.4) ? ([["FT002", 1]] as ItemModelo[]) : [])] },
    { peso: 20, gerar: () => [["SV001", 1], ["SV002", 4], ...(chance(0.3) ? ([["SV003", 1]] as ItemModelo[]) : [])] },
    { peso: 12, gerar: () => [[escolher(["SP001", "SP003"]), 2], ["SP005", 2], ...(chance(0.5) ? ([["SP006", 2]] as ItemModelo[]) : []), ["SV005", 1], ["SV001", 1]] },
    { peso: 8, gerar: () => [[escolher(["SP002", "SP004"]), 2], ["SV005", 1]] },
    { peso: 12, gerar: () => [[escolher(["FR001", "FR002"]), 1], ["SV007", 1], ...(chance(0.3) ? ([["OL004", 1]] as ItemModelo[]) : [])] },
    { peso: 9, gerar: () => { const q = escolher([2, 2, 4]); return [[escolher(["PN001", "PN002", "PN003"]), q], ["SV008", q], ["SV002", q], ["SV001", 1]] } },
    { peso: 9, gerar: () => [["SV006", 1], ...(chance(0.6) ? ([["SP010", 2]] as ItemModelo[]) : []), ...(chance(0.4) ? ([[escolher(["SP012", "SP013", "SP009"]), 2]] as ItemModelo[]) : []), ["SV001", 1]] },
    { peso: 4, gerar: () => [[escolher(["BT001", "BT002"]), 1]] },
    { peso: 4, gerar: () => [["SP008", 1], ["SP011", 1], ["SV001", 1]] },
    { peso: 10, gerar: () => [[escolher(["IL001", "IL002", "AC001", "AC002", "FT004", "OL005"]), int(1, 2)]] },
  ]
  const pesoTotal = modelos.reduce((s, m) => s + m.peso, 0)
  const sortearModelo = () => {
    let x = rnd() * pesoTotal
    for (const m of modelos) {
      x -= m.peso
      if (x <= 0) return m
    }
    return modelos[0]
  }

  const vendas: Venda[] = []
  const vendasItens: VendaItem[] = []
  const vendasPagamentos: VendaPagamento[] = []
  const movimentacoesEstoque: MovimentacaoEstoque[] = []
  const caixas: Caixa[] = []
  const movimentacoesCaixa: MovimentacaoCaixa[] = []
  const contas: Conta[] = []
  let numero = 1001

  for (let d = 30; d >= 0; d--) {
    const dia = subDays(hoje, d)
    if (isSunday(dia)) continue
    const ehHoje = d === 0
    const fimExpediente = isSaturday(dia) ? 13 : 18
    const limiteHora = ehHoje ? Math.min(agora.getHours(), fimExpediente) : fimExpediente
    // Hoje: caixa aberto às 8h com as vendas feitas até agora.
    const horasDeVenda = limiteHora - 8
    const qtdVendas = ehHoje ? Math.max(0, Math.min(horasDeVenda * 2, int(4, 7))) : isSaturday(dia) ? int(3, 6) : int(5, 11)
    const caixa: Caixa = {
      id: id("cxa"),
      usuario_id: caixaUsr.id,
      aberto_em: em(dia, 8, 0).toISOString(),
      fechado_em: ehHoje ? null : em(dia, limiteHora, 10).toISOString(),
      valor_abertura: 200,
      valor_fechamento_informado: null,
      valor_fechamento_calculado: null,
      status: ehHoje ? "aberto" : "fechado",
    }
    caixas.push(caixa)
    let dinheiroNoDia = 0

    const horarios = Array.from({ length: qtdVendas }, () => em(dia, int(8, limiteHora - 1), int(0, 59))).sort(
      (a, b) => a.getTime() - b.getTime(),
    )

    for (const horario of horarios) {
      const vendaId = id("vda")
      const itensModelo = sortearModelo().gerar()
      let subtotal = 0
      const itensVenda: VendaItem[] = itensModelo.map(([codigo, qtd]) => {
        const p = porCodigo(codigo)
        const descontoItem = p.tipo === "servico" && chance(0.1) ? r2(p.preco_venda * qtd * 0.1) : 0
        const total = r2(p.preco_venda * qtd - descontoItem)
        subtotal += total
        return { id: id("vit"), venda_id: vendaId, produto_id: p.id, quantidade: qtd, preco_unitario: p.preco_venda, desconto: descontoItem, total }
      })
      subtotal = r2(subtotal)
      const desconto = subtotal > 500 && chance(0.25) ? r2(Math.floor(subtotal * 0.05)) : 0
      const total = r2(subtotal - desconto)

      let forma: FormaPagamento = escolher<FormaPagamento>(["pix", "pix", "pix", "credito", "credito", "debito", "debito", "dinheiro", "dinheiro", "crediario"])
      const temCliente = forma === "crediario" || chance(0.45)
      const cliente = temCliente ? escolher(clientes) : null
      if (forma === "crediario" && !cliente) forma = "pix"

      const pagamentos: VendaPagamento[] = []
      if (forma === "dinheiro" && total > 150 && chance(0.4)) {
        const emDinheiro = r2(Math.round(total * 0.4))
        pagamentos.push({ id: id("vpg"), venda_id: vendaId, forma: "dinheiro", valor: emDinheiro, parcelas: 1 })
        pagamentos.push({ id: id("vpg"), venda_id: vendaId, forma: "pix", valor: r2(total - emDinheiro), parcelas: 1 })
      } else {
        const parcelas = forma === "credito" && total > 300 ? int(1, 6) : 1
        pagamentos.push({ id: id("vpg"), venda_id: vendaId, forma, valor: total, parcelas })
      }
      dinheiroNoDia += pagamentos.filter((p) => p.forma === "dinheiro").reduce((s, p) => s + p.valor, 0)

      vendas.push({
        id: vendaId,
        numero: numero++,
        caixa_id: caixa.id,
        cliente_id: cliente?.id ?? null,
        usuario_id: chance(0.85) ? caixaUsr.id : gerente.id,
        subtotal,
        desconto,
        total,
        status: "finalizada",
        nfce_status: "nao_emitida",
        nfce_chave: null,
        criado_em: horario.toISOString(),
      })
      vendasItens.push(...itensVenda)
      vendasPagamentos.push(...pagamentos)

      for (const item of itensVenda) {
        const p = produtos.find((x) => x.id === item.produto_id)
        if (p?.tipo !== "produto") continue
        movimentacoesEstoque.push({
          id: id("mes"),
          produto_id: p.id,
          tipo: "saida",
          quantidade: -item.quantidade,
          motivo: "venda",
          referencia_id: vendaId,
          fornecedor_id: null,
          usuario_id: caixaUsr.id,
          observacao: null,
          criado_em: horario.toISOString(),
        })
      }

      const crediario = pagamentos.find((p) => p.forma === "crediario")
      if (crediario && cliente) {
        const venc = addDays(startOfDay(horario), 30)
        contas.push({
          id: id("cnt"),
          tipo: "receber",
          descricao: `Venda nº ${numero - 1} - crediário`,
          categoria: "Vendas",
          valor: crediario.valor,
          vencimento: venc.toISOString(),
          data_pagamento: null,
          status: "aberta",
          cliente_id: cliente.id,
          fornecedor_id: null,
          venda_id: vendaId,
          criado_em: horario.toISOString(),
        })
      }
    }

    if (ehHoje) continue
    if (chance(0.5)) {
      movimentacoesCaixa.push({
        id: id("mcx"),
        caixa_id: caixa.id,
        tipo: "sangria",
        valor: 300,
        motivo: "Depósito no cofre",
        usuario_id: gerente.id,
        criado_em: em(dia, 14, 30).toISOString(),
      })
      dinheiroNoDia -= 300
    }
    const calculado = r2(caixa.valor_abertura + dinheiroNoDia)
    caixa.valor_fechamento_calculado = calculado
    caixa.valor_fechamento_informado = chance(0.85) ? calculado : r2(calculado - int(1, 10))
  }

  // ---------- Entradas de mercadoria ----------
  const entradas: [string, number, number, number][] = [
    // [código, quantidade, dias atrás, índice do fornecedor]
    ["OL001", 24, 25, 3], ["OL002", 24, 25, 3], ["FT001", 30, 22, 0], ["SP001", 8, 20, 5], ["SP005", 12, 20, 5],
    ["PN001", 12, 15, 2], ["PN002", 8, 15, 2], ["FR001", 10, 12, 1], ["SP010", 12, 9, 5], ["BT001", 4, 6, 4],
  ]
  for (const [codigo, qtd, diasAtras, iForn] of entradas) {
    const p = porCodigo(codigo)
    movimentacoesEstoque.push({
      id: id("mes"),
      produto_id: p.id,
      tipo: "entrada",
      quantidade: qtd,
      motivo: "compra",
      referencia_id: null,
      fornecedor_id: fornecedores[iForn].id,
      usuario_id: fiscal.id,
      observacao: `NF ${int(10000, 99999)}`,
      criado_em: em(subDays(hoje, diasAtras), 10, int(0, 59)).toISOString(),
    })
  }
  movimentacoesEstoque.push({
    id: id("mes"),
    produto_id: porCodigo("SP009").id,
    tipo: "ajuste",
    quantidade: -1,
    motivo: "ajuste",
    referencia_id: null,
    fornecedor_id: null,
    usuario_id: fiscal.id,
    observacao: "Peça com defeito de fábrica, devolvida ao fornecedor",
    criado_em: em(subDays(hoje, 4), 16, 20).toISOString(),
  })

  // ---------- Contas a pagar fixas (mês anterior e atual) ----------
  const fixas: [string, string, number, number][] = [
    ["Aluguel do galpão", "Aluguel", 4500, 5],
    ["Energia elétrica - Enel", "Utilidades", 820, 15],
    ["Água e esgoto - Sabesp", "Utilidades", 190, 20],
    ["Internet e telefone", "Utilidades", 249.9, 10],
    ["Honorários contabilidade", "Serviços", 650, 10],
    ["Sistema de gestão - WoodTec", "Serviços", 299, 28],
  ]
  for (const mesesAtras of [1, 0]) {
    const base = subMonths(hoje, mesesAtras)
    for (const [descricao, categoria, valor, diaVenc] of fixas) {
      const venc = startOfDay(setDate(base, diaVenc))
      const vencida = venc < hoje
      // Energia do mês atual fica em atraso para mostrar o status automático.
      const paga = vencida && !(mesesAtras === 0 && categoria === "Utilidades" && diaVenc === 15)
      contas.push({
        id: id("cnt"),
        tipo: "pagar",
        descricao,
        categoria,
        valor: categoria === "Utilidades" ? r2(valor * (0.9 + rnd() * 0.2)) : valor,
        vencimento: venc.toISOString(),
        data_pagamento: paga ? subDays(venc, int(0, 2)).toISOString() : null,
        status: paga ? "paga" : "aberta",
        cliente_id: null,
        fornecedor_id: null,
        venda_id: null,
        criado_em: subDays(venc, 20).toISOString(),
      })
    }
  }

  // ---------- Boletos de fornecedores ----------
  const boletos: [number, string, number, number, boolean][] = [
    // [fornecedor, descrição, valor, dias a partir de hoje, paga]
    [0, "Boleto DPK - NF 45821", 1874.5, -18, true],
    [3, "Boleto Lub Ipiranga - NF 9912", 1290, -10, true],
    [5, "Boleto Nakata - NF 30155 (1/2)", 2380, -3, false],
    [2, "Boleto Pneus Paulista - NF 7740", 6250, 0, false],
    [1, "Boleto Sama - NF 11873", 742.3, 0, false],
    [5, "Boleto Nakata - NF 30155 (2/2)", 2380, 27, false],
    [4, "Boleto Baterias Center - NF 2209", 1556, 8, false],
    [0, "Boleto DPK - NF 46102", 2115.8, 14, false],
  ]
  for (const [iForn, descricao, valor, dias, paga] of boletos) {
    const venc = addDays(hoje, dias)
    contas.push({
      id: id("cnt"),
      tipo: "pagar",
      descricao,
      categoria: "Fornecedores",
      valor,
      vencimento: venc.toISOString(),
      data_pagamento: paga ? venc.toISOString() : null,
      status: paga ? "paga" : "aberta",
      cliente_id: null,
      fornecedor_id: fornecedores[iForn].id,
      venda_id: null,
      criado_em: subDays(venc, 28).toISOString(),
    })
  }

  // ---------- Crediário antigo (antes da janela de 30 dias) ----------
  const crediarioAntigo: [number, number, number, boolean][] = [
    // [cliente, valor, dias a partir de hoje, paga]
    [4, 1860, -12, false],
    [2, 489.8, -5, false],
    [8, 359.9, 0, false],
    [6, 725, -20, true],
    [0, 412, -15, true],
    [10, 980, 0, false],
  ]
  for (const [iCli, valor, dias, paga] of crediarioAntigo) {
    const venc = addDays(hoje, dias)
    contas.push({
      id: id("cnt"),
      tipo: "receber",
      descricao: `Crediário - ${clientes[iCli].nome}`,
      categoria: "Vendas",
      valor,
      vencimento: venc.toISOString(),
      data_pagamento: paga ? venc.toISOString() : null,
      status: paga ? "paga" : "aberta",
      cliente_id: clientes[iCli].id,
      fornecedor_id: null,
      venda_id: null,
      criado_em: subDays(venc, 30).toISOString(),
    })
  }

  // ---------- Ponto (dias úteis dos últimos 30 dias) ----------
  const pontoRegistros: PontoRegistro[] = []
  const funcionarios = usuarios.filter((u) => u.ativo && u.perfil !== "admin")
  const registrar = (usuarioId: string, tipo: TipoPonto, quando: Date) =>
    pontoRegistros.push({ id: id("pto"), usuario_id: usuarioId, tipo, registrado_em: quando.toISOString(), observacao: null })

  for (let d = 30; d >= 0; d--) {
    const dia = subDays(hoje, d)
    if (isSunday(dia)) continue
    for (const f of funcionarios) {
      if (d > 0 && chance(0.04)) continue // falta eventual
      const entrada = addMinutes(em(dia, 7, 50), int(0, 20))
      if (d === 0) {
        if (agora > entrada && f.perfil !== "fiscal") registrar(f.id, "entrada", entrada)
        continue
      }
      registrar(f.id, "entrada", entrada)
      if (isSaturday(dia)) {
        registrar(f.id, "saida", addMinutes(em(dia, 12, 55), int(0, 15)))
        continue
      }
      const saidaIntervalo = addMinutes(em(dia, 11, 55), int(0, 15))
      registrar(f.id, "saida_intervalo", saidaIntervalo)
      registrar(f.id, "volta_intervalo", addMinutes(saidaIntervalo, int(58, 68)))
      registrar(f.id, "saida", addMinutes(em(dia, 17, 55), int(0, 30)))
    }
  }

  return {
    usuarios,
    clientes,
    fornecedores,
    produtos,
    movimentacoesEstoque,
    caixas,
    movimentacoesCaixa,
    vendas,
    vendasItens,
    vendasPagamentos,
    contas,
    pontoRegistros,
    proximoNumeroVenda: numero,
  }
}
