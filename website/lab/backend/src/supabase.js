require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL || 'https://arokswvcjddbzwthtqkh.supabase.co';
const supabaseKey = process.env.SUPABASE_SECRET_KEY || '';

let supabase = null;
try {
  supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false }
  });
} catch (err) {
  console.warn('⚠️ Lab Backend: Supabase client initialization error:', err.message);
}

module.exports = { supabase };
