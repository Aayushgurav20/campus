-- Allow metadata-only personal notes when Supabase Storage is not configured/enabled.
-- Multiple NULL values are permitted by the existing unique constraint on storage_path.
alter table if exists personal_notes
  alter column storage_path drop not null;
