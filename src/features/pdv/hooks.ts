import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { services } from "@/services"
import type { FinalizarVendaInput, MovimentoCaixaInput } from "@/services"

export const chavesPdv = {
  caixa: ["caixa", "aberto"] as const,
  busca: (termo: string) => ["produtos", "busca", termo] as const,
  clientes: (busca: string) => ["clientes", "lista", busca] as const,
}

/** Tudo que muda quando o caixa ou uma venda muda. */
function useInvalidarOperacao() {
  const qc = useQueryClient()
  return () =>
    Promise.all(
      [["caixa"], ["os"], ["dashboard"], ["produtos"], ["vendas"], ["contas"], ["estoque"]].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    )
}

export function useCaixaAberto() {
  return useQuery({ queryKey: chavesPdv.caixa, queryFn: () => services.caixa.obterAberto(), staleTime: 0 })
}

export function useAbrirCaixa() {
  const invalidar = useInvalidarOperacao()
  return useMutation({
    mutationFn: (v: { usuarioId: string; valor: number }) => services.caixa.abrir(v.usuarioId, v.valor),
    onSuccess: invalidar,
  })
}

export function useMovimentarCaixa() {
  const invalidar = useInvalidarOperacao()
  return useMutation({ mutationFn: (dados: MovimentoCaixaInput) => services.caixa.movimentar(dados), onSuccess: invalidar })
}

export function useFecharCaixa() {
  const invalidar = useInvalidarOperacao()
  return useMutation({
    mutationFn: (v: { caixaId: string; valorInformado: number }) => services.caixa.fechar(v.caixaId, v.valorInformado),
    onSuccess: invalidar,
  })
}

export function useBuscaProdutos(termo: string) {
  const t = termo.trim()
  return useQuery({
    queryKey: chavesPdv.busca(t),
    queryFn: () => services.produtos.buscar(t),
    enabled: t.length >= 2,
    placeholderData: (anterior) => anterior,
    staleTime: 0,
  })
}

export function useClientesBusca(busca: string) {
  return useQuery({ queryKey: chavesPdv.clientes(busca), queryFn: () => services.clientes.listar(busca), placeholderData: (a) => a })
}

export function useCadastrarClienteRapido() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (dados: { nome: string; cpf_cnpj: string | null; telefone: string | null }) =>
      services.clientes.salvar({ ...dados, email: null, endereco: null, observacoes: null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["clientes"] }),
  })
}

export function useFinalizarVenda() {
  const invalidar = useInvalidarOperacao()
  return useMutation({ mutationFn: (dados: FinalizarVendaInput) => services.vendas.finalizar(dados), onSuccess: invalidar })
}
