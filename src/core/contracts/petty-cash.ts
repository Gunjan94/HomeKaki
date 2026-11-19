/** Cross-feature contract: a helper request "Need money for …" becomes a petty-cash top-up request. */
export interface TopUpRequest {
  readonly amountCents: number;
  readonly reason: string;
  readonly lang: string;
  readonly requestedBy: string; // member id
}

type Requester = (req: TopUpRequest) => string | null;
let requester: Requester = () => null;

export function registerTopUpRequester(fn: Requester): void {
  requester = fn;
}

export function requestTopUp(req: TopUpRequest): string | null {
  return requester(req);
}
