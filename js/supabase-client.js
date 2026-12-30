/* Browser client. The publishable key is public; RLS remains the security boundary. */
(function () {
  "use strict";

  const config = window.DapoerRegAishConfig;
  const sdk = window.supabase;
  if (!config || !config.supabaseUrl || !config.supabasePublishableKey || !sdk || typeof sdk.createClient !== "function") {
    window.catalogSupabaseError = "Supabase connection is not configured.";
    return;
  }

  window.catalogSupabase = sdk.createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true }
  });
}());
