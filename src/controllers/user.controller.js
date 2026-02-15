import User from '../models/user.model.js';
import asyncHandler from '../utils/asyncHandler.js';
import ErrorResponse from '../utils/errorResponse.js';
import { uploadToCloudinary } from '../utils/cloudinaryUpload.js';
import cloudinary from '../config/cloudinary.js';


import { validateAddress } from '../utils/validation.js';


export const getProfile = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id)
    .select('-password -emailVerificationToken -passwordResetToken')
    .lean();

  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }


  if (user.addresses) {
    user.addresses = user.addresses.map(addr => ({
      ...addr,
      _id: addr._id.toString()
    }));
  }

 return res.status(200).json({
    success: true,
    data: user
  });
});


export const updateProfile = asyncHandler(async (req, res, next) => {
  const {
    name,
    email,
    phone,
    role,
    storeName,
    storeDescription,
    preferences
  } = req.body;

  
  const updateFields = {};
  
  if (name) updateFields.name = name;
  if (email) {
   
    const existingUser = await User.findOne({ 
      email: email.toLowerCase(), 
      _id: { $ne: req.user.id } 
    });
    
    if (existingUser) {
      return next(new ErrorResponse('Email already exists', 400));
    }
    updateFields.email = email.toLowerCase();
  }
  if (phone) updateFields.phone = phone;
  if (role) updateFields.role = role;
  
  // Only update store fields if role is seller or admin
  if (role === 'seller' || req.user.role === 'seller') {
    if (storeName !== undefined) updateFields.storeName = storeName;
    if (storeDescription !== undefined) updateFields.storeDescription = storeDescription;
  }

  // Update preferences if provided
  if (preferences) {
    updateFields.preferences = {
      ...req.user.preferences,
      ...preferences
    };
  }

  // Find and update user
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: updateFields },
    { 
      new: true,
      runValidators: true,
      select: '-password -emailVerificationToken -passwordResetToken'
    }
  ).lean();

  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  // Format addresses for frontend
  if (user.addresses) {
    user.addresses = user.addresses.map(addr => ({
      ...addr,
      _id: addr._id.toString()
    }));
  }

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: user
  });
});

// @desc    Upload profile image
// @route   POST /api/profile/image
// @access  Private
export const uploadProfileImage = asyncHandler(async (req, res, next) => {
  if (!req.file) {
    return next(new ErrorResponse('Please upload an image file', 400));
  }

  // Check file size (max 5MB)
  if (req.file.size > 5 * 1024 * 1024) {
    return next(new ErrorResponse('File size too large. Maximum size is 5MB', 400));
  }

  // Upload to Cloudinary
  const result = await uploadToCloudinary(req.file.buffer, {
    folder: 'ecommerce/profiles',
    public_id: `user_${req.user.id}_${Date.now()}`,
    transformation: [
      { width: 400, height: 400, crop: 'fill', gravity: 'face' },
      { quality: 'auto:good' },
      { fetch_format: 'auto' }
    ]
  });

  // Update user with new image URL
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { image: result.secure_url },
    { 
      new: true,
      select: '-password -emailVerificationToken -passwordResetToken'
    }
  ).lean();

  if (!user) {
    // Delete uploaded image if user not found
    await cloudinary.uploader.destroy(result.public_id);
    return next(new ErrorResponse('User not found', 404));
  }

  // Format addresses for frontend
  if (user.addresses) {
    user.addresses = user.addresses.map(addr => ({
      ...addr,
      _id: addr._id.toString()
    }));
  }

  res.status(200).json({
    success: true,
    message: 'Profile image uploaded successfully',
    imageUrl: result.secure_url,
    data: user
  });
});

// @desc    Delete profile image
// @route   DELETE /api/profile/image
// @access  Private
export const deleteProfileImage = asyncHandler(async (req, res, next) => {
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { image: null },
    { 
      new: true,
      select: '-password -emailVerificationToken -passwordResetToken'
    }
  ).lean();

  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  // Format addresses for frontend
  if (user.addresses) {
    user.addresses = user.addresses.map(addr => ({
      ...addr,
      _id: addr._id.toString()
    }));
  }

  res.status(200).json({
    success: true,
    message: 'Profile image removed successfully',
    data: user
  });
});

