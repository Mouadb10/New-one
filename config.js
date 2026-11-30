// Fill these from Supabase → Project Settings → API (URL + anon public key),
// and the VAPID public key you generated for notifications (see README).
// The anon key is safe here: the database only lets each couple see its own data.
// Leave them empty to run the demo (one phone, sample data).
window.HNA_CONFIG = {
  SUPABASE_URL: "https://ypdnhlezyyjcdmtkgera.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlwZG5obGV6eXlqY2RtdGtnZXJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5OTg2NzQsImV4cCI6MjExMTU3NDY3NH0.SLxoZm7LOLjrq-EIy7Qs8ac2REBgnGM55uT6opQJRSA",
  VAPID_PUBLIC_KEY: "BCJB7CHzvyzo_t9k0MomRXIMjqog3lsYnabasNuVTOV64YHqRo5dG-wnKp2FUOn41clpWHJvRAs0M0uC5DtLg1Y"
};
