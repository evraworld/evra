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

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token::TokenClient, vec, Address, BytesN, Env, Executable, IntoVal,
    Map, Symbol,
};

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
    /// The escrow's code, token, roles, fee, milestones or flags aren't the ones a deal needs.
    EscrowNotOurs = 4,
    NotAParty = 5,
    /// The deal is not in a state that allows this step.
    WrongState = 6,
    ReviewWindowOpen = 7,
    DisputeWindowOpen = 8,
    /// A split is a share between 0 and 10,000 basis points.
    BadSplit = 9,
    NothingHeld = 10,
    /// The brand stayed silent for the whole review window, so it can no longer dispute the work.
    ReviewWindowPassed = 11,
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

#[contracttype]
enum Key {
    Gate,
    FeeTo,
    Usdc,
    EscrowCode,
    Deal(Address),
}

// A deal's entry is kept alive for 120 days past its last step, renewed once under 30 remain.
const DAY_LEDGERS: u32 = 17_280;
const TTL_RENEW_BELOW: u32 = 30 * DAY_LEDGERS;
const TTL: u32 = 120 * DAY_LEDGERS;

const BPS: i128 = 10_000;

#[contract]
pub struct DealTerms;

#[contractimpl]
impl DealTerms {
    /// `gate` is the Dispute Gate contract; `fee_to` is where Trustless Work's own fee is sent.
    /// Deals are paid in `usdc` only, from escrows whose Wasm hash is `escrow_code` only.
    pub fn __constructor(env: Env, gate: Address, fee_to: Address, usdc: Address, escrow_code: BytesN<32>) {
        env.storage().instance().set(&Key::Gate, &gate);
        env.storage().instance().set(&Key::FeeTo, &fee_to);
        env.storage().instance().set(&Key::Usdc, &usdc);
        env.storage().instance().set(&Key::EscrowCode, &escrow_code);
    }

    /// The brand sets the terms for `escrow` and pays the deal amount into it, in one step.
    /// The creator accepts the terms by marking delivery.
    pub fn fund(env: Env, escrow: Address, brand: Address, creator: Address, terms: Terms) -> Result<Deal, Error> {
        brand.require_auth();
        if env.storage().persistent().has(&Key::Deal(escrow.clone())) {
            return Err(Error::DealExists);
        }

        // Check the code before calling it: a look-alike could answer every question below correctly.
        if escrow.executable() != Some(Executable::Wasm(instance(&env, &Key::EscrowCode))) {
            return Err(Error::EscrowNotOurs);
        }
        let client = escrow::Client::new(&env, &escrow);
        let props = client.get_escrow();
        let me = env.current_contract_address();
        let roles = &props.roles;
        // We must hold both roles that decide where the money goes, and the creator every role that
        // receives it. The gate holds the platform role so nobody can change the escrow afterwards.
        let ours = roles.approver == me
            && roles.dispute_resolver == me
            && roles.platform == instance::<Address>(&env, &Key::Gate)
            && roles.service_provider == creator
            && roles.release_signer == creator
            && roles.receiver == creator
            && props.trustline.address == instance::<Address>(&env, &Key::Usdc)
            && props.platform_fee == 0
            && props.milestones.len() == 1
            && !props.milestones.get_unchecked(0).approved
            && !(props.flags.disputed || props.flags.released || props.flags.resolved);
        if !ours {
            return Err(Error::EscrowNotOurs);
        }
        if brand == creator || terms.review_secs == 0 || terms.dispute_secs == 0 || terms.kill_fee < 0 || terms.kill_fee > props.amount {
            return Err(Error::BadTerms);
        }

        client.fund_escrow(&brand, &props, &props.amount);
        let deal = Deal {
            brand,
            creator,
            amount: props.amount,
            terms,
            state: State::Funded,
            delivered_at: None,
            disputed_at: None,
        };
        Ok(save(&env, escrow, deal))
    }

    /// The creator marks the work delivered. The review window runs from this ledger's time.
    pub fn deliver(env: Env, escrow: Address) -> Result<Deal, Error> {
        let mut deal = load(&env, &escrow)?;
        deal.creator.require_auth();
        if deal.state != State::Funded {
            return Err(Error::WrongState);
        }
        deal.state = State::Delivered;
        deal.delivered_at = Some(env.ledger().timestamp());
        Ok(save(&env, escrow, deal))
    }

    /// The brand approves at any time. The creator approves only after the review window.
    pub fn approve(env: Env, escrow: Address, by: Address) -> Result<Deal, Error> {
        by.require_auth();
        let mut deal = load(&env, &escrow)?;
        if by == deal.brand {
            if !matches!(deal.state, State::Funded | State::Delivered) {
                return Err(Error::WrongState);
            }
        } else if by == deal.creator {
            if deal.state != State::Delivered {
                return Err(Error::WrongState);
            }
            if !review_over(&env, &deal) {
                return Err(Error::ReviewWindowOpen);
            }
        } else {
            return Err(Error::NotAParty);
        }

        escrow::Client::new(&env, &escrow).approve_milestone(&0, &env.current_contract_address());
        deal.state = State::Approved;
        Ok(save(&env, escrow, deal))
    }

