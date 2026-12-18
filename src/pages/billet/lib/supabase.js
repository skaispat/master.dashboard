// Billet Tracker shares the MasterDashboard Supabase client (same project, same `users` table).
import { supabase } from "../../document/lib/supabase"

export const isSupabaseConfigured = Boolean(supabase)
export { supabase }
