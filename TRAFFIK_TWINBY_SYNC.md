# Live from soft

Вкладка «Анкеты» у каждого мембера в Traffik показывает карточку Live from soft. Она сразу открывает блоки локаций в оформлении обычной анкеты. В каждом блоке видны город, имя, номер из пресета и отметка Premium. В «Пресетах» Twinby блок «Пресеты Traffik» показывает тот же список мемберов и сохранённые анкеты, сопоставленные по ID мембера. `МАМФИК` и `MY B6` относятся к Mamfik, а `МАЙ Б` к My b. Остальные имена сопоставляются без учёта регистра и лишних пробелов.

## Подключение

1. В SQL Editor проекта Supabase выполни [supabase_soft_profiles.sql](supabase_soft_profiles.sql). При первом выполнении сохрани `premium_key`, который используется в Traffik при изменении отметки Premium на синхронизированной анкете.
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

Traffik получает ID, номер анкеты в пресете, название, город, наличие VK-привязки и текущий статус Premium. Сам Traffik читает карточки своим публичным ключом, поэтому эти поля доступны на условиях текущего сайта.

## Обновление существующего синка

Выполни обновлённый [supabase_soft_profiles.sql](supabase_soft_profiles.sql) в SQL Editor. При первом выпуске сохрани значение `premium_key` из результата на своём устройстве. При повторном запуске действует ранее выданный ключ. Опубликуй обновлённые Traffik и Twinby. В Live from soft нажми «Добавить подписку» у нужного города, открой форму с `premium_key` и укажи адрес почты. Twinby покажет «Premium · Traffik» у этой анкеты после очередной синхронизации.

Traffik держит ключ управления Premium в памяти вкладки до её перезагрузки. Адрес почты хранится в закрытой таблице и отображается в разделе «Аккаунты подписки» после проверки ключа. Связь с городом идёт по ID мембера и анкеты. Twinby получает отметку Premium для отображения у нужной анкеты.
