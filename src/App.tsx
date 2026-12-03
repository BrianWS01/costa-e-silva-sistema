import { lazy, Suspense, type ComponentType } from "react"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppLayout } from "@/components/layout/AppLayout"
import { ProtectedRoute } from "@/components/layout/ProtectedRoute"
import type { Permissao } from "@/lib/permissoes"
import LoginPage from "@/features/auth/LoginPage"

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } },
})

/** Cada módulo é carregado só quando acessado (pacote inicial menor). */
const ROTAS: { rota: string; permissao: Permissao; tela: ComponentType }[] = [
  { rota: "/", permissao: "dashboard.ver", tela: lazy(() => import("@/features/dashboard/DashboardPage")) },
  { rota: "/pdv", permissao: "pdv.usar", tela: lazy(() => import("@/features/pdv/PdvPage")) },
  { rota: "/os", permissao: "os.ver", tela: lazy(() => import("@/features/os/OrdensPage")) },
  { rota: "/produtos", permissao: "produtos.ver", tela: lazy(() => import("@/features/produtos/ProdutosPage")) },
  { rota: "/estoque", permissao: "estoque.ver", tela: lazy(() => import("@/features/estoque/EstoquePage")) },
  { rota: "/clientes", permissao: "clientes.ver", tela: lazy(() => import("@/features/clientes/ClientesPage")) },
  { rota: "/fornecedores", permissao: "fornecedores.ver", tela: lazy(() => import("@/features/fornecedores/FornecedoresPage")) },
  { rota: "/financeiro", permissao: "financeiro.ver", tela: lazy(() => import("@/features/financeiro/FinanceiroPage")) },
  { rota: "/relatorios", permissao: "relatorios.ver", tela: lazy(() => import("@/features/relatorios/RelatoriosPage")) },
  { rota: "/ponto", permissao: "ponto.registrar", tela: lazy(() => import("@/features/ponto/PontoPage")) },
  { rota: "/usuarios", permissao: "usuarios.ver", tela: lazy(() => import("@/features/usuarios/UsuariosPage")) },
  { rota: "/proximas-fases", permissao: "proximas_fases.ver", tela: lazy(() => import("@/features/proximas-fases/ProximasFasesPage")) },
]

function Carregando() {
  return (
    <div className="flex h-64 items-center justify-center text-muted-foreground">
      <Loader2 className="animate-spin" />
    </div>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              {ROTAS.map(({ rota, permissao, tela: Tela }) => (
                <Route
                  key={rota}
                  path={rota}
                  element={
                    <ProtectedRoute permissao={permissao}>
                      <Suspense fallback={<Carregando />}>
                        <Tela />
                      </Suspense>
                    </ProtectedRoute>
                  }
                />
              ))}
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster richColors position="bottom-right" />
      </TooltipProvider>
    </QueryClientProvider>
  )
}
