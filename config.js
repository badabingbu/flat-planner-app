// Filled in after the Supabase project exists (Project Settings → API).
// The anon key is meant to be public: the database rules decide who can read and write.
export const SUPABASE_URL = 'https://powkdxulfpqjzhjgoyfh.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_1qwS47G_uZaG_pp41p7x_Q_HnWRSeBr';

// The three people who can sign in. The email addresses are internal names only; no mail is ever sent.
export const PEOPLE = [
  { name: 'Leon', email: 'leon@flatplanner.example', color: '#ffd43b' },
  { name: 'Greti', email: 'greti@flatplanner.example', color: '#ff8fab' },
  { name: 'Miklós', email: 'miklos@flatplanner.example', color: '#74c0fc' },
];

// Where people download the Windows app (GitHub releases of this repository).
export const DOWNLOAD_URL = 'https://github.com/badabingbu/flat-planner-app/releases/latest';
