import { EMPRESA } from "@/config/empresa"

/** Escolhe texto claro ou escuro conforme a luminância da cor de fundo. */
function corDeContraste(hex: string): string {
  const v = hex.replace("#", "")
  const canal = (i: number) => {
    const c = parseInt(v.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const l = 0.2126 * canal(0) + 0.7152 * canal(2) + 0.0722 * canal(4)
  return l > 0.45 ? "#0a0a0a" : "#ffffff"
}

/** Aplica as cores da EMPRESA nas variáveis CSS do tema shadcn/Tailwind. */
export function aplicarTema(): void {
  const s = document.documentElement.style
  const primaria = EMPRESA.corPrimaria
  const secundaria = EMPRESA.corSecundaria
  s.setProperty("--primary", primaria)
  s.setProperty("--primary-foreground", corDeContraste(primaria))
  s.setProperty("--ring", primaria)
  s.setProperty("--sidebar-primary", primaria)
  s.setProperty("--sidebar-primary-foreground", corDeContraste(primaria))
  s.setProperty("--chart-1", primaria)
  s.setProperty("--secondary", secundaria)
  s.setProperty("--secondary-foreground", corDeContraste(secundaria))
  s.setProperty("--chart-2", secundaria)
}
