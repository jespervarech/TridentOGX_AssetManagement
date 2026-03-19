ALTER TABLE public.asset_assignments
ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES public.app_users(id) ON DELETE SET NULL;

ALTER TABLE public.asset_assignments
ALTER COLUMN employee_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_asset_assignments_user_id ON public.asset_assignments(user_id);

UPDATE public.asset_assignments aa
SET user_id = au.id
FROM public.employees e
JOIN public.app_users au
  ON lower(au.email) = lower(e.email)
  OR lower(au.name) = lower(e.full_name)
WHERE aa.employee_id = e.id
  AND aa.user_id IS NULL;