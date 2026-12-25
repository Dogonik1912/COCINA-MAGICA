-- Guarda la ficha íntegra de cada receta favorita para poder recuperarla en cualquier dispositivo.
alter table public.user_favorites
  add column if not exists recipe_data jsonb not null default '{}'::jsonb;

create unique index if not exists user_favorites_user_recipe_unique
  on public.user_favorites (user_id, recipe_id);
