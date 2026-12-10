/**
 * Contratos da camada de dados. As telas dependem apenas destas interfaces.
 * Fase 0: implementação mock em memória (services/mock).
 * Fase 1: nova implementação com Supabase, sem mudar as telas.
 */
import type {
  Caixa,
  Cliente,
  Conta,
  ContaDetalhada,
  DataISO,
  FormaPagamento,
  Fornecedor,
  ID,
  MovimentacaoCaixa,
  MovimentacaoEstoqueDetalhada,
  Perfil,
  PontoRegistro,
  Produto,
  StatusConta,
  TipoConta,
  TipoMovCaixa,
  TipoPonto,
  TipoProduto,
  Usuario,
  VendaDetalhada,
  OrdemServicoDetalhada,
  StatusOS,
  Veiculo,
} from "@/types"

// ---------- Inputs ----------
export type UsuarioInput = Omit<Usuario, "id" | "criado_em">
export type ClienteInput = Omit<Cliente, "id" | "criado_em">
export type FornecedorInput = Omit<Fornecedor, "id" | "criado_em">
export type ProdutoInput = Omit<Produto, "id" | "criado_em" | "estoque_atual">

export interface FiltroProdutos {
  busca?: string
  tipo?: TipoProduto
  categoria?: string
  apenasAtivos?: boolean
  abaixoMinimo?: boolean
}

export interface EntradaEstoqueInput {
  produto_id: ID
  quantidade: number
  preco_custo: number
  fornecedor_id: ID | null
  usuario_id: ID
  observacao: string | null
  /** Se informado, gera conta a pagar para o fornecedor. */
  gerar_conta_pagar?: { vencimento: DataISO } | null
}

export interface AjusteEstoqueInput {
  produto_id: ID
  /** Novo saldo físico contado. */
  novo_saldo: number
  motivo: string
  usuario_id: ID
}

export interface MovimentoCaixaInput {
  caixa_id: ID
  tipo: TipoMovCaixa
  valor: number
  motivo: string
  usuario_id: ID
}

export interface CaixaResumo extends Caixa {
  usuario_nome: string
  movimentacoes: MovimentacaoCaixa[]
  vendas_quantidade: number
  totais_por_forma: Record<FormaPagamento, number>
  /** Dinheiro esperado na gaveta: abertura + vendas em dinheiro + suprimentos - sangrias. */
  saldo_dinheiro: number
}

export interface ItemVendaInput {
  /** Nulo quando é peça ou serviço escrito na hora, sem cadastro. */
  produto_id: ID | null
  descricao?: string | null
  tipo?: TipoProduto | null
  quantidade: number
  preco_unitario: number
  desconto: number
}

export interface PagamentoInput {
  forma: FormaPagamento
  valor: number
  parcelas: number
}

export interface FinalizarVendaInput {
  caixa_id: ID
  usuario_id: ID
  cliente_id: ID | null
  itens: ItemVendaInput[]
  desconto_geral: number
  pagamentos: PagamentoInput[]
  /** OS cobrada nesta venda (vira "entregue"). */
  os_id?: ID | null
}

export interface FiltroPeriodo {
  inicio?: DataISO
  fim?: DataISO
}

export interface FiltroVendas extends FiltroPeriodo {
  clienteId?: ID
  usuarioId?: ID
}

export interface FiltroContas extends FiltroPeriodo {
  tipo?: TipoConta
  status?: StatusConta
  clienteId?: ID
}

export type ContaInput = Omit<Conta, "id" | "criado_em" | "status" | "data_pagamento">

export interface ResumoDashboard {
  vendas_hoje: { total: number; quantidade: number }
  vendas_mes: { total: number; quantidade: number }
  contas_vencendo_hoje: { quantidade: number; total_pagar: number; total_receber: number }
  abaixo_minimo: number
  ultimos_7_dias: { data: DataISO; total: number; quantidade: number }[]
  itens_abaixo_minimo: Produto[]
  contas_hoje: ContaDetalhada[]
}

