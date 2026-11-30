// Who runs the validators. The network doesn't record this anywhere: it's known off-chain, and every
// validator in the active set today belongs to one operator. If independent operators join, replace
// this with a per-public-key map and let unknown keys fall back to "Unknown".
export const VALIDATOR_OPERATOR = "Tari Labs";

export const VALIDATOR_OPERATOR_NOTE =
  "Every validator in the active set is run by Tari Labs, so the set is one entity rather than independent parties.";
