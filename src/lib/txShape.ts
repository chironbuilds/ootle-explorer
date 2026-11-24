// Small, defensive accessors into the raw `{ V1 | V2: { body: { transaction: {...} } } }` envelope
// the indexer returns for a transaction -- kept separate from indexer.ts's types because the
// envelope is versioned and only a handful of fields are ever actually displayed.
//
// Schema V2 (Ootle 0.55) has the same layout as V1; what changed is what the signatures commit to:
// each V2 signature also binds the transaction's whole set of signers, so a signature can't be
// reused with a different set. Both versions are accepted on chain, so both appear here.

interface RawVersioned {
  body?: {
    transaction?: {
      network?: number;
      fee_instructions?: unknown[];
      instructions?: unknown[];
      inputs?: Array<{ substate_id: string; version: number | null }>;
      min_epoch?: number | null;
      max_epoch?: number | null;
    };
    signatures?: unknown[];
  };
  seal_signature?: { public_key?: string };
}

export interface TxBody {
  feeInstructions: unknown[];
  instructions: unknown[];
  inputs: Array<{ substate_id: string; version: number | null }>;
  network: number | null;
  minEpoch: number | null;
  maxEpoch: number | null;
  sealSignerPublicKey: string | null;
  /** The transaction schema version, e.g. 2 for `{ V2: ... }`; null when the envelope is unreadable. */
  schemaVersion: number | null;
  /** How many signatures the body carries (the seal signature not counted). */
  signatureCount: number;
}

const EMPTY: TxBody = {
  feeInstructions: [],
  instructions: [],
  inputs: [],
  network: null,
  minEpoch: null,
  maxEpoch: null,
  sealSignerPublicKey: null,
  schemaVersion: null,
  signatureCount: 0,
};

/** The envelope's single `V<n>` entry, whichever version it is. */
function versioned(envelope: unknown): { version: number; inner: RawVersioned } | null {
  if (typeof envelope !== "object" || envelope === null) return null;
  for (const [key, value] of Object.entries(envelope)) {
    const m = /^V(\d+)$/.exec(key);
    if (m && typeof value === "object" && value !== null) return { version: Number(m[1]), inner: value as RawVersioned };
  }
  return null;
}

export function readTxBody(envelope: unknown): TxBody {
  const v = versioned(envelope);
  const tx = v?.inner.body?.transaction;
  if (!v || !tx) return EMPTY;
  const inner = v.inner;
  return {
    feeInstructions: tx.fee_instructions ?? [],
    instructions: tx.instructions ?? [],
    inputs: tx.inputs ?? [],
    network: tx.network ?? null,
    minEpoch: tx.min_epoch ?? null,
    maxEpoch: tx.max_epoch ?? null,
    sealSignerPublicKey: inner.seal_signature?.public_key ?? null,
    schemaVersion: v.version,
    signatureCount: Array.isArray(inner.body?.signatures) ? inner.body.signatures.length : 0,
  };
}

/** True when any instruction in the transaction body is a `StealthTransfer` -- the confidential
 * transfer variant this chain's whole "veil" framing is built around. */
export function isStealthTransaction(body: TxBody): boolean {
  const all = [...body.feeInstructions, ...body.instructions];
  return all.some((i) => typeof i === "object" && i !== null && "StealthTransfer" in (i as Record<string, unknown>));
}

/** True when any instruction is a `ClaimBurn` -- the L1-to-Ootle burn claim. */
export function claimsBurn(body: TxBody): boolean {
  return [...body.feeInstructions, ...body.instructions].some(
    (i) => typeof i === "object" && i !== null && "ClaimBurn" in (i as Record<string, unknown>),
  );
}

/** Component addresses the transaction calls directly (`CallMethod` with an `Address` target). */
export function calledComponents(body: TxBody): string[] {
  const out = new Set<string>();
  for (const i of [...body.feeInstructions, ...body.instructions]) {
    const call = (i as { CallMethod?: { call?: { Address?: unknown } } } | null)?.CallMethod?.call?.Address;
    if (typeof call === "string" && call.startsWith("component_")) out.add(call);
  }
  return [...out];
}
