import { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase, Database } from '@/lib/supabase';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { syncAssetStatus } from '@/lib/assetStatus';

type Assignment = Database['public']['Tables']['asset_assignments']['Row'];
type Asset = Database['public']['Tables']['assets']['Row'];
type Employee = Database['public']['Tables']['employees']['Row'];

const statusColors = {
  Assigned: 'bg-blue-100 text-blue-800',
  Returned: 'bg-gray-100 text-gray-800',
};

export default function Assignments() {
  const { toast } = useToast();
  const [assignments, setAssignments] = useState<
    (Assignment & { asset?: Asset; employee?: Employee })[]
  >([]);
  const [filteredAssignments, setFilteredAssignments] = useState<
    (Assignment & { asset?: Asset; employee?: Employee })[]
  >([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [formData, setFormData] = useState({
    asset_id: '',
    employee_id: '',
    assigned_date: new Date().toISOString().split('T')[0],
    returned_date: '',
    status: 'Assigned',
    notes: '',
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    filterAssignments();
  }, [assignments, searchTerm, statusFilter]);

  async function fetchData() {
    try {
      const [assData, assetData, employeesData] = await Promise.all([
        supabase
          .from('asset_assignments')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase.from('assets').select('*'),
        supabase.from('employees').select('*').eq('status', 'Active'),
      ]);

      if (assData.data) {
        const enriched = assData.data.map((ass) => ({
          ...ass,
          asset: assetData.data?.find((a) => a.id === ass.asset_id),
          employee: employeesData.data?.find((e) => e.id === ass.employee_id),
        }));
        setAssignments(enriched);
      }

      setAssets(assetData.data || []);
      setEmployees(employeesData.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }

  function filterAssignments() {
    let filtered = [...assignments];

    if (searchTerm) {
      filtered = filtered.filter(
        (ass) =>
          ass.asset?.serial_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
          ass.employee?.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          ass.employee?.employee_id.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((ass) => ass.status === statusFilter);
    }

    setFilteredAssignments(filtered);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const selectedEmployee = employees.find((employee) => employee.id === formData.employee_id);

      if (!selectedEmployee) {
        throw new Error('Selected employee not found');
      }

      if (formData.status === 'Assigned') {
        const { error: closeActiveError } = await supabase
          .from('asset_assignments')
          .update({
            status: 'Returned',
            returned_date: formData.assigned_date,
          })
          .eq('asset_id', formData.asset_id)
          .eq('status', 'Assigned')
          .is('returned_date', null);

        if (closeActiveError) throw closeActiveError;
      }

      const { error } = await supabase.from('asset_assignments').insert([
        {
          asset_id: formData.asset_id,
          employee_id: formData.employee_id,
          user_id: null,
          assigned_date: formData.assigned_date,
          returned_date: formData.status === 'Returned' ? formData.returned_date || formData.assigned_date : null,
          status: formData.status as 'Assigned' | 'Returned',
          notes: formData.notes || null,
        },
      ]);

      if (error) throw error;

      if (formData.status === 'Assigned') {
        const { error: updateAssetError } = await supabase
          .from('assets')
          .update({
            assigned_to: selectedEmployee.full_name,
            user_role: selectedEmployee.position,
            department: selectedEmployee.department,
          })
          .eq('id', formData.asset_id);

        if (updateAssetError) throw updateAssetError;
      }

      await syncAssetStatus(formData.asset_id);

      toast({
        title: 'Success',
        description: formData.status === 'Assigned'
          ? 'Machine reassigned successfully'
          : 'Assignment updated successfully',
      });

      fetchData();
      setShowAddDialog(false);
      resetForm();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const resetForm = () => {
    setFormData({
      asset_id: '',
      employee_id: '',
      assigned_date: new Date().toISOString().split('T')[0],
      returned_date: '',
      status: 'Assigned',
      notes: '',
    });
  };

  if (loading) {
    return <div className="flex h-full items-center justify-center">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Asset Assignments</h1>
          <p className="text-muted-foreground">Track asset assignments to employees</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New Assignment
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by serial number or employee name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="Assigned">Assigned</SelectItem>
                <SelectItem value="Returned">Returned</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Assignments ({filteredAssignments.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset ID</TableHead>
                <TableHead>Serial Number</TableHead>
                <TableHead>Employé</TableHead>
                <TableHead>Assigned Date</TableHead>
                <TableHead>Returned Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAssignments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center">
                    No assignments found
                  </TableCell>
                </TableRow>
              ) : (
                filteredAssignments.map((assignment) => (
                  <TableRow key={assignment.id}>
                    <TableCell className="font-medium">{assignment.asset?.asset_id}</TableCell>
                    <TableCell className="font-mono text-sm">
                      {assignment.asset?.serial_number}
                    </TableCell>
                    <TableCell>{assignment.employee?.full_name || '-'}</TableCell>
                    <TableCell>{assignment.assigned_date}</TableCell>
                    <TableCell>{assignment.returned_date || '-'}</TableCell>
                    <TableCell>
                      <Badge className={statusColors[assignment.status]}>
                        {assignment.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Create New Assignment</DialogTitle>
            <DialogDescription>Assign an asset to an employee</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="asset_id">Asset *</Label>
                <Select value={formData.asset_id} onValueChange={(value) =>
                  setFormData({ ...formData, asset_id: value })
                }>
                  <SelectTrigger>
                    <SelectValue placeholder="Select asset" />
                  </SelectTrigger>
                  <SelectContent>
                    {assets
                      .filter((asset) => ['Available', 'Assigned'].includes(asset.status))
                      .map((asset) => (
                      <SelectItem key={asset.id} value={asset.id}>
                        {asset.asset_id} - {asset.serial_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="employee_id">Employé *</Label>
                <Select value={formData.employee_id} onValueChange={(value) =>
                  setFormData({ ...formData, employee_id: value })
                }>
                  <SelectTrigger>
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((employee) => (
                      <SelectItem key={employee.id} value={employee.id}>
                        {employee.full_name} ({employee.position})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="assigned_date">Assigned Date *</Label>
                  <Input
                    id="assigned_date"
                    type="date"
                    required
                    value={formData.assigned_date}
                    onChange={(e) =>
                      setFormData({ ...formData, assigned_date: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="returned_date">Returned Date</Label>
                  <Input
                    id="returned_date"
                    type="date"
                    value={formData.returned_date}
                    onChange={(e) =>
                      setFormData({ ...formData, returned_date: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">Status *</Label>
                <Select value={formData.status} onValueChange={(value) =>
                  setFormData({ ...formData, status: value })
                }>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Assigned">Assigned</SelectItem>
                    <SelectItem value="Returned">Returned</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAddDialog(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Assignment</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
