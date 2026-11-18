const { createClient } = require('@supabase/supabase-js');
const config = require('./config');

let supabaseAdmin = null;

function getSupabaseClient() {
  if (!supabaseAdmin) {
    if (!config.supabaseUrl || !config.supabaseSecretKey) {
      throw new Error('Supabase URL or Secret Key not configured');
    }
    supabaseAdmin = createClient(config.supabaseUrl, config.supabaseSecretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return supabaseAdmin;
}

module.exports = {
  getSupabaseClient,
};
