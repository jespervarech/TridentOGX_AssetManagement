/*
  # IT Asset Management System - Database Schema

  ## Overview
  Complete database schema for IT Asset Management SaaS application including users, employees, assets, assignments, and maintenance tracking.

  ## New Tables

  ### 1. `app_users`
  Application users who can access the system
  - `id` (uuid, primary key, references auth.users)
  - `name` (text)
  - `email` (text, unique)
  - `role` (text) - Admin, IT Technician, Manager, Viewer
  - `avatar_url` (text, nullable)
  - `is_active` (boolean, default true)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 2. `employees`
  Company employees who can receive assets
  - `id` (uuid, primary key)
  - `employee_id` (text, unique)
  - `full_name` (text)
  - `department` (text)
  - `position` (text)
  - `email` (text)
  - `phone` (text, nullable)
  - `location` (text)
  - `status` (text) - Active, Inactive
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 3. `assets`
  IT assets (computers, laptops, phones, printers, etc.)
  - `id` (uuid, primary key)
  - `asset_id` (text, unique)
  - `internal_code` (text, nullable)
  - `asset_type` (text) - Laptop, Desktop, Phone, Tablet, Printer, Monitor, etc.
  - `brand` (text)
  - `model` (text)
  - `serial_number` (text, unique)
  - `operating_system` (text, nullable)
  - `ram` (text, nullable)
  - `storage` (text, nullable)
  - `purchase_date` (date, nullable)
  - `warranty_expiry_date` (date, nullable)
  - `location` (text)
  - `status` (text) - Available, Assigned, Maintenance, Retired
  - `criticality` (text) - Low, Medium, High, Critical
  - `notes` (text, nullable)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 4. `asset_assignments`
  Track assignment history of assets to employees
  - `id` (uuid, primary key)
  - `asset_id` (uuid, references assets)
  - `employee_id` (uuid, references employees)
  - `assigned_date` (date)
  - `returned_date` (date, nullable)
  - `status` (text) - Assigned, Returned
  - `notes` (text, nullable)
  - `assigned_by` (uuid, references app_users, nullable)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### 5. `maintenance_records`
  Track maintenance operations for assets
  - `id` (uuid, primary key)
  - `asset_id` (uuid, references assets)
  - `maintenance_type` (text) - Repair, Cleaning, Upgrade, Replacement, Inspection
  - `description` (text)
  - `technician` (text)
  - `maintenance_date` (date)
  - `cost` (numeric, nullable)
  - `next_maintenance_date` (date, nullable)
  - `status` (text) - Scheduled, In Progress, Completed, Cancelled
  - `notes` (text, nullable)
  - `created_by` (uuid, references app_users, nullable)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Policies for authenticated users based on roles
  - Admin has full access
  - IT Technician can manage assets, assignments, and maintenance
  - Manager and Viewer have read-only access
*/

-- Create app_users table
CREATE TABLE IF NOT EXISTS app_users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  role text NOT NULL DEFAULT 'Viewer' CHECK (role IN ('Admin', 'IT Technician', 'Manager', 'Viewer')),
  avatar_url text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create employees table
CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id text UNIQUE NOT NULL,
  full_name text NOT NULL,
  department text NOT NULL,
  position text NOT NULL,
  email text NOT NULL,
  phone text,
  location text NOT NULL,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create assets table
CREATE TABLE IF NOT EXISTS assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id text UNIQUE NOT NULL,
  internal_code text,
  asset_type text NOT NULL,
  brand text NOT NULL,
  model text NOT NULL,
  serial_number text UNIQUE NOT NULL,
  operating_system text,
  ram text,
  storage text,
  purchase_date date,
  warranty_expiry_date date,
  location text NOT NULL,
  status text NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Assigned', 'Maintenance', 'Retired')),
  criticality text NOT NULL DEFAULT 'Medium' CHECK (criticality IN ('Low', 'Medium', 'High', 'Critical')),
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create asset_assignments table
CREATE TABLE IF NOT EXISTS asset_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  assigned_date date NOT NULL DEFAULT CURRENT_DATE,
  returned_date date,
  status text NOT NULL DEFAULT 'Assigned' CHECK (status IN ('Assigned', 'Returned')),
  notes text,
  assigned_by uuid REFERENCES app_users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create maintenance_records table
