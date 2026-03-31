# Supabase setup

Add these variables to your local `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
GEMINI_API_KEY=your-gemini-api-key
# Optional override:
# GEMINI_IMAGE_MODEL=gemini-2.0-flash-preview-image-generation
```

Create the table in Supabase SQL editor:

```sql
create table if not exists public.generation_requests (
  id bigint generated always as identity primary key,
  sku text not null,
  image_count integer not null default 1,
  mode text not null,
  prompt text,
  template_id text,
  source_image_name text,
  created_at timestamptz not null default now()
);
```

If your `generation_requests` table already exists, run this migration:

```sql
alter table public.generation_requests
add column if not exists sku text,
add column if not exists image_count integer not null default 1;
```

Optional RLS policy if you keep Row Level Security enabled:

```sql
alter table public.generation_requests enable row level security;

create policy "Allow anon insert/select generation requests"
on public.generation_requests
for all
to anon
using (true)
with check (true);
```

## Product onboarding table

Create a table for the Product Onboarding form fields:

```sql
create table if not exists public.product_onboarding (
  id bigint generated always as identity primary key,
  sku text not null,
  product_name text not null,
  reference_images text[] not null default '{}', -- stores Data URLs
  construction_details text not null,
  fit_characteristics text not null,
  colorways text not null,
  seams_placement text not null,
  fabric_type text not null,
  created_at timestamptz not null default now()
);
```

If your table already exists, run this migration:

```sql
alter table public.product_onboarding
add column if not exists sku text,
add column if not exists product_name text;
```

If RLS is enabled, allow anon insert/select:

```sql
alter table public.product_onboarding enable row level security;

create policy "Allow anon insert/select product onboarding"
on public.product_onboarding
for all
to anon
using (true)
with check (true);
```

Optional: storage bucket for actual image files (instead of only filenames/URLs):

```sql
insert into storage.buckets (id, name, public)
values ('reference-images', 'reference-images', true)
on conflict (id) do nothing;
```
