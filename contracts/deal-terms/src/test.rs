//! Every settlement path, run against Trustless Work's real escrow.
extern crate std;

use dispute_gate::{DisputeGate, DisputeGateClient};
use soroban_sdk::{
    contract, contractimpl,
    testutils::{Address as _, Ledger as _},
    token::{StellarAssetClient, TokenClient},
    vec, Address, Bytes, BytesN, Env, String,
};

use crate::{escrow, DealTerms, DealTermsClient, Error, State, Terms};

const USDC: i128 = 10_000_000; // one test USDC, 7 decimals
const AMOUNT: i128 = 650 * USDC;
const KILL_FEE: i128 = 100 * USDC;
const REVIEW: u64 = 3 * 86_400;
const DISPUTE: u64 = 7 * 86_400;

/// Trustless Work keeps 0.3% of whatever leaves the escrow.
fn net(gross: i128) -> i128 {
    gross - gross * 30 / 10_000
}

/// The hash of the escrow code the deals are allowed to use.
fn escrow_code(env: &Env) -> BytesN<32> {
    env.crypto().sha256(&Bytes::from_slice(env, escrow::WASM)).to_bytes()
}

struct World<'a> {
    env: Env,
    terms: DealTermsClient<'a>,
    gate: Address,
    escrow: escrow::Client<'a>,
    usdc: TokenClient<'a>,
    brand: Address,
    creator: Address,
    fee_to: Address,
}

impl World<'_> {
    fn new() -> Self {
        let env = Env::default();
        // The escrow asks the brand and the creator for their signature inside our calls.
        env.mock_all_auths_allowing_non_root_auth();

        let [brand, creator, fee_to] = [(); 3].map(|_| Address::generate(&env));
        let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
        StellarAssetClient::new(&env, &sac.address()).mint(&brand, &(1_000 * USDC));

        // The gate and the Deal Terms contract each need the other's address.
        let terms_id = Address::generate(&env);
        let gate = env.register(DisputeGate, (terms_id.clone(),));
        env.register_at(
            &terms_id,
            DealTerms,
            (gate.clone(), fee_to.clone(), sac.address(), escrow_code(&env)),
        );

        let world = World {
            terms: DealTermsClient::new(&env, &terms_id),
            escrow: escrow::Client::new(&env, &env.register(escrow::WASM, ())),
            usdc: TokenClient::new(&env, &sac.address()),
            gate,
            brand,
            creator,
            fee_to,
            env,
        };
        world.escrow.initialize_escrow(&world.props());
        world
    }

    /// An escrow set up the way a deal needs: we approve and resolve, the creator is paid.
    fn props(&self) -> escrow::Escrow {
        let text = |s| String::from_str(&self.env, s);
        escrow::Escrow {
            engagement_id: text("deal-1"),
            title: text("One Reel"),
            description: text("One Reel, usage rights for 30 days"),
            amount: AMOUNT,
            platform_fee: 0,
            receiver_memo: 0,
            roles: escrow::Roles {
                approver: self.terms.address.clone(),
                dispute_resolver: self.terms.address.clone(),
                platform: self.gate.clone(),
                service_provider: self.creator.clone(),
                release_signer: self.creator.clone(),
                receiver: self.creator.clone(),
            },
            milestones: vec![
                &self.env,
                escrow::Milestone {
                    description: text("One Reel"),
                    status: text("pending"),
                    evidence: text(""),
                    approved: false,
                },
            ],
            flags: escrow::Flags {
                disputed: false,
                released: false,
                resolved: false,
            },
            trustline: escrow::Trustline {
                address: self.usdc.address.clone(),
            },
        }
    }

    fn deal_terms(&self) -> Terms {
        Terms {
            review_secs: REVIEW,
            dispute_secs: DISPUTE,
            kill_fee: KILL_FEE,
        }
    }

    fn fund(&self) {
        self.terms
            .fund(&self.escrow.address, &self.brand, &self.creator, &self.deal_terms());
    }

    fn funded() -> Self {
        let world = Self::new();
        world.fund();
        world
    }

    fn delivered() -> Self {
        let world = Self::funded();
        world.terms.deliver(&world.escrow.address);
        world
    }

    fn pass(&self, secs: u64) {
        self.env.ledger().with_mut(|l| l.timestamp += secs);
    }

    fn state(&self) -> State {
        self.terms.deal(&self.escrow.address).state
    }

    /// What the creator, the brand, the escrow and Trustless Work each hold.
    fn held(&self) -> [i128; 4] {
        [&self.creator, &self.brand, &self.escrow.address, &self.fee_to].map(|a| self.usdc.balance(a))
    }

    /// Who signed the last call. Read it before any other call, which would replace it.
    fn signers(&self) -> std::vec::Vec<Address> {
        self.env.auths().into_iter().map(|(who, _)| who).collect()
    }
}

