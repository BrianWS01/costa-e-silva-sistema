import { jsPDF } from "jspdf"
import { EMPRESA } from "@/config/empresa"
import type { VendaDetalhada } from "@/types"
import { dataHora, moeda, numero, ROTULO_FORMA } from "./formatters"

// ---------- Cupom não fiscal (bobina 80mm) ----------
const LARGURA = 80
const MARGEM = 4
const UTIL = LARGURA - MARGEM * 2
const ALTURA_LINHA = 3.7

type Linha =
  | { tipo: "texto"; texto: string; alinhar?: "left" | "center" | "right"; negrito?: boolean; tamanho?: number }
  | { tipo: "par"; esquerda: string; direita: string; negrito?: boolean; tamanho?: number }
  | { tipo: "separador" }
  | { tipo: "espaco" }

function montarLinhas(doc: jsPDF, venda: VendaDetalhada, troco: number): Linha[] {
  const linhas: Linha[] = []
  const quebrar = (texto: string, tamanho: number) => {
    doc.setFontSize(tamanho)
    return doc.splitTextToSize(texto, UTIL) as string[]
  }
  const centro = (texto: string, negrito = false, tamanho = 8) =>
    quebrar(texto, tamanho).forEach((t) => linhas.push({ tipo: "texto", texto: t, alinhar: "center", negrito, tamanho }))

  centro(EMPRESA.nome.toUpperCase(), true, 12)
  if (EMPRESA.subtitulo) centro(EMPRESA.subtitulo.toUpperCase(), true, 9)
  centro(`CNPJ ${EMPRESA.cnpj}`)
  centro(EMPRESA.endereco)
  centro(`Tel. ${EMPRESA.telefone}`)
  linhas.push({ tipo: "separador" })
  centro("CUPOM NÃO FISCAL", true, 10)
  linhas.push({ tipo: "par", esquerda: `Venda nº ${venda.numero}`, direita: dataHora(venda.criado_em) })
  linhas.push({ tipo: "par", esquerda: "Operador", direita: venda.usuario_nome })
  if (venda.cliente_nome) linhas.push({ tipo: "par", esquerda: "Cliente", direita: venda.cliente_nome })
  linhas.push({ tipo: "separador" })
  linhas.push({ tipo: "par", esquerda: "ITEM  DESCRIÇÃO", direita: "TOTAL", negrito: true, tamanho: 7 })

  venda.itens.forEach((item, i) => {
    const nome = `${String(i + 1).padStart(3, "0")} ${item.produto_codigo} ${item.produto_nome}`
    quebrar(nome, 7.5).forEach((t) => linhas.push({ tipo: "texto", texto: t, tamanho: 7.5 }))
    linhas.push({
      tipo: "par",
      esquerda: `     ${numero(item.quantidade)} ${item.unidade} x ${moeda(item.preco_unitario)}`,
      direita: moeda(item.quantidade * item.preco_unitario),
      tamanho: 7.5,
    })
    if (item.desconto > 0) linhas.push({ tipo: "par", esquerda: "     Desconto", direita: `-${moeda(item.desconto)}`, tamanho: 7.5 })
  })

  linhas.push({ tipo: "separador" })
  const descontoItens = venda.itens.reduce((s, i) => s + i.desconto, 0)
  const bruto = venda.itens.reduce((s, i) => s + i.quantidade * i.preco_unitario, 0)
  linhas.push({ tipo: "par", esquerda: `Qtd. itens: ${venda.itens.length}`, direita: "" })
  linhas.push({ tipo: "par", esquerda: "Subtotal", direita: moeda(bruto) })
  const descontos = descontoItens + venda.desconto
  if (descontos > 0) linhas.push({ tipo: "par", esquerda: "Descontos", direita: `-${moeda(descontos)}` })
  linhas.push({ tipo: "par", esquerda: "TOTAL", direita: moeda(venda.total), negrito: true, tamanho: 11 })
  linhas.push({ tipo: "espaco" })
  linhas.push({ tipo: "texto", texto: "FORMA DE PAGAMENTO", negrito: true, tamanho: 7 })
  for (const p of venda.pagamentos) {
    const forma = ROTULO_FORMA[p.forma] + (p.parcelas > 1 ? ` (${p.parcelas}x)` : "")
    const valor = p.forma === "dinheiro" ? p.valor + troco : p.valor
    linhas.push({ tipo: "par", esquerda: forma, direita: moeda(valor) })
  }
  if (troco > 0) linhas.push({ tipo: "par", esquerda: "Troco", direita: moeda(troco), negrito: true })
  linhas.push({ tipo: "separador" })
  centro("DOCUMENTO SEM VALOR FISCAL", true, 8)
  centro("Não é válido como nota fiscal", false, 7)
  linhas.push({ tipo: "espaco" })
  if (EMPRESA.slogan) centro(EMPRESA.slogan, false, 7.5)
  centro("Obrigado pela preferência!", true, 8)
  return linhas
}

