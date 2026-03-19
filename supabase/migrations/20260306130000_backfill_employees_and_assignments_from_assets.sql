-- Backfill employees and assignment history for assets imported directly via INSERT
-- Source fields: assets.assigned_to (employee name), assets.user_role (employee function), assets.department

WITH candidate_names AS (
  SELECT DISTINCT
    trim(assigned_to) AS full_name,
    COALESCE(NULLIF(trim(department), ''), 'General') AS department,
    COALESCE(NULLIF(trim(user_role), ''), 'N/A') AS position,
    COALESCE(NULLIF(trim(location), ''), 'N/A') AS location
  FROM public.assets
  WHERE NULLIF(trim(COALESCE(assigned_to, '')), '') IS NOT NULL
), missing_employees AS (
  SELECT
    cn.full_name,
    cn.department,
    cn.position,
    cn.location,
    ('AUTO-' || upper(substr(md5(lower(cn.full_name)), 1, 8)))::text AS generated_employee_id,
    (
      regexp_replace(lower(cn.full_name), '[^a-z0-9]+', '.', 'g') || '@company.local'
    )::text AS generated_email
  FROM candidate_names cn
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.employees e
    WHERE lower(e.full_name) = lower(cn.full_name)
       OR lower(e.employee_id) = lower(cn.full_name)
  )
)
INSERT INTO public.employees (
  employee_id,
  full_name,
  department,
  position,
  email,
  phone,
  location,
  status
)
SELECT
  me.generated_employee_id,
  me.full_name,
  me.department,
  me.position,
  me.generated_email,
  NULL,
  me.location,
  'Active'
FROM missing_employees me
ON CONFLICT (employee_id) DO NOTHING;

-- Create one active assignment for assets that have assigned_to but no active assignment yet
INSERT INTO public.asset_assignments (
  asset_id,
  employee_id,
  user_id,
  assigned_date,
  returned_date,
  status,
  notes,
  assigned_by
)
SELECT
  a.id AS asset_id,
  e.id AS employee_id,
  NULL::uuid AS user_id,
  COALESCE(a.purchase_date, CURRENT_DATE) AS assigned_date,
  NULL::date AS returned_date,
  'Assigned' AS status,
  'Backfilled from assets.assigned_to' AS notes,
  NULL::uuid AS assigned_by
FROM public.assets a
JOIN public.employees e
  ON lower(e.full_name) = lower(trim(a.assigned_to))
   OR lower(e.employee_id) = lower(trim(a.assigned_to))
WHERE NULLIF(trim(COALESCE(a.assigned_to, '')), '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM public.asset_assignments aa
    WHERE aa.asset_id = a.id
      AND aa.status = 'Assigned'
      AND aa.returned_date IS NULL
  );

-- Align current asset status after backfill
DO $$
DECLARE rec record;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'recalculate_asset_status') THEN
    FOR rec IN SELECT id FROM public.assets LOOP
      PERFORM recalculate_asset_status(rec.id);
    END LOOP;
  ELSE
    UPDATE public.assets a
    SET status = 'Assigned'
    WHERE NULLIF(trim(COALESCE(a.assigned_to, '')), '') IS NOT NULL
      AND a.status IN ('Available', 'Assigned');
  END IF;
END $$;