CREATE TABLE IF NOT EXISTS maintenance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  maintenance_type text NOT NULL CHECK (maintenance_type IN ('Repair', 'Cleaning', 'Upgrade', 'Replacement', 'Inspection')),
  description text NOT NULL,
  technician text NOT NULL,
  maintenance_date date NOT NULL,
  cost numeric(10, 2),
  next_maintenance_date date,
  status text NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled', 'In Progress', 'Completed', 'Cancelled')),
  notes text,
  created_by uuid REFERENCES app_users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_assets_status ON assets(status);
CREATE INDEX IF NOT EXISTS idx_assets_asset_type ON assets(asset_type);
CREATE INDEX IF NOT EXISTS idx_assets_serial_number ON assets(serial_number);
CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);
CREATE INDEX IF NOT EXISTS idx_employees_department ON employees(department);
CREATE INDEX IF NOT EXISTS idx_asset_assignments_asset_id ON asset_assignments(asset_id);
CREATE INDEX IF NOT EXISTS idx_asset_assignments_employee_id ON asset_assignments(employee_id);
CREATE INDEX IF NOT EXISTS idx_asset_assignments_status ON asset_assignments(status);
CREATE INDEX IF NOT EXISTS idx_maintenance_records_asset_id ON maintenance_records(asset_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_records_status ON maintenance_records(status);
CREATE INDEX IF NOT EXISTS idx_maintenance_records_maintenance_date ON maintenance_records(maintenance_date);

-- Enable Row Level Security
ALTER TABLE app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE asset_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE maintenance_records ENABLE ROW LEVEL SECURITY;

-- RLS Policies for app_users
CREATE POLICY "Users can view own profile"
  ON app_users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON app_users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Admins can view all users"
  ON app_users FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND role = 'Admin' AND is_active = true
    )
  );

CREATE POLICY "Admins can insert users"
  ON app_users FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND role = 'Admin' AND is_active = true
    )
  );

CREATE POLICY "Admins can update users"
  ON app_users FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND role = 'Admin' AND is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND role = 'Admin' AND is_active = true
    )
  );

-- RLS Policies for employees
CREATE POLICY "Authenticated users can view employees"
  ON employees FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Admin and IT Technician can insert employees"
  ON employees FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  );

CREATE POLICY "Admin and IT Technician can update employees"
  ON employees FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  );

CREATE POLICY "Admin can delete employees"
  ON employees FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND role = 'Admin' AND is_active = true
    )
  );

-- RLS Policies for assets
CREATE POLICY "Authenticated users can view assets"
  ON assets FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Admin and IT Technician can insert assets"
  ON assets FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  );

CREATE POLICY "Admin and IT Technician can update assets"
  ON assets FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  );

CREATE POLICY "Admin can delete assets"
  ON assets FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND role = 'Admin' AND is_active = true
    )
  );

-- RLS Policies for asset_assignments
CREATE POLICY "Authenticated users can view assignments"
  ON asset_assignments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Admin and IT Technician can insert assignments"
  ON asset_assignments FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  );

CREATE POLICY "Admin and IT Technician can update assignments"
  ON asset_assignments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  );

CREATE POLICY "Admin can delete assignments"
  ON asset_assignments FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND role = 'Admin' AND is_active = true
    )
  );

-- RLS Policies for maintenance_records
CREATE POLICY "Authenticated users can view maintenance records"
  ON maintenance_records FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND is_active = true
    )
  );

CREATE POLICY "Admin and IT Technician can insert maintenance records"
  ON maintenance_records FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  );

CREATE POLICY "Admin and IT Technician can update maintenance records"
  ON maintenance_records FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() 
      AND role IN ('Admin', 'IT Technician') 
      AND is_active = true
    )
  );

CREATE POLICY "Admin can delete maintenance records"
  ON maintenance_records FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM app_users
      WHERE id = auth.uid() AND role = 'Admin' AND is_active = true
    )
  );

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers for updated_at
CREATE TRIGGER update_app_users_updated_at BEFORE UPDATE ON app_users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_employees_updated_at BEFORE UPDATE ON employees
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assets_updated_at BEFORE UPDATE ON assets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_asset_assignments_updated_at BEFORE UPDATE ON asset_assignments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_maintenance_records_updated_at BEFORE UPDATE ON maintenance_records
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
