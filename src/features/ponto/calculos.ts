import { differenceInMinutes, eachDayOfInterval, endOfMonth, format, startOfMonth } from "date-fns"
import { ptBR } from "date-fns/locale"
import type { PontoRegistro, TipoPonto } from "@/types"

export const ROTULO_PONTO: Record<TipoPonto, string> = {
  entrada: "Entrada",
  saida_intervalo: "Saída p/ intervalo",
  volta_intervalo: "Volta do intervalo",
  saida: "Saída",
}

/** Próximo registro esperado na sequência do dia. */
export function proximoTipo(doDia: PontoRegistro[]): TipoPonto | null {
  const ultimo = doDia[doDia.length - 1]?.tipo
  if (!ultimo) return "entrada"
  if (ultimo === "entrada") return "saida_intervalo"
  if (ultimo === "saida_intervalo") return "volta_intervalo"
  if (ultimo === "volta_intervalo") return "saida"
  return null
}

/** Minutos trabalhados no dia (até agora, se o expediente estiver aberto). */
export function minutosTrabalhados(doDia: PontoRegistro[], agora?: Date): number {
  let total = 0
  let inicio: Date | null = null
  for (const r of doDia) {
    const t = new Date(r.registrado_em)
    if (r.tipo === "entrada" || r.tipo === "volta_intervalo") inicio = t
    else if (inicio) {
      total += differenceInMinutes(t, inicio)
      inicio = null
    }
  }
  if (inicio && agora) total += differenceInMinutes(agora, inicio)
  return total
}

export const horas = (min: number) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`

export interface LinhaEspelho {
  data: string
  dia: string
  semana: string
  entrada: string
  saidaIntervalo: string
  voltaIntervalo: string
  saida: string
  minutos: number
  situacao: "completo" | "incompleto" | "falta" | "folga"
}

export function montarEspelho(registros: PontoRegistro[], mes: Date): LinhaEspelho[] {
  const hoje = format(new Date(), "yyyy-MM-dd")
  return eachDayOfInterval({ start: startOfMonth(mes), end: endOfMonth(mes) })
    .filter((d) => format(d, "yyyy-MM-dd") <= hoje)
    .map((d) => {
      const chave = format(d, "yyyy-MM-dd")
      const doDia = registros.filter((r) => format(new Date(r.registrado_em), "yyyy-MM-dd") === chave)
      const h = (t: TipoPonto) => {
        const r = doDia.find((x) => x.tipo === t)
        return r ? format(new Date(r.registrado_em), "HH:mm") : "—"
      }
      const domingo = d.getDay() === 0
      const completo = doDia.some((r) => r.tipo === "saida")
      return {
        data: chave,
        dia: format(d, "dd/MM"),
        semana: format(d, "EEE", { locale: ptBR }),
        entrada: h("entrada"),
        saidaIntervalo: h("saida_intervalo"),
        voltaIntervalo: h("volta_intervalo"),
        saida: h("saida"),
        minutos: minutosTrabalhados(doDia),
        situacao: doDia.length === 0 ? (domingo ? "folga" : "falta") : completo ? "completo" : "incompleto",
      }
    })
}