// @desc    Change password
// @route   PUT /api/profile/password
// @access  Private
export const changePassword = asyncHandler(async (req, res, next) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;

  // Validate inputs
  if (!currentPassword || !newPassword || !confirmPassword) {
    return next(new ErrorResponse('All password fields are required', 400));
  }

  if (newPassword !== confirmPassword) {
    return next(new ErrorResponse('New passwords do not match', 400));
  }

  if (newPassword.length < 6) {
    return next(new ErrorResponse('Password must be at least 6 characters long', 400));
  }

  const user = await User.findById(req.user.id);
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  // Check if user has a password (OAuth users might not have one)
  if (!user.password) {
    return next(new ErrorResponse('Password cannot be changed for OAuth accounts', 400));
  }

  // Verify current password
  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    return next(new ErrorResponse('Current password is incorrect', 400));
  }

  // Update password
  user.password = newPassword;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password changed successfully'
  });
});

// @desc    Update email verification status
// @route   PUT /api/profile/verify-email
// @access  Private
export const verifyEmail = asyncHandler(async (req, res, next) => {
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { 
      emailVerified: new Date(),
      $unset: { emailVerificationToken: 1 }
    },
    { 
      new: true,
      select: '-password -emailVerificationToken -passwordResetToken'
    }
  ).lean();

  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  // Format addresses for frontend
  if (user.addresses) {
    user.addresses = user.addresses.map(addr => ({
      ...addr,
      _id: addr._id.toString()
    }));
  }

  res.status(200).json({
    success: true,
    message: 'Email verified successfully',
    data: user
  });
});

// @desc    Get profile completeness status
// @route   GET /api/profile/completeness
// @access  Private
export const getProfileCompleteness = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id)
    .select('-password -emailVerificationToken -passwordResetToken')
    .lean();
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  const requiredFields = ['name', 'email', 'phone'];
  const sellerFields = user.role === 'seller' ? ['storeName'] : [];
  
  const allRequired = [...requiredFields, ...sellerFields];
  
  const missingFields = allRequired.filter(field => {
    const value = user[field];
    return !value || value.trim() === '';
  });

  const hasAddress = user.addresses && user.addresses.length > 0;
  const isComplete = missingFields.length === 0 && hasAddress;

  // Calculate progress percentage
  const progress = calculateProfileProgress(user);

  res.status(200).json({
    success: true,
    data: {
      isComplete,
      missingFields,
      hasAddress,
      progress
    }
  });
});

// Helper function to calculate profile progress
function calculateProfileProgress(user) {
  const fields = [
    { key: 'name', weight: 15 },
    { key: 'email', weight: 15 },
    { key: 'phone', weight: 10 },
    { key: 'image', weight: 10 },
    { key: 'addresses', weight: 25, check: (val) => val && val.length > 0 },
    { key: 'emailVerified', weight: 10, check: (val) => !!val },
  ];

  if (user.role === 'seller') {
    fields.push({ key: 'storeName', weight: 7.5 });
    fields.push({ key: 'storeDescription', weight: 7.5 });
  }

  let totalWeight = 0;
  let completedWeight = 0;

  fields.forEach(field => {
    totalWeight += field.weight;
    
    const value = user[field.key];
    let isComplete = false;
    
    if (field.check) {
      isComplete = field.check(value);
    } else if (Array.isArray(value)) {
      isComplete = value.length > 0;
    } else {
      isComplete = !!value && (typeof value !== 'string' || value.trim() !== '');
    }
    
    if (isComplete) {
      completedWeight += field.weight;
    }
  });

  return Math.round((completedWeight / totalWeight) * 100);
}








