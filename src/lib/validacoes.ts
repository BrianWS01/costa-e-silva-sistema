import { z } from "zod"

/** CPF (11) ou CNPJ (14 dígitos), com ou sem máscara. Vazio é permitido. */
export const cpfCnpjOpcional = z
  .string()
  .trim()
  .refine((v) => !v || [11, 14].includes(v.replace(/\D/g, "").length), "CPF tem 11 dígitos e CNPJ tem 14")

export const cnpjObrigatorio = z
  .string()
  .trim()
  .refine((v) => v.replace(/\D/g, "").length === 14, "CNPJ deve ter 14 dígitos")

export const telefoneOpcional = z
  .string()
  .trim()
  .refine((v) => !v || [10, 11].includes(v.replace(/\D/g, "").length), "Telefone com DDD (10 ou 11 dígitos)")

export const emailOpcional = z.string().trim().refine((v) => !v || z.email().safeParse(v).success, "E-mail inválido")

/** "" -> null para campos opcionais. */
export const ouNulo = (v: string) => (v.trim() ? v.trim() : null)