// ---------- Interfaces por módulo ----------
export interface AuthService {
  /** Demonstração: entra como o primeiro usuário ativo do perfil (só nos dados de exemplo). */
  entrarComPerfil(perfil: Perfil): Promise<Usuario>
  /** Login real com e-mail e senha. */
  entrar(email: string, senha: string): Promise<Usuario>
  sair(): Promise<void>
}

export interface UsuariosService {
  listar(): Promise<Usuario[]>
  salvar(dados: UsuarioInput, id?: ID): Promise<Usuario>
}

export interface ClientesService {
  listar(busca?: string): Promise<Cliente[]>
  obter(id: ID): Promise<Cliente | null>
  salvar(dados: ClienteInput, id?: ID): Promise<Cliente>
}

export interface FornecedoresService {
  listar(busca?: string): Promise<Fornecedor[]>
  salvar(dados: FornecedorInput, id?: ID): Promise<Fornecedor>
}

export interface ProdutosService {
  listar(filtro?: FiltroProdutos): Promise<Produto[]>
  obter(id: ID): Promise<Produto | null>
  /** Busca do PDV: código exato, código de barras exato ou parte do nome. */
  buscar(termo: string): Promise<Produto[]>
  categorias(): Promise<string[]>
  salvar(dados: ProdutoInput, id?: ID): Promise<Produto>
}

export interface EstoqueService {
  movimentacoes(produtoId?: ID): Promise<MovimentacaoEstoqueDetalhada[]>
  registrarEntrada(dados: EntradaEstoqueInput): Promise<void>
  registrarAjuste(dados: AjusteEstoqueInput): Promise<void>
}

export interface CaixaService {
  obterAberto(): Promise<CaixaResumo | null>
  abrir(usuarioId: ID, valorAbertura: number): Promise<Caixa>
  movimentar(dados: MovimentoCaixaInput): Promise<MovimentacaoCaixa>
  fechar(caixaId: ID, valorInformado: number): Promise<Caixa>
}

export interface VendasService {
  listar(filtro?: FiltroVendas): Promise<VendaDetalhada[]>
  finalizar(dados: FinalizarVendaInput): Promise<VendaDetalhada>
}

export interface ContasService {
  listar(filtro?: FiltroContas): Promise<ContaDetalhada[]>
  salvar(dados: ContaInput, id?: ID): Promise<Conta>
  baixar(id: ID, dataPagamento: DataISO): Promise<void>
  cancelar(id: ID): Promise<void>
}

export interface PontoService {
  listar(filtro: FiltroPeriodo & { usuarioId?: ID }): Promise<PontoRegistro[]>
  registrar(usuarioId: ID, tipo: TipoPonto): Promise<PontoRegistro>
}

export interface DashboardService {
  resumo(): Promise<ResumoDashboard>
}

// ---------- Oficina ----------
export type VeiculoInput = Omit<Veiculo, "id" | "criado_em">

export interface ItemOSInput {
  /** Nulo quando é peça ou serviço escrito na hora, sem cadastro. */
  produto_id: ID | null
  descricao?: string | null
  tipo?: TipoProduto | null
  quantidade: number
  preco_unitario: number
}

export interface OrdemServicoInput {
  cliente_id: ID
  veiculo: Omit<VeiculoInput, "cliente_id">
  mecanico_id: ID | null
  km: number | null
  defeito_relatado: string
  avaliacao: string | null
  observacoes: string | null
  itens: ItemOSInput[]
}

export interface FiltroOS {
  status?: StatusOS
  veiculoId?: ID
}

export interface VeiculosService {
  buscarPlaca(placa: string): Promise<Veiculo | null>
}

export interface OrdensServicoService {
  listar(filtro?: FiltroOS): Promise<OrdemServicoDetalhada[]>
  salvar(dados: OrdemServicoInput, id?: ID): Promise<OrdemServicoDetalhada>
  alterarStatus(id: ID, status: StatusOS): Promise<void>
}

export interface Services {
  auth: AuthService
  usuarios: UsuariosService
  clientes: ClientesService
  fornecedores: FornecedoresService
  produtos: ProdutosService
  estoque: EstoqueService
  caixa: CaixaService
  vendas: VendasService
  contas: ContasService
  ponto: PontoService
  dashboard: DashboardService
  veiculos: VeiculosService
  os: OrdensServicoService
}