// @desc    Add new address
// @route   POST /api/profile/addresses
// @access  Private
export const addAddress = asyncHandler(async (req, res, next) => {
  const {
    street,
    city,
    state,
    postalCode,
    country,
    phone,
    addressType,
    isDefault
  } = req.body;

  // Validate address data
  const validationError = validateAddress(req.body);
  if (validationError) {
    return next(new ErrorResponse(validationError, 400));
  }

  const user = await User.findById(req.user.id);
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  const newAddress = {
    street,
    city,
    state,
    postalCode,
    country,
    phone: phone || user.phone,
    addressType,
    isDefault: isDefault || false
  };

  // If setting as default, update other addresses
  if (isDefault) {
    user.addresses.forEach(addr => {
      if (addr.addressType === addressType || addr.addressType === 'both') {
        addr.isDefault = false;
      }
    });
  }

  user.addresses.push(newAddress);
  await user.save();

  // Get the newly added address
  const addedAddress = user.addresses[user.addresses.length - 1];
  
  res.status(201).json({
    success: true,
    message: 'Address added successfully',
    data: {
      ...addedAddress.toObject(),
      _id: addedAddress._id.toString()
    }
  });
});

// @desc    Get all addresses
// @route   GET /api/profile/addresses
// @access  Private
export const getAddresses = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id)
    .select('addresses')
    .lean();
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  const addresses = user.addresses.map(addr => ({
    ...addr,
    _id: addr._id.toString()
  }));

  res.status(200).json({
    success: true,
    count: addresses.length,
    data: addresses
  });
});

// @desc    Get single address
// @route   GET /api/profile/addresses/:id
// @access  Private
export const getAddress = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id)
    .select('addresses')
    .lean();
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  const address = user.addresses.find(
    addr => addr._id.toString() === req.params.id
  );

  if (!address) {
    return next(new ErrorResponse('Address not found', 404));
  }

  res.status(200).json({
    success: true,
    data: {
      ...address,
      _id: address._id.toString()
    }
  });
});

// @desc    Update address
// @route   PUT /api/profile/addresses/:id
// @access  Private
export const updateAddress = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const {
    street,
    city,
    state,
    postalCode,
    country,
    phone,
    addressType,
    isDefault
  } = req.body;

  const user = await User.findById(req.user.id);
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  const addressIndex = user.addresses.findIndex(
    addr => addr._id.toString() === id
  );

  if (addressIndex === -1) {
    return next(new ErrorResponse('Address not found', 404));
  }

  // Validate address type if provided
  if (addressType) {
    const validTypes = ['shipping', 'billing', 'both'];
    if (!validTypes.includes(addressType)) {
      return next(new ErrorResponse('Invalid address type', 400));
    }
  }

  // Update address fields
  if (street !== undefined) user.addresses[addressIndex].street = street;
  if (city !== undefined) user.addresses[addressIndex].city = city;
  if (state !== undefined) user.addresses[addressIndex].state = state;
  if (postalCode !== undefined) user.addresses[addressIndex].postalCode = postalCode;
  if (country !== undefined) user.addresses[addressIndex].country = country;
  if (phone !== undefined) user.addresses[addressIndex].phone = phone;
  if (addressType !== undefined) user.addresses[addressIndex].addressType = addressType;

  // Handle default address logic
  const currentAddressType = addressType || user.addresses[addressIndex].addressType;
  
  if (isDefault) {
    user.addresses.forEach((addr, index) => {
      if (addr.addressType === currentAddressType || addr.addressType === 'both') {
        if (index === addressIndex) {
          addr.isDefault = true;
        } else {
          addr.isDefault = false;
        }
      }
    });
  } else if (isDefault === false && user.addresses[addressIndex].isDefault) {
    // If removing default, set first address of same type as default
    const sameTypeAddresses = user.addresses.filter(
      (addr, index) => (addr.addressType === currentAddressType || addr.addressType === 'both') && 
              index !== addressIndex
    );
    
    if (sameTypeAddresses.length > 0) {
      sameTypeAddresses[0].isDefault = true;
    }
    user.addresses[addressIndex].isDefault = false;
  }

  await user.save();
  
  res.status(200).json({
    success: true,
    message: 'Address updated successfully',
    data: {
      ...user.addresses[addressIndex].toObject(),
      _id: user.addresses[addressIndex]._id.toString()
    }
  });
});

