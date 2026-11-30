import type { LucideIcon } from "lucide-react"
import { BadgePercent, Bell, Building2, CarFront, CheckCircle2, ClipboardList, FileCheck2, FileInput, Fingerprint } from "lucide-react"
import { EMPRESA } from "@/config/empresa"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"

interface Item {
  icone: LucideIcon
  titulo: string
  descricao: string
  ganhos: string[]
  etapa: "Próxima" | "Em seguida" | "Expansão"
}

const ITENS: Item[] = [
  {
    icone: FileCheck2,
    titulo: "NFC-e (nota fiscal do consumidor)",
    descricao: "Emissão da nota direto no PDV, integrada a uma emissora homologada (Focus NFe, PlugNotas ou NFE.io).",
    ganhos: ["Cupom fiscal no mesmo clique da venda", "Envio por e-mail e WhatsApp", "Exige certificado A1 e CSC da SEFAZ"],
    etapa: "Próxima",
  },
  {
    icone: ClipboardList,
    titulo: "Ordem de serviço",
    descricao: "Abertura da OS na entrada do carro: peças, mão de obra, mecânico responsável e aprovação do cliente.",
    ganhos: ["Orçamento aprovado vira venda sem redigitar", "Status do serviço em tempo real", "Histórico por veículo"],
    etapa: "Próxima",
  },
  {
    icone: CarFront,
    titulo: "Veículos por placa",
    descricao: "Cadastro do carro pela placa, ligado ao cliente, com tudo que já foi feito nele.",
    ganhos: ["Busca pela placa no balcão", "Peças certas para cada modelo", "Histórico de suspensão e alinhamento"],
    etapa: "Em seguida",
  },
  {
    icone: Bell,
    titulo: "Lembrete de revisão no WhatsApp",
    descricao: "Aviso automático quando chega a hora da troca de óleo, do alinhamento ou da revisão da suspensão.",
    ganhos: ["Cliente volta sem precisar lembrar", "Mais serviço recorrente", "Mensagem com a marca da loja"],
    etapa: "Em seguida",
  },
  {
    icone: BadgePercent,
    titulo: "Comissão por mecânico e vendedor",
    descricao: "Cálculo automático da comissão sobre peças e serviços, com fechamento mensal.",
    ganhos: ["Regras por serviço ou por produto", "Relatório pronto para a folha", "Equipe acompanha o próprio resultado"],
    etapa: "Em seguida",
  },
  {
    icone: FileInput,
    titulo: "Importação do XML da nota do fornecedor",
    descricao: "Entrada de mercadoria lendo o XML da NF-e: produtos, quantidades e custos entram sozinhos.",
    ganhos: ["Fim da digitação na entrada", "Custo sempre atualizado", "Conta a pagar gerada junto"],
    etapa: "Em seguida",
  },
  {
    icone: Building2,
    titulo: "Multi-loja",
    descricao: "Mais de uma unidade no mesmo sistema, com estoque separado e transferência entre lojas.",
    ganhos: ["Visão consolidada do grupo", "Transferência de peças entre unidades", "Relatórios por loja"],
    etapa: "Expansão",
  },
  {
    icone: Fingerprint,
    titulo: "Ponto conforme a Portaria 671",
    descricao: "Registro eletrônico de ponto com validade legal (REP-P), comprovante e arquivos fiscais.",
    ganhos: ["Comprovante a cada marcação", "Arquivos AFD e AEJ", "Segurança jurídica para a empresa"],
    etapa: "Expansão",
  },
]

const ENTREGUE = ["PDV com caixa e cupom", "Estoque com histórico", "Clientes e fornecedores", "Contas a pagar e receber", "Relatórios com PDF e CSV", "Ponto interno", "Usuários e perfis"]

const COR_ETAPA: Record<Item["etapa"], string> = {
  Próxima: "bg-primary text-white",
  "Em seguida": "bg-secondary text-secondary-foreground",
  Expansão: "bg-muted text-foreground",
}

export default function ProximasFasesPage() {
  return (
    <div className="space-y-6">
      <div className="fundo-carbono relative overflow-hidden rounded-2xl px-6 py-8 text-white md:px-10">
        <div className="faixas-marca pointer-events-none absolute -right-20 top-0 h-full w-96 opacity-30" />
        <div className="relative max-w-2xl">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-primary">Roadmap</p>
          <h2 className="titulo-marca mt-2 text-3xl md:text-4xl">O que vem depois do MVP</h2>
          <p className="mt-3 text-white/70">
            O sistema da {EMPRESA.nome} cresce junto com a loja. A base de hoje já foi pensada para receber cada uma destas etapas sem
            refazer nada.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {ENTREGUE.map((e) => (
              <span key={e} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs">
                <CheckCircle2 className="size-3.5 text-success" /> {e}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ITENS.map((item) => (
          <Card key={item.titulo} className="group relative overflow-hidden py-0 transition-shadow hover:shadow-md">
            <span className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-primary transition-transform group-hover:scale-x-100" />
            <CardContent className="flex h-full flex-col gap-3 p-5">
              <div className="flex items-start justify-between">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <item.icone className="size-5.5" />
                </span>
                <Badge className={COR_ETAPA[item.etapa]}>{item.etapa}</Badge>
              </div>
              <div>
                <h3 className="font-semibold leading-snug">{item.titulo}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.descricao}</p>
              </div>
              <ul className="mt-auto space-y-1 border-t pt-3 text-sm">
                {item.ganhos.map((g) => (
                  <li key={g} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
                    {g}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
