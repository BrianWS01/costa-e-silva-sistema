import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App"
import { aplicarTema } from "@/lib/tema"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/stores/auth"

aplicarTema()

// Banco real: sem sessão válida no Supabase, volta para o login.
if (supabase) {
  supabase.auth.getSession().then(({ data }) => {
    if (!data.session) useAuth.getState().sair()
  })
  supabase.auth.onAuthStateChange((evento) => {
    if (evento === "SIGNED_OUT") useAuth.getState().sair()
  })
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
