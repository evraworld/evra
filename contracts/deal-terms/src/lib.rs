//! EVRA Deal Terms: the rules a Trustless Work single-release escrow doesn't have.
//!
//! The escrow holds the money. This contract holds the escrow's Approver and Dispute Resolver roles
//! and decides when they act:
//!
//! - the brand approves at any time, or the creator approves once the review window has passed;
//! - a dispute settles by a split both sides sign, or by a fixed default after the deadline.
//!
//! It also keeps a record of how every deal ended, for both sides. Only this contract writes it, as part
//! of the call that ends the deal, and anyone can read it.
//!
//! Only the brand and the creator can move a deal forward, each by signing their own transaction.
//! Nobody else has a key here: there is no admin, no upgrade and no keeper.
//! The app mirrors these rules in `lib/chain/escrow.ts`; keep the two in step.
#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token::TokenClient, vec, Address, BytesN, Env, Executable, IntoVal,
    Map, Symbol, Val, Vec,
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
    /// A window is zero, the delivery date has passed, the kill fee is outside 0..=amount, or the brand is the creator.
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
    /// The brand stayed silent for the whole review window, so it can no longer dispute the work or ask for changes.
    ReviewWindowPassed = 11,
    /// The brand has used every change request in the terms.
    NoChangesLeft = 12,
    /// An account that is due money can't receive USDC: a classic one without a trustline, or one its issuer froze.
    CannotPay = 13,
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
    /// Work first marked delivered by this time counts as on time. It changes the record, not the money.
    pub deliver_by: u64,
    /// How many times the brand may ask for changes.
    pub changes: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Deal {
    pub brand: Address,
    pub creator: Address,
    pub amount: i128,
    pub terms: Terms,
    pub state: State,
    /// The latest delivery. The review window runs from it.
    pub delivered_at: Option<u64>,
    /// Whether the first delivery met `deliver_by`.
    pub on_time: bool,
    /// How many times the brand has asked for changes.
    pub changes_asked: u32,
    pub approved_at: Option<u64>,
    /// The brand, or the creator once the review window had passed.
    pub approved_by: Option<Address>,
    pub disputed_at: Option<u64>,
    pub disputed_by: Option<Address>,
    /// What the creator got when the deal ended, before Trustless Work's fee.
    pub paid: i128,
}

/// How a creator's finished deals went. Every number counts deals unless it says otherwise.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct CreatorRecord {
    pub deals: u32,
    /// Approved and paid in full.
    pub completed: u32,
    /// Everything the creator got across all their deals, in USDC units, before Trustless Work's fee.
    pub paid: i128,
    pub delivered: u32,
    /// Of `delivered`, how many met the delivery date.
    pub on_time: u32,
    /// Approved by the brand without asking for changes.
    pub first_try: u32,
    pub disputed: u32,
}

/// How a brand's finished deals went. Every number counts deals unless it says otherwise.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct BrandRecord {
    pub deals: u32,
    /// Approved and paid in full, by the brand or after its silence.
    pub completed: u32,
    /// Delivered work the brand approved itself. Divide `review_secs` by this for its average time.
    pub reviewed: u32,
    /// Total seconds from delivery to the brand's approval, across `reviewed`.
    pub review_secs: u64,
    /// The brand stayed silent, so the creator approved after the review window.
    pub silent: u32,
    pub disputes_opened: u32,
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
    Creator(Address),
    Brand(Address),
    // The nth finished deal of a creator or a brand: its escrow.
    CreatorDeal(Address, u32),
    BrandDeal(Address, u32),
}

// An entry is kept alive for 120 days past its last write, renewed once under 30 remain.
const DAY_LEDGERS: u32 = 17_280;
const TTL_RENEW_BELOW: u32 = 30 * DAY_LEDGERS;
const TTL: u32 = 120 * DAY_LEDGERS;