export function gerarCupomPdf(venda: VendaDetalhada, troco = 0): jsPDF {
  const medidor = new jsPDF({ unit: "mm", format: [LARGURA, 200] })
  const linhas = montarLinhas(medidor, venda, troco)
  const altura = MARGEM * 2 + 6 + linhas.reduce((s, l) => s + (l.tipo === "separador" ? 3 : l.tipo === "espaco" ? 2 : ALTURA_LINHA * (((l.tamanho ?? 8) > 9) ? 1.4 : 1)), 0)

  const doc = new jsPDF({ unit: "mm", format: [LARGURA, Math.max(altura, 100)] })
  doc.setProperties({ title: `Cupom ${venda.numero} - ${EMPRESA.nome}` })
  let y = MARGEM + 3
  for (const l of linhas) {
    if (l.tipo === "separador") {
      doc.setLineDashPattern([0.8, 0.8], 0)
      doc.setLineWidth(0.2)
      doc.line(MARGEM, y - 1.2, LARGURA - MARGEM, y - 1.2)
      y += 3
      continue
    }
    if (l.tipo === "espaco") {
      y += 2
      continue
    }
    const tamanho = l.tamanho ?? 8
    doc.setFont("helvetica", l.negrito ? "bold" : "normal")
    doc.setFontSize(tamanho)
    if (tamanho > 9) y += ALTURA_LINHA * 0.3
    if (l.tipo === "texto") {
      const x = l.alinhar === "center" ? LARGURA / 2 : l.alinhar === "right" ? LARGURA - MARGEM : MARGEM
      doc.text(l.texto, x, y, { align: l.alinhar ?? "left" })
    } else {
      doc.text(l.esquerda, MARGEM, y)
      doc.text(l.direita, LARGURA - MARGEM, y, { align: "right" })
    }
    y += tamanho > 9 ? ALTURA_LINHA * 1.1 : ALTURA_LINHA
  }
  return doc
}

/** Abre o diálogo de impressão do navegador com o PDF (impressora térmica 80mm). */
export function imprimirPdf(doc: jsPDF): void {
  const url = doc.output("bloburl").toString()
  const iframe = document.createElement("iframe")
  iframe.style.position = "fixed"
  iframe.style.right = "0"
  iframe.style.bottom = "0"
  iframe.style.width = "0"
  iframe.style.height = "0"
  iframe.style.border = "0"
  iframe.src = url
  iframe.onload = () => {
    iframe.contentWindow?.focus()
    iframe.contentWindow?.print()
    setTimeout(() => {
      iframe.remove()
      URL.revokeObjectURL(url)
    }, 60_000)
  }
  document.body.appendChild(iframe)
}

export function cupomNomeArquivo(venda: VendaDetalhada): string {
  return `cupom-${venda.numero}.pdf`
}
