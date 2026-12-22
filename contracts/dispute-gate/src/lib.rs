//! Raises the dispute flag on a Trustless Work escrow, and does nothing else.
//!
//! The escrow refuses a dispute raised by its own dispute resolver, and the Deal Terms contract is
//! that resolver. So this contract holds the escrow's `platform` role and raises the flag when the
//! Deal Terms contract asks. It exposes none of the platform's other powers (changing the escrow's
//! properties, taking a fee), so nobody holds them.
#![no_std]

use soroban_sdk::{contract, contractimpl, symbol_short, vec, Address, Env, IntoVal, Symbol};

const DEAL_TERMS: Symbol = symbol_short!("terms");

#[contract]
pub struct DisputeGate;

#[contractimpl]
impl DisputeGate {
    pub fn __constructor(env: Env, deal_terms: Address) {
        env.storage().instance().set(&DEAL_TERMS, &deal_terms);
    }

    /// Flags `escrow` as disputed. Only the Deal Terms contract may call this.
    pub fn raise(env: Env, escrow: Address) {
        let deal_terms: Address = env.storage().instance().get(&DEAL_TERMS).unwrap();
        deal_terms.require_auth();
        let me = env.current_contract_address();
        env.invoke_contract::<()>(&escrow, &Symbol::new(&env, "dispute_escrow"), vec![&env, me.into_val(&env)]);
    }
}
