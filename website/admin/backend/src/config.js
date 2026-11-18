const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from local .env or repository root .env
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const config = {
  port: parseInt(process.env.PORT || process.env.ADMIN_PORT || '5000', 10),
  supabaseUrl: (process.env.SUPABASE_URL || '').replace(/\/$/, ''),
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY || '',
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || '',
  clerkSecretKey: process.env.CLERK_SECRET_KEY || '',
  operatorId: process.env.ADMIN_OPERATOR_ID || 'admin_web_operator',
};

if (!config.supabaseUrl || !config.supabaseSecretKey) {
  console.warn(
    '[WARN] SUPABASE_URL or SUPABASE_SECRET_KEY is missing in environment variables. ' +
    'Check your .env configuration.'
  );
}

module.exports = config;
