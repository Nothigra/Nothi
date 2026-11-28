-- New accounts start in the light theme (was 'dark').
-- People who already picked a theme keep theirs.
alter table public.profiles alter column theme set default 'light';
