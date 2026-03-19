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
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { syncAssetStatus } from '@/lib/assetStatus';

type Maintenance = Database['public']['Tables']['maintenance_records']['Row'];
type Asset = Database['public']['Tables']['assets']['Row'];

const statusColors = {
  Scheduled: 'bg-blue-100 text-blue-800',
  'In Progress': 'bg-yellow-100 text-yellow-800',
  Completed: 'bg-green-100 text-green-800',
  Cancelled: 'bg-red-100 text-red-800',
};

const maintenanceTypes = ['Repair', 'Cleaning', 'Upgrade', 'Replacement', 'Inspection'];

export default function Maintenance() {
  const { toast } = useToast();
  const [records, setRecords] = useState<(Maintenance & { asset?: Asset })[]>([]);
  const [filteredRecords, setFilteredRecords] = useState<(Maintenance & { asset?: Asset })[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [formData, setFormData] = useState({
    asset_id: '',
    maintenance_type: '',
    description: '',
    technician: '',
    maintenance_date: new Date().toISOString().split('T')[0],
    cost: '',
    next_maintenance_date: '',
    status: 'Scheduled',
    notes: '',
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    filterRecords();
  }, [records, searchTerm, statusFilter]);

  async function fetchData() {
    try {
      const [recData, assetData] = await Promise.all([
        supabase
          .from('maintenance_records')
          .select('*')
          .order('maintenance_date', { ascending: false }),
        supabase.from('assets').select('*'),
      ]);

      if (recData.data) {
        const enriched = recData.data.map((rec) => ({
          ...rec,
          asset: assetData.data?.find((a) => a.id === rec.asset_id),
        }));
        setRecords(enriched);
      }

      setAssets(assetData.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }

  function filterRecords() {
    let filtered = [...records];

    if (searchTerm) {
      filtered = filtered.filter(
        (rec) =>
          rec.asset?.serial_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
          rec.asset?.asset_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
          rec.technician.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((rec) => rec.status === statusFilter);
    }

    setFilteredRecords(filtered);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const { error } = await supabase.from('maintenance_records').insert([
        {
          asset_id: formData.asset_id,
          maintenance_type: formData.maintenance_type as any,
          description: formData.description,
          technician: formData.technician,
          maintenance_date: formData.maintenance_date,
          cost: formData.cost ? parseFloat(formData.cost) : null,
          next_maintenance_date: formData.next_maintenance_date || null,
          status: formData.status as any,
          notes: formData.notes || null,
        },
      ]);

      if (error) throw error;

      await syncAssetStatus(formData.asset_id);

      toast({
        title: 'Success',
        description: 'Maintenance record created successfully',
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
      maintenance_type: '',
      description: '',
      technician: '',
      maintenance_date: new Date().toISOString().split('T')[0],
      cost: '',
      next_maintenance_date: '',
      status: 'Scheduled',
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
          <h1 className="text-3xl font-bold">Maintenance Management</h1>
          <p className="text-muted-foreground">Track asset maintenance history</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Maintenance Record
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
                  placeholder="Search by serial number, asset ID, or technician..."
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
                <SelectItem value="Scheduled">Scheduled</SelectItem>
                <SelectItem value="In Progress">In Progress</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Maintenance Records ({filteredRecords.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset</TableHead>
                <TableHead>Serial Number</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Technician</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Cost</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRecords.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center">
                    No maintenance records found
                  </TableCell>
                </TableRow>
              ) : (
                filteredRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.asset?.asset_id}</TableCell>
                    <TableCell className="font-mono text-sm">
                      {record.asset?.serial_number}
                    </TableCell>
                    <TableCell>{record.maintenance_type}</TableCell>
                    <TableCell>{record.technician}</TableCell>
                    <TableCell>{record.maintenance_date}</TableCell>
                    <TableCell>{record.cost ? `$${record.cost.toFixed(2)}` : '-'}</TableCell>
                    <TableCell>
                      <Badge className={statusColors[record.status]}>
                        {record.status}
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Add Maintenance Record</DialogTitle>
            <DialogDescription>Create a new maintenance record for an asset</DialogDescription>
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
                    {assets.map((asset) => (
                      <SelectItem key={asset.id} value={asset.id}>
                        {asset.asset_id} - {asset.serial_number}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="maintenance_type">Type *</Label>
                  <Select value={formData.maintenance_type} onValueChange={(value) =>
                    setFormData({ ...formData, maintenance_type: value })
                  }>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {maintenanceTypes.map((type) => (
                        <SelectItem key={type} value={type}>
                          {type}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="technician">Technician *</Label>
                  <Input
                    id="technician"
                    required
                    value={formData.technician}
                    onChange={(e) => setFormData({ ...formData, technician: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="maintenance_date">Date *</Label>
                  <Input
                    id="maintenance_date"
                    type="date"
                    required
                    value={formData.maintenance_date}
                    onChange={(e) =>
                      setFormData({ ...formData, maintenance_date: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cost">Cost</Label>
                  <Input
                    id="cost"
                    type="number"
                    step="0.01"
                    value={formData.cost}
                    onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="next_maintenance_date">Next Maintenance</Label>
                  <Input
                    id="next_maintenance_date"
                    type="date"
                    value={formData.next_maintenance_date}
                    onChange={(e) =>
                      setFormData({ ...formData, next_maintenance_date: e.target.value })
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
                    <SelectItem value="Scheduled">Scheduled</SelectItem>
                    <SelectItem value="In Progress">In Progress</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                    <SelectItem value="Cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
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
              <Button type="button" variant="outline" onClick={() => setShowAddDialog(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Record</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
