/** Business constants shared by API and UI so both always agree. */

export const CURRENCY = 'INR';

/** Maximum units of a single product per cart line / order line. */
export const MAX_QTY_PER_LINE = 20;

/** Maximum distinct products in one cart. */
export const MAX_CART_LINES = 50;

export const PRICING = Object.freeze({
  taxRate: 0.18,
  freeShippingThresholdPaise: 500_000,
  flatShippingPaise: 14_900,
});

export const PAYMENT_METHOD = 'PAY_ON_DELIVERY';

export const INDIAN_STATES = Object.freeze([
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]);
