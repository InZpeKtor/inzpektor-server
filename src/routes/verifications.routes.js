const express = require('express');
const { param, body, validationResult } = require('express-validator');
const { supabase } = require('../services/supabaseClient.js');

const router = express.Router();

// Regex simple para Stellar public key (G + 55 chars base32-ish)
const STELLAR_WALLET_REGEX = /^G[A-Z0-9]{55}$/;

// Puntos por tipo de verificación
const POINTS_CONFIG = {
  kyc: 100,
  email: 30,
  facebook: 30,
  government_id: 30,
  biometrics: 30,
  phone: 30,
};

// --------------------
// GET /verifications/:wallet
// Obtiene la verificación y puntos de un usuario por wallet
// --------------------
router.get(
  '/:wallet',
  param('wallet')
    .matches(STELLAR_WALLET_REGEX).withMessage('wallet no es válida para Stellar'),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const wallet = req.params.wallet;

    try {
      const { data, error } = await supabase
        .from('user_verifications')
        .select('*')
        .eq('wallet_address', wallet)
        .single();

      if (error) {
        // No encontrado
        if (error.code === 'PGRST116') {
          return res.status(404).json({
            error: 'No existe verificación para esta wallet',
            wallet_address: wallet
          });
        }

        return res.status(400).json({ error: error.message });
      }

      return res.json({ 
        verification: data,
        total_points: data.total_points || 0,
        email_verified: data.email_verified || false,
        kyc_verified: data.kyc_verified || false
      });

    } catch (err) {
      console.error('[VERIFICATIONS GET] Error inesperado:', err);
      return res.status(500).json({ error: 'Error interno' });
    }
  }
);

// --------------------
// PATCH /verifications/:wallet/email
// Actualiza el email verificado y suma puntos
// --------------------
router.patch(
  '/:wallet/email',
  param('wallet')
    .matches(STELLAR_WALLET_REGEX).withMessage('wallet no es válida para Stellar'),
  body('email')
    .isEmail().withMessage('email no es válido'),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const wallet = req.params.wallet;
    const { email } = req.body;

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📧 [EMAIL VERIFICATION] Actualizando verificación de email');
    console.log('📍 Wallet:', wallet);
    console.log('📧 Email:', email);
    console.log('⏰ Timestamp:', new Date().toISOString());

    try {
      // Obtener registro actual
      const { data: current, error: fetchError } = await supabase
        .from('user_verifications')
        .select('*')
        .eq('wallet_address', wallet)
        .single();

      if (fetchError) {
        console.error('❌ Error al obtener registro:', fetchError.message);
        return res.status(400).json({ error: fetchError.message });
      }

      // Si ya está verificado, no sumar puntos de nuevo
      if (current.email_verified) {
        console.log('⚠️  Email ya verificado anteriormente');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        return res.json({
          message: 'Email ya estaba verificado',
          verification: current,
          total_points: current.total_points,
          email_verified: current.email_verified
        });
      }

      console.log('📊 Estado anterior:', {
        email: current.email,
        email_verified: current.email_verified,
        total_points: current.total_points
      });

      // Actualizar email verificado y sumar puntos
      const newPoints = current.total_points + POINTS_CONFIG.email;

      const { data, error } = await supabase
        .from('user_verifications')
        .update({
          email: email,
          email_verified: true,
          total_points: newPoints,
          updated_at: new Date().toISOString(),
        })
        .eq('wallet_address', wallet)
        .select()
        .single();

      if (error) {
        console.error('❌ Error al actualizar:', error.message);
        return res.status(400).json({ error: error.message });
      }

      console.log('✅ Email verificado exitosamente');
      console.log('📊 Estado actualizado:', {
        email: data.email,
        email_verified: data.email_verified,
        total_points: data.total_points,
        points_added: POINTS_CONFIG.email
      });
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

      return res.json({
        message: 'Email verificado y puntos sumados',
        verification: data,
        total_points: data.total_points,
        email_verified: data.email_verified,
        points_added: POINTS_CONFIG.email
      });

    } catch (err) {
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.error('❌ [EMAIL VERIFICATION] Error inesperado');
      console.error('📍 Wallet:', wallet);
      console.error('💥 Error:', err);
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
      return res.status(500).json({ error: 'Error interno' });
    }
  }
);

module.exports = router;
