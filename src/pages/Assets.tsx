import { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import { Link } from 'react-router-dom';
import { AddAssetDialog } from '@/components/assets/AddAssetDialog';

type Asset = Database['public']['Tables']['assets']['Row'];
type Employee = Database['public']['Tables']['employees']['Row'];
type Assignment = Database['public']['Tables']['asset_assignments']['Row'];
type AssetWithUser = Asset & { currentUser: string | null };

const statusColors = {
  Available: 'bg-green-100 text-green-800',
  Assigned: 'bg-blue-100 text-blue-800',
  Maintenance: 'bg-yellow-100 text-yellow-800',
  Retired: 'bg-gray-100 text-gray-800',
};

export default function Assets() {
  const [assets, setAssets] = useState<AssetWithUser[]>([]);
  const [filteredAssets, setFilteredAssets] = useState<AssetWithUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showAddDialog, setShowAddDialog] = useState(false);

  useEffect(() => {
    fetchAssets();
  }, []);

  useEffect(() => {
    filterAssets();
  }, [assets, searchTerm, statusFilter, typeFilter]);

  async function fetchAssets() {
    try {
      const [assetsResult, employeesResult, assignmentsResult] = await Promise.all([
        supabase.from('assets').select('*').order('created_at', { ascending: false }),
        supabase.from('employees').select('*'),
        supabase
          .from('asset_assignments')
          .select('*')
          .eq('status', 'Assigned')
          .is('returned_date', null),
      ]);

      if (assetsResult.error) throw assetsResult.error;
      if (employeesResult.error) throw employeesResult.error;
      if (assignmentsResult.error) throw assignmentsResult.error;

      const employees = employeesResult.data || [];
      const activeAssignments = assignmentsResult.data || [];

      const enrichedAssets: AssetWithUser[] = (assetsResult.data || []).map((asset) => {
        const activeAssignment = activeAssignments.find((item: Assignment) => item.asset_id === asset.id);

        const employee = employees.find((item: Employee) => {
          if (!activeAssignment?.employee_id && !asset.assigned_to) return false;

          return (
            item.id === activeAssignment?.employee_id ||
            item.full_name.toLowerCase() === (asset.assigned_to || '').toLowerCase() ||
            item.employee_id.toLowerCase() === (asset.assigned_to || '').toLowerCase()
          );
        });

        return {
          ...asset,
          currentUser: employee
            ? `${employee.full_name} (${employee.position})`
            : asset.assigned_to
              ? `${asset.assigned_to}${asset.user_role ? ` (${asset.user_role})` : ''}`
              : null,
        };
      });

      setAssets(enrichedAssets);
    } catch (error) {
      console.error('Error fetching assets:', error);
    } finally {
      setLoading(false);
    }
  }

  function filterAssets() {
    let filtered = [...assets];

    if (searchTerm) {
      filtered = filtered.filter(
        (asset) =>
          asset.serial_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
          asset.asset_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
          asset.brand.toLowerCase().includes(searchTerm.toLowerCase()) ||
          asset.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (asset.currentUser || '').toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((asset) => asset.status === statusFilter);
    }

    if (typeFilter !== 'all') {
      filtered = filtered.filter((asset) => asset.asset_type === typeFilter);
    }

    setFilteredAssets(filtered);
  }

  const assetTypes = [...new Set(assets.map((a) => a.asset_type))];

  if (loading) {
    return <div className="flex h-full items-center justify-center">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Assets</h1>
          <p className="text-muted-foreground">Manage all IT assets</p>
        </div>
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Asset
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
                  placeholder="Search by serial number, asset ID, brand, or model..."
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
                <SelectItem value="Available">Available</SelectItem>
                <SelectItem value="Assigned">Assigned</SelectItem>
                <SelectItem value="Maintenance">Maintenance</SelectItem>
                <SelectItem value="Retired">Retired</SelectItem>
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {assetTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Assets ({filteredAssets.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Asset ID</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Serial Number</TableHead>
                <TableHead>Employé</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAssets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center">
                    No assets found
                  </TableCell>
                </TableRow>
              ) : (
                filteredAssets.map((asset) => (
                  <TableRow key={asset.id}>
                    <TableCell className="font-medium">{asset.asset_id}</TableCell>
                    <TableCell>{asset.asset_type}</TableCell>
                    <TableCell>{asset.brand}</TableCell>
                    <TableCell>{asset.model}</TableCell>
                    <TableCell className="font-mono text-sm">{asset.serial_number}</TableCell>
                    <TableCell>{asset.currentUser || '-'}</TableCell>
                    <TableCell>{asset.location}</TableCell>
                    <TableCell>
                      <Badge className={statusColors[asset.status]}>{asset.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Link to={`/assets/${asset.id}`}>
                        <Button variant="ghost" size="sm">
                          View Details
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <AddAssetDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onSuccess={fetchAssets}
      />
    </div>
  );
}
