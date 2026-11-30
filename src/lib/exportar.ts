import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"
import { EMPRESA } from "@/config/empresa"
import { dataHora } from "./formatters"

export interface ColunaExport<T> {
  titulo: string
  valor: (item: T) => string | number
  /** Alinha à direita no PDF (valores). */
  numerico?: boolean
}

function baixar(conteudo: Blob, nome: string) {
  const url = URL.createObjectURL(conteudo)
  const a = document.createElement("a")
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** CSV com ";" e BOM UTF-8 (abre corretamente no Excel em pt-BR). */
export function exportarCsv<T>(nome: string, colunas: ColunaExport<T>[], linhas: T[]): void {
  const escapar = (v: string | number) => {
    const s = typeof v === "number" ? v.toFixed(2).replace(".", ",") : v
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [colunas.map((c) => escapar(c.titulo)).join(";"), ...linhas.map((l) => colunas.map((c) => escapar(c.valor(l))).join(";"))].join(
    "\r\n",
  )
  baixar(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }), `${nome}.csv`)
}

/** Relatório A4 com cabeçalho da EMPRESA, tabela e resumo. */
export function exportarPdf<T>(opcoes: {
  nome: string
  titulo: string
  subtitulo?: string
  colunas: ColunaExport<T>[]
  linhas: T[]
  resumo?: [string, string][]
  paisagem?: boolean
}): void {
  const doc = new jsPDF({ orientation: opcoes.paisagem ? "landscape" : "portrait", unit: "mm", format: "a4" })
  const largura = doc.internal.pageSize.getWidth()

  doc.setFillColor(EMPRESA.corSecundaria)
  doc.rect(0, 0, largura, 22, "F")
  doc.setFillColor(EMPRESA.corPrimaria)
  doc.rect(0, 22, largura, 1.2, "F")
  doc.setTextColor(255, 255, 255)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(14)
  doc.text(`${EMPRESA.nome.toUpperCase()} ${EMPRESA.subtitulo ? "· " + EMPRESA.subtitulo.toUpperCase() : ""}`, 12, 10)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.text(`CNPJ ${EMPRESA.cnpj} · ${EMPRESA.endereco} · ${EMPRESA.telefone}`, 12, 16)

  doc.setTextColor(30, 30, 30)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(13)
  doc.text(opcoes.titulo, 12, 33)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.setTextColor(110, 110, 110)
  doc.text(opcoes.subtitulo ?? "", 12, 38.5)
  doc.text(`Emitido em ${dataHora(new Date())}`, largura - 12, 38.5, { align: "right" })

  const fmt = (v: string | number) => (typeof v === "number" ? v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v)
  autoTable(doc, {
    startY: 43,
    head: [opcoes.colunas.map((c) => c.titulo)],
    body: opcoes.linhas.map((l) => opcoes.colunas.map((c) => fmt(c.valor(l)))),
    styles: { fontSize: 8, cellPadding: 1.8 },
    headStyles: { fillColor: EMPRESA.corSecundaria, textColor: 255 },
    alternateRowStyles: { fillColor: [246, 246, 247] },
    columnStyles: Object.fromEntries(opcoes.colunas.map((c, i) => [i, c.numerico ? { halign: "right" as const } : {}])),
    margin: { left: 12, right: 12 },
  })

  if (opcoes.resumo?.length) {
    const doc2 = doc as jsPDF & { lastAutoTable?: { finalY: number } }
    let y = (doc2.lastAutoTable?.finalY ?? 50) + 8
    doc.setFontSize(9)
    for (const [rotulo, valor] of opcoes.resumo) {
      doc.setFont("helvetica", "normal")
      doc.setTextColor(90, 90, 90)
      doc.text(rotulo, largura - 70, y)
      doc.setFont("helvetica", "bold")
      doc.setTextColor(30, 30, 30)
      doc.text(valor, largura - 12, y, { align: "right" })
      y += 5.5
    }
  }

  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    doc.setFontSize(7)
    doc.setTextColor(150, 150, 150)
    doc.text(`Página ${p} de ${paginas}`, largura - 12, doc.internal.pageSize.getHeight() - 6, { align: "right" })
  }
  doc.save(`${opcoes.nome}.pdf`)
}
