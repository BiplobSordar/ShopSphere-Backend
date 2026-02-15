import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const addressSchema = new mongoose.Schema({
  street: {
    type: String,
    required: [true, 'Street address is required'],
    trim: true
  },
  city: {
    type: String,
    required: [true, 'City is required'],
    trim: true
  },
  state: {
    type: String,
    required: [true, 'State is required'],
    trim: true
  },
  postalCode: {
    type: String,
    required: [true, 'Postal code is required'],
    trim: true
  },
  country: {
    type: String,
    required: [true, 'Country is required'],
    default: 'USA',
    trim: true
  },
  phone: {
    type: String,
    trim: true
  },
  addressType: {
    type: String,
    enum: {
      values: ['shipping', 'billing', 'both'],
      message: 'Address type must be shipping, billing, or both'
    },
    default: 'shipping'
  },
  isDefault: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
  },
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true
  },
  password: {
    type: String,
    minlength: [6, 'Password must be at least 6 characters long']
  },
  phone: {
    type: String,
    trim: true
  },
  image: {
    type: String,
    default: null
  },
  emailVerified: {
    type: Date,
    default: null
  },
  emailVerificationToken: String,
  emailVerificationExpires: Date,
  passwordResetToken: String,
  passwordResetExpires: Date,
  
  // Address Management
  addresses: [addressSchema],
  defaultShippingAddress: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Address'
  },
  defaultBillingAddress: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Address'
  },

  // Role and Seller Information
  role: {
    type: String,
    enum: ['user', 'seller', 'admin'],
    default: 'user'
  },
  storeName: {
    type: String,
    trim: true
  },
  storeDescription: {
    type: String,
    trim: true
  },
  storeLogo: String,
  storeBanner: String,
  isSellerVerified: {
    type: Boolean,
    default: false
  },
  storeRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  totalReviews: {
    type: Number,
    default: 0
  },
  
  // Payment Integration
  stripeAccountId: String,
  stripeCustomerId: String,
  
  // Authentication
  provider: {
    type: String,
    enum: ['credentials', 'google', 'github', 'facebook'],
    default: 'credentials'
  },
  providerId: String,
  
  // Account Status
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: Date,
  loginCount: {
    type: Number,
    default: 0
  },
  
  // Preferences
  preferences: {
    emailNotifications: {
      type: Boolean,
      default: true
    },
    smsNotifications: {
      type: Boolean,
      default: false
    },
    newsletter: {
      type: Boolean,
      default: true
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'auto'],
      default: 'auto'
    },
    language: {
      type: String,
      default: 'en'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Hash password before saving
userSchema.pre('save', async function () {
  if (!this.password) return;
  if (!this.isModified('password')) return;

  this.password = await bcrypt.hash(this.password, 10);
});


// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

// Method to check if email is verified
userSchema.methods.isEmailVerified = function() {
  return !!this.emailVerified;
};

// Method to get default address by type
userSchema.methods.getDefaultAddress = function(type = 'shipping') {
  if (!this.addresses || this.addresses.length === 0) return null;
  
  // First try to find address marked as default for the type
  let defaultAddress = this.addresses.find(addr => 
    addr.isDefault && (addr.addressType === type || addr.addressType === 'both')
  );
  
  // If no default found, return first address of the type
  if (!defaultAddress) {
    defaultAddress = this.addresses.find(addr => 
      addr.addressType === type || addr.addressType === 'both'
    );
  }
  
  return defaultAddress;
};

// Method to check profile completeness
userSchema.methods.checkProfileCompleteness = function() {
  const requiredFields = ['name', 'email', 'phone'];
  const sellerFields = this.role === 'seller' ? ['storeName'] : [];
  
  const allRequired = [...requiredFields, ...sellerFields];
  
  const fieldCompleteness = allRequired.every(field => {
    const value = this[field];
    return value !== undefined && value !== null && value.toString().trim() !== '';
  });
  
  const addressCompleteness = this.addresses && this.addresses.length > 0;
  
  return {
    isComplete: fieldCompleteness && addressCompleteness,
    missingFields: allRequired.filter(field => !this[field] || this[field].toString().trim() === ''),
    hasAddress: addressCompleteness,
    progress: this.calculateProfileProgress()
  };
};

// Method to calculate profile progress percentage
userSchema.methods.calculateProfileProgress = function() {
  const fields = [
    { key: 'name', weight: 15 },
    { key: 'email', weight: 15 },
    { key: 'phone', weight: 10 },
    { key: 'image', weight: 10 },
    { key: 'addresses', weight: 25, check: (val) => val && val.length > 0 },
    { key: 'emailVerified', weight: 10, check: (val) => !!val },
  ];

  if (this.role === 'seller') {
    fields.push({ key: 'storeName', weight: 7.5 });
    fields.push({ key: 'storeDescription', weight: 7.5 });
  }

  let totalWeight = 0;
  let completedWeight = 0;

  fields.forEach(field => {
    totalWeight += field.weight;
    
    const value = this[field.key];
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
};

// Indexes for better performance
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ 'addresses._id': 1 });
userSchema.index({ role: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ createdAt: -1 });

const User = mongoose.model('User', userSchema);

export default User;