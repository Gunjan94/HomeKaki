/**
 * Cross-feature contract: any feature can add an item to the shopping list
 * (helper "Need item" request, medicine running low, pet food low…).
 * The shopping feature registers the real implementation at startup.
 */
export interface ShoppingRequest {
  readonly name: string;
  readonly lang: string; // language the name is written in
  readonly quantity?: string;
  readonly category?: 'vegetables' | 'meatFish' | 'dryGoods' | 'household' | 'baby' | 'pet' | 'pharmacy' | 'other';
  readonly requestedBy?: string; // member id
  readonly source?: 'request' | 'careElderly' | 'careChild' | 'carePet' | 'culture' | 'manual';
}

type Adder = (req: ShoppingRequest) => string | null; // returns item id
let adder: Adder = () => null;

export function registerShoppingAdder(fn: Adder): void {
  adder = fn;
}

export function addToShopping(req: ShoppingRequest): string | null {
  return adder(req);
}
