import { createClient, SupabaseClient } from '@supabase/supabase-js';

/** Clientes direto pra pilha Supabase ISOLADA de teste (.env.test) -- nunca a pilha de dev local. */
export function clienteAdminDeTeste(): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function clienteAnonDeTeste(): SupabaseClient {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
