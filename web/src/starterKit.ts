// Enable only after the Payhip sale is live. Payhip ends the sale on January 7 in the store's CST timezone.
export const starterKitLabel =
  import.meta.env.VITE_GENNA_SALE === 'true' && Date.now() < Date.parse('2027-01-08T00:00:00-06:00')
    ? 'Amharic Starter Kit · CA$9 through January 7, 2027'
    : 'Amharic Starter Kit'
