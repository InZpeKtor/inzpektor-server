-- Schema for InZpektor KYC System
-- Run this in your Supabase SQL Editor

-- Users/Wallets Table
CREATE TABLE IF NOT EXISTS wallets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address VARCHAR(255) UNIQUE NOT NULL,
  network VARCHAR(50) DEFAULT 'stellar',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- KYC Records Table
CREATE TABLE IF NOT EXISTS kyc_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_id UUID REFERENCES wallets(id) ON DELETE CASCADE,
  wallet_address VARCHAR(255) NOT NULL,
  
  -- Document Information
  document_type VARCHAR(50) NOT NULL, -- 'id' or 'passport'
  document_front_url TEXT,
  document_back_url TEXT,
  facial_image_url TEXT,
  
  -- Verification Status
  status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'verified', 'rejected'
  verified_at TIMESTAMP WITH TIME ZONE,
  
  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  CONSTRAINT fk_wallet FOREIGN KEY (wallet_address) REFERENCES wallets(wallet_address)
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_wallets_address ON wallets(wallet_address);
CREATE INDEX IF NOT EXISTS idx_kyc_wallet_id ON kyc_records(wallet_id);
CREATE INDEX IF NOT EXISTS idx_kyc_wallet_address ON kyc_records(wallet_address);
CREATE INDEX IF NOT EXISTS idx_kyc_status ON kyc_records(status);

-- Enable Row Level Security (RLS)
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_records ENABLE ROW LEVEL SECURITY;

-- Policies for wallets table
CREATE POLICY "Enable read access for all users" ON wallets
  FOR SELECT USING (true);

CREATE POLICY "Enable insert for all users" ON wallets
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Enable update for all users" ON wallets
  FOR UPDATE USING (true);

-- Policies for kyc_records table
CREATE POLICY "Enable read access for all users" ON kyc_records
  FOR SELECT USING (true);

CREATE POLICY "Enable insert for all users" ON kyc_records
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Enable update for all users" ON kyc_records
  FOR UPDATE USING (true);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers to auto-update updated_at
CREATE TRIGGER update_wallets_updated_at
  BEFORE UPDATE ON wallets
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_kyc_records_updated_at
  BEFORE UPDATE ON kyc_records
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
