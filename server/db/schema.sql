-- Field Inspection Management System Database Schema

-- Enable UUID extension if we want to use UUIDs later, but we stick to serial keys as requested.
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    mobile VARCHAR(15) UNIQUE,
    email VARCHAR(255) UNIQUE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'client', 'engineer', 'main_engineer')),
    engineer_id VARCHAR(50) UNIQUE, -- ID assigned to engineers by admin
    password_hash VARCHAR(255), -- NULL for clients (they use OTP)
    supervisor_id INT REFERENCES users(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS templates (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    slides JSONB NOT NULL, -- Defines the field questions, labels, types per slide step
    created_by INT REFERENCES users(id) ON DELETE SET NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inspections (
    id SERIAL PRIMARY KEY,
    template_id INT REFERENCES templates(id) ON DELETE SET NULL,
    engineer_id INT REFERENCES users(id) ON DELETE SET NULL,
    client_id INT REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted')),
    form_data JSONB NOT NULL DEFAULT '{}', -- Stores responses from each slide step
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    submitted_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS images (
    id SERIAL PRIMARY KEY,
    inspection_id INT REFERENCES inspections(id) ON DELETE CASCADE,
    slide_index INT NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('before', 'after', 'regular')),
    file_path VARCHAR(255) NOT NULL,
    gps_lat DECIMAL(9, 6),
    gps_lng DECIMAL(9, 6),
    address TEXT,
    captured_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS otp_logs (
    id SERIAL PRIMARY KEY,
    mobile VARCHAR(15) NOT NULL,
    otp VARCHAR(6) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used BOOLEAN DEFAULT FALSE
);

-- CREATE INDEXES for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_engineer_id ON users(engineer_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_mobile ON users(mobile);

CREATE INDEX IF NOT EXISTS idx_templates_is_active ON templates(is_active);

CREATE INDEX IF NOT EXISTS idx_inspections_engineer ON inspections(engineer_id);
CREATE INDEX IF NOT EXISTS idx_inspections_client ON inspections(client_id);
CREATE INDEX IF NOT EXISTS idx_inspections_status ON inspections(status);

CREATE INDEX IF NOT EXISTS idx_images_inspection ON images(inspection_id);
CREATE INDEX IF NOT EXISTS idx_images_type ON images(type);

CREATE INDEX IF NOT EXISTS idx_otp_logs_mobile ON otp_logs(mobile);
CREATE INDEX IF NOT EXISTS idx_otp_logs_expires_at ON otp_logs(expires_at);

CREATE TABLE IF NOT EXISTS slide_comments (
    id SERIAL PRIMARY KEY,
    inspection_id INT REFERENCES inspections(id) ON DELETE CASCADE,
    slide_index INT NOT NULL,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    comment TEXT NOT NULL,
    parent_id INT REFERENCES slide_comments(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_slide_comments_inspection ON slide_comments(inspection_id);
