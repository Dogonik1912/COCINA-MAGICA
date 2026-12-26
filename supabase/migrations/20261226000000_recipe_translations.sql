create table if not exists public.recipe_translations (
  recipe_id text not null,
  source_hash text not null,
  source_language text not null,
  translated_title text not null,
  translated_ingredients jsonb not null default '[]'::jsonb,
  translated_steps jsonb not null default '[]'::jsonb,
  provider text not null default 'MyMemory',
  created_at timestamptz not null default now(),
  primary key (recipe_id, source_hash),
  constraint recipe_translations_recipe_id_check check (recipe_id like 'archive:%' and length(recipe_id) <= 300),
  constraint recipe_translations_hash_check check (source_hash ~ '^[a-f0-9]{64}$'),
  constraint recipe_translations_language_check check (source_language ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  constraint recipe_translations_title_check check (length(translated_title) between 1 and 500),
  constraint recipe_translations_arrays_check check (
    jsonb_typeof(translated_ingredients) = 'array'
    and jsonb_typeof(translated_steps) = 'array'
    and length(translated_ingredients::text) <= 20000
    and length(translated_steps::text) <= 30000
  )
);
alter table public.recipe_translations enable row level security;
revoke all on table public.recipe_translations from anon, authenticated;
grant select on table public.recipe_translations to anon, authenticated;
grant insert on table public.recipe_translations to authenticated;
create policy "Public can read recipe translations"
on public.recipe_translations for select to anon, authenticated
using (true);
create policy "Signed-in users can cache bounded recipe translations"
on public.recipe_translations for insert to authenticated
with check (
  recipe_id like 'archive:%'
  and length(recipe_id) <= 300
  and source_hash ~ '^[a-f0-9]{64}$'
  and source_language ~ '^[a-z]{2,3}(-[A-Z]{2})?$'
  and length(translated_title) between 1 and 500
  and jsonb_typeof(translated_ingredients) = 'array'
  and jsonb_typeof(translated_steps) = 'array'
  and length(translated_ingredients::text) <= 20000
  and length(translated_steps::text) <= 30000
);
