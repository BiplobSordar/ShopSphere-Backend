import mongoose from "mongoose";

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    discountType: {
      type: String,
      enum: ["percentage", "fixed", "free_shipping"],
      default: "percentage",
    },
    discountValue: {
      type: Number,
      required: true,
      min: 0,
    },
    minPurchase: Number,
    validFrom: Date,
    validUntil: Date,
    usageLimit: Number,
    usedCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Who can use this coupon
    applicableTo: {
      products: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
      }],
      categories: [String],
      sellers: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      }],
    },
  },
  {
    timestamps: true,
  }
);

// Check if coupon is valid
couponSchema.methods.isValid = function (cartTotal, userId) {
  const now = new Date();
  return (
    this.isActive &&
    now >= this.validFrom &&
    now <= this.validUntil &&
    (this.usageLimit === undefined || this.usedCount < this.usageLimit) &&
    (!this.minPurchase || cartTotal >= this.minPurchase)
  );
};

const Coupon = mongoose.models.Coupon || mongoose.model("Coupon", couponSchema);

export default Coupon;