const BRAND_START: i128 = 1_000 * USDC;
const FEE: i128 = AMOUNT - (AMOUNT - AMOUNT * 30 / 10_000);

#[test]
fn funding_moves_the_amount_into_the_escrow() {
    let w = World::funded();
    assert_eq!(w.signers(), core::slice::from_ref(&w.brand));
    assert_eq!(w.held(), [0, BRAND_START - AMOUNT, AMOUNT, 0]);
    assert_eq!(w.state(), State::Funded);
}

#[test]
fn the_brand_approves_and_the_creator_is_paid() {
    let w = World::delivered();
    w.terms.approve(&w.escrow.address, &w.brand);
    assert_eq!(w.state(), State::Approved);
    w.terms.release(&w.escrow.address);
    assert_eq!(w.state(), State::Released);
    assert_eq!(w.held(), [net(AMOUNT), BRAND_START - AMOUNT, 0, FEE]);
}

#[test]
fn the_brand_may_approve_before_delivery_is_marked() {
    let w = World::funded();
    w.terms.approve(&w.escrow.address, &w.brand);
    assert_eq!(w.state(), State::Approved);
}

#[test]
fn a_silent_brand_cannot_hold_the_payment_past_the_review_window() {
    let w = World::delivered();
    w.pass(REVIEW - 1);
    assert_eq!(w.terms.try_approve(&w.escrow.address, &w.creator), Err(Ok(Error::ReviewWindowOpen)));
    w.pass(1);
    w.terms.approve(&w.escrow.address, &w.creator);
    w.terms.release(&w.escrow.address);
    assert_eq!(w.held(), [net(AMOUNT), BRAND_START - AMOUNT, 0, FEE]);
}

#[test]
fn the_creator_cannot_approve_work_they_never_delivered() {
    let w = World::funded();
    w.pass(REVIEW * 10);
    assert_eq!(w.terms.try_approve(&w.escrow.address, &w.creator), Err(Ok(Error::WrongState)));
}

#[test]
fn nothing_is_released_before_approval() {
    let w = World::delivered();
    assert_eq!(w.terms.try_release(&w.escrow.address), Err(Ok(Error::WrongState)));
    assert_eq!(w.held()[2], AMOUNT);
}

#[test]
fn a_dispute_settles_by_a_split_both_sides_sign() {
    let w = World::delivered();
    w.terms.dispute(&w.escrow.address, &w.brand);
    assert_eq!(w.state(), State::Disputed);
    assert!(w.escrow.get_escrow().flags.disputed);

    w.terms.settle(&w.escrow.address, &7_000);
    let signers = w.signers();
    assert!(signers.contains(&w.brand) && signers.contains(&w.creator));
    assert_eq!(w.state(), State::Settled);
    let (creator, brand) = (AMOUNT * 70 / 100, AMOUNT * 30 / 100);
    assert_eq!(w.held(), [net(creator), BRAND_START - AMOUNT + net(brand), 0, FEE]);
}

#[test]
fn a_split_is_a_share_of_the_whole() {
    let w = World::delivered();
    w.terms.dispute(&w.escrow.address, &w.creator);
    assert_eq!(w.terms.try_settle(&w.escrow.address, &10_001), Err(Ok(Error::BadSplit)));
    w.terms.settle(&w.escrow.address, &0);
    assert_eq!(w.held(), [0, BRAND_START - FEE, 0, FEE]);
}

#[test]
fn a_split_needs_an_open_dispute() {
    let w = World::delivered();
    assert_eq!(w.terms.try_settle(&w.escrow.address, &5_000), Err(Ok(Error::WrongState)));
}

#[test]
fn after_the_deadline_anyone_applies_the_default_and_delivered_work_earns_the_kill_fee() {
    let w = World::delivered();
    w.terms.dispute(&w.escrow.address, &w.brand);
    w.pass(DISPUTE - 1);
    assert_eq!(w.terms.try_apply_default(&w.escrow.address), Err(Ok(Error::DisputeWindowOpen)));
    w.pass(1);
    w.terms.apply_default(&w.escrow.address);
    assert_eq!(w.signers(), []);
    assert_eq!(w.state(), State::Settled);
    assert_eq!(w.held(), [net(KILL_FEE), BRAND_START - AMOUNT + net(AMOUNT - KILL_FEE), 0, FEE]);
}

#[test]
fn the_default_refunds_the_brand_when_delivery_was_never_marked() {
    let w = World::funded();
    w.terms.dispute(&w.escrow.address, &w.brand);
    w.pass(DISPUTE);
    w.terms.apply_default(&w.escrow.address);
    assert_eq!(w.state(), State::Refunded);
    assert_eq!(w.held(), [0, BRAND_START - FEE, 0, FEE]);
}

