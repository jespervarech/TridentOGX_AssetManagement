/*
  # Sync asset status automatically from assignments and maintenance

  ## Purpose
  Keep `assets.status` consistent at database level when data changes in:
  - `asset_assignments`
  - `maintenance_records`

  ## Rules
  - Keep `Retired` unchanged
  - If at least one maintenance record is `In Progress` => `Maintenance`
  - Else if at least one assignment is active (`Assigned` and `returned_date IS NULL`) => `Assigned`
  - Else => `Available`
*/

CREATE OR REPLACE FUNCTION recalculate_asset_status(p_asset_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_status text;
  has_in_progress_maintenance boolean;
  has_active_assignment boolean;
  next_status text;
BEGIN
  IF p_asset_id IS NULL THEN
    RETURN;
  END IF;

  SELECT status
  INTO current_status
  FROM assets
  WHERE id = p_asset_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF current_status = 'Retired' THEN
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM maintenance_records
    WHERE asset_id = p_asset_id
      AND status = 'In Progress'
  )
  INTO has_in_progress_maintenance;

  IF has_in_progress_maintenance THEN
    next_status := 'Maintenance';
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM asset_assignments
      WHERE asset_id = p_asset_id
        AND status = 'Assigned'
        AND returned_date IS NULL
    )
    INTO has_active_assignment;

    next_status := CASE
      WHEN has_active_assignment THEN 'Assigned'
      ELSE 'Available'
    END;
  END IF;

  UPDATE assets
  SET status = next_status
  WHERE id = p_asset_id
    AND status IS DISTINCT FROM next_status;
END;
$$;

CREATE OR REPLACE FUNCTION trg_sync_asset_status_from_assignments()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_asset_id uuid;
BEGIN
  target_asset_id := CASE
    WHEN TG_OP = 'DELETE' THEN OLD.asset_id
    ELSE NEW.asset_id
  END;

  PERFORM recalculate_asset_status(target_asset_id);

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION trg_sync_asset_status_from_maintenance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_asset_id uuid;
BEGIN
  target_asset_id := CASE
    WHEN TG_OP = 'DELETE' THEN OLD.asset_id
    ELSE NEW.asset_id
  END;

  PERFORM recalculate_asset_status(target_asset_id);

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_asset_status_on_assignment_change ON asset_assignments;
CREATE TRIGGER sync_asset_status_on_assignment_change
AFTER INSERT OR UPDATE OR DELETE ON asset_assignments
FOR EACH ROW
EXECUTE FUNCTION trg_sync_asset_status_from_assignments();

DROP TRIGGER IF EXISTS sync_asset_status_on_maintenance_change ON maintenance_records;
CREATE TRIGGER sync_asset_status_on_maintenance_change
AFTER INSERT OR UPDATE OR DELETE ON maintenance_records
FOR EACH ROW
EXECUTE FUNCTION trg_sync_asset_status_from_maintenance();

DO $$
DECLARE
  row_asset record;
BEGIN
  FOR row_asset IN
    SELECT id FROM assets
  LOOP
    PERFORM recalculate_asset_status(row_asset.id);
  END LOOP;
END;
$$;
