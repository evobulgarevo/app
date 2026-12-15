-- Removes every demo builder created by demo.sql.
-- Deleting the auth users cascades to their profiles, builds, comments and votes.
delete from auth.users where raw_app_meta_data->>'hx_seed' = 'true';
