-- Atualização: o mecânico pode cadastrar cliente novo ao abrir a OS.
-- Rode no SQL Editor do Supabase. Não apaga nenhum dado.
drop policy if exists "cadastrar na OS" on clientes;
create policy "cadastrar na OS" on clientes for insert to authenticated with check (tem_perfil('mecanico'));