    /// The creator releases an approved payment to themselves.
    ///
    /// The creator is also the escrow's release signer, so they can release on the escrow directly.
    /// Then anyone may call this to record it, and nobody can keep a finished deal off the record.
    pub fn release(env: Env, escrow: Address) -> Result<Deal, Error> {
        let mut deal = load(&env, &escrow)?;
        if deal.state != State::Approved {
            return Err(Error::WrongState);
        }
        let client = escrow::Client::new(&env, &escrow);
        let flags = client.get_escrow().flags;
        if !flags.released {
            deal.creator.require_auth();
            if flags.disputed {
                // The creator flagged the escrow directly, which blocks a plain release for good.
                // The work is approved, so the dispute resolves to the creator in full.
                pay_out(&env, &escrow, &deal, |held| held)?;
            } else {
                client.release_funds(&deal.creator, &instance(&env, &Key::FeeTo));
            }
        }
        deal.state = State::Released;
        Ok(save(&env, escrow, deal))
    }

    /// Either side opens a dispute before approval. Once the work is delivered, the brand has until the
    /// review window ends: a brand that stayed silent can't dispute its way down to the kill fee.
    pub fn dispute(env: Env, escrow: Address, by: Address) -> Result<Deal, Error> {
        by.require_auth();
        let mut deal = load(&env, &escrow)?;
        if by != deal.brand && by != deal.creator {
            return Err(Error::NotAParty);
        }
        if !matches!(deal.state, State::Funded | State::Delivered) {
            return Err(Error::WrongState);
        }
        if by == deal.brand && review_over(&env, &deal) {
            return Err(Error::ReviewWindowPassed);
        }
        // The creator can flag the escrow directly; then there is nothing left to raise.
        if !escrow::Client::new(&env, &escrow).get_escrow().flags.disputed {
            let gate: Address = instance(&env, &Key::Gate);
            env.invoke_contract::<()>(&gate, &Symbol::new(&env, "raise"), vec![&env, escrow.into_val(&env)]);
        }
        deal.state = State::Disputed;
        deal.disputed_at = Some(env.ledger().timestamp());
        Ok(save(&env, escrow, deal))
    }

    /// Settles a dispute by a split both sides sign. `creator_bps` is the creator's share.
    pub fn settle(env: Env, escrow: Address, creator_bps: u32) -> Result<Deal, Error> {
        let mut deal = load(&env, &escrow)?;
        deal.brand.require_auth();
        deal.creator.require_auth();
        if deal.state != State::Disputed {
            return Err(Error::WrongState);
        }
        if i128::from(creator_bps) > BPS {
            return Err(Error::BadSplit);
        }
        pay_out(&env, &escrow, &deal, |held| held * i128::from(creator_bps) / BPS)?;
        deal.state = State::Settled;
        Ok(save(&env, escrow, deal))
    }

    /// After the dispute deadline, anyone applies the default: a full refund if delivery was never
    /// marked, otherwise the kill fee to the creator and the rest to the brand.
    pub fn apply_default(env: Env, escrow: Address) -> Result<Deal, Error> {
        let mut deal = load(&env, &escrow)?;
        let (State::Disputed, Some(disputed_at)) = (deal.state, deal.disputed_at) else {
            return Err(Error::WrongState);
        };
        if env.ledger().timestamp() < disputed_at.saturating_add(deal.terms.dispute_secs) {
            return Err(Error::DisputeWindowOpen);
        }
        let kill_fee = if deal.delivered_at.is_some() { deal.terms.kill_fee } else { 0 };
        let to_creator = pay_out(&env, &escrow, &deal, |held| kill_fee.min(held))?;
        deal.state = if to_creator > 0 { State::Settled } else { State::Refunded };
        Ok(save(&env, escrow, deal))
    }

    pub fn deal(env: Env, escrow: Address) -> Result<Deal, Error> {
        load(&env, &escrow)
    }
}

fn instance<T: soroban_sdk::TryFromVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key) -> T {
    env.storage().instance().get(key).unwrap()
}

/// Whether the work was delivered and the brand's time to review it has run out.
fn review_over(env: &Env, deal: &Deal) -> bool {
    deal.delivered_at
        .is_some_and(|at| env.ledger().timestamp() >= at.saturating_add(deal.terms.review_secs))
}

fn load(env: &Env, escrow: &Address) -> Result<Deal, Error> {
    env.storage()
        .persistent()
        .get(&Key::Deal(escrow.clone()))
        .ok_or(Error::DealNotFound)
}

fn save(env: &Env, escrow: Address, deal: Deal) -> Deal {
    let key = Key::Deal(escrow.clone());
    env.storage().persistent().set(&key, &deal);
    env.storage().persistent().extend_ttl(&key, TTL_RENEW_BELOW, TTL);
    env.storage().instance().extend_ttl(TTL_RENEW_BELOW, TTL);
    DealChanged { escrow, state: deal.state }.publish(env);
    deal
}

/// Empties a disputed escrow: `creator_share` of what it holds goes to the creator, the rest to the
/// brand. Returns the creator's share. The escrow takes Trustless Work's fee out of both.
fn pay_out(env: &Env, escrow: &Address, deal: &Deal, creator_share: impl FnOnce(i128) -> i128) -> Result<i128, Error> {
    let client = escrow::Client::new(env, escrow);
    let held = TokenClient::new(env, &client.get_escrow().trustline.address).balance(escrow);
    if held <= 0 {
        return Err(Error::NothingHeld);
    }
    let to_creator = creator_share(held);
    // The escrow refuses a zero amount, so a side that gets nothing is left out.
    let mut shares = Map::new(env);
    for (who, amount) in [(&deal.creator, to_creator), (&deal.brand, held - to_creator)] {
        if amount > 0 {
            shares.set(who.clone(), amount);
        }
    }
    client.resolve_dispute(&env.current_contract_address(), &instance(env, &Key::FeeTo), &shares);
    Ok(to_creator)
}
