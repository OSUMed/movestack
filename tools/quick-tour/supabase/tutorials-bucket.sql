-- MoveStack Quick Tour hosting: a public bucket for tutorial videos in the
-- existing Supabase Storage. Anyone can watch (public URL); only the Quick
-- Tour demo account can upload, replace or remove files, so regenerating the
-- tutorial never needs an admin key. Run once in the Supabase SQL Editor.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tutorials', 'tutorials', true, 52428800, array['video/mp4', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Writes are limited to the demo account (matched by the email in its token).
create policy "Quick Tour demo can read tutorials"
  on storage.objects for select to authenticated
  using (bucket_id = 'tutorials' and auth.jwt() ->> 'email' = 'srikanthsmedicherla+movestackdemo@gmail.com');

create policy "Quick Tour demo can upload tutorials"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'tutorials' and auth.jwt() ->> 'email' = 'srikanthsmedicherla+movestackdemo@gmail.com');

create policy "Quick Tour demo can replace tutorials"
  on storage.objects for update to authenticated
  using (bucket_id = 'tutorials' and auth.jwt() ->> 'email' = 'srikanthsmedicherla+movestackdemo@gmail.com')
  with check (bucket_id = 'tutorials' and auth.jwt() ->> 'email' = 'srikanthsmedicherla+movestackdemo@gmail.com');

create policy "Quick Tour demo can remove tutorials"
  on storage.objects for delete to authenticated
  using (bucket_id = 'tutorials' and auth.jwt() ->> 'email' = 'srikanthsmedicherla+movestackdemo@gmail.com');
