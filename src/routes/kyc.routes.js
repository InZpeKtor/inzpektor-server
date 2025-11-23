const express = require('express')
const { body, param, validationResult } = require('express-validator')
const { supabase } = require('../services/supabaseClient.js')

const router = express.Router()

// Regex simple para Stellar public key (G + 55 chars base32-ish)
const STELLAR_WALLET_REGEX = /^G[A-Z0-9]{55}$/


// --------------------
// POST /kyc
// Crea KYC para wallet
// --------------------
router.post(
  '/',
  body('wallet_address')
    .notEmpty().withMessage('wallet_address es requerido')
    .matches(STELLAR_WALLET_REGEX).withMessage('wallet_address no es válida para Stellar'),
  async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() })
    }

    const { wallet_address } = req.body

    try {
      // insert inicial. Los bool quedan en false por default.
      const { data, error } = await supabase
        .from('kyc_checks')
        .insert({ wallet_address })
        .select()
        .single()

      if (error) {
        // Caso duplicado por UNIQUE constraint
        if (error.code === '23505') {
          return res.status(409).json({
            error: 'Ya existe un KYC para esta wallet',
            wallet_address
          })
        }

        return res.status(400).json({ error: error.message })
      }

      return res.status(201).json({
        message: 'KYC creado',
        kyc: data
      })

    } catch (err) {
      console.error('[KYC POST] Error inesperado:', err)
      return res.status(500).json({ error: 'Error interno' })
    }
  }
)


// --------------------
// GET /kyc/:wallet
// Trae KYC por wallet
// --------------------
router.get(
  '/:wallet',
  param('wallet')
    .matches(STELLAR_WALLET_REGEX).withMessage('wallet no es válida para Stellar'),
  async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() })
    }

    const wallet = req.params.wallet

    try {
      const { data, error } = await supabase
        .from('kyc_checks')
        .select('*')
        .eq('wallet_address', wallet)
        .single()

      if (error) {
        // No encontrado
        if (error.code === 'PGRST116') {
          return res.status(404).json({
            error: 'No existe KYC para esta wallet',
            wallet_address: wallet
          })
        }

        return res.status(400).json({ error: error.message })
      }

      return res.json({ kyc: data })

    } catch (err) {
      console.error('[KYC GET] Error inesperado:', err)
      return res.status(500).json({ error: 'Error interno' })
    }
  }
)


// --------------------
// PATCH /kyc/:wallet/complete
// Marca el KYC como completado con todos los checks en true
// Y crea el registro en user_verifications con 100 puntos
// --------------------
router.patch(
  '/:wallet/complete',
  param('wallet')
    .matches(STELLAR_WALLET_REGEX).withMessage('wallet no es válida para Stellar'),
  async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() })
    }

    const wallet = req.params.wallet

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('🔄 [KYC COMPLETE] Iniciando proceso de completar KYC')
    console.log('📍 Wallet:', wallet)
    console.log('⏰ Timestamp:', new Date().toISOString())

    try {
      // Verificar si existe
      console.log('🔍 Verificando si existe registro previo...')
      const { data: existing } = await supabase
        .from('kyc_checks')
        .select('*')
        .eq('wallet_address', wallet)
        .single()

      let result

      if (existing) {
        console.log('✏️  Registro existente encontrado, actualizando...')
        console.log('📊 Estado anterior:', {
          ofac_list_in: existing.ofac_list_in,
          blacklist_usdc_in: existing.blacklist_usdc_in,
          kyc_process: existing.kyc_process,
          kyc_id_gov: existing.kyc_id_gov
        })

        // Actualizar registro existente
        const { data, error } = await supabase
          .from('kyc_checks')
          .update({
            ofac_list_in: true,
            blacklist_usdc_in: true,
            kyc_process: true,
            kyc_id_gov: true
          })
          .eq('wallet_address', wallet)
          .select()
          .single()

        if (error) {
          console.error('❌ Error al actualizar:', error.message)
          return res.status(400).json({ error: error.message })
        }

        result = data
        console.log('✅ Registro actualizado exitosamente')
      } else {
        console.log('➕ No existe registro, creando uno nuevo...')
        
        // Crear nuevo registro con todos los checks en true
        const { data, error } = await supabase
          .from('kyc_checks')
          .insert({
            wallet_address: wallet,
            ofac_list_in: true,
            blacklist_usdc_in: true,
            kyc_process: true,
            kyc_id_gov: true
          })
          .select()
          .single()

        if (error) {
          console.error('❌ Error al crear:', error.message)
          return res.status(400).json({ error: error.message })
        }

        result = data
        console.log('✅ Registro creado exitosamente')
      }

      console.log('📊 Estado final:', {
        id: result.id,
        wallet_address: result.wallet_address,
        ofac_list_in: result.ofac_list_in,
        blacklist_usdc_in: result.blacklist_usdc_in,
        kyc_process: result.kyc_process,
        kyc_id_gov: result.kyc_id_gov,
        created_at: result.created_at
      })

      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      // Crear registro en user_verifications con 100 puntos
      // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
      console.log('🎯 Creando registro en user_verifications...')
      
      const { data: userVerification, error: verificationError } = await supabase
        .from('user_verifications')
        .upsert({
          wallet_address: wallet,
          email: null,
          total_points: 100,
          kyc_verified: true,
          email_verified: false,
          facebook_verified: false,
          government_id_verified: false,
          biometrics_verified: false,
          phone_verified: false,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'wallet_address',
          ignoreDuplicates: false
        })
        .select()
        .single()

      if (verificationError) {
        console.warn('⚠️  Error al crear user_verification:', verificationError.message)
        // No falla el proceso, solo advertencia
      } else {
        console.log('✅ user_verifications creado/actualizado:', {
          wallet_address: userVerification.wallet_address,
          kyc_verified: userVerification.kyc_verified,
          total_points: userVerification.total_points,
          email_verified: userVerification.email_verified,
          facebook_verified: userVerification.facebook_verified,
          government_id_verified: userVerification.government_id_verified,
          biometrics_verified: userVerification.biometrics_verified,
          phone_verified: userVerification.phone_verified
        })
      }

      console.log('✅ [KYC COMPLETE] Proceso completado con éxito')
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

      return res.json({
        message: 'KYC completado exitosamente',
        kyc: result,
        user_verification: userVerification || null
      })

    } catch (err) {
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
      console.error('❌ [KYC COMPLETE] Error inesperado')
      console.error('📍 Wallet:', wallet)
      console.error('💥 Error:', err)
      console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
      return res.status(500).json({ error: 'Error interno' })
    }
  }
)

module.exports = router