const BPS: i128 = 10_000;
/// How many finished deals one read returns.
const PAGE: u32 = 20;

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
        if brand == creator
            || terms.review_secs == 0
            || terms.dispute_secs == 0
            || terms.deliver_by <= env.ledger().timestamp()
            || terms.kill_fee < 0
            || terms.kill_fee > props.amount
        {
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
            on_time: false,
            changes_asked: 0,
            approved_at: None,
            approved_by: None,
            disputed_at: None,
            disputed_by: None,
            paid: 0,
        };
        Ok(save(&env, escrow, deal))
    }

    /// The creator marks the work delivered, again after each change request. The review window runs
    /// from this ledger's time.
    pub fn deliver(env: Env, escrow: Address) -> Result<Deal, Error> {
        let mut deal = load(&env, &escrow)?;
        deal.creator.require_auth();
        if deal.state != State::Funded {
            return Err(Error::WrongState);
        }
        let now = env.ledger().timestamp();
        if deal.delivered_at.is_none() {
            deal.on_time = now <= deal.terms.deliver_by;
        }
        deal.state = State::Delivered;
        deal.delivered_at = Some(now);
        Ok(save(&env, escrow, deal))
    }

    /// The brand asks for changes to delivered work, as often as the terms allow and only inside the
    /// review window. The window stops, and starts again when the creator delivers the changes.
    /// The work still counts as delivered, so the kill fee stays the least a dispute can default to.
    pub fn request_changes(env: Env, escrow: Address) -> Result<Deal, Error> {
        let mut deal = load(&env, &escrow)?;
        deal.brand.require_auth();
        if deal.state != State::Delivered {
            return Err(Error::WrongState);
        }
        if review_over(&env, &deal) {
            return Err(Error::ReviewWindowPassed);
        }
        if deal.changes_asked >= deal.terms.changes {
            return Err(Error::NoChangesLeft);
        }
        deal.changes_asked += 1;
        deal.state = State::Funded;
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
        deal.approved_at = Some(env.ledger().timestamp());
        deal.approved_by = Some(by);
        Ok(save(&env, escrow, deal))
    }

    /// The creator releases an approved payment to themselves.
    ///
    /// The creator is also the escrow's release signer, so they can release on the escrow directly.
    /// Then anyone may call this to record it, and nobody can keep a finished deal off the record.
    pub fn release(env: Env, escrow: Address) -> Result<Deal, Error> {
        let deal = load(&env, &escrow)?;
        if deal.state != State::Approved {
            return Err(Error::WrongState);
        }
        let client = escrow::Client::new(&env, &escrow);
        let flags = client.get_escrow().flags;
        let mut paid = deal.amount;
        if !flags.released {
            deal.creator.require_auth();
            if flags.disputed {
                // The creator flagged the escrow directly, which blocks a plain release for good.
                // The work is approved, so the dispute resolves to the creator in full.
                paid = held(&env, &escrow)?;
                if !pay_out(&env, &escrow, &deal, paid, paid) {
                    return Err(Error::CannotPay);
                }
            } else {
                client.release_funds(&deal.creator, &instance(&env, &Key::FeeTo));
            }
        }
        Ok(finish(&env, escrow, deal, State::Released, paid, true))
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
        deal.disputed_by = Some(by);
        Ok(save(&env, escrow, deal))
    }

    /// Settles a dispute by a split both sides sign. `creator_bps` is the creator's share.
    pub fn settle(env: Env, escrow: Address, creator_bps: u32) -> Result<Deal, Error> {
        let deal = load(&env, &escrow)?;
        deal.brand.require_auth();
        deal.creator.require_auth();
        if deal.state != State::Disputed {
            return Err(Error::WrongState);
        }
        if i128::from(creator_bps) > BPS {
            return Err(Error::BadSplit);
        }
        let held = held(&env, &escrow)?;
        let paid = held * i128::from(creator_bps) / BPS;
        if !pay_out(&env, &escrow, &deal, held, paid) {
            return Err(Error::CannotPay);
        }
        Ok(finish(&env, escrow, deal, State::Settled, paid, true))
    }

    /// After the dispute deadline, anyone applies the default: a full refund if delivery was never
    /// marked, otherwise the kill fee to the creator and the rest to the brand.
    pub fn apply_default(env: Env, escrow: Address) -> Result<Deal, Error> {
        let deal = load(&env, &escrow)?;
        let (State::Disputed, Some(disputed_at)) = (deal.state, deal.disputed_at) else {
            return Err(Error::WrongState);
        };
        if env.ledger().timestamp() < disputed_at.saturating_add(deal.terms.dispute_secs) {
            return Err(Error::DisputeWindowOpen);
        }
        let held = held(&env, &escrow)?;
        let kill_fee = if deal.delivered_at.is_some() {
            deal.terms.kill_fee.min(held)
        } else {
            0
        };
        // When both sides are due money, one that can't be paid gives up its own share. Otherwise either
        // could hold the other's by making its own payment fail, as dropping a trustline does.
        let shares: &[i128] = if kill_fee > 0 { &[kill_fee, 0, held] } else { &[0] };
        let Some(paid) = shares.iter().copied().find(|share| pay_out(&env, &escrow, &deal, held, *share)) else {
            return Err(Error::CannotPay);
        };
        let state = if paid > 0 { State::Settled } else { State::Refunded };
        let creator_signed = deal.delivered_at.is_some() || deal.disputed_by.as_ref() == Some(&deal.creator);
        Ok(finish(&env, escrow, deal, state, paid, creator_signed))
    }

    pub fn deal(env: Env, escrow: Address) -> Result<Deal, Error> {
        load(&env, &escrow)
    }

    /// How `who`'s finished deals went as the creator. All zero for someone with none.
    pub fn creator_record(env: Env, who: Address) -> CreatorRecord {
        env.storage().persistent().get(&Key::Creator(who)).unwrap_or_default()
    }

    /// How `who`'s finished deals went as the brand. All zero for someone with none.
    pub fn brand_record(env: Env, who: Address) -> BrandRecord {
        env.storage().persistent().get(&Key::Brand(who)).unwrap_or_default()
    }

    /// The escrows of `who`'s finished deals as the creator, oldest first, up to 20 from number `from`.
    /// Read each one with `deal`.
    pub fn creator_deals(env: Env, who: Address, from: u32) -> Vec<Address> {
        page(&env, from, |n| Key::CreatorDeal(who.clone(), n))
    }

    /// The escrows of `who`'s finished deals as the brand, oldest first, up to 20 from number `from`.
    pub fn brand_deals(env: Env, who: Address, from: u32) -> Vec<Address> {
        page(&env, from, |n| Key::BrandDeal(who.clone(), n))
    }
}

