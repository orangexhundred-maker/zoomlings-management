-- Run once in Supabase > SQL Editor. Private file storage for your two accounts only.
insert into storage.buckets(id,name,public,file_size_limit) values('files','files',false,52428800);
create policy files_read on storage.objects for select to authenticated using (bucket_id='files' and public.is_allowed());
create policy files_add on storage.objects for insert to authenticated with check (bucket_id='files' and public.is_allowed());
create policy files_remove on storage.objects for delete to authenticated using (bucket_id='files' and public.is_allowed());
