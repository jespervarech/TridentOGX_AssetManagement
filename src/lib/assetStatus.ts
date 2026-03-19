import { supabase } from '@/lib/supabase';

export async function syncAssetStatus(assetId: string) {
  const { data: asset, error: assetError } = await supabase
    .from('assets')
    .select('status')
    .eq('id', assetId)
    .maybeSingle();

  if (assetError) {
    throw assetError;
  }

  if (!asset) {
    return;
  }

  if (asset.status === 'Retired') {
    return;
  }

  const { data: inProgressMaintenance, error: maintenanceError } = await supabase
    .from('maintenance_records')
    .select('id')
    .eq('asset_id', assetId)
    .eq('status', 'In Progress')
    .limit(1);

  if (maintenanceError) {
    throw maintenanceError;
  }

  if ((inProgressMaintenance || []).length > 0) {
    const { error: updateError } = await supabase
      .from('assets')
      .update({ status: 'Maintenance' })
      .eq('id', assetId);

    if (updateError) {
      throw updateError;
    }
    return;
  }

  const { data: activeAssignment, error: assignmentError } = await supabase
    .from('asset_assignments')
    .select('id')
    .eq('asset_id', assetId)
    .eq('status', 'Assigned')
    .is('returned_date', null)
    .limit(1);

  if (assignmentError) {
    throw assignmentError;
  }

  const nextStatus = (activeAssignment || []).length > 0 ? 'Assigned' : 'Available';

  const { error: updateError } = await supabase
    .from('assets')
    .update({ status: nextStatus })
    .eq('id', assetId);

  if (updateError) {
    throw updateError;
  }
}