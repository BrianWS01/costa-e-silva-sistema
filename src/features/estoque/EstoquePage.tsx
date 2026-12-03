import { useMemo, useState } from "react"
import type { ColumnDef } from "@tanstack/react-table"
import { startOfMonth } from "date-fns"
import { ArrowDownToLine, History, PackageX, Package, SlidersHorizontal, TrendingUp } from "lucide-react"
import type { MovimentacaoEstoqueDetalhada, Produto } from "@/types"
import { usePermissao } from "@/stores/auth"
import { dataHora, moeda } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import { DataTable, DIREITA } from "@/components/data-table"
import { Cabecalho, CartaoNumero } from "@/components/comum"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useProdutos } from "@/features/produtos/hooks"
import { useMovimentacoes } from "./hooks"
import { AjusteDialog, EntradaDialog, HistoricoSheet, ROTULO_MOTIVO } from "./Dialogos"

export default function EstoquePage() {
  const podeMovimentar = usePermissao("estoque.movimentar")
  const verCusto = usePermissao("produtos.ver_custo")
  const { data: produtos = [], isLoading } = useProdutos({ tipo: "produto" })
  const { data: movs, isLoading: carregandoMovs } = useMovimentacoes()
  const [entrada, setEntrada] = useState<{ aberto: boolean; produto: Produto | null }>({ aberto: false, produto: null })
  const [ajuste, setAjuste] = useState<Produto | null>(null)
  const [historico, setHistorico] = useState<Produto | null>(null)
  const [soCriticos, setSoCriticos] = useState(false)

  const abaixo = produtos.filter((p) => p.estoque_atual < p.estoque_minimo)
  const valorEstoque = produtos.reduce((s, p) => s + p.estoque_atual * p.preco_custo, 0)
  const inicioMes = startOfMonth(new Date()).toISOString()
  const entradasMes = (movs ?? []).filter((m) => m.tipo === "entrada" && m.criado_em >= inicioMes)

  const colunas = useMemo<ColumnDef<Produto>[]>(
    () => ([
      { accessorKey: "codigo", header: "Código", cell: ({ row }) => <span className="font-mono text-xs">{row.original.codigo}</span> },
      { accessorKey: "nome", header: "Produto", cell: ({ row }) => <span className="font-medium">{row.original.nome}</span> },
      { accessorKey: "categoria", header: "Categoria" },
      {
        accessorKey: "estoque_atual",
        header: "Saldo",
        meta: DIREITA,
        cell: ({ row }) => (
          <span className="font-semibold">
            {row.original.estoque_atual} <span className="text-xs font-normal text-muted-foreground">{row.original.unidade}</span>
          </span>
        ),
      },
      { accessorKey: "estoque_minimo", header: "Mínimo", meta: DIREITA },
      {
        id: "situacao",
        header: "Situação",
        accessorFn: (p) => p.estoque_atual / Math.max(1, p.estoque_minimo),
        cell: ({ row }) => {
          const p = row.original
          if (p.estoque_atual === 0) return <Badge variant="destructive">Zerado</Badge>
          if (p.estoque_atual < p.estoque_minimo) return <Badge className="bg-primary/10 text-primary hover:bg-primary/10">Repor</Badge>
          return <Badge variant="outline" className="border-success/30 text-success">OK</Badge>
        },
      },
      {
        id: "valor",
        header: "Valor (custo)",
        meta: DIREITA,
        accessorFn: (p) => p.estoque_atual * p.preco_custo,
        cell: ({ getValue }) => moeda(Number(getValue())),
      },
      {
        id: "acoes",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            {podeMovimentar && (
              <>
                <Acao rotulo="Entrada" onClick={() => setEntrada({ aberto: true, produto: row.original })}>
                  <ArrowDownToLine />
                </Acao>
                <Acao rotulo="Ajuste" onClick={() => setAjuste(row.original)}>
                  <SlidersHorizontal />
                </Acao>
              </>
            )}
            <Acao rotulo="Histórico" onClick={() => setHistorico(row.original)}>
              <History />
            </Acao>
          </div>
        ),
      },
    ] satisfies ColumnDef<Produto>[]).filter((c) => verCusto || c.id !== "valor"),
    [podeMovimentar, verCusto],
  )

  const colunasMovs = useMemo<ColumnDef<MovimentacaoEstoqueDetalhada>[]>(
    () => [
      { accessorKey: "criado_em", header: "Data", cell: ({ row }) => <span className="whitespace-nowrap">{dataHora(row.original.criado_em)}</span> },
      { accessorKey: "produto_nome", header: "Produto", cell: ({ row }) => <span className="font-medium">{row.original.produto_nome}</span> },
      { accessorKey: "motivo", header: "Motivo", cell: ({ row }) => <Badge variant="outline">{ROTULO_MOTIVO[row.original.motivo]}</Badge> },
      {
        accessorKey: "quantidade",
        header: "Qtd.",
        meta: DIREITA,
        cell: ({ row }) => (
          <span className={cn("font-semibold", row.original.quantidade > 0 ? "text-success" : "text-primary")}>
            {row.original.quantidade > 0 ? "+" : ""}
            {row.original.quantidade}
          </span>
        ),
      },
      {
        id: "detalhe",
        header: "Detalhe",
        cell: ({ row }) => (
          <span className="text-muted-foreground">{[row.original.fornecedor_nome, row.original.observacao].filter(Boolean).join(" · ") || "—"}</span>
        ),
      },
      { accessorKey: "usuario_nome", header: "Usuário" },
    ],
    [],
  )

  return (
    <div className="space-y-4">
      <Cabecalho descricao="Saldos, entradas de mercadoria, ajustes e histórico. Toda alteração fica registrada.">
        {podeMovimentar && (
          <Button onClick={() => setEntrada({ aberto: true, produto: null })}>
            <ArrowDownToLine /> Entrada de mercadoria
          </Button>
        )}
      </Cabecalho>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoNumero titulo="Produtos com estoque" valor={String(produtos.length)} icone={Package} />
        <CartaoNumero
          titulo="Abaixo do mínimo"
          valor={String(abaixo.length)}
          detalhe={abaixo.slice(0, 2).map((p) => p.codigo).join(", ")}
          icone={PackageX}
          tom={abaixo.length ? "negativo" : "padrao"}
        />
        {verCusto && <CartaoNumero titulo="Valor em estoque (custo)" valor={moeda(valorEstoque)} icone={TrendingUp} />}
        <CartaoNumero titulo="Entradas no mês" valor={String(entradasMes.length)} detalhe={`${entradasMes.reduce((s, m) => s + m.quantidade, 0)} unidades`} icone={ArrowDownToLine} tom="positivo" />
      </div>

      <Tabs defaultValue="posicao">
        <TabsList>
          <TabsTrigger value="posicao">Posição de estoque</TabsTrigger>
          <TabsTrigger value="movs">Movimentações</TabsTrigger>
        </TabsList>
        <TabsContent value="posicao" className="mt-3">
          <DataTable
            dados={soCriticos ? abaixo : produtos}
            colunas={colunas}
            carregando={isLoading}
            busca="Buscar produto"
            onLinha={setHistorico}
            destacarLinha={(p) => (p.estoque_atual < p.estoque_minimo ? "bg-primary/[0.04]" : undefined)}
            barra={
              <Button variant={soCriticos ? "default" : "outline"} size="sm" onClick={() => setSoCriticos(!soCriticos)}>
                <PackageX /> Só abaixo do mínimo ({abaixo.length})
              </Button>
            }
          />
        </TabsContent>
        <TabsContent value="movs" className="mt-3">
          <DataTable dados={movs} colunas={colunasMovs} carregando={carregandoMovs} busca="Buscar por produto, motivo ou NF" porPagina={15} />
        </TabsContent>
      </Tabs>

      <EntradaDialog
        aberto={entrada.aberto}
        produtoInicial={entrada.produto}
        produtos={produtos}
        onFechar={() => setEntrada({ aberto: false, produto: null })}
      />
      <AjusteDialog produto={ajuste} onFechar={() => setAjuste(null)} />
      <HistoricoSheet produto={historico} onFechar={() => setHistorico(null)} />
    </div>
  )
}

function Acao(props: { rotulo: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8" onClick={props.onClick} aria-label={props.rotulo}>
          {props.children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{props.rotulo}</TooltipContent>
    </Tooltip>
  )
}