#[test]
fn the_default_needs_an_open_dispute() {
    let w = World::delivered();
    w.pass(DISPUTE * 10);
    assert_eq!(w.terms.try_apply_default(&w.escrow.address), Err(Ok(Error::WrongState)));
}

#[test]
fn the_brand_cannot_dispute_once_the_review_window_has_passed() {
    let w = World::delivered();
    w.pass(REVIEW);
    assert_eq!(w.terms.try_dispute(&w.escrow.address, &w.brand), Err(Ok(Error::ReviewWindowPassed)));
    // The creator is paid in full, and may still open a dispute of their own.
    w.terms.approve(&w.escrow.address, &w.creator);
    w.terms.release(&w.escrow.address);
    assert_eq!(w.held(), [net(AMOUNT), BRAND_START - AMOUNT, 0, FEE]);

    let w = World::delivered();
    w.pass(REVIEW);
    w.terms.dispute(&w.escrow.address, &w.creator);
    assert_eq!(w.state(), State::Disputed);
}

#[test]
fn the_brand_can_dispute_until_the_last_second_of_the_window_and_any_time_before_delivery() {
    let w = World::delivered();
    w.pass(REVIEW - 1);
    w.terms.dispute(&w.escrow.address, &w.brand);
    assert_eq!(w.state(), State::Disputed);

    let w = World::funded();
    w.pass(REVIEW * 10);
    w.terms.dispute(&w.escrow.address, &w.brand);
    assert_eq!(w.state(), State::Disputed);
}

#[test]
fn approved_work_cannot_be_disputed() {
    let w = World::delivered();
    w.terms.approve(&w.escrow.address, &w.brand);
    assert_eq!(w.terms.try_dispute(&w.escrow.address, &w.brand), Err(Ok(Error::WrongState)));
}

#[test]
fn disputed_work_cannot_be_approved() {
    let w = World::delivered();
    w.terms.dispute(&w.escrow.address, &w.brand);
    w.pass(REVIEW);
    assert_eq!(w.terms.try_approve(&w.escrow.address, &w.creator), Err(Ok(Error::WrongState)));
    assert_eq!(w.terms.try_approve(&w.escrow.address, &w.brand), Err(Ok(Error::WrongState)));
}

#[test]
fn a_dispute_the_creator_raised_on_the_escrow_itself_still_settles() {
    let w = World::delivered();
    w.escrow.dispute_escrow(&w.creator);
    w.terms.dispute(&w.escrow.address, &w.brand);
    w.terms.settle(&w.escrow.address, &5_000);
    assert_eq!(w.state(), State::Settled);
}

#[test]
fn a_stranger_cannot_approve_or_dispute() {
    let w = World::delivered();
    let stranger = Address::generate(&w.env);
    assert_eq!(w.terms.try_approve(&w.escrow.address, &stranger), Err(Ok(Error::NotAParty)));
    assert_eq!(w.terms.try_dispute(&w.escrow.address, &stranger), Err(Ok(Error::NotAParty)));
}

#[test]
fn only_the_creator_signs_delivery_and_release() {
    let w = World::funded();
    w.terms.deliver(&w.escrow.address);
    assert_eq!(w.signers(), core::slice::from_ref(&w.creator));
    assert_eq!(w.terms.try_deliver(&w.escrow.address), Err(Ok(Error::WrongState)));
    w.terms.approve(&w.escrow.address, &w.brand);
    w.terms.release(&w.escrow.address);
    assert_eq!(w.signers(), core::slice::from_ref(&w.creator));
}

#[test]
fn an_escrow_is_funded_once() {
    let w = World::funded();
    assert_eq!(
        w.terms.try_fund(&w.escrow.address, &w.brand, &w.creator, &w.deal_terms()),
        Err(Ok(Error::DealExists))
    );
}

#[test]
fn terms_must_make_sense() {
    let w = World::new();
    let try_fund = |terms: Terms, creator: &Address| w.terms.try_fund(&w.escrow.address, &w.brand, creator, &terms);
    assert_eq!(
        try_fund(
            Terms {
                review_secs: 0,
                ..w.deal_terms()
            },
            &w.creator
        ),
        Err(Ok(Error::BadTerms))
    );
    assert_eq!(
        try_fund(
            Terms {
                dispute_secs: 0,
                ..w.deal_terms()
            },
            &w.creator
        ),
        Err(Ok(Error::BadTerms))
    );
    assert_eq!(
        try_fund(
            Terms {
                kill_fee: -1,
                ..w.deal_terms()
            },
            &w.creator
        ),
        Err(Ok(Error::BadTerms))
    );
    assert_eq!(
        try_fund(
            Terms {
                kill_fee: AMOUNT + 1,
                ..w.deal_terms()
            },
            &w.creator
        ),
        Err(Ok(Error::BadTerms))
    );
    assert_eq!(w.held()[2], 0);
}

