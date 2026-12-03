/**
 * Dados e marca do cliente. Para personalizar o sistema, troque apenas este arquivo.
 * As cores alimentam as variáveis CSS do tema (ver src/lib/tema.ts).
 */
export const EMPRESA = {
  nome: "Costa e Silva",
  subtitulo: "Auto Suspensão",
  slogan: "Estabilidade e Controle Total",
  logo: "/logo.png", // se não existir, mostra as iniciais do nome
  corPrimaria: "#C8102E", // vermelho da marca
  corSecundaria: "#2A2C31", // grafite
  razaoSocial: "Auto Center Suspensão Costa & Silva Ltda",
  cnpj: "70.174.639/0001-79",
  endereco: "R. Primeiro de Dezembro, 160 - Jardim Marsola, Campo Limpo Paulista/SP - CEP 13231-300",
  telefone: "(11) 8671-6642",
} as const

export type Empresa = typeof EMPRESA
