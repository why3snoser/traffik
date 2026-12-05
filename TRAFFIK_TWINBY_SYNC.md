# Live from soft

Вкладка «Анкеты» у каждого мембера в Traffik показывает карточку Live from soft. В «Пресетах» Twinby блок «Пресеты Traffik» показывает тот же список мемберов и сохранённые анкеты, сопоставленные по ID мембера. `МАМФИК` и `MY B6` относятся к Mamfik, а `МАЙ Б` к My b. Остальные имена сопоставляются без учёта регистра и лишних пробелов.

## Подключение

1. В SQL Editor проекта Supabase выполни [supabase_soft_profiles.sql](supabase_soft_profiles.sql).
2. В SQL Editor один раз выполни запрос ниже. Он выдаст ключ публикации, а в базе сохранит его хеш. Ключ предназначен для переменных окружения сервера Twinby.

```sql
with new_key as materialized (
  select replace(gen_random_uuid()::text, '-', '') ||
         replace(gen_random_uuid()::text, '-', '') as value
), saved_key as (
  insert into traffik_private.soft_sync_key (token_hash)
  select sha256(convert_to(value, 'UTF8')) from new_key
  on conflict (singleton) do nothing
  returning singleton
)
select value as sync_key from new_key, saved_key;
```

3. В окружении процесса Twinby задай `TRAFFIK_SUPABASE_URL` и `TRAFFIK_SUPABASE_ANON_KEY` проекта Traffik, а также `TRAFFIK_SOFT_SYNC_KEY` из предыдущего шага. URL и публичный ключ можно взять из [src/lib/supabase.ts](src/lib/supabase.ts).
4. Обнови опубликованный Traffik и перезапусти Twinby через его обычный `python app.py`.

Софт берёт анкеты из своего `TWINBY_DATA_DIR/accounts.json`. При заданных переменных первая синхронизация начинается при запуске. Новая анкета обычно появляется в открытой карточке Traffik в течение двух опросов по 15 секунд.

Карточка Traffik получает только ID, название, город и текущую отметку Premium. Ключ позволяет публиковать эти карточки через отдельную функцию Supabase. Сам Traffik читает карточки своим публичным ключом, поэтому содержимое карточек доступно на условиях текущего сайта.
