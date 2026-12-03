import { startOfDay } from "date-fns"
import type { Conta, StatusConta } from "@/types"
import { gerarDadosIniciais } from "./dados"
import { gerarOficina } from "./dados-os"

/** Banco em memória. Recarregar a página recria o estado inicial. */
const base = gerarDadosIniciais()
export const db = Object.assign(base, gerarOficina(base))

/** Simula a latência de rede e devolve uma cópia (como uma API faria). */
export function responder<T>(valor: T, ms = 120 + Math.random() * 180): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(valor)), ms))
}

export function falhar(mensagem: string, ms = 150): Promise<never> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error(mensagem)), ms))
}

let seq = 0
export function novoId(prefixo: string): string {
  seq += 1
  return `${prefixo}_n${Date.now().toString(36)}${seq}`
}

export const agoraISO = () => new Date().toISOString()

export const r2 = (n: number) => Math.round(n * 100) / 100

/** Status efetivo: conta aberta com vencimento anterior a hoje é "atrasada". */
export function statusEfetivo(conta: Pick<Conta, "status" | "vencimento">): StatusConta {
  if (conta.status === "aberta" && new Date(conta.vencimento) < startOfDay(new Date())) return "atrasada"
  return conta.status
}

export function noPeriodo(dataISO: string, inicio?: string, fim?: string): boolean {
  const t = new Date(dataISO).getTime()
  if (inicio && t < new Date(inicio).getTime()) return false
  if (fim && t > new Date(fim).getTime()) return false
  return true
}

export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
}