// @desc    Delete address
// @route   DELETE /api/profile/addresses/:id
// @access  Private
export const deleteAddress = asyncHandler(async (req, res, next) => {
  const { id } = req.params;

  const user = await User.findById(req.user.id);
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  const addressIndex = user.addresses.findIndex(
    addr => addr._id.toString() === id
  );

  if (addressIndex === -1) {
    return next(new ErrorResponse('Address not found', 404));
  }

  const deletedAddress = user.addresses[addressIndex];
  const wasDefault = deletedAddress.isDefault;
  const addressType = deletedAddress.addressType;

  // Remove the address
  user.addresses.splice(addressIndex, 1);

  // If we deleted a default address, set a new default
  if (wasDefault) {
    const sameTypeAddresses = user.addresses.filter(
      addr => addr.addressType === addressType || addr.addressType === 'both'
    );
    
    if (sameTypeAddresses.length > 0) {
      sameTypeAddresses[0].isDefault = true;
    }
  }

  await user.save();
  
  res.status(200).json({
    success: true,
    message: 'Address deleted successfully',
    data: {
      deletedAddressId: id
    }
  });
});

// @desc    Set address as default
// @route   PATCH /api/profile/addresses/:id/default
// @access  Private
export const setDefaultAddress = asyncHandler(async (req, res, next) => {
  const { id } = req.params;
  const { addressType } = req.body;

  if (!addressType) {
    return next(new ErrorResponse('Address type is required', 400));
  }

  const user = await User.findById(req.user.id);
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  const addressIndex = user.addresses.findIndex(
    addr => addr._id.toString() === id
  );

  if (addressIndex === -1) {
    return next(new ErrorResponse('Address not found', 404));
  }

  // Check if address type matches
  const currentAddress = user.addresses[addressIndex];
  if (currentAddress.addressType !== addressType && currentAddress.addressType !== 'both') {
    return next(new ErrorResponse('Address type mismatch', 400));
  }

  // Set all addresses of same type to non-default
  user.addresses.forEach(addr => {
    if (addr.addressType === addressType || addr.addressType === 'both') {
      addr.isDefault = false;
    }
  });

  // Set the specified address as default
  user.addresses[addressIndex].isDefault = true;
  
  // Update default address references based on address type
  if (addressType === 'shipping' || currentAddress.addressType === 'both') {
    user.defaultShippingAddress = currentAddress._id;
  }
  if (addressType === 'billing' || currentAddress.addressType === 'both') {
    user.defaultBillingAddress = currentAddress._id;
  }

  await user.save();
  
  res.status(200).json({
    success: true,
    message: 'Default address updated successfully',
    data: {
      ...currentAddress.toObject(),
      _id: currentAddress._id.toString()
    }
  });
});

// @desc    Get default addresses
// @route   GET /api/profile/addresses/default
// @access  Private
export const getDefaultAddresses = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user.id)
    .select('addresses defaultShippingAddress defaultBillingAddress')
    .lean();
  
  if (!user) {
    return next(new ErrorResponse('User not found', 404));
  }

  const defaultShipping = user.addresses.find(
    addr => addr._id.toString() === user.defaultShippingAddress?.toString()
  );
  
  const defaultBilling = user.addresses.find(
    addr => addr._id.toString() === user.defaultBillingAddress?.toString()
  );

  const result = {
    shipping: defaultShipping ? {
      ...defaultShipping,
      _id: defaultShipping._id.toString()
    } : null,
    billing: defaultBilling ? {
      ...defaultBilling,
      _id: defaultBilling._id.toString()
    } : null
  };

  res.status(200).json({
    success: true,
    data: result
  });
});