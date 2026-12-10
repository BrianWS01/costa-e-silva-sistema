import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"
import { EMPRESA } from "@/config/empresa"
import type { Cliente, OrdemServicoDetalhada } from "@/types"
import { cpfCnpj, dataHora, moeda, numero, telefone } from "./formatters"

const ROTULO: Record<OrdemServicoDetalhada["status"], string> = {
  orcamento: "ORÇAMENTO",
  aprovada: "APROVADA",
  em_andamento: "EM SERVIÇO",
  pronta: "PRONTA",
  entregue: "ENTREGUE",
  cancelada: "CANCELADA",
}

/** OS / orçamento em A4, para entregar ao cliente ou colher a assinatura. */
export function baixarOsPdf(os: OrdemServicoDetalhada, cliente: Cliente | null): void {
  const doc = new jsPDF({ unit: "mm", format: "a4" })
  const L = doc.internal.pageSize.getWidth()
  const M = 12

  // Cabeçalho da empresa
  doc.setFillColor(EMPRESA.corSecundaria)
  doc.rect(0, 0, L, 24, "F")
  doc.setFillColor(EMPRESA.corPrimaria)
  doc.rect(0, 24, L, 1.2, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(14)
  doc.text(`${EMPRESA.nome.toUpperCase()} · ${EMPRESA.subtitulo.toUpperCase()}`, M, 10)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.text(`${EMPRESA.razaoSocial} · CNPJ ${EMPRESA.cnpj} · Tel. ${EMPRESA.telefone}`, M, 15.5)
  doc.text(EMPRESA.endereco, M, 19.5)

  // Título
  doc.setTextColor(30, 30, 30)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(15)
  doc.text(`ORDEM DE SERVIÇO Nº ${os.numero}`, M, 35)
  doc.setFontSize(9)
  doc.setTextColor(EMPRESA.corPrimaria)
  doc.text(ROTULO[os.status], L - M, 35, { align: "right" })
  doc.setTextColor(110, 110, 110)
  doc.setFont("helvetica", "normal")
  doc.text(`Aberta em ${dataHora(os.criado_em)}`, M, 40)

  // Cliente e veículo
  const v = os.veiculo
  autoTable(doc, {
    startY: 44,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 2, textColor: 30 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 24, fillColor: [246, 246, 247] }, 2: { fontStyle: "bold", cellWidth: 24, fillColor: [246, 246, 247] } },
    body: [
      ["Cliente", os.cliente_nome, "Placa", v.placa],
      ["CPF/CNPJ", cpfCnpj(cliente?.cpf_cnpj) || "—", "Veículo", `${v.marca} ${v.modelo}${v.ano ? ` ${v.ano}` : ""}`],
      ["Telefone", telefone(cliente?.telefone) || "—", "Cor / KM", `${v.cor ?? "—"} / ${os.km ? numero(os.km) : "—"}`],
      ["Mecânico", os.mecanico_nome ?? "A definir", "Relato", os.defeito_relatado],
      ...(os.avaliacao ? [["Avaliação", { content: os.avaliacao, colSpan: 3 }]] : []),
    ],
    margin: { left: M, right: M },
  })

  // Itens
  const comFim = doc as jsPDF & { lastAutoTable?: { finalY: number } }
  autoTable(doc, {
    startY: (comFim.lastAutoTable?.finalY ?? 80) + 6,
    head: [["Código", "Peça / serviço", "Qtd", "Unitário", "Total"]],
    body: os.itens.map((i) => [i.produto_codigo, i.produto_nome + (i.tipo === "servico" ? " (mão de obra)" : ""), numero(i.quantidade), moeda(i.preco_unitario), moeda(i.total)]),
    foot: [["", "", "", "TOTAL", moeda(os.total)]],
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: EMPRESA.corSecundaria, textColor: 255 },
    footStyles: { fillColor: [246, 246, 247], textColor: 30, fontStyle: "bold", fontSize: 11 },
    columnStyles: { 0: { cellWidth: 20 }, 2: { halign: "center", cellWidth: 14 }, 3: { halign: "right", cellWidth: 28 }, 4: { halign: "right", cellWidth: 28 } },
    margin: { left: M, right: M },
  })

  let y = (comFim.lastAutoTable?.finalY ?? 120) + 8
  doc.setFontSize(9)
  doc.setTextColor(60, 60, 60)
  if (os.observacoes) {
    const obs = doc.splitTextToSize(`Observações: ${os.observacoes}`, L - M * 2) as string[]
    doc.text(obs, M, y)
    y += obs.length * 4.5 + 4
  }
  doc.setFontSize(8)
  doc.setTextColor(110, 110, 110)
  doc.text("Orçamento válido por 7 dias. Peças com garantia conforme o fabricante.", M, y)

  // Assinaturas
  const yAss = Math.max(y + 30, doc.internal.pageSize.getHeight() - 40)
  doc.setDrawColor(150, 150, 150)
  doc.line(M, yAss, M + 80, yAss)
  doc.line(L - M - 80, yAss, L - M, yAss)
  doc.setTextColor(60, 60, 60)
  doc.text("Assinatura do cliente — autorizo o serviço", M, yAss + 4.5)
  doc.text(EMPRESA.razaoSocial, L - M - 80, yAss + 4.5)

  doc.save(`os-${os.numero}-${v.placa}.pdf`)
}