fn page(env: &Env, from: u32, key: impl Fn(u32) -> Key) -> Vec<Address> {
    let mut found = Vec::new(env);
    for n in from..from.saturating_add(PAGE) {
        let Some(escrow) = env.storage().persistent().get(&key(n)) else {
            break;
        };
        found.push_back(escrow);
    }
    found
}

/// Ends a deal and writes it to both sides' records. Every final state goes through here, once.
///
/// It goes on the creator's record only if they signed a step of it. Anyone can fund an escrow that names a
/// creator who never agreed, so without this a stranger could put disputes on their record.
fn finish(env: &Env, escrow: Address, mut deal: Deal, state: State, paid: i128, creator_signed: bool) -> Deal {
    deal.state = state;
    // Anyone can send extra USDC to an escrow. It is paid out, but it isn't pay for the deal.
    deal.paid = paid.min(deal.amount);

    let store = env.storage().persistent();
    let completed = deal.state == State::Released;
    let brand_approved = completed && deal.approved_by.as_ref() == Some(&deal.brand);

    if creator_signed {
        let key = Key::Creator(deal.creator.clone());
        let mut creator: CreatorRecord = store.get(&key).unwrap_or_default();
        keep(env, &Key::CreatorDeal(deal.creator.clone(), creator.deals), &escrow);
        creator.deals += 1;
        creator.completed += u32::from(completed);
        creator.paid += deal.paid;
        creator.delivered += u32::from(deal.delivered_at.is_some());
        creator.on_time += u32::from(deal.on_time);
        creator.first_try += u32::from(brand_approved && deal.changes_asked == 0);
        creator.disputed += u32::from(deal.disputed_at.is_some());
        keep(env, &key, &creator);
    }

    let key = Key::Brand(deal.brand.clone());
    let mut brand: BrandRecord = store.get(&key).unwrap_or_default();
    keep(env, &Key::BrandDeal(deal.brand.clone(), brand.deals), &escrow);
    brand.deals += 1;
    brand.completed += u32::from(completed);
    if let (true, Some(delivered), Some(approved)) = (brand_approved, deal.delivered_at, deal.approved_at) {
        brand.reviewed += 1;
        brand.review_secs += approved - delivered;
    }
    brand.silent += u32::from(completed && !brand_approved);
    brand.disputes_opened += u32::from(deal.disputed_by.as_ref() == Some(&deal.brand));
    keep(env, &key, &brand);

    save(env, escrow, deal)
}

