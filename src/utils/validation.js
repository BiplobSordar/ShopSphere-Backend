export const validateAddress = (data) => {
  const { street, city, state, postalCode, country, addressType } = data;
  
  if (!street || !street.trim()) return 'Street address is required';
  if (!city || !city.trim()) return 'City is required';
  if (!state || !state.trim()) return 'State is required';
  if (!postalCode || !postalCode.trim()) return 'Postal code is required';
  if (!country || !country.trim()) return 'Country is required';
  
  const validTypes = ['shipping', 'billing', 'both'];
  if (addressType && !validTypes.includes(addressType)) {
    return 'Address type must be shipping, billing, or both';
  }
  
  return null;
};

export const validateProfileUpdate = (data) => {
  const { email, phone, name } = data;
  
  if (email && !/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/.test(email)) {
    return 'Please provide a valid email';
  }
  
  if (phone && !/^[\+]?[1-9][\d]{0,15}$/.test(phone.replace(/[\s\-\(\)\.]/g, ''))) {
    return 'Please provide a valid phone number';
  }
  
  if (name && name.trim().length < 2) {
    return 'Name must be at least 2 characters long';
  }
  
  return null;
};