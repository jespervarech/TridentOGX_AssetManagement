import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { downloadAssignmentSheetDocx } from '@/lib/assignmentSheetDocx';

type Asset = Database['public']['Tables']['assets']['Row'];
type Assignment = Database['public']['Tables']['asset_assignments']['Row'];
type Maintenance = Database['public']['Tables']['maintenance_records']['Row'];
type Employee = Database['public']['Tables']['employees']['Row'];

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

export default function AssignmentSheet() {
  const [serialQuery, setSerialQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatingDoc, setGeneratingDoc] = useState(false);
  const [searched, setSearched] = useState(false);
  const [asset, setAsset] = useState<Asset | null>(null);
  const [assignments, setAssignments] = useState<(Assignment & { employee?: Employee })[]>([]);
  const [maintenance, setMaintenance] = useState<Maintenance[]>([]);

  const currentAssignment = assignments.find(
    (assignment) => assignment.status === 'Assigned' && !assignment.returned_date
  );

  const formatAssignmentPeriod = (assignedDate: string, returnedDate: string | null) => {
    return returnedDate ? `${assignedDate} → ${returnedDate}` : `${assignedDate} → Present`;
  };

  const generateAssignmentSheetDocx = async () => {
    if (!asset) {
      return;
    }

    setGeneratingDoc(true);
    try {
      await downloadAssignmentSheetDocx({
        asset,
        currentAssignment,
        assignments,
        maintenance,
      });
    } catch (error) {
      console.error('Error generating Word file:', error);
    } finally {
      setGeneratingDoc(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = serialQuery.trim();

    if (!query) {
      return;
    }

    setLoading(true);
    setSearched(true);

    try {
      const { data: foundAsset, error: assetError } = await supabase
        .from('assets')
        .select('*')
        .ilike('serial_number', query)
        .maybeSingle();

      if (assetError) {
        throw assetError;
      }

      if (!foundAsset) {
        const { data: partialAsset, error: partialError } = await supabase
          .from('assets')
          .select('*')
          .ilike('serial_number', `%${query}%`)
          .limit(1)
          .maybeSingle();

        if (partialError) {
          throw partialError;
        }

        if (!partialAsset) {
          setAsset(null);
          setAssignments([]);
          setMaintenance([]);
          return;
        }

        await loadSheetData(partialAsset);
        return;
      }

      await loadSheetData(foundAsset);
    } catch (error) {
      console.error('Error fetching assignment sheet:', error);
      setAsset(null);
      setAssignments([]);
      setMaintenance([]);
    } finally {
      setLoading(false);
    }
  };

  const loadSheetData = async (selectedAsset: Asset) => {
    const [assignmentResult, maintenanceResult, employeesResult] = await Promise.all([
      supabase
        .from('asset_assignments')
        .select('*')
        .eq('asset_id', selectedAsset.id)
        .order('assigned_date', { ascending: false }),
      supabase
        .from('maintenance_records')
        .select('*')
        .eq('asset_id', selectedAsset.id)
        .order('maintenance_date', { ascending: false }),
      supabase.from('employees').select('*'),
    ]);

    if (assignmentResult.error) throw assignmentResult.error;
    if (maintenanceResult.error) throw maintenanceResult.error;
    if (employeesResult.error) throw employeesResult.error;

    const employeeRows = employeesResult.data || [];
    const assignmentRows = assignmentResult.data || [];

    setAsset(selectedAsset);
    setAssignments(
      assignmentRows.map((assignment) => ({
        ...assignment,
        employee: employeeRows.find((employee) => employee.id === assignment.employee_id),
      }))
    );
    setMaintenance(maintenanceResult.data || []);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Fiche Assignement Machine</h1>
        <p className="text-muted-foreground">Rechercher une machine par serial number</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Search by Serial Number</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={serialQuery}
                onChange={(e) => setSerialQuery(e.target.value)}
                className="pl-10"
                placeholder="Enter serial number..."
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? 'Searching...' : 'Search'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={generateAssignmentSheetDocx}
              disabled={!asset || generatingDoc}
            >
              {generatingDoc ? 'Generating...' : 'Générer la fiche'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {searched && !asset && !loading && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No machine found with this serial number.
          </CardContent>
        </Card>
      )}

      {asset && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Machine Information</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <div>
                <p className="text-sm text-muted-foreground">Asset ID</p>
                <p className="font-medium">{asset.asset_id}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Serial Number</p>
                <p className="font-medium">{asset.serial_number}</p>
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
                <p className="text-sm text-muted-foreground">Employé</p>
                <p className="font-medium">{asset.assigned_to || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Fonction</p>
                <p className="font-medium">{asset.user_role || '-'}</p>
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
                    <p className="font-medium">{currentAssignment?.employee?.full_name || asset.assigned_to || 'Unknown employee'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Fonction</p>
                    <p className="font-medium">{currentAssignment?.employee?.position || asset.user_role || '-'}</p>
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
        </>
      )}
    </div>
  );
}