fn instance<T: soroban_sdk::TryFromVal<Env, Val>>(env: &Env, key: &Key) -> T {
    env.storage().instance().get(key).unwrap()
}

/// Whether delivered work is waiting for the brand and its time to review has run out.
fn review_over(env: &Env, deal: &Deal) -> bool {
    deal.state == State::Delivered
        && deal
            .delivered_at
            .is_some_and(|at| env.ledger().timestamp() >= at.saturating_add(deal.terms.review_secs))
}

fn load(env: &Env, escrow: &Address) -> Result<Deal, Error> {
    env.storage()
        .persistent()
        .get(&Key::Deal(escrow.clone()))
        .ok_or(Error::DealNotFound)
}

fn keep(env: &Env, key: &Key, value: &impl IntoVal<Env, Val>) {
    env.storage().persistent().set(key, value);
    env.storage().persistent().extend_ttl(key, TTL_RENEW_BELOW, TTL);
}

fn save(env: &Env, escrow: Address, deal: Deal) -> Deal {
    keep(env, &Key::Deal(escrow.clone()), &deal);
    env.storage().instance().extend_ttl(TTL_RENEW_BELOW, TTL);
    DealChanged { escrow, state: deal.state }.publish(env);
    deal
}

fn held(env: &Env, escrow: &Address) -> Result<i128, Error> {
    let held = TokenClient::new(env, &instance(env, &Key::Usdc)).balance(escrow);
    if held > 0 {
        Ok(held)
    } else {
        Err(Error::NothingHeld)
    }
}

/// Empties a disputed escrow: `to_creator` of the `held` USDC goes to the creator and the rest to the brand.
/// The escrow takes Trustless Work's fee out of both. False, with nothing moved, when one of them can't be paid.
fn pay_out(env: &Env, escrow: &Address, deal: &Deal, held: i128, to_creator: i128) -> bool {
    // The escrow refuses a zero amount, so a side that gets nothing is left out.
    let mut shares = Map::new(env);
    for (who, amount) in [(&deal.creator, to_creator), (&deal.brand, held - to_creator)] {
        if amount > 0 {
            shares.set(who.clone(), amount);
        }
    }
    // The fee account is Trustless Work's own. If it ever can't be paid, the fee stays with the people in the
    // deal: nobody else's account may lock their money.
    let payee = if to_creator > 0 { &deal.creator } else { &deal.brand };
    let client = escrow::Client::new(env, escrow);
    [&instance::<Address>(env, &Key::FeeTo), payee].into_iter().any(|fee_to| {
        matches!(
            client.try_resolve_dispute(&env.current_contract_address(), fee_to, &shares),
            Ok(Ok(_))
        )
    })
}
