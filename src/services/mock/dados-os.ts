/** Exemplos de veículos e ordens de serviço da Fase 0 (descartado com o Supabase). */
import { subDays, subHours } from "date-fns"
import type { OrdemServico, OrdemServicoItem, StatusOS, Veiculo } from "@/types"
import type { BancoMock } from "./dados"

export interface BancoOficina {
  veiculos: Veiculo[]
  ordens: OrdemServico[]
  ordensItens: OrdemServicoItem[]
  proximoNumeroOS: number
}

const CARROS: [string, string, string, number, string][] = [
  ["RTA4B21", "Hyundai", "HB20 1.0", 2019, "Prata"],
  ["QWE7C88", "Chevrolet", "Onix LT", 2020, "Branco"],
  ["PLM2D45", "Volkswagen", "Gol G6", 2015, "Preto"],
  ["KJH9F12", "Fiat", "Strada Freedom", 2021, "Vermelho"],
  ["BRA2E19", "Toyota", "Corolla XEi", 2018, "Cinza"],
  ["MNO5G67", "Renault", "Sandero", 2016, "Prata"],
]

/** [carro, status, horas atrás, defeito, códigos dos itens] */
const ORDENS: [number, StatusOS, number, string, [string, number][]][] = [
  [0, "em_andamento", 3, "Barulho na suspensão dianteira ao passar em lombada", [["SP001", 2], ["SP005", 1], ["SV005", 1], ["SV001", 1]]],
  [1, "orcamento", 1, "Carro puxando para a direita", [["SV001", 1], ["SV002", 4]]],
  [2, "aprovada", 26, "Amortecedor traseiro vazando", [["SP004", 2], ["SV005", 1]]],
  [3, "pronta", 30, "Troca de óleo e filtros", [["OL001", 4], ["FT001", 1], ["FT002", 1], ["SV004", 1]]],
  [4, "entregue", 120, "Revisão de freios", [["FR003", 1], ["FR001", 1], ["SV007", 1]]],
  [5, "orcamento", 5, "Pivô com folga", [["SP009", 1], ["SV006", 1]]],
]

export function gerarOficina(base: BancoMock): BancoOficina {
  const agora = new Date()
  const veiculos: Veiculo[] = CARROS.map(([placa, marca, modelo, ano, cor], i) => ({
    id: `vei_${i + 1}`,
    cliente_id: base.clientes[i % base.clientes.length].id,
    placa,
    marca,
    modelo,
    ano,
    cor,
    criado_em: subDays(agora, 40 - i).toISOString(),
  }))
  const mecanicos = base.usuarios.filter((u) => u.perfil === "mecanico" && u.ativo)
  const ordens: OrdemServico[] = []
  const ordensItens: OrdemServicoItem[] = []
  let numero = 101

  ORDENS.forEach(([carro, status, horas, defeito, itens], i) => {
    const v = veiculos[carro]
    const id = `os_${i + 1}`
    const quando = subHours(agora, horas).toISOString()
    ordens.push({
      id,
      numero: numero++,
      cliente_id: v.cliente_id,
      veiculo_id: v.id,
      mecanico_id: status === "orcamento" ? null : mecanicos[i % mecanicos.length]?.id ?? null,
      status,
      km: 40000 + i * 12345,
      defeito_relatado: defeito,
      avaliacao: null,
      observacoes: null,
      venda_id: null,
      criado_em: quando,
      atualizado_em: quando,
    })
    itens.forEach(([codigo, qtd], j) => {
      const p = base.produtos.find((x) => x.codigo === codigo)
      if (!p) return
      ordensItens.push({ id: `osi_${i + 1}_${j}`, os_id: id, produto_id: p.id, quantidade: qtd, preco_unitario: p.preco_venda, total: Math.round(qtd * p.preco_venda * 100) / 100 })
    })
  })

  return { veiculos, ordens, ordensItens, proximoNumeroOS: numero }
}
