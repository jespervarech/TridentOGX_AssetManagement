import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Laptop, CircleCheck as CheckCircle, Circle as XCircle, Wrench, CircleAlert as AlertCircle, TrendingUp } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

interface Stats {
  totalAssets: number;
  assignedAssets: number;
  availableAssets: number;
  maintenanceAssets: number;
  upcomingMaintenance: number;
  recentAssignments: number;
}

interface AssetsByType {
  name: string;
  value: number;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function Dashboard() {
  const [stats, setStats] = useState<Stats>({
    totalAssets: 0,
    assignedAssets: 0,
    availableAssets: 0,
    maintenanceAssets: 0,
    upcomingMaintenance: 0,
    recentAssignments: 0,
  });
  const [assetsByType, setAssetsByType] = useState<AssetsByType[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  async function fetchDashboardData() {
    try {
      const { data: assets } = await supabase.from('assets').select('*');

      const { data: maintenance } = await supabase
        .from('maintenance_records')
        .select('*')
        .gte('next_maintenance_date', new Date().toISOString().split('T')[0])
        .lte('next_maintenance_date', new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data: recentAssignments } = await supabase
        .from('asset_assignments')
        .select('*')
        .gte('created_at', thirtyDaysAgo);

      if (assets) {
        const totalAssets = assets.length;
        const assignedAssets = assets.filter((a) => a.status === 'Assigned').length;
        const availableAssets = assets.filter((a) => a.status === 'Available').length;
        const maintenanceAssets = assets.filter((a) => a.status === 'Maintenance').length;

        setStats({
          totalAssets,
          assignedAssets,
          availableAssets,
          maintenanceAssets,
          upcomingMaintenance: maintenance?.length || 0,
          recentAssignments: recentAssignments?.length || 0,
        });

        const typeCount: { [key: string]: number } = {};
        assets.forEach((asset) => {
          typeCount[asset.asset_type] = (typeCount[asset.asset_type] || 0) + 1;
        });

        setAssetsByType(
          Object.entries(typeCount).map(([name, value]) => ({ name, value }))
        );
      }
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }

  const statCards = [
    {
      title: 'Total Assets',
      value: stats.totalAssets,
      icon: Laptop,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
    },
    {
      title: 'Assigned Assets',
      value: stats.assignedAssets,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    {
      title: 'Available Assets',
      value: stats.availableAssets,
      icon: XCircle,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-100',
    },
    {
      title: 'In Maintenance',
      value: stats.maintenanceAssets,
      icon: Wrench,
      color: 'text-red-600',
      bgColor: 'bg-red-100',
    },
    {
      title: 'Upcoming Maintenance',
      value: stats.upcomingMaintenance,
      icon: AlertCircle,
      color: 'text-orange-600',
      bgColor: 'bg-orange-100',
    },
    {
      title: 'Recent Assignments',
      value: stats.recentAssignments,
      icon: TrendingUp,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
    },
  ];

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-lg text-muted-foreground">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Overview of your IT asset management system</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {statCards.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`rounded-lg p-2 ${stat.bgColor}`}>
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Assets by Type</CardTitle>
          </CardHeader>
          <CardContent>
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
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Asset Status Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={[
                  { name: 'Available', value: stats.availableAssets },
                  { name: 'Assigned', value: stats.assignedAssets },
                  { name: 'Maintenance', value: stats.maintenanceAssets },
                ]}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
