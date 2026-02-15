import jwt from 'jsonwebtoken';

import ErrorResponse from '../utils/errorResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import User from '../models/user.model.js';

export const auth = asyncHandler(async (req, res, next) => {
  let token;

 
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  
  }

  else if (req.cookies.token) {
    token = req.cookies.token;
  }

  if (!token) {
    return next(new ErrorResponse('Not authorized to access this route', 401));
  }

  try {
   
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    
 
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return next(new ErrorResponse('User not found', 401));
    }

    
    if (!user.isActive) {
      return next(new ErrorResponse('Account is deactivated', 401));
    }

    
    req.user = user;
    
    next();
  } catch (error) {
    console.log(error)
    return next(new ErrorResponse('Not authorized to access this route', 401));
  }
});

export const admin = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    return next(new ErrorResponse('Access denied. Admin role required.', 403));
  }
};

export const seller = (req, res, next) => {
  if (req.user && (req.user.role === 'seller' || req.user.role === 'admin')) {
    next();
  } else {
    return next(new ErrorResponse('Access denied. Seller role required.', 403));
  }
};

export const verifiedSeller = (req, res, next) => {
  if (req.user && (req.user.role === 'seller' || req.user.role === 'admin') && req.user.isSellerVerified) {
    next();
  } else {
    return next(new ErrorResponse('Access denied. Verified seller role required.', 403));
  }
};