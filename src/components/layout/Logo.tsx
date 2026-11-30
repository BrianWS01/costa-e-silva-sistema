import { useState } from "react"
import { EMPRESA } from "@/config/empresa"
import { iniciais } from "@/lib/formatters"
import { cn } from "@/lib/utils"

/** Logo da EMPRESA; sem arquivo de logo, mostra as iniciais do nome. */
export function Logo({ className }: { className?: string }) {
  const [falhou, setFalhou] = useState(false)
  if (falhou || !EMPRESA.logo) {
    return (
      <div className={cn("flex items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground titulo-marca", className)}>
        {iniciais(EMPRESA.nome)}
      </div>
    )
  }
  return (
    <img
      src={EMPRESA.logo}
      alt={EMPRESA.nome}
      onError={() => setFalhou(true)}
      className={cn("rounded-lg object-cover", className)}
    />
  )
}

/** Nome da empresa no estilo do logo: nome em caixa alta e subtítulo em vermelho. */
export function NomeMarca({ claro = true, className }: { claro?: boolean; className?: string }) {
  return (
    <div className={cn("leading-none", className)}>
      <div className={cn("titulo-marca text-[17px]", claro ? "text-white" : "text-foreground")}>{EMPRESA.nome}</div>
      {EMPRESA.subtitulo && (
        <div className="titulo-marca mt-1 text-[11px] tracking-[0.12em] text-primary">{EMPRESA.subtitulo}</div>
      )}
    </div>
  )
}
