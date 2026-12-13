// admin-10 b3 (NFR-3): a payment's page address, in its own module so a screen that only links to a payment doesn't load the ledger panel.
export const paymentHref = (id: string) => `/payments/${encodeURIComponent(id)}`;
