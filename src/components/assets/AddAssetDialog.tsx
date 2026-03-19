import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase, Database } from '@/lib/supabase';
import { useToast } from '@/hooks/use-toast';
import { syncAssetStatus } from '@/lib/assetStatus';

interface AddAssetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const assetTypes = ['Laptop', 'Desktop', 'Phone', 'Tablet', 'Printer', 'Monitor', 'Server', 'Other'];
const statuses = ['Available', 'Assigned', 'Maintenance', 'Retired'];
const criticalities = ['Low', 'Medium', 'High', 'Critical'];

type Employee = Database['public']['Tables']['employees']['Row'];

export function AddAssetDialog({ open, onOpenChange, onSuccess }: AddAssetDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    asset_id: '',
    internal_code: '',
    asset_type: '',
    brand: '',
    model: '',
    serial_number: '',
    operating_system: '',
    cpu: '',
    ram: '',
    storage: '',
    screen_size: '',
    supplier: '',
    purchase_price: '',
    department: '',
    assigned_to: '',
    user_role: '',
    linked_asset: '',
    purchase_date: '',
    warranty_expiry_date: '',
    location: '',
    status: 'Available',
    criticality: 'Medium',
    accessories: '',
    notes: '',
  });

  const buildEmployeeEmail = (name: string) => {
    const localPart = name
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '.')
      .replace(/[^a-z0-9.]/g, '');

    return `${localPart || 'employee'}@company.local`;
  };

  async function findOrCreateEmployee(): Promise<Employee | null> {
    const employeeName = formData.assigned_to.trim();

    if (!employeeName) {
      return null;
    }

    const { data: existingEmployee, error: existingError } = await supabase
      .from('employees')
      .select('*')
      .ilike('full_name', employeeName)
      .maybeSingle();

    if (existingError) {
      throw existingError;
    }

    if (existingEmployee) {
      return existingEmployee;
    }

    const employeeCode = `EMP-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, '0')}`;

    const { data: createdEmployee, error: createError } = await supabase
      .from('employees')
      .insert([
        {
          employee_id: employeeCode,
          full_name: employeeName,
          department: formData.department || 'General',
          position: formData.user_role || 'N/A',
          email: buildEmployeeEmail(employeeName),
          phone: null,
          location: formData.location,
          status: 'Active',
        },
      ])
      .select('*')
      .single();

    if (createError) {
      throw createError;
    }

    return createdEmployee;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const employee = await findOrCreateEmployee();

      const normalizedStatus = employee && formData.status !== 'Retired' && formData.status !== 'Maintenance'
        ? 'Assigned'
        : formData.status;

      const { data: createdAsset, error } = await supabase
        .from('assets')
        .insert([
          {
            asset_id: formData.asset_id,
            internal_code: formData.internal_code || null,
            asset_type: formData.asset_type,
            brand: formData.brand,
            model: formData.model,
            serial_number: formData.serial_number,
            operating_system: formData.operating_system || null,
            cpu: formData.cpu || null,
            ram: formData.ram || null,
            storage: formData.storage || null,
            screen_size: formData.screen_size || null,
            supplier: formData.supplier || null,
            purchase_price: formData.purchase_price ? parseFloat(formData.purchase_price) : null,
            department: formData.department || null,
            assigned_to: formData.assigned_to || null,
            user_role: formData.user_role || null,
            linked_asset: formData.linked_asset || null,
            purchase_date: formData.purchase_date || null,
            warranty_expiry_date: formData.warranty_expiry_date || null,
            location: formData.location,
            status: normalizedStatus as 'Available' | 'Assigned' | 'Maintenance' | 'Retired',
            criticality: formData.criticality as 'Low' | 'Medium' | 'High' | 'Critical',
            accessories: formData.accessories || null,
            notes: formData.notes || null,
          },
        ])
        .select('id')
        .single();

      if (error) throw error;

      if (employee) {
        const { error: assignmentError } = await supabase.from('asset_assignments').insert([
          {
            asset_id: createdAsset.id,
            employee_id: employee.id,
            user_id: null,
            assigned_date: new Date().toISOString().split('T')[0],
            returned_date: null,
            status: 'Assigned',
            notes: formData.notes || null,
          },
        ]);

        if (assignmentError) throw assignmentError;

        await syncAssetStatus(createdAsset.id);
      }

      toast({
        title: 'Success',
        description: 'Asset added successfully',
      });

      onSuccess();
      onOpenChange(false);
      resetForm();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      asset_id: '',
      internal_code: '',
      asset_type: '',
      brand: '',
      model: '',
      serial_number: '',
      operating_system: '',
      cpu: '',
      ram: '',
      storage: '',
      screen_size: '',
      supplier: '',
      purchase_price: '',
      department: '',
      assigned_to: '',
      user_role: '',
      linked_asset: '',
      purchase_date: '',
      warranty_expiry_date: '',
      location: '',
      status: 'Available',
      criticality: 'Medium',
      accessories: '',
      notes: '',
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add New Asset</DialogTitle>
          <DialogDescription>Enter the details of the new IT asset</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="asset_id">Asset ID *</Label>
                <Input
                  id="asset_id"
                  required
                  value={formData.asset_id}
                  onChange={(e) => setFormData({ ...formData, asset_id: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="internal_code">Internal Code</Label>
                <Input
                  id="internal_code"
                  value={formData.internal_code}
                  onChange={(e) => setFormData({ ...formData, internal_code: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="asset_type">Asset Type *</Label>
                <Select
                  value={formData.asset_type}
                  onValueChange={(value) => setFormData({ ...formData, asset_type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {assetTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand">Brand *</Label>
                <Input
                  id="brand"
                  required
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="model">Model *</Label>
                <Input
                  id="model"
                  required
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="serial_number">Serial Number *</Label>
                <Input
                  id="serial_number"
                  required
                  value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="operating_system">OS</Label>
                <Input
                  id="operating_system"
                  value={formData.operating_system}
                  onChange={(e) => setFormData({ ...formData, operating_system: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cpu">CPU</Label>
                <Input
                  id="cpu"
                  value={formData.cpu}
                  onChange={(e) => setFormData({ ...formData, cpu: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ram">RAM</Label>
                <Input
                  id="ram"
                  placeholder="e.g., 16GB"
                  value={formData.ram}
                  onChange={(e) => setFormData({ ...formData, ram: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="storage">Storage</Label>
                <Input
                  id="storage"
                  placeholder="e.g., 512GB SSD"
                  value={formData.storage}
                  onChange={(e) => setFormData({ ...formData, storage: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="screen_size">Screen Size</Label>
                <Input
                  id="screen_size"
                  value={formData.screen_size}
                  onChange={(e) => setFormData({ ...formData, screen_size: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="supplier">Supplier</Label>
                <Input
                  id="supplier"
                  value={formData.supplier}
                  onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchase_price">Purchase Price</Label>
                <Input
                  id="purchase_price"
                  type="number"
                  step="0.01"
                  value={formData.purchase_price}
                  onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="purchase_date">Purchase Date</Label>
                <Input
                  id="purchase_date"
                  type="date"
                  value={formData.purchase_date}
                  onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="warranty_expiry_date">Warranty Expiry</Label>
                <Input
                  id="warranty_expiry_date"
                  type="date"
                  value={formData.warranty_expiry_date}
                  onChange={(e) => setFormData({ ...formData, warranty_expiry_date: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="location">Location *</Label>
              <Input
                id="location"
                required
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="department">Department</Label>
                <Input
                  id="department"
                  value={formData.department}
                  onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="assigned_to">Employé</Label>
                <Input
                  id="assigned_to"
                  value={formData.assigned_to}
                  onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user_role">Fonction</Label>
                <Input
                  id="user_role"
                  value={formData.user_role}
                  onChange={(e) => setFormData({ ...formData, user_role: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="linked_asset">Linked Asset</Label>
                <Input
                  id="linked_asset"
                  value={formData.linked_asset}
                  onChange={(e) => setFormData({ ...formData, linked_asset: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="accessories">Accessories</Label>
                <Input
                  id="accessories"
                  value={formData.accessories}
                  onChange={(e) => setFormData({ ...formData, accessories: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="status">Status *</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {statuses.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="criticality">Criticality *</Label>
                <Select
                  value={formData.criticality}
                  onValueChange={(value) => setFormData({ ...formData, criticality: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {criticalities.map((criticality) => (
                      <SelectItem key={criticality} value={criticality}>
                        {criticality}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Adding...' : 'Add Asset'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
