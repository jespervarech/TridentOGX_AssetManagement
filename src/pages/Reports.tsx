import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase, Database } from '@/lib/supabase';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';

type Asset = Database['public']['Tables']['assets']['Row'];
type Assignment = Database['public']['Tables']['asset_assignments']['Row'];
type Employee = Database['public']['Tables']['employees']['Row'];

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function Reports() {
  const [assetsByDepartment, setAssetsByDepartment] = useState([]);
  const [assetsByType, setAssetsByType] = useState([]);
  const [assetStatusTrend, setAssetStatusTrend] = useState([]);
  const [assetsInMaintenance, setAssetsInMaintenance] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReportData();
  }, []);

  async function fetchReportData() {
    try {
      const [assetsData, assignmentsData, employeesData, maintenanceData] = await Promise.all([
        supabase.from('assets').select('*'),
        supabase.from('asset_assignments').select('*').eq('status', 'Assigned'),
        supabase.from('employees').select('*'),
        supabase.from('maintenance_records').select('*').eq('status', 'In Progress'),
      ]);

      const assets = assetsData.data || [];
      const assignments = assignmentsData.data || [];
      const employees = employeesData.data || [];
      const maintenance = maintenanceData.data || [];

      // Assets by department
      const deptMap: { [key: string]: number } = {};
      assignments.forEach((ass) => {
        const emp = employees.find((e) => e.id === ass.employee_id);
        if (emp) {
          deptMap[emp.department] = (deptMap[emp.department] || 0) + 1;
        }
      });
      setAssetsByDepartment(Object.entries(deptMap).map(([dept, count]) => ({
        name: dept,
        value: count,
      })));

      // Assets by type
      const typeMap: { [key: string]: number } = {};
      assets.forEach((asset) => {
        typeMap[asset.asset_type] = (typeMap[asset.asset_type] || 0) + 1;
      });
      setAssetsByType(Object.entries(typeMap).map(([type, count]) => ({
        name: type,
        value: count,
      })));

      // Asset status trend (mock data based on current status)
      const statusMap: { [key: string]: number } = {};
      assets.forEach((asset) => {
        statusMap[asset.status] = (statusMap[asset.status] || 0) + 1;
      });
      setAssetStatusTrend(Object.entries(statusMap).map(([status, count]) => ({
        name: status,
        value: count,
      })));

      // Assets in maintenance
      const maintenanceAssetIds = new Set(maintenance.map((m) => m.asset_id));
      const inMaintenance = assets.filter((a) => maintenanceAssetIds.has(a.id));
      setAssetsInMaintenance(inMaintenance);
    } catch (error) {
      console.error('Error fetching report data:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <div className="flex h-full items-center justify-center">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reports</h1>
        <p className="text-muted-foreground">Analytics and insights for your IT assets</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Assets by Department</CardTitle>
          </CardHeader>
          <CardContent>
            {assetsByDepartment.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={assetsByDepartment}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">
                No data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assets by Type</CardTitle>
          </CardHeader>
          <CardContent>
            {assetsByType.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={assetsByType}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {assetsByType.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">
                No data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Asset Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {assetStatusTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={assetStatusTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-[300px] items-center justify-center text-muted-foreground">
                No data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assets Currently in Maintenance</CardTitle>
          </CardHeader>
          <CardContent>
            {assetsInMaintenance.length > 0 ? (
              <div className="space-y-3">
                {assetsInMaintenance.slice(0, 5).map((asset) => (
                  <div key={asset.id} className="flex items-center justify-between border-b pb-2">
                    <div>
                      <p className="font-medium">{asset.asset_id}</p>
                      <p className="text-sm text-muted-foreground">{asset.serial_number}</p>
                    </div>
                    <p className="text-sm font-medium">{asset.asset_type}</p>
                  </div>
                ))}
                {assetsInMaintenance.length > 5 && (
                  <p className="text-sm text-muted-foreground">
                    +{assetsInMaintenance.length - 5} more assets
                  </p>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground">No assets in maintenance</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
