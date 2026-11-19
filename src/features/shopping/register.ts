import { registerTopUpRequester } from '@/core/contracts/petty-cash';
import { registerShoppingAdder } from '@/core/contracts/shopping';
import { useShopping } from './store';
import { useWallet } from './wallet-store';

/** Called once at app start: other features can add list items and request petty-cash top-ups. */
export function register(): void {
  registerShoppingAdder((req) =>
    useShopping.getState().addItem({
      name: { text: req.name, lang: req.lang },
      quantity: req.quantity,
      category: req.category,
      source: req.source ?? 'request',
      requestedBy: req.requestedBy,
    }),
  );
  registerTopUpRequester((req) => useWallet.getState().requestTopUp(req));
}
