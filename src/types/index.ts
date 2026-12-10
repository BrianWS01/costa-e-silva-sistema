/**
 * Tipos do domínio. Espelham as tabelas do Supabase descritas no ESCOPO.md (seção 5).
 * Datas trafegam como string ISO 8601; valores monetários em reais (number).
 */

export type ID = string
export type DataISO = string

// ---------- Usuários e perfis ----------
export const PERFIS = ["admin", "gerente", "caixa", "fiscal", "mecanico"] as const
export type Perfil = (typeof PERFIS)[number]

export interface Usuario {
  id: ID
  nome: string
  email: string
  perfil: Perfil
  pin_ponto: string
  ativo: boolean
  criado_em: DataISO
}

// ---------- Cadastros ----------
export interface Cliente {
  id: ID
  nome: string
  cpf_cnpj: string | null
  telefone: string | null
  email: string | null
  endereco: string | null
  observacoes: string | null
  criado_em: DataISO
}

export interface Fornecedor {
  id: ID
  razao_social: string
  nome_fantasia: string | null
  cnpj: string
  telefone: string | null
  email: string | null
  endereco: string | null
  criado_em: DataISO
}

export type TipoProduto = "produto" | "servico"

export interface Produto {
  id: ID
  codigo: string
  codigo_barras: string | null
  nome: string
  descricao: string | null
  tipo: TipoProduto
  categoria: string
  unidade: string
  ncm: string | null
  preco_custo: number
  preco_venda: number
  estoque_atual: number
  estoque_minimo: number
  ativo: boolean
  criado_em: DataISO
}

// ---------- Estoque ----------
export type TipoMovEstoque = "entrada" | "saida" | "ajuste"
export type MotivoMovEstoque = "venda" | "compra" | "ajuste" | "devolucao"

export interface MovimentacaoEstoque {
  id: ID
  produto_id: ID
  tipo: TipoMovEstoque
  /** Positivo soma ao estoque, negativo subtrai. */
  quantidade: number
  motivo: MotivoMovEstoque
  referencia_id: ID | null
  fornecedor_id: ID | null
  usuario_id: ID
  /** Justificativa livre (obrigatória em ajustes). */
  observacao: string | null
  criado_em: DataISO
}

// ---------- Caixa ----------
export type StatusCaixa = "aberto" | "fechado"

export interface Caixa {
  id: ID
  usuario_id: ID
  aberto_em: DataISO
  fechado_em: DataISO | null
  valor_abertura: number
  valor_fechamento_informado: number | null
  valor_fechamento_calculado: number | null
  status: StatusCaixa
}

export type TipoMovCaixa = "sangria" | "suprimento"

export interface MovimentacaoCaixa {
  id: ID
  caixa_id: ID
  tipo: TipoMovCaixa
  valor: number
  motivo: string
  usuario_id: ID
  criado_em: DataISO
}

// ---------- Vendas ----------
export type StatusVenda = "finalizada" | "cancelada"
export type NfceStatus = "nao_emitida" | "emitida" | "erro"

export interface Venda {
  id: ID
  numero: number
  caixa_id: ID
  cliente_id: ID | null
  usuario_id: ID
  subtotal: number
  desconto: number
  total: number
  status: StatusVenda
  nfce_status: NfceStatus
  nfce_chave: string | null
  criado_em: DataISO
}

export interface VendaItem {
  id: ID
  venda_id: ID
  /** Nulo quando é peça ou serviço escrito na hora, sem cadastro. */
  produto_id: ID | null
  descricao?: string | null
  tipo?: TipoProduto | null
  quantidade: number
  preco_unitario: number
  desconto: number
  total: number
}

export const FORMAS_PAGAMENTO = ["dinheiro", "pix", "debito", "credito", "crediario"] as const
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number]

export interface VendaPagamento {
  id: ID
  venda_id: ID
  forma: FormaPagamento
  valor: number
  parcelas: number
}

// ---------- Financeiro ----------
export type TipoConta = "pagar" | "receber"
export type StatusConta = "aberta" | "paga" | "atrasada" | "cancelada"

export interface Conta {
  id: ID
  tipo: TipoConta
  descricao: string
  categoria: string
  valor: number
  vencimento: DataISO
  data_pagamento: DataISO | null
  status: StatusConta
  cliente_id: ID | null
  fornecedor_id: ID | null
  venda_id: ID | null
  criado_em: DataISO
}

// ---------- Ponto ----------
export const TIPOS_PONTO = ["entrada", "saida_intervalo", "volta_intervalo", "saida"] as const
export type TipoPonto = (typeof TIPOS_PONTO)[number]

export interface PontoRegistro {
  id: ID
  usuario_id: ID
  tipo: TipoPonto
  registrado_em: DataISO
  observacao: string | null
}

// ---------- Visões compostas (joins que o Supabase fará via select) ----------
export interface VendaItemDetalhado extends VendaItem {
  produto_nome: string
  produto_codigo: string
  unidade: string
}

export interface VendaDetalhada extends Venda {
  itens: VendaItemDetalhado[]
  pagamentos: VendaPagamento[]
  cliente_nome: string | null
  usuario_nome: string
}

export interface ContaDetalhada extends Conta {
  cliente_nome: string | null
  fornecedor_nome: string | null
}

export interface MovimentacaoEstoqueDetalhada extends MovimentacaoEstoque {
  produto_nome: string
  usuario_nome: string
  fornecedor_nome: string | null
}

// ---------- Oficina: veículos e ordens de serviço ----------
export interface Veiculo {
  id: ID
  cliente_id: ID
  /** Sempre em maiúsculas, sem hífen (ex.: ABC1D23). */
  placa: string
  marca: string
  modelo: string
  ano: number | null
  cor: string | null
  criado_em: DataISO
}

export const STATUS_OS = ["orcamento", "aprovada", "em_andamento", "pronta", "entregue", "cancelada"] as const
export type StatusOS = (typeof STATUS_OS)[number]

export interface OrdemServico {
  id: ID
  numero: number
  cliente_id: ID
  veiculo_id: ID
  mecanico_id: ID | null
  status: StatusOS
  km: number | null
  defeito_relatado: string
  /** O que o mecânico viu e o que precisa ser feito. */
  avaliacao: string | null
  observacoes: string | null
  /** Venda gerada ao cobrar a OS no PDV. */
  venda_id: ID | null
  criado_em: DataISO
  atualizado_em: DataISO
}

export interface OrdemServicoItem {
  id: ID
  os_id: ID
  /** Nulo quando é peça ou serviço escrito na hora, sem cadastro. */
  produto_id: ID | null
  descricao?: string | null
  tipo?: TipoProduto | null
  quantidade: number
  preco_unitario: number
  total: number
}

export interface OrdemServicoItemDetalhado extends OrdemServicoItem {
  produto_codigo: string
  produto_nome: string
  tipo: TipoProduto
}

export interface OrdemServicoDetalhada extends OrdemServico {
  itens: OrdemServicoItemDetalhado[]
  total: number
  cliente_nome: string
  veiculo: Veiculo
  mecanico_nome: string | null
  venda_numero: number | null
}
