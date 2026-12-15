//! EVRA Deal Terms: the rules a Trustless Work single-release escrow doesn't have.
//!
//! The escrow holds the money. This contract holds the escrow's Approver and Dispute Resolver roles
//! and decides when they act:
//!
//! - the brand approves at any time, or the creator approves once the review window has passed;
//! - a dispute settles by a split both sides sign, or by a fixed default after the deadline.
//!
//! Only the brand and the creator can move a deal forward, each by signing their own transaction.
//! Nobody else has a key here: there is no admin, no upgrade and no keeper.
//! The app mirrors these rules in `lib/chain/escrow.ts`; keep the two in step.
#![no_std]

use soroban_sdk::{contract, contracterror, contractevent, contractimpl, contracttype, Address, Env};

#[cfg(test)]
mod test;

/// Trustless Work's escrow, built by `scripts/fetch-escrow.sh` at a pinned commit.
mod escrow {
    soroban_sdk::contractimport!(file = "../target/trustless-work/escrow.wasm");
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// This escrow already has deal terms.
    DealExists = 1,
    DealNotFound = 2,
    /// A window is zero, the kill fee is outside 0..=amount, or the brand is the creator.
    BadTerms = 3,
    /// The escrow's roles, fee, milestones or flags aren't the ones a deal needs.
    EscrowNotOurs = 4,
    NotAParty = 5,
    /// The deal is not in a state that allows this step.
    WrongState = 6,
    ReviewWindowOpen = 7,
    DisputeWindowOpen = 8,
    /// A split is a share between 0 and 10,000 basis points.
    BadSplit = 9,
    NothingHeld = 10,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum State {
    Funded,
    Delivered,
    Approved,
    Released,
    Disputed,
    /// A dispute ended with the creator paid something.
    Settled,
    /// A dispute ended with everything back to the brand.
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Terms {
    /// How long the brand has to review after delivery before the creator may approve instead.
    pub review_secs: u64,
    /// How long a dispute stays open for a signed split before the default applies.
    pub dispute_secs: u64,
    /// What the creator keeps by default when a dispute isn't settled and delivery was marked.
    pub kill_fee: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Deal {
    pub brand: Address,
    pub creator: Address,
    pub amount: i128,
    pub terms: Terms,
    pub state: State,
    pub delivered_at: Option<u64>,
    pub disputed_at: Option<u64>,
}

#[contractevent(topics = ["evra_deal"], data_format = "vec")]
#[derive(Clone)]
pub struct DealChanged {
    pub escrow: Address,
    pub state: State,
}

#[contract]
pub struct DealTerms;

#[contractimpl]
impl DealTerms {
    /// `gate` is the Dispute Gate contract; `fee_to` is where Trustless Work's own fee is sent.
    pub fn __constructor(_env: Env, _gate: Address, _fee_to: Address) {
        todo!()
    }

    /// The brand sets the terms for `escrow` and pays the deal amount into it, in one step.
    /// The creator accepts the terms by marking delivery.
    pub fn fund(_env: Env, _escrow: Address, _brand: Address, _creator: Address, _terms: Terms) -> Result<Deal, Error> {
        todo!()
    }

    /// The creator marks the work delivered. The review window runs from this ledger's time.
    pub fn deliver(_env: Env, _escrow: Address) -> Result<Deal, Error> {
        todo!()
    }

    /// The brand approves at any time. The creator approves only after the review window.
    pub fn approve(_env: Env, _escrow: Address, _by: Address) -> Result<Deal, Error> {
        todo!()
    }

    /// The creator releases an approved payment to themselves.
    pub fn release(_env: Env, _escrow: Address) -> Result<Deal, Error> {
        todo!()
    }

    /// Either side opens a dispute, any time before approval.
    pub fn dispute(_env: Env, _escrow: Address, _by: Address) -> Result<Deal, Error> {
        todo!()
    }

    /// Settles a dispute by a split both sides sign. `creator_bps` is the creator's share.
    pub fn settle(_env: Env, _escrow: Address, _creator_bps: u32) -> Result<Deal, Error> {
        todo!()
    }

    /// After the dispute deadline, anyone applies the default: a full refund if delivery was never
    /// marked, otherwise the kill fee to the creator and the rest to the brand.
    pub fn apply_default(_env: Env, _escrow: Address) -> Result<Deal, Error> {
        todo!()
    }

    pub fn deal(_env: Env, _escrow: Address) -> Result<Deal, Error> {
        todo!()
    }
}
