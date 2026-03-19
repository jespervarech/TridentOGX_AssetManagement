import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase, Database } from '@/lib/supabase';

type Asset = Database['public']['Tables']['assets']['Row'];
type Assignment = Database['public']['Tables']['asset_assignments']['Row'];
type Maintenance = Database['public']['Tables']['maintenance_records']['Row'];
type Employee = Database['public']['Tables']['employees']['Row'];

const assetStatusColors = {
  Available: 'bg-green-100 text-green-800',
  Assigned: 'bg-blue-100 text-blue-800',
  Maintenance: 'bg-yellow-100 text-yellow-800',
  Retired: 'bg-gray-100 text-gray-800',
};

const assignmentStatusColors = {
  Assigned: 'bg-blue-100 text-blue-800',
  Returned: 'bg-gray-100 text-gray-800',
};

const maintenanceStatusColors = {
  Scheduled: 'bg-blue-100 text-blue-800',
  'In Progress': 'bg-yellow-100 text-yellow-800',
  Completed: 'bg-green-100 text-green-800',
  Cancelled: 'bg-red-100 text-red-800',
};

export default function AssetDetails() {
  const { id } = useParams<{ id: string }>();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [assignments, setAssignments] = useState<(Assignment & { employee?: Employee })[]>([]);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);
  const [assetAssignedEmployee, setAssetAssignedEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);

  const currentAssignment = assignments.find(
    (assignment) => assignment.status === 'Assigned' && !assignment.returned_date
  );

  useEffect(() => {
    if (id) {
      fetchAssetDetails(id);
    }
  }, [id]);

  async function fetchAssetDetails(assetId: string) {
    try {
      const [assetResult, assignmentResult, maintenanceResult, employeesResult] = await Promise.all([
        supabase.from('assets').select('*').eq('id', assetId).maybeSingle(),
        supabase.from('asset_assignments').select('*').eq('asset_id', assetId).order('assigned_date', { ascending: false }),
        supabase.from('maintenance_records').select('*').eq('asset_id', assetId).order('maintenance_date', { ascending: false }),
        supabase.from('employees').select('*'),
      ]);

      setAsset(assetResult.data || null);

      const employees = employeesResult.data || [];
      const resolvedAssetAssignedEmployee = employees.find((employee) => {
        if (!assetResult.data?.assigned_to) return false;

        return (
          employee.full_name.toLowerCase() === assetResult.data.assigned_to.toLowerCase() ||
          employee.employee_id.toLowerCase() === assetResult.data.assigned_to.toLowerCase()
        );
      }) || null;
      setAssetAssignedEmployee(resolvedAssetAssignedEmployee);

      const assignmentRows = assignmentResult.data || [];
      setAssignments(
        assignmentRows.map((assignment) => ({
          ...assignment,
          employee: employees.find((employee) => employee.id === assignment.employee_id),
        }))
      );

      setMaintenance(maintenanceResult.data || []);
    } catch (error) {
      console.error('Error fetching asset details:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <div className="flex h-full items-center justify-center">Loading...</div>;
  }

  if (!asset) {
    return (
      <div className="space-y-4">
        <Button asChild variant="outline">
          <Link to="/assets">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Assets
          </Link>
        </Button>
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Asset not found.
          </CardContent>
        </Card>
      </div>
    );
  }

  const formatAssignmentPeriod = (assignedDate: string, returnedDate: string | null) => {
    return returnedDate ? `${assignedDate} → ${returnedDate}` : `${assignedDate} → Present`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <Button asChild variant="outline" size="sm">
            <Link to="/assets">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Assets
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">{asset.asset_id}</h1>
          <p className="text-muted-foreground">Asset details and history</p>
        </div>
        <Badge className={assetStatusColors[asset.status]}>{asset.status}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Asset Information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div>
            <p className="text-sm text-muted-foreground">Asset ID</p>
            <p className="font-medium">{asset.asset_id}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Internal Code</p>
            <p className="font-medium">{asset.internal_code || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Type</p>
            <p className="font-medium">{asset.asset_type}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Brand / Model</p>
            <p className="font-medium">{asset.brand} {asset.model}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Serial Number</p>
            <p className="font-medium">{asset.serial_number}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Location</p>
            <p className="font-medium">{asset.location}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Criticality</p>
            <p className="font-medium">{asset.criticality}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Operating System</p>
            <p className="font-medium">{asset.operating_system || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">CPU</p>
            <p className="font-medium">{asset.cpu || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">RAM / Storage</p>
            <p className="font-medium">{asset.ram || '-'} / {asset.storage || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Screen Size</p>
            <p className="font-medium">{asset.screen_size || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Supplier</p>
            <p className="font-medium">{asset.supplier || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Purchase Price</p>
            <p className="font-medium">{asset.purchase_price !== null ? `${asset.purchase_price}` : '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Purchase Date</p>
            <p className="font-medium">{asset.purchase_date || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Warranty Expiry</p>
            <p className="font-medium">{asset.warranty_expiry_date || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Department</p>
            <p className="font-medium">{asset.department || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Employé</p>
            <p className="font-medium">{asset.assigned_to || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Fonction</p>
            <p className="font-medium">{asset.user_role || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Asset lié</p>
            <p className="font-medium">{asset.linked_asset || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Accessories</p>
            <p className="font-medium">{asset.accessories || '-'}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Notes</p>
            <p className="font-medium">{asset.notes || '-'}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Current Assignment</CardTitle>
        </CardHeader>
        <CardContent>
          {currentAssignment || asset.assigned_to ? (
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground">Assigned To</p>
                <p className="font-medium">
                  {currentAssignment?.employee?.full_name || assetAssignedEmployee?.full_name || asset.assigned_to || 'Unknown employee'}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Fonction</p>
                <p className="font-medium">{currentAssignment?.employee?.position || assetAssignedEmployee?.position || asset.user_role || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Since</p>
                <p className="font-medium">{currentAssignment?.assigned_date || '-'}</p>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">This machine is currently not assigned.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Assignment History</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employé</TableHead>
                <TableHead>Fonction</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center">No assignments found</TableCell>
                </TableRow>
              ) : (
                assignments.map((assignment) => (
                  <TableRow key={assignment.id}>
                    <TableCell>{assignment.employee?.full_name || asset.assigned_to || 'Unknown employee'}</TableCell>
                    <TableCell>{assignment.employee?.position || asset.user_role || '-'}</TableCell>
                    <TableCell>{formatAssignmentPeriod(assignment.assigned_date, assignment.returned_date)}</TableCell>
                    <TableCell>
                      <Badge className={assignmentStatusColors[assignment.status]}>{assignment.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Maintenance History</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Technician</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {maintenance.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center">No maintenance records found</TableCell>
                </TableRow>
              ) : (
                maintenance.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell>{record.maintenance_date}</TableCell>
                    <TableCell>{record.maintenance_type}</TableCell>
                    <TableCell>{record.technician}</TableCell>
                    <TableCell>
                      <Badge className={maintenanceStatusColors[record.status]}>{record.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}