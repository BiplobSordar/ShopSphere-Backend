import express from 'express';
import { auth } from '../middleware/auth.js';
import upload from '../middleware/upload.js';
import {
  getProfile,
  updateProfile,
  uploadProfileImage,
  deleteProfileImage,
  changePassword,
  verifyEmail,
  getProfileCompleteness,
    addAddress,
  getAddresses,
  getAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
  getDefaultAddresses
} from '../controllers/user.controller.js';

const router = express.Router();

// Apply auth middleware to all routes
router.use(auth);

// @route   GET /api/profile/me
// @desc    Get current user profile
// @access  Private
router.get('/profile/me', getProfile);

// @route   PUT /api/profile
// @desc    Update user profile
// @access  Private
router.put('/profile/', updateProfile);

// @route   POST /api/profile/image
// @desc    Upload profile image
// @access  Private
router.post('/profile/image', upload.single('image'), uploadProfileImage);

// @route   DELETE /api/profile/image
// @desc    Delete profile image
// @access  Private
router.delete('/profile/image', deleteProfileImage);

// @route   PUT /api/profile/password
// @desc    Change password
// @access  Private
router.put('/profile/password', changePassword);

// @route   PUT /api/profile/verify-email
// @desc    Verify email
// @access  Private
router.put('/profile/verify-email', verifyEmail);

// @route   GET /api/profile/completeness
// @desc    Get profile completeness status
// @access  Private
router.get('/profile/completeness', getProfileCompleteness);



router.post('/profile/addresses/', addAddress);

// @route   GET /api/profile/addresses
// @desc    Get all addresses
// @access  Private
router.get('/profile/addresses/', getAddresses);

// @route   GET /api/profile/addresses/default
// @desc    Get default addresses
// @access  Private
router.get('/profile/addresses/default', getDefaultAddresses);

// @route   GET /api/profile/addresses/:id
// @desc    Get single address
// @access  Private
router.get('/profile/addresses/:id', getAddress);

// @route   PUT /api/profile/addresses/:id
// @desc    Update address
// @access  Private
router.put('/profile/addresses/:id', updateAddress);

// @route   DELETE /api/profile/addresses/:id
// @desc    Delete address
// @access  Private
router.delete('/profile/addresses/:id', deleteAddress);

// @route   PATCH /api/profile/addresses/:id/default
// @desc    Set address as default
// @access  Private
router.patch('/profile/addresses/:id/default', setDefaultAddress);

export default router;