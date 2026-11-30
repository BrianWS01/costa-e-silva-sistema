import { forwardRef, type ComponentProps } from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type Props = Omit<ComponentProps<typeof Input>, "type" | "inputMode">

/** Campo de valor em reais: aceita vírgula ou ponto como separador decimal. */
export const InputMoeda = forwardRef<HTMLInputElement, Props>(function InputMoeda({ className, ...props }, ref) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
      <Input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className={cn("pl-9 text-right tabular-nums", className)}
        onFocus={(e) => e.currentTarget.select()}
        {...props}
      />
    </div>
  )
})
