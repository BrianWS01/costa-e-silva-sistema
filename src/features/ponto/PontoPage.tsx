import { useEffect, useMemo, useState } from "react"
import { endOfDay, endOfMonth, format, startOfDay, startOfMonth } from "date-fns"
import { ptBR } from "date-fns/locale"
import { toast } from "sonner"
import { Coffee, FileDown, LogIn, LogOut, Timer, Undo2 } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { TIPOS_PONTO, type TipoPonto } from "@/types"
import { useUsuario, usePermissao } from "@/stores/auth"
import { exportarPdf } from "@/lib/exportar"
import { hora } from "@/lib/formatters"
import { cn } from "@/lib/utils"
import { SelectNativo } from "@/components/comum"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useUsuarios } from "@/features/usuarios/hooks"
import { usePontoRegistros, useRegistrarPonto } from "./hooks"
import { horas, minutosTrabalhados, montarEspelho, proximoTipo, ROTULO_PONTO, type LinhaEspelho } from "./calculos"

const ICONE: Record<TipoPonto, LucideIcon> = { entrada: LogIn, saida_intervalo: Coffee, volta_intervalo: Undo2, saida: LogOut }

export default function PontoPage() {
  const veEspelho = usePermissao("ponto.espelho")
  return (
    <div className="space-y-6">
      <RegistroPonto />
      {veEspelho && <Espelho />}
    </div>
  )
}

function useRelogio() {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return agora
}

