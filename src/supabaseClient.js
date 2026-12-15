import { createClient } from "@supabase/supabase-js";

// ============================================================================
// 1. Paste your Supabase Project URL here:
// ============================================================================
const SUPABASE_URL = "https://dscqvvtmcqwejuorngsq.supabase.co";

// ============================================================================
// 2. Paste your Supabase Anon / Publishable Key here:
// ============================================================================
const SUPABASE_PUBLIC_KEY = "sb_publishable_ip3qY7WdBy6dbn2m9kQXaQ_qMSBamKl";

// ============================================================================
// Supabase Client Export
// ============================================================================
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY);
