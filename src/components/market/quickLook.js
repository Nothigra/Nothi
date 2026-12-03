/* Open the Quick look window from anywhere (a card, a list…) */
export const QL_EVENT = 'nothi:quicklook';
export const openQuickLook = (product) => window.dispatchEvent(new CustomEvent(QL_EVENT, { detail: product }));