function RegistroPonto() {
  const usuario = useUsuario()
  const agora = useRelogio()
  const hojeInicio = useMemo(() => startOfDay(new Date()).toISOString(), [])
  const hojeFim = useMemo(() => endOfDay(new Date()).toISOString(), [])
  const { data: doDia = [] } = usePontoRegistros({ usuarioId: usuario.id, inicio: hojeInicio, fim: hojeFim })
  const registrar = useRegistrarPonto()
  const proximo = proximoTipo(doDia)
  const trabalhado = minutosTrabalhados(doDia, agora)

  const bater = (tipo: TipoPonto) =>
    registrar.mutate(
      { usuarioId: usuario.id, tipo },
      {
        onSuccess: (r) => toast.success(`${ROTULO_PONTO[tipo]} registrada às ${hora(r.registrado_em)}.`),
        onError: (e) => toast.error(e.message),
      },
    )

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Card className="relative overflow-hidden border-transparent py-0">
        <div className="fundo-carbono relative h-full p-6 text-white">
          <div className="faixas-marca pointer-events-none absolute -right-16 top-0 h-full w-60 opacity-25" />
          <div className="relative">
            <p className="text-sm text-white/60">Olá, {usuario.nome.split(" ")[0]}</p>
            <p className="mt-1 font-mono text-6xl font-bold tabular-nums tracking-tight">{format(agora, "HH:mm:ss")}</p>
            <p className="mt-1 text-sm capitalize text-white/70">{format(agora, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>

            <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TIPOS_PONTO.map((t) => {
                const Icone = ICONE[t]
                // Saída é permitida direto após a entrada (dia sem intervalo).
                const liberado = t === proximo || (t === "saida" && proximo === "saida_intervalo")
                const feito = doDia.some((r) => r.tipo === t)
                return (
                  <Button
                    key={t}
                    onClick={() => bater(t)}
                    disabled={!liberado || registrar.isPending}
                    className={cn(
                      "h-auto flex-col gap-1.5 py-3 text-xs font-semibold",
                      t === proximo ? "bg-primary text-white hover:bg-primary/90" : "bg-white/10 text-white hover:bg-white/20",
                      feito && "opacity-50",
                    )}
                  >
                    <Icone className="size-5" />
                    {ROTULO_PONTO[t]}
                  </Button>
                )
              })}
            </div>
            <p className="mt-4 text-xs text-white/50">
              {proximo ? `Próximo registro: ${ROTULO_PONTO[proximo]}.` : "Expediente encerrado hoje."} Controle interno (não segue a Portaria 671 nesta fase).
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="titulo-marca text-base">Registros de hoje</CardTitle>
          <Badge variant="outline" className="gap-1 tabular-nums">
            <Timer className="size-3.5" /> {horas(trabalhado)} trabalhadas
          </Badge>
        </CardHeader>
        <CardContent>
          {doDia.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Nenhum registro hoje.</p>
          ) : (
            <ol className="relative space-y-4 border-l pl-5">
              {doDia.map((r) => {
                const Icone = ICONE[r.tipo]
                return (
                  <li key={r.id} className="relative">
                    <span className="absolute -left-[31px] flex size-6 items-center justify-center rounded-full border bg-card">
                      <Icone className="size-3.5 text-primary" />
                    </span>
                    <p className="text-sm font-medium">{ROTULO_PONTO[r.tipo]}</p>
                    <p className="font-mono text-sm text-muted-foreground">{hora(r.registrado_em)}</p>
                  </li>
                )
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

const ESTILO_SITUACAO: Record<LinhaEspelho["situacao"], string> = {
  completo: "",
  incompleto: "bg-warning/10",
  falta: "bg-primary/5 text-primary",
  folga: "text-muted-foreground",
}

function Espelho() {
  const { data: usuarios = [] } = useUsuarios()
  const funcionarios = usuarios.filter((u) => u.ativo)
  const [usuarioId, setUsuarioId] = useState("")
  const [mes, setMes] = useState(format(new Date(), "yyyy-MM"))
  const idSelecionado = usuarioId || funcionarios.find((u) => u.perfil !== "admin")?.id || ""
  const funcionario = funcionarios.find((u) => u.id === idSelecionado)
  const dataMes = useMemo(() => new Date(`${mes}-01T12:00:00`), [mes])

  const { data: registros = [], isLoading } = usePontoRegistros(
    { usuarioId: idSelecionado, inicio: startOfMonth(dataMes).toISOString(), fim: endOfMonth(dataMes).toISOString() },
    !!idSelecionado,
  )
  const linhas = useMemo(() => montarEspelho(registros, dataMes), [registros, dataMes])
  const total = linhas.reduce((s, l) => s + l.minutos, 0)
  const diasTrabalhados = linhas.filter((l) => l.minutos > 0).length
  const faltas = linhas.filter((l) => l.situacao === "falta").length
  const tituloMes = format(dataMes, "MMMM 'de' yyyy", { locale: ptBR })

  const pdf = () =>
    exportarPdf({
      nome: `espelho-ponto-${funcionario?.nome.split(" ")[0].toLowerCase()}-${mes}`,
      titulo: `Espelho de ponto · ${funcionario?.nome ?? ""}`,
      subtitulo: `Competência: ${tituloMes}`,
      linhas,
      colunas: [
        { titulo: "Data", valor: (l) => `${l.dia} ${l.semana}` },
        { titulo: "Entrada", valor: (l) => l.entrada },
        { titulo: "Saída int.", valor: (l) => l.saidaIntervalo },
        { titulo: "Volta int.", valor: (l) => l.voltaIntervalo },
        { titulo: "Saída", valor: (l) => l.saida },
        { titulo: "Horas", valor: (l) => (l.minutos ? horas(l.minutos) : l.situacao === "falta" ? "Falta" : "—") },
      ],
      resumo: [
        ["Dias trabalhados", String(diasTrabalhados)],
        ["Faltas", String(faltas)],
        ["Total de horas", horas(total)],
      ],
    })

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle className="titulo-marca text-base">Espelho mensal</CardTitle>
          <p className="text-sm capitalize text-muted-foreground">{tituloMes}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SelectNativo className="w-56" value={idSelecionado} onChange={(e) => setUsuarioId(e.target.value)} aria-label="Funcionário">
            {funcionarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nome}
              </option>
            ))}
          </SelectNativo>
          <Input type="month" className="w-40" value={mes} max={format(new Date(), "yyyy-MM")} onChange={(e) => e.target.value && setMes(e.target.value)} aria-label="Mês" />
          <Button variant="outline" onClick={pdf} disabled={!linhas.length}>
            <FileDown /> PDF
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge variant="secondary" className="px-3 py-1 text-sm">
            Total: <strong className="ml-1 tabular-nums">{horas(total)}</strong>
          </Badge>
          <Badge variant="outline" className="px-3 py-1">
            {diasTrabalhados} dias trabalhados
          </Badge>
          <Badge variant="outline" className={cn("px-3 py-1", faltas && "border-primary/40 text-primary")}>
            {faltas} falta(s)
          </Badge>
        </div>
        <div className="max-h-[30rem] overflow-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                {["Data", "Entrada", "Saída int.", "Volta int.", "Saída", "Horas"].map((h, i) => (
                  <th key={h} className={cn("px-3 py-2 font-medium", i === 0 ? "text-left" : "text-center", i === 5 && "text-right")}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="font-mono">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center font-sans text-muted-foreground">
                    Carregando…
                  </td>
                </tr>
              ) : (
                linhas.map((l) => (
                  <tr key={l.data} className={cn("border-t", ESTILO_SITUACAO[l.situacao])}>
                    <td className="px-3 py-1.5 font-sans">
                      {l.dia} <span className="text-xs capitalize text-muted-foreground">{l.semana}</span>
                    </td>
                    <td className="px-3 py-1.5 text-center">{l.entrada}</td>
                    <td className="px-3 py-1.5 text-center">{l.saidaIntervalo}</td>
                    <td className="px-3 py-1.5 text-center">{l.voltaIntervalo}</td>
                    <td className="px-3 py-1.5 text-center">{l.saida}</td>
                    <td className="px-3 py-1.5 text-right font-sans font-medium tabular-nums">
                      {l.minutos ? horas(l.minutos) : l.situacao === "falta" ? "Falta" : l.situacao === "folga" ? "Folga" : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
