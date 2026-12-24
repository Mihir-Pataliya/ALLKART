export const money = (value) => new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
}).format(value || 0);
