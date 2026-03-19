import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Database = {
  public: {
    Tables: {
      app_users: {
        Row: {
          id: string;
          name: string;
          email: string;
          role: 'Admin' | 'IT Technician' | 'Manager' | 'Viewer';
          avatar_url: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['app_users']['Row'], 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['app_users']['Insert']>;
      };
      employees: {
        Row: {
          id: string;
          employee_id: string;
          full_name: string;
          department: string;
          position: string;
          email: string;
          phone: string | null;
          location: string;
          status: 'Active' | 'Inactive';
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['employees']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['employees']['Insert']>;
      };
      assets: {
        Row: {
          id: string;
          asset_id: string;
          internal_code: string | null;
          asset_type: string;
          brand: string;
          model: string;
          serial_number: string;
          operating_system: string | null;
          ram: string | null;
          storage: string | null;
          cpu: string | null;
          supplier: string | null;
          purchase_price: number | null;
          department: string | null;
          assigned_to: string | null;
          user_role: string | null;
          accessories: string | null;
          screen_size: string | null;
          linked_asset: string | null;
          purchase_date: string | null;
          warranty_expiry_date: string | null;
          location: string;
          status: 'Available' | 'Assigned' | 'Maintenance' | 'Retired';
          criticality: 'Low' | 'Medium' | 'High' | 'Critical';
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['assets']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['assets']['Insert']>;
      };
      asset_assignments: {
        Row: {
          id: string;
          asset_id: string;
          employee_id: string | null;
          user_id: string | null;
          assigned_date: string;
          returned_date: string | null;
          status: 'Assigned' | 'Returned';
          notes: string | null;
          assigned_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['asset_assignments']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['asset_assignments']['Insert']>;
      };
      maintenance_records: {
        Row: {
          id: string;
          asset_id: string;
          maintenance_type: 'Repair' | 'Cleaning' | 'Upgrade' | 'Replacement' | 'Inspection';
          description: string;
          technician: string;
          maintenance_date: string;
          cost: number | null;
          next_maintenance_date: string | null;
          status: 'Scheduled' | 'In Progress' | 'Completed' | 'Cancelled';
          notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database['public']['Tables']['maintenance_records']['Row'], 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Database['public']['Tables']['maintenance_records']['Insert']>;
      };
    };
  };
};