/// Each case changes one thing a deal depends on; funding must refuse them all.
#[test]
fn an_escrow_we_do_not_control_is_refused() {
    let cases: [fn(&World, &mut escrow::Escrow); 8] = [
        |w, p| p.roles.approver = Address::generate(&w.env),
        |w, p| p.roles.dispute_resolver = Address::generate(&w.env),
        |w, p| p.roles.platform = Address::generate(&w.env),
        |w, p| p.roles.release_signer = Address::generate(&w.env),
        |w, p| p.roles.receiver = Address::generate(&w.env),
        |w, p| p.trustline.address = w.env.register_stellar_asset_contract_v2(Address::generate(&w.env)).address(),
        |_, p| p.platform_fee = 100,
        |_, p| p.milestones.push_back(p.milestones.get_unchecked(0)),
    ];
    for change in cases {
        let w = World::new();
        let mut props = w.props();
        change(&w, &mut props);
        let other = escrow::Client::new(&w.env, &w.env.register(escrow::WASM, ()));
        other.initialize_escrow(&props);
        assert_eq!(
            w.terms.try_fund(&other.address, &w.brand, &w.creator, &w.deal_terms()),
            Err(Ok(Error::EscrowNotOurs))
        );
    }
}

#[test]
fn the_brand_and_the_creator_are_different_people() {
    let w = World::new();
    let mut props = w.props();
    props.roles.service_provider = w.brand.clone();
    props.roles.release_signer = w.brand.clone();
    props.roles.receiver = w.brand.clone();
    let other = escrow::Client::new(&w.env, &w.env.register(escrow::WASM, ()));
    other.initialize_escrow(&props);
    assert_eq!(
        w.terms.try_fund(&other.address, &w.brand, &w.brand, &w.deal_terms()),
        Err(Ok(Error::BadTerms))
    );
}

#[test]
fn only_deal_terms_can_raise_the_gate() {
    let w = World::funded();
    let env = Env::default(); // no mocked signatures here
    let gate = env.register(DisputeGate, (Address::generate(&env),));
    assert!(DisputeGateClient::new(&env, &gate).try_raise(&Address::generate(&env)).is_err());
    assert!(!w.escrow.get_escrow().flags.disputed);
}

/// Answers like an escrow set up correctly, and takes no money.
#[contract]
struct FakeEscrow;

#[contractimpl]
impl FakeEscrow {
    pub fn __constructor(env: Env, props: escrow::Escrow) {
        env.storage().instance().set(&0u32, &props);
    }
    pub fn get_escrow(env: Env) -> escrow::Escrow {
        env.storage().instance().get(&0u32).unwrap()
    }
    pub fn fund_escrow(_env: Env, _signer: Address, _expected: escrow::Escrow, _amount: i128) {}
}

#[test]
fn a_look_alike_escrow_is_refused() {
    let w = World::new();
    let fake = w.env.register(FakeEscrow, (w.props(),));
    assert_eq!(
        w.terms.try_fund(&fake, &w.brand, &w.creator, &w.deal_terms()),
        Err(Ok(Error::EscrowNotOurs))
    );
    let nothing = Address::generate(&w.env);
    assert_eq!(
        w.terms.try_fund(&nothing, &w.brand, &w.creator, &w.deal_terms()),
        Err(Ok(Error::EscrowNotOurs))
    );
}

#[test]
fn a_release_made_on_the_escrow_itself_can_be_recorded_by_anyone() {
    let w = World::delivered();
    w.terms.approve(&w.escrow.address, &w.brand);
    w.escrow.release_funds(&w.creator, &w.fee_to);
    assert_eq!(w.state(), State::Approved);
    let paid = w.held();
    w.terms.release(&w.escrow.address);
    assert_eq!(w.signers(), []);
    assert_eq!(w.state(), State::Released);
    assert_eq!(w.held(), paid);
}

#[test]
fn approved_work_is_paid_even_if_the_creator_flagged_the_escrow() {
    for flag_first in [true, false] {
        let w = World::delivered();
        if flag_first {
            w.escrow.dispute_escrow(&w.creator);
        }
        w.terms.approve(&w.escrow.address, &w.brand);
        if !flag_first {
            w.escrow.dispute_escrow(&w.creator);
        }
        w.terms.release(&w.escrow.address);
        assert_eq!(w.signers(), core::slice::from_ref(&w.creator));
        assert_eq!(w.state(), State::Released);
        assert_eq!(w.held(), [net(AMOUNT), BRAND_START - AMOUNT, 0, FEE]);
    }
}
