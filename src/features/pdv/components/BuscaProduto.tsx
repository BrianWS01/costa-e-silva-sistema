import { forwardRef, useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Loader2, ScanBarcode } from "lucide-react"
import type { Produto } from "@/types"
import { services } from "@/services"
import { moeda } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { chavesPdv, useBuscaProdutos } from "../hooks"

interface Props {
  onAdicionar: (produto: Produto, quantidade: number) => void
  /** ESC com o campo vazio (cancelar venda). */
  onEscVazio: () => void
}

/** Aceita "3*SP001" para lançar 3 unidades de uma vez. */
function interpretar(texto: string): { quantidade: number; termo: string } {
  const m = texto.match(/^\s*(\d+(?:[.,]\d+)?)\s*[*xX]\s*(.+)$/)
  if (m) return { quantidade: Math.max(1, Number(m[1].replace(",", "."))), termo: m[2] }
  return { quantidade: 1, termo: texto }
}

const normalizarCodigo = (c: string) => c.trim().toUpperCase()

export const BuscaProduto = forwardRef<HTMLInputElement, Props>(function BuscaProduto({ onAdicionar, onEscVazio }, ref) {
  const [texto, setTexto] = useState("")
  const [ativo, setAtivo] = useState(0)
  const { quantidade, termo } = interpretar(texto)
  const { data: resultados = [], isFetching, isPlaceholderData } = useBuscaProdutos(termo)
  const qc = useQueryClient()
  const mostrarLista = termo.trim().length >= 2 && resultados.length > 0
  /** A lista na tela corresponde ao texto atual (não é a da busca anterior). */
  const listaAtual = mostrarLista && !isPlaceholderData

  useEffect(() => setAtivo(0), [termo])

  const adicionar = (p: Produto) => {
    onAdicionar(p, quantidade)
    setTexto("")
  }

  const confirmar = async () => {
    const t = termo.trim()
    if (!t) return
    if (listaAtual && resultados[ativo]) return adicionar(resultados[ativo])
    // Leitor de código de barras: o próximo código pode chegar antes desta busca terminar,
    // então o campo é liberado já e o termo capturado é resolvido em seguida.
    const q = quantidade
    setTexto("")
    const lista = await qc.fetchQuery({ queryKey: chavesPdv.busca(t), queryFn: () => services.produtos.buscar(t) })
    if (lista.length === 1 || (lista.length > 1 && normalizarCodigo(lista[0].codigo) === normalizarCodigo(t))) onAdicionar(lista[0], q)
    else if (lista.length === 0) toast.error(`Nenhum produto encontrado para "${t}".`)
    else {
      setTexto(texto)
      toast.info("Mais de um produto encontrado. Escolha na lista.")
    }
  }

  const teclas = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && mostrarLista) {
      e.preventDefault()
      setAtivo((i) => Math.min(i + 1, resultados.length - 1))
    } else if (e.key === "ArrowUp" && mostrarLista) {
      e.preventDefault()
      setAtivo((i) => Math.max(i - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      void confirmar()
    } else if (e.key === "Escape") {
      e.preventDefault()
      e.stopPropagation()
      if (texto) setTexto("")
      else onEscVazio()
    }
  }

  return (
    <div className="relative">
      <ScanBarcode className="absolute left-4 top-1/2 size-6 -translate-y-1/2 text-primary" />
      <input
        ref={ref}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={teclas}
        autoFocus
        autoComplete="off"
        spellCheck={false}
        placeholder="Código, código de barras ou nome do produto  ·  use 4*código para quantidade"
        aria-label="Buscar produto"
        className="h-14 w-full rounded-xl border-2 border-input bg-card pl-13 pr-12 text-lg shadow-sm outline-none transition-colors placeholder:text-base placeholder:text-muted-foreground/70 focus:border-primary"
      />
      {isFetching && <Loader2 className="absolute right-4 top-1/2 size-5 -translate-y-1/2 animate-spin text-muted-foreground" />}

      {mostrarLista && (
        <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-[22rem] overflow-y-auto rounded-xl border bg-popover p-1 shadow-xl">
          {resultados.map((p, i) => {
            const semEstoque = p.tipo === "produto" && p.estoque_atual <= 0
            return (
              <li key={p.id}>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setAtivo(i)}
                  onClick={() => adicionar(p)}
                  className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left", i === ativo && "bg-accent")}
                >
                  <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground">{p.codigo}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{p.nome}</span>
                    <span className="block text-xs text-muted-foreground">
                      {p.tipo === "servico" ? "Serviço" : `${p.categoria} · estoque ${p.estoque_atual} ${p.unidade}`}
                    </span>
                  </span>
                  {p.tipo === "servico" && <Badge variant="outline">Serviço</Badge>}
                  {semEstoque && <Badge variant="destructive">Sem estoque</Badge>}
                  <span className="w-24 text-right font-semibold tabular-nums">{moeda(p.preco_venda)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
})
