ALTER TABLE public.assets
ADD COLUMN IF NOT EXISTS cpu text,
ADD COLUMN IF NOT EXISTS supplier text,
ADD COLUMN IF NOT EXISTS purchase_price numeric,
ADD COLUMN IF NOT EXISTS department text,
ADD COLUMN IF NOT EXISTS assigned_to text,
ADD COLUMN IF NOT EXISTS user_role text,
ADD COLUMN IF NOT EXISTS accessories text,
ADD COLUMN IF NOT EXISTS screen_size text,
ADD COLUMN IF NOT EXISTS linked_asset text;