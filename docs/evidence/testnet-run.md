# Every way a deal can end, on Stellar testnet

Run on 2026-12-23. `EVRA_EVIDENCE=1 npm run test:live -- tests/live/every-ending.test.ts` repeats it with new accounts and rewrites this page.

**Real:** the contracts, Circle's test USDC, the escrows, and the signatures, which the network checked.
**Not real:** the people. The test makes the passkeys in software, with the same kind of key and signature a phone makes. It also shortens the windows it has to wait for to 40 seconds. In the app they are days.

- Deal Terms contract: [`CC4L…H3P4`](https://stellar.expert/explorer/testnet/contract/CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4)
- Dispute gate: [`CCMA…VD2B`](https://stellar.expert/explorer/testnet/contract/CCMASCMCRA722LJ3BW7BFBRJ6RZATYD2L3ZTSTNCSK72M3XXBZC3VD2B)

## Accounts

| Who | Account | Signs with |
| --- | --- | --- |
| Brand A | [`CCQF…CJQH`](https://stellar.expert/explorer/testnet/contract/CCQFHMBODNWXOV2U6KGRCP62JQ7AJRNUM2Y444UX3UVWWMFDEFBUCJQH) | Passkey |
| Creator A | [`CAMX…P3O3`](https://stellar.expert/explorer/testnet/contract/CAMXW7CYMJOCHBREB5RANWNOM5PZPVK5JTK6GGI2JJXMMMS2SIG3P3O3) | Passkey |
| Brand B | [`CA4W…3L6Q`](https://stellar.expert/explorer/testnet/contract/CA4WV23VUQXSJYI5LPKXB5DKCD7JYT5ICQWM4E3S62CAJWICFC623L6Q) | Passkey |
| Creator B | [`CAL2…RHMK`](https://stellar.expert/explorer/testnet/contract/CAL2PVGSZUNAIBPX4GOVHBKJXRWKAX4AFDIZ2FYWSFBQUNRJLPJKRHMK) | Passkey, then the backup passkey |
| Brand C | [`CC2W…W5XT`](https://stellar.expert/explorer/testnet/contract/CC2W3NBFQFPC53E2QA462XQ3J27E35EVCB2C3ESMUUWIPJPDSLROW5XT) | Passkey |
| Creator C | [`GCPP…LKME`](https://stellar.expert/explorer/testnet/account/GCPPAEEEP2UAXDWQYTCQDOHLMLPG2ADBWB2MXGE6OOXJD5YIE3W4LKME) | Stellar wallet |

| Step | Signed by | Transaction |
| --- | --- | --- |
| Creates Creator A's account, with the passkey as its only signer | A one-time address | [`baedf84f3d…`](https://stellar.expert/explorer/testnet/tx/baedf84f3d5337dbb591794055aa079e02edf38e0aa8140799c044f9ce55a4b8) |
| Creates Creator B's account, with the passkey as its only signer | A one-time address | [`ff6a3e3e89…`](https://stellar.expert/explorer/testnet/tx/ff6a3e3e89d2989e474201e86d24bccb097111333bacd419ce5b0600bbffe8b7) |
| Creates Brand A's account, with the passkey as its only signer | A one-time address | [`e9ade6e7f5…`](https://stellar.expert/explorer/testnet/tx/e9ade6e7f5300308cd9e12df037da202721c7324c202fe871ab2f9ae31130f15) |
| Creates Brand C's account, with the passkey as its only signer | A one-time address | [`fac0b6d265…`](https://stellar.expert/explorer/testnet/tx/fac0b6d265b3ad63bf3cd01c6d6a5290a50d094c51e90e48301aba00576a79e2) |
| Creates Brand B's account, with the passkey as its only signer | A one-time address | [`a09de908ff…`](https://stellar.expert/explorer/testnet/tx/a09de908ff9071444f5004f63d783cf63bee59fcddb659bb1a874d1f39f1c674) |
| Buys test USDC for Brand A | A one-time address | [`405b17a7b0…`](https://stellar.expert/explorer/testnet/tx/405b17a7b024e5a05b0f92f41d29223dbde2b55dc5fe329838f0553188e2ba43) |
| Buys test USDC for Brand B | A one-time address | [`460fa8e1d8…`](https://stellar.expert/explorer/testnet/tx/460fa8e1d83484923eddec4506915d6b876ea8454bdaa3c95f690d31f7173557) |
| Buys test USDC for Brand C | A one-time address | [`95b1feadf2…`](https://stellar.expert/explorer/testnet/tx/95b1feadf21d013c5d0086b127eb7df04bfa456521f1123a8af0c69dc42cd353) |
| Buys test USDC for Creator C | Creator C | [`fe858c366b…`](https://stellar.expert/explorer/testnet/tx/fe858c366bbd3135dfc3aa336d2b99cfdb03d9640cd4743ac78c5fe47ffe046e) |
| Adds a backup passkey to Creator B's account | Creator B, on the phone | [`4eeb29bf79…`](https://stellar.expert/explorer/testnet/tx/4eeb29bf79bfa12bc2d602797e6a5a21088817773082865f5635978d2822a0a5) |
| Removes the lost phone's passkey from Creator B's account | Creator B, with the backup passkey | [`1f5b307a9d…`](https://stellar.expert/explorer/testnet/tx/1f5b307a9dc596149e06cc3212405dcc40efff72803aae2c174b18558fa56137) |

## 1. The brand approves

The brand asks for one change first, which the terms allow. The creator is paid in full.

| Step | Signed by | Transaction |
| --- | --- | --- |
| Puts $400 in the escrow | Brand A | [`fd7e6a1227…`](https://stellar.expert/explorer/testnet/tx/fd7e6a1227b439ee51b5c4f56d32ac59b6b28df3e60617e8b2d26e94d5fc2efb) |
| Marks the work delivered | Creator A | [`fcb7714854…`](https://stellar.expert/explorer/testnet/tx/fcb7714854535de5a790b9a9866f70dd799d1c4cee7894420967bbd68b6f41cf) |
| Asks for a change | Brand A | [`23fb3d919d…`](https://stellar.expert/explorer/testnet/tx/23fb3d919dc7e90c6022bac540164c489f07a974f4190c00c2d08d7b1e7506ae) |
| Marks the work delivered again | Creator A | [`be79b9f598…`](https://stellar.expert/explorer/testnet/tx/be79b9f5988936c7d5721c56857695af43cd31358e74589b3feb508496aacfc6) |
| Approves the work | Brand A | [`1fe0ed17ae…`](https://stellar.expert/explorer/testnet/tx/1fe0ed17ae49776c3da8914765c14a542e5c1f01486e40dfac0528d0735fccd1) |
| Releases the payment | Creator A | [`8c5e524c82…`](https://stellar.expert/explorer/testnet/tx/8c5e524c824f55e7de822ee518be0ff8f4088205e6932e027d395cae1ddfcff0) |

**Ended:** $400 to the creator. Escrow: [`CBKB…QYFA`](https://stellar.expert/explorer/testnet/contract/CBKB5MCPDD57BLOE55JVOQVXYGCK2T4CIDSJH666E7KZTEA4F6ANQYFA)

## 2. The brand never answers

The review window is 40 seconds here. Once it is over, the creator approves and is paid in full. Nobody else has to act.

| Step | Signed by | Transaction |
| --- | --- | --- |
| Puts $250 in the escrow | Brand A | [`c14ee0f34d…`](https://stellar.expert/explorer/testnet/tx/c14ee0f34d5b701ad35963f88daa31d79db5094edf0801ce1de60e5a4682634a) |
| Marks the work delivered | Creator A | [`7a401feaff…`](https://stellar.expert/explorer/testnet/tx/7a401feaffb3c10b1a54cb6f1f064836e6a0fd9b6810729f3aa5ce3122e6ecd1) |
| Approves, because the review window is over | Creator A | [`d27af87554…`](https://stellar.expert/explorer/testnet/tx/d27af8755418236cdad39feb9d1115bc56590cc098d785d817ac900d53972b0d) |
| Releases the payment | Creator A | [`24963fe0ac…`](https://stellar.expert/explorer/testnet/tx/24963fe0ac280f4ae83013842e12395ec5b8ffc9dccdef50c8c29a00c4376fb4) |

**Ended:** $250 to the creator. Escrow: [`CA4U…VRSL`](https://stellar.expert/explorer/testnet/contract/CA4U4PX2LYY7TXFMEFJDZOPMVRNENABUGVSQLZFKZS3FTRHPFVIPVRSL)

## 3. Both sides sign a split, and the creator has lost their phone

The creator's first device is removed in the middle of the deal. The backup passkey carries on with the same account and the same escrow.

| Step | Signed by | Transaction |
| --- | --- | --- |
| Puts $300 in the escrow | Brand B | [`c7d977b05c…`](https://stellar.expert/explorer/testnet/tx/c7d977b05cc5ded22ea24f9ac93f164e03284601a80bc7b298d1112159fd4288) |
| Marks the work delivered | Creator B, on the phone | [`81249aba63…`](https://stellar.expert/explorer/testnet/tx/81249aba630bdd32fe0854c33725212afe92320b4941673b37bc3c664bcf6e79) |
| Opens a dispute | Brand B | [`d6c09652b0…`](https://stellar.expert/explorer/testnet/tx/d6c09652b019e90f097e7c4e42b1ebcf9e9cf09e876933804169e4b247e57346) |
| Accepts the 60% split the creator signed. One transaction carries both signatures | Brand B and Creator B, with the backup passkey | [`224c51c7a6…`](https://stellar.expert/explorer/testnet/tx/224c51c7a64936e01b50141e7364b348b0c40e808ad7972c64d021e5055f508b) |

**Ended:** $180 to the creator, $120 back to the brand. Escrow: [`CALV…QDLR`](https://stellar.expert/explorer/testnet/contract/CALVIXAGKTRKHWXIXDLYU4IWQZDG5YQGNFBKT5WZJ4UL7D4JPYD5QDLR)

## 4. Nobody agrees, and the work was delivered

The time to agree is 40 seconds here. Then the kill fee from the terms goes to the creator and the rest goes back.

| Step | Signed by | Transaction |
| --- | --- | --- |
| Puts $300 in the escrow | Brand B | [`cfc1e1355d…`](https://stellar.expert/explorer/testnet/tx/cfc1e1355dcc1271731545ea0b233f5973a01408fd16cb82fab0c1692236bded) |
| Marks the work delivered | Creator B, with the backup passkey | [`d91ceaf19f…`](https://stellar.expert/explorer/testnet/tx/d91ceaf19fb3d7f06b0a23d4688450d874490fe81f790393bae866df18523b0c) |
| Opens a dispute | Brand B | [`3ea3082f52…`](https://stellar.expert/explorer/testnet/tx/3ea3082f5277131d35c7abd82a7ea4a5d123b959298809131dee02e3c39dbb83) |
| Applies the default | A stranger's address, because anyone may | [`b81accd758…`](https://stellar.expert/explorer/testnet/tx/b81accd75898127e66861eb74171f41a00ef10f40646bd3809a890cf9d3ddc9c) |

**Ended:** $90 to the creator, $210 back to the brand. Escrow: [`CDQO…QCWV`](https://stellar.expert/explorer/testnet/contract/CDQOHDCB5VA5CI3PSQLVABOFFQQKLBDR7VV6JFZF3U3QB5YKKU2IQCWV)

## 5. Nobody agrees, and nothing was delivered

The time to agree is 40 seconds here. Then everything goes back to the brand.

| Step | Signed by | Transaction |
| --- | --- | --- |
| Puts $200 in the escrow | Brand C | [`1acc975f4c…`](https://stellar.expert/explorer/testnet/tx/1acc975f4cbf001e2c7946aaa27e19954fe1741b2264297b62b9a5528e648c23) |
| Opens a dispute | Creator C | [`4fff9fd8a4…`](https://stellar.expert/explorer/testnet/tx/4fff9fd8a4e5bbccbc13a861d0cd698e27032c43d31d66278cb4b0688cd05e64) |
| Applies the default | A stranger's address, because anyone may | [`960f713250…`](https://stellar.expert/explorer/testnet/tx/960f713250f2032197a40ca77d03f2c120081043bff6efc52bac251645a110de) |

**Ended:** $200 back to the brand. Escrow: [`CBVE…OLDV`](https://stellar.expert/explorer/testnet/contract/CBVEWOXJUMETCHRMQO7EPYJY63M6ML4UB3N5SXKUAQSNZQSII5C5OLDV)

## 6. The creator uses a Stellar wallet

The same deal, with an ordinary Stellar account on one side.

| Step | Signed by | Transaction |
| --- | --- | --- |
| Puts $200 in the escrow | Brand C | [`11c84d9a3a…`](https://stellar.expert/explorer/testnet/tx/11c84d9a3a734c223d77f9d112173032aa384c6c8078f7877127ac07345d3efa) |
| Marks the work delivered | Creator C | [`f4c2ab7715…`](https://stellar.expert/explorer/testnet/tx/f4c2ab7715fd2be4f2d017226b1172a641eaa3fffaa616d7c206d6775a31a8ef) |
| Approves the work | Brand C | [`4a98ddee82…`](https://stellar.expert/explorer/testnet/tx/4a98ddee8289716ad96a5a30efcd23e1d540bccdb48dfddf537d6981be2d6b8e) |
| Releases the payment | Creator C | [`34972e6463…`](https://stellar.expert/explorer/testnet/tx/34972e64633ff78d2ba5912a5080b82a651fda8ba04fcc7ada6241a308c78c8f) |

**Ended:** $200 to the creator. Escrow: [`CD3P…AMFC`](https://stellar.expert/explorer/testnet/contract/CD3PVV5T2PNJTH5GIEAWRJREYETOZUL7EMKD2WHWCDKNDFNWMQHPAMFC)

## What the contract wrote down

Read from the contract after the run. Trustless Work keeps 0.3% of every payout, so a creator receives slightly less than the amount recorded.

| Creator | Deals | Paid in full | Total paid | On time | Approved first time | Disputes |
| --- | --- | --- | --- | --- | --- | --- |
| Creator A | 2 | 2 | $650 | 2 of 2 | 0 | 0 |
| Creator B | 2 | 0 | $270 | 2 of 2 | 0 | 2 |
| Creator C | 2 | 1 | $200 | 1 of 1 | 1 | 1 |

| Brand | Deals | Paid in full | Average time to approve | Never answered | Disputes opened |
| --- | --- | --- | --- | --- | --- |
| Brand A | 2 | 2 | 10 seconds | 1 | 0 |
| Brand B | 2 | 0 | none yet | 0 | 2 |
| Brand C | 2 | 1 | 10 seconds | 0 | 0 |

Anyone can read the same numbers with the Stellar CLI. This changes nothing and costs nothing:

```sh
stellar contract invoke --network testnet --source-account GCPPAEEEP2UAXDWQYTCQDOHLMLPG2ADBWB2MXGE6OOXJD5YIE3W4LKME --send no \
  --id CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4 -- creator_record --who CAMXW7CYMJOCHBREB5RANWNOM5PZPVK5JTK6GGI2JJXMMMS2SIG3P3O3
stellar contract invoke --network testnet --source-account GCPPAEEEP2UAXDWQYTCQDOHLMLPG2ADBWB2MXGE6OOXJD5YIE3W4LKME --send no \
  --id CC4L2PIIZMJ7KJZZZYQMGSGZ64JWJITOOR3TIHSSGX36WH7IVI57H3P4 -- brand_record --who CCQFHMBODNWXOV2U6KGRCP62JQ7AJRNUM2Y444UX3UVWWMFDEFBUCJQH
```
