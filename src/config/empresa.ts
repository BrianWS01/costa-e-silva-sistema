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
  cnpj: "00.000.000/0001-00",
  endereco: "Rua Exemplo, 123 - São Paulo/SP",
  telefone: "(11) 0000-0000",
} as const

export type Empresa = typeof EMPRESA
