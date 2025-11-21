const supabase = require('../config/supabase');

class KYCService {
  // Create or get wallet
  async createWallet(walletAddress, network = 'stellar') {
    try {
      // Check if wallet exists
      const { data: existingWallet } = await supabase
        .from('wallets')
        .select('*')
        .eq('wallet_address', walletAddress)
        .single();

      if (existingWallet) {
        return { success: true, data: existingWallet };
      }

      // Create new wallet
      const { data, error } = await supabase
        .from('wallets')
        .insert([{ wallet_address: walletAddress, network }])
        .select()
        .single();

      if (error) throw error;

      return { success: true, data };
    } catch (error) {
      console.error('Error creating wallet:', error);
      return { success: false, error: error.message };
    }
  }

  // Get wallet by address
  async getWallet(walletAddress) {
    try {
      const { data, error } = await supabase
        .from('wallets')
        .select('*')
        .eq('wallet_address', walletAddress)
        .single();

      if (error) throw error;

      return { success: true, data };
    } catch (error) {
      console.error('Error getting wallet:', error);
      return { success: false, error: error.message };
    }
  }

  // Create KYC record
  async createKYCRecord(kycData) {
    try {
      const { 
        walletAddress, 
        documentType, 
        documentFrontUrl, 
        documentBackUrl, 
        facialImageUrl 
      } = kycData;

      // Ensure wallet exists
      const walletResult = await this.createWallet(walletAddress);
      if (!walletResult.success) {
        throw new Error('Failed to create/get wallet');
      }

      const { data, error } = await supabase
        .from('kyc_records')
        .insert([{
          wallet_id: walletResult.data.id,
          wallet_address: walletAddress,
          document_type: documentType,
          document_front_url: documentFrontUrl,
          document_back_url: documentBackUrl,
          facial_image_url: facialImageUrl,
          status: 'pending'
        }])
        .select()
        .single();

      if (error) throw error;

      return { success: true, data };
    } catch (error) {
      console.error('Error creating KYC record:', error);
      return { success: false, error: error.message };
    }
  }

  // Get KYC records for a wallet
  async getKYCRecords(walletAddress) {
    try {
      const { data, error } = await supabase
        .from('kyc_records')
        .select('*')
        .eq('wallet_address', walletAddress)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return { success: true, data };
    } catch (error) {
      console.error('Error getting KYC records:', error);
      return { success: false, error: error.message };
    }
  }

  // Get latest KYC record for a wallet
  async getLatestKYC(walletAddress) {
    try {
      const { data, error } = await supabase
        .from('kyc_records')
        .select('*')
        .eq('wallet_address', walletAddress)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows

      return { success: true, data };
    } catch (error) {
      console.error('Error getting latest KYC:', error);
      return { success: false, error: error.message };
    }
  }

  // Update KYC status
  async updateKYCStatus(kycId, status) {
    try {
      const updateData = { status };
      if (status === 'verified') {
        updateData.verified_at = new Date().toISOString();
      }

      const { data, error } = await supabase
        .from('kyc_records')
        .update(updateData)
        .eq('id', kycId)
        .select()
        .single();

      if (error) throw error;

      return { success: true, data };
    } catch (error) {
      console.error('Error updating KYC status:', error);
      return { success: false, error: error.message };
    }
  }

  // Upload image to Supabase Storage
  async uploadImage(file, bucket = 'kyc-documents') {
    try {
      const fileName = `${Date.now()}-${file.originalname}`;
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(fileName, file.buffer, {
          contentType: file.mimetype,
          upsert: false
        });

      if (error) throw error;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from(bucket)
        .getPublicUrl(fileName);

      return { success: true, url: publicUrl, path: data.path };
    } catch (error) {
      console.error('Error uploading image:', error);
      return { success: false, error: error.message };
    }
  }

  // Create or update KYC checks record
  async saveKYCChecks(walletAddress, checks = {}) {
    try {
      const {
        ofacListIn = false,
        blacklistUsdcIn = false,
        kycProcess = false,
        kycIdGov = false
      } = checks;

      // Check if record exists
      const { data: existing } = await supabase
        .from('kyc_checks')
        .select('*')
        .eq('wallet_address', walletAddress)
        .single();

      let result;
      if (existing) {
        // Update existing record
        const { data, error } = await supabase
          .from('kyc_checks')
          .update({
            ofac_list_in: ofacListIn,
            blacklist_usdc_in: blacklistUsdcIn,
            kyc_process: kycProcess,
            kyc_id_gov: kycIdGov
          })
          .eq('wallet_address', walletAddress)
          .select()
          .single();

        if (error) throw error;
        result = data;
      } else {
        // Create new record
        const { data, error } = await supabase
          .from('kyc_checks')
          .insert([{
            wallet_address: walletAddress,
            ofac_list_in: ofacListIn,
            blacklist_usdc_in: blacklistUsdcIn,
            kyc_process: kycProcess,
            kyc_id_gov: kycIdGov
          }])
          .select()
          .single();

        if (error) throw error;
        result = data;
      }

      return { success: true, data: result };
    } catch (error) {
      console.error('Error saving KYC checks:', error);
      return { success: false, error: error.message };
    }
  }

  // Get KYC checks for a wallet
  async getKYCChecks(walletAddress) {
    try {
      const { data, error } = await supabase
        .from('kyc_checks')
        .select('*')
        .eq('wallet_address', walletAddress)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows

      return { success: true, data: data || null };
    } catch (error) {
      console.error('Error getting KYC checks:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = new KYCService();
