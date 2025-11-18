export const formatCurrency = (value: number, currency = 'USD') =>
  Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);
