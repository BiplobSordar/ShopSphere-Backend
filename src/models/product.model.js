import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    // Basic Information
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    
    // Pricing
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    originalPrice: Number, // For showing discount
    discount: {
      percentage: Number, // e.g., 20 for 20% off
      validUntil: Date,    // When discount expires
    },
    
    // Inventory
    stock: {
      type: Number,
      default: 0,
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    
    // Categories
    category: {
      type: String,
      required: true,
      index: true,
    },
    subcategory: String,
    tags: [String],
    
    // Media
    images: [String],
    mainImage: String,
    
    // Deals & Offers
    deals: {
      isBestDeal: {
        type: Boolean,
        default: false,
      },
      isHotDeal: {
        type: Boolean,
        default: false,
      },
      isNewArrival: {
        type: Boolean,
        default: true, // True for first 30 days
      },
      isFeatured: {
        type: Boolean,
        default: false,
      },
      dealExpiry: Date, // When deal ends
    },
    
    // Seller Info
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    storeName: String, // Can be populated from User model
    
    // Product Variations
    variations: [
      {
        name: String,      // "Color", "Size"
        value: String,     // "Red", "Large"
        price: Number,
        stock: Number,
      }
    ],
    
    // Ratings & Reviews
    ratings: {
      average: {
        type: Number,
        default: 0,
        min: 0,
        max: 5,
      },
      count: {
        type: Number,
        default: 0,
      },
    },
    
    // Analytics
    views: {
      type: Number,
      default: 0,
    },
    salesCount: {
      type: Number,
      default: 0,
    },
    
    // Shipping
    weight: Number,
    shippingCost: {
      type: Number,
      default: 0,
    },
    
    // Status
    status: {
      type: String,
      enum: ["active", "draft", "out_of_stock", "archived"],
      default: "draft",
    },
    
    // SEO
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
  },
  {
    timestamps: true,
  }
);

// Virtual for discount price calculation
productSchema.virtual("finalPrice").get(function () {
  if (this.discount && this.discount.percentage) {
    return this.price * (1 - this.discount.percentage / 100);
  }
  return this.price;
});

// Virtual for discount amount
productSchema.virtual("discountAmount").get(function () {
  if (this.discount && this.discount.percentage) {
    return this.price * (this.discount.percentage / 100);
  }
  return 0;
});

// Virtual to check if discount is active
productSchema.virtual("isDiscounted").get(function () {
  if (!this.discount || !this.discount.percentage) return false;
  
  // Check if discount has expired
  if (this.discount.validUntil && new Date() > this.discount.validUntil) {
    return false;
  }
  
  return true;
});

// Virtual to check if deal is active
productSchema.virtual("isDealActive").get(function () {
  if (!this.deals.dealExpiry) return true;
  return new Date() <= this.deals.dealExpiry;
});

// Auto-update isNewArrival status
productSchema.pre("save", function (next) {
  // Auto-mark as new arrival for first 30 days
  if (!this.createdAt) {
    this.createdAt = new Date();
  }
  
  const daysOld = (new Date() - this.createdAt) / (1000 * 60 * 60 * 24);
  if (daysOld > 30) {
    this.deals.isNewArrival = false;
  }
  
  // Update inStock status
  this.inStock = this.stock > 0;
  
  // If originalPrice is not set and there's a discount, use price as original
  if (this.discount && this.discount.percentage && !this.originalPrice) {
    this.originalPrice = this.price;
  }
  
  next();
});

// Create indexes for faster queries
productSchema.index({ category: 1, status: 1 });
productSchema.index({ "deals.isBestDeal": 1, status: 1 });
productSchema.index({ "deals.isHotDeal": 1, status: 1 });
productSchema.index({ "deals.isNewArrival": 1, createdAt: -1 });
productSchema.index({ seller: 1, status: 1 });
productSchema.index({ slug: 1 });

const Product = mongoose.models.Product || mongoose.model("Product", productSchema);

export default Product;