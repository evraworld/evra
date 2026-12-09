export type Lang = "en" | "ar";

const en = {
  nav: {
    home: "home",
    career: "career",
    waitlist: "waitlist",
  },
  footer: {
    pages: "PAGES",
    socials: "SOCIALS",
    home: "HOME",
    career: "CAREER",
    waitlist: "WAITLIST",
    privacy: "PRIVACY",
    cookies: "COOKIES",
    x: "X (TWITTER)",
  },
  waitlist: {
    earlyAccess: "Early Access",
    title: "WAITLIST",
    imA: "I\u2019M A",
    creator: "CREATOR",
    brand: "BRAND",
    name: "NAME",
    namePh: "Your name",
    email: "EMAIL",
    emailPh: "you@email.com",
    username: "USERNAME",
    handlePh: "@handle",
    submit: "SUBMIT",
    joining: "JOINING\u2026",
    errRole: "Choose creator or brand first.",
    errEmail: "Enter a valid email address.",
    errHandle: "Add at least one username.",
    errGeneric: "Something went wrong.",
    printing: "PRINTING YOUR CARD\u2026",
    shareSpot: "// SHARE YOUR SPOT",
    postX: "POST ON X",
    instagram: "INSTAGRAM",
    done: "DONE",
    copied: "Card copied. Paste it into your post (Ctrl/\u2318 + V).",
    saved: "Card saved. Attach it to your post.",
    savedIg: "Card saved. Upload it as a post or story on Instagram.",
    shareText: (num: string) =>
      `I'm ${num} on the EVRA waitlist. // Protection for your next deal.`,
    cardAlt: (name: string, num: string) =>
      `EVRA waitlist card for ${name}, ${num}`,
  },
  landing: {
    "kicker": "Private beta · Stellar testnet",
    "h1a": "Brand deals that",
    "h1b": "can’t ghost you.",
    "sub": "The brand locks the money before you post. Approve, and it’s released. Go silent, and the creator releases it after the review window.",
    "join": "Join the waitlist",
    "seeDeal": "See how a deal runs",
    "powered": "Powered by the Stellar blockchain",
    "scroll": "Scroll",
    "proof": "50+ creators and brands, 15+ countries",
    "proofSub": "Already on the waitlist.",
    "probKicker": "The problem",
    "probA": "Deals still run on DMs",
    "probB": "and trust.",
    "stats": [
      [
        "$32.55B",
        "spent on creator marketing in 2025"
      ],
      [
        "48%",
        "of creators are paid late"
      ],
      [
        "62%",
        "of creator pay goes to the top 10%"
      ]
    ],
    "gaps": [
      {
        "t": "Ghosting",
        "d": "Once the post is live, a brand can simply stop replying. More than a third of late-paid creators wait over a month."
      },
      {
        "t": "No track record",
        "d": "On-time, approved work lives in screenshots. A brand’s history of paying late lives nowhere."
      },
      {
        "t": "Wallet friction",
        "d": "Wallets and seed phrases stop creators and small brands before their first deal."
      }
    ],
    "dealKicker": "How a deal runs",
    "dealA": "Four steps.",
    "dealB": "No chasing.",
    "steps": [
      {
        "n": "01",
        "t": "The brand locks the money",
        "d": "The budget goes into an audited escrow on Stellar before any work starts."
      },
      {
        "n": "02",
        "t": "The creator delivers",
        "d": "The creator posts and marks the work delivered. The review window starts."
      },
      {
        "n": "03",
        "t": "The brand approves, or the window ends",
        "d": "The brand can approve at any time. If it stays silent past the window, the creator releases the money."
      },
      {
        "n": "04",
        "t": "Both records update",
        "d": "The outcome is written to a public record for the creator and for the brand."
      }
    ],
    "sim": {
      "label": "Example deal · test funds",
      "deal": "Glow Co. × Sara · 1 short video",
      "amount": "$650",
      "tabs": [
        "Brand approves",
        "Brand goes silent",
        "Dispute"
      ],
      "rows": [
        [
          "Brand locks $650 in escrow",
          "Creator marks delivery",
          "Brand approves with a passkey",
          "$650 released to the creator",
          "Record: on time · approved first try"
        ],
        [
          "Brand locks $650 in escrow",
          "Creator marks delivery",
          "Review window ends with no reply",
          "Creator releases $650 after the window",
          "Record: released after the window"
        ],
        [
          "Brand locks $650 in escrow",
          "Creator marks delivery",
          "Brand opens a dispute",
          "Both sign a split: $455 creator · $195 brand",
          "Record: dispute, settled by both sides"
        ]
      ],
      "note": "Nobody answers a dispute? After the deadline, anyone can trigger the default: a full refund if nothing was delivered, otherwise the agreed kill fee goes to the creator."
    },
    "buildKicker": "What we’re building",
    "buildA": "Three pieces,",
    "buildB": "all on Stellar.",
    "blocks": [
      {
        "tag": "Accounts",
        "t": "Sign with your face, not a seed phrase",
        "d": "Every creator and brand gets a smart account secured by a passkey on their own device. Face ID or a fingerprint signs each step, and a second passkey on another device is the backup.",
        "foot": "Smart Account Kit · OpenZeppelin smart accounts"
      },
      {
        "tag": "Escrow",
        "t": "A review window no brand can sit on",
        "d": "One new contract, EVRA Deal Terms, sits on Trustless Work’s audited escrow. It adds the review window and a dispute rule that no single party controls, not even EVRA.",
        "foot": "Soroban · Trustless Work, audited by Runtime Verification"
      },
      {
        "tag": "Record",
        "t": "A track record nobody can fake",
        "d": "The contract that moves the money writes the outcome. Creators show on-time delivery. Brands show how fast they pay, and how often they went silent.",
        "foot": "Readable by any app · no outside reporter"
      }
    ],
    "recLabel": "Example record",
    "recCreator": "Creator",
    "recBrand": "Brand",
    "recC": [
      [
        "12",
        "deals completed"
      ],
      [
        "11",
        "delivered on time"
      ],
      [
        "9",
        "approved first try"
      ],
      [
        "1",
        "dispute"
      ]
    ],
    "recB": [
      [
        "8",
        "deals paid"
      ],
      [
        "2.1",
        "days to approve, on average"
      ],
      [
        "0",
        "released after the window"
      ],
      [
        "1",
        "dispute opened"
      ]
    ],
    "trustKicker": "Trust model",
    "trustA": "Only the brand and the creator",
    "trustB": "can move money.",
    "trust": [
      "No server holds keys. EVRA never signs for anyone.",
      "EVRA can’t recover, freeze or move anyone’s funds.",
      "Evra, our AI assistant, never signs, approves or releases anything.",
      "If EVRA’s servers go down, both sides can still call the contracts.",
      "Testnet only. Nothing goes to mainnet before an independent audit."
    ],
    "stellarKicker": "Powered by the Stellar blockchain",
    "stellarA": "Built from Stellar’s",
    "stellarB": "own building blocks.",
    "stellarSub": "Passkey smart accounts and an audited escrow already exist on Stellar. EVRA adds the missing piece: a deal that can’t be ghosted, as a building block any creator app can use.",
    "stack": [
      "Soroban smart contracts",
      "Smart Account Kit",
      "OpenZeppelin smart accounts",
      "Trustless Work escrow",
      "Stellar Wallets Kit",
      "USDC"
    ],
    "protoN": "11 sec",
    "protoD": "From approval to payout in our first prototype: a $650 test deal on Stellar testnet.",
    "repo": "Read the code",
    "wallKicker": "On the waitlist",
    "wallA": "50+ creators and brands.",
    "wallB": "15+ countries.",
    "wallSub": "Everyone who joins gets a numbered card. These are real ones.",
    "sidesKicker": "Two sides, one deal",
    "creatorsT": "For creators",
    "creatorsD": "UGC and short-form creators, first-timers included. Your pay is locked before you post, and a silent brand can’t hold it.",
    "brandsT": "For brands",
    "brandsD": "Small brands that commission creator videos. Pay only for work you approve, and pick creators on delivery history instead of follower counts.",
    "planKicker": "Building in public",
    "planA": "The next 30 days,",
    "planB": "week by week.",
    "weeks": [
      {
        "n": "Week 1",
        "t": "Passkey accounts",
        "d": "Sign-up, a backup passkey and on-device signing, on testnet."
      },
      {
        "n": "Week 2",
        "t": "Approval and review window",
        "d": "Deal Terms connected to a Trustless Work escrow, end to end."
      },
      {
        "n": "Week 3",
        "t": "Disputes and records",
        "d": "Signed splits, the default after the deadline, and a record entry for every outcome."
      },
      {
        "n": "Week 4",
        "t": "Public record page",
        "d": "Every path proven on testnet with transaction hashes, plus the trust and threat model."
      }
    ],
    "magnetKicker": "Free for creators",
    "magnetTitle": "The Brand Deal Checklist",
    "magnetDesc": "Ten things to agree before you post: rate, usage rights, deadlines, payment terms. Two minutes to read. Saves months of chasing.",
    "magnetBtn": "Get the checklist",
    "faqKicker": "FAQ",
    "faqTitle": "Questions, briefly.",
    "faq": [
      {
        "q": "What is EVRA?",
        "a": "EVRA lets a brand and a creator agree what gets delivered, when the brand must review it, and how the money is released. The money sits in escrow on Stellar, and every finished deal is written to a record both sides can show."
      },
      {
        "q": "How do creators get paid?",
        "a": "The brand locks the budget before you post. When the brand approves, the money is released to you."
      },
      {
        "q": "What if the brand goes silent?",
        "a": "Every deal has a review window. If the brand doesn’t reply before it ends, you release the money yourself. Nobody has to chase anyone."
      },
      {
        "q": "What happens in a dispute?",
        "a": "Either side can raise one. It settles by a split you both sign. If nobody acts before the deadline, a default set at the start applies: a full refund if nothing was delivered, otherwise the agreed kill fee goes to the creator and the rest returns to the brand."
      },
      {
        "q": "Do I need a crypto wallet?",
        "a": "No. You sign in with a passkey: Face ID or a fingerprint on your own phone. There are no seed phrases. If you already use a Stellar wallet, that works too."
      },
      {
        "q": "Who holds the money?",
        "a": "A smart contract escrow on Stellar, built by Trustless Work and audited by Runtime Verification. EVRA holds no keys and can’t move, freeze or recover funds."
      },
      {
        "q": "Is EVRA live with real money?",
        "a": "Not yet. Everything runs on Stellar testnet with test funds. Real money comes only after an independent audit."
      },
      {
        "q": "How do I get in?",
        "a": "Join the waitlist. Early access opens in waves, and everyone on the list hears first."
      }
    ]
  },
  checklist: {
    "kicker": "Free · For creators",
    "title": "The Brand Deal Checklist",
    "intro": "Ten things to agree with a brand before you post. Get these in writing and most deal problems never happen.",
    "updated": "Updated November 2026",
    "items": [
      {
        "t": "Your rate, in writing",
        "d": "The fee, the currency, and what it covers. One number both sides can point to."
      },
      {
        "t": "Exactly what you’ll post",
        "d": "Formats and count, for example 1 Reel + 3 Stories. Anything extra is a new deal."
      },
      {
        "t": "The deadline, with a time zone",
        "d": "“Post by Saturday” is vague. “Post by Sat 7 Nov, 11:59 PM” with a time zone is not."
      },
      {
        "t": "Who approves, and how fast",
        "d": "One named reviewer and a set number of days to approve. Silence after that counts as approved."
      },
      {
        "t": "How many revisions",
        "d": "Agree a number; one or two is normal. More revisions, more fee."
      },
      {
        "t": "Usage rights",
        "d": "Can the brand run your post as an ad? For how long, and where? Paid usage is priced separately."
      },
      {
        "t": "Exclusivity",
        "d": "If you can’t work with competitors, agree which ones and for how long. Exclusivity is worth extra."
      },
      {
        "t": "When you get paid",
        "d": "Upfront, on approval, or split. Never “30 days after the invoice” with no date."
      },
      {
        "t": "Proof the money is there",
        "d": "Ask for the budget to be locked before you post, so getting paid never depends on chasing."
      },
      {
        "t": "What happens if it goes wrong",
        "d": "If the brand cancels or the post is late, who pays what. Decide it now, not later."
      }
    ],
    "kitTitle": "Get the printable PDF",
    "kitDesc": "Join the EVRA waitlist and download the checklist as a one-page PDF to keep next to your DMs.",
    "kitDownload": "DOWNLOAD THE PDF",
    "back": "Back to EVRA",
    "evra": "EVRA handles all ten for you: the rate, the brief, the deadline, and the money locked before you post."
  },
  career: {
    kicker: "Work With Us",
    title: "CAREERS",
    tagline: "Help us shape what comes next.",
    roles: [
      { title: "Design Engineer", meta: "Remote \u2014 Full-time" },
      { title: "Creator Partnerships Lead", meta: "Remote \u2014 Full-time" },
      { title: "Community & Events", meta: "Remote \u2014 Part-time" },
    ],
    nothingFits: "Nothing fits? Join the waitlist",
  },
  cta: {
    where: "Where creators meet brands.",
    come: "Come as you are.",
    lines: [
      "Bring the content and we\u2019ll bring the",
      "deals \u2014 from first brief to final payout.",
      "Locked before you post. Paid on approval.",
    ],
    join: "Join the Waitlist",
  },
  philosophy: {
    lines: [
      "Creators get ghosted, and nothing",
      "proves who is reliable. So deals go",
      "to follower counts and connections.",
      "EVRA is a deal that settles on rules",
      "both sides can check, and a record",
      "of every deal that nobody can fake.",
    ],
  },
  privacy: {
    kicker: "Legal",
    title: "PRIVACY",
    updated: "Last updated: October 2025",
    sections: [
      {
        h: "What we collect",
        body: "When you join the EVRA waitlist we collect your name, email address, and the social usernames you choose to share (X and/or Instagram). We also collect whether you joined as a creator or a brand.",
      },
      {
        h: "How we use it",
        body: "We use your details to reserve your place on the waitlist, generate your numbered access card, and contact you about early access and product updates. We do not sell your data, and we do not share it with advertisers.",
      },
      {
        h: "Where it is stored",
        body: "Waitlist submissions are stored securely in Supabase, our database provider. Access is restricted to the EVRA team and protected by server-side credentials that are never exposed to the browser.",
      },
      {
        h: "Your choices",
        body: "You can ask us to correct or delete your waitlist entry at any time. Deleting your entry releases your waitlist number.",
      },
      {
        h: "Local storage",
        body: "This site stores your language preference in your browser\u2019s local storage. This stays on your device and is never transmitted to us.",
      },
    ],
  },
  cookies: {
    kicker: "Legal",
    title: "COOKIES",
    updated: "Last updated: October 2025",
    sections: [
      {
        h: "The short version",
        body: "EVRA does not use tracking cookies, advertising cookies, or third-party analytics cookies. There is nothing to opt out of because nothing is tracking you.",
      },
      {
        h: "What we do store",
        body: "The site uses your browser\u2019s local storage for one thing only: remembering your language preference (English or Arabic) so the site loads the way you left it. This data never leaves your device.",
      },
      {
        h: "Waitlist submissions",
        body: "When you submit the waitlist form, the details you enter (name, email, social usernames) are sent to our server to create your entry. That is covered by the Privacy Policy, not this page.",
      },
      {
        h: "Third-party embeds",
        body: "We do not embed third-party widgets that set cookies. If we ever add embedded content (for example a YouTube video), we will update this page before it ships.",
      },
      {
        h: "Managing storage",
        body: "You can clear the site\u2019s local storage at any time through your browser settings. Doing so only resets your language preference.",
      },
      {
        h: "Changes",
        body: "If our use of cookies or storage changes, we will update this page and note the date above.",
      },
    ],
  },
};

export type Dict = typeof en;

const ar: Dict = {
  nav: {
    home: "\u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629",
    career: "\u0627\u0644\u0648\u0638\u0627\u0626\u0641",
    waitlist: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631",
  },
  footer: {
    pages: "\u0627\u0644\u0635\u0641\u062d\u0627\u062a",
    socials: "\u062d\u0633\u0627\u0628\u0627\u062a\u0646\u0627",
    home: "\u0627\u0644\u0631\u0626\u064a\u0633\u064a\u0629",
    career: "\u0627\u0644\u0648\u0638\u0627\u0626\u0641",
    waitlist: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631",
    privacy: "\u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629",
    cookies: "\u0645\u0644\u0641\u0627\u062a \u0627\u0644\u0627\u0631\u062a\u0628\u0627\u0637",
    x: "X (TWITTER)",
  },
  waitlist: {
    earlyAccess: "\u0627\u0644\u0648\u0635\u0648\u0644 \u0627\u0644\u0645\u0628\u0643\u0631",
    title: "\u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631",
    imA: "\u0623\u0646\u0627",
    creator: "\u0635\u0627\u0646\u0639 \u0645\u062d\u062a\u0648\u0649",
    brand: "\u0639\u0644\u0627\u0645\u0629 \u062a\u062c\u0627\u0631\u064a\u0629",
    name: "\u0627\u0644\u0627\u0633\u0645",
    namePh: "\u0627\u0633\u0645\u0643",
    email: "\u0627\u0644\u0628\u0631\u064a\u062f \u0627\u0644\u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a",
    emailPh: "you@email.com",
    username: "\u0627\u0633\u0645 \u0627\u0644\u0645\u0633\u062a\u062e\u062f\u0645",
    handlePh: "@\u0627\u0644\u0645\u0639\u0631\u0651\u0641",
    submit: "\u0625\u0631\u0633\u0627\u0644",
    joining: "\u062c\u0627\u0631\u064d \u0627\u0644\u0627\u0646\u0636\u0645\u0627\u0645\u2026",
    errRole: "\u0627\u062e\u062a\u0631 \u0635\u0627\u0646\u0639 \u0645\u062d\u062a\u0648\u0649 \u0623\u0648 \u0639\u0644\u0627\u0645\u0629 \u062a\u062c\u0627\u0631\u064a\u0629 \u0623\u0648\u0644\u0627\u064b.",
    errEmail: "\u0623\u062f\u062e\u0644 \u0628\u0631\u064a\u062f\u064b\u0627 \u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a\u064b\u0627 \u0635\u0627\u0644\u062d\u064b\u0627.",
    errHandle: "\u0623\u0636\u0641 \u0627\u0633\u0645 \u0645\u0633\u062a\u062e\u062f\u0645 \u0648\u0627\u062d\u062f\u064b\u0627 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644.",
    errGeneric: "\u062d\u062f\u062b \u062e\u0637\u0623 \u0645\u0627.",
    printing: "\u062c\u0627\u0631\u064d \u0637\u0628\u0627\u0639\u0629 \u0628\u0637\u0627\u0642\u062a\u0643\u2026",
    shareSpot: "// \u0634\u0627\u0631\u0643 \u0645\u0643\u0627\u0646\u0643",
    postX: "\u0627\u0646\u0634\u0631 \u0639\u0644\u0649 X",
    instagram: "\u0625\u0646\u0633\u062a\u063a\u0631\u0627\u0645",
    done: "\u062a\u0645",
    copied: "\u062a\u0645 \u0646\u0633\u062e \u0627\u0644\u0628\u0637\u0627\u0642\u0629. \u0627\u0644\u0635\u0642\u0647\u0627 \u0641\u064a \u0645\u0646\u0634\u0648\u0631\u0643 (Ctrl/\u2318 + V).",
    saved: "\u062a\u0645 \u062d\u0641\u0638 \u0627\u0644\u0628\u0637\u0627\u0642\u0629. \u0623\u0631\u0641\u0642\u0647\u0627 \u0628\u0645\u0646\u0634\u0648\u0631\u0643.",
    savedIg: "\u062a\u0645 \u062d\u0641\u0638 \u0627\u0644\u0628\u0637\u0627\u0642\u0629. \u0627\u0631\u0641\u0639\u0647\u0627 \u0643\u0645\u0646\u0634\u0648\u0631 \u0623\u0648 \u0642\u0635\u0629 \u0639\u0644\u0649 \u0625\u0646\u0633\u062a\u063a\u0631\u0627\u0645.",
    shareText: (num: string) =>
      `\u0623\u0646\u0627 ${num} \u0641\u064a \u0642\u0627\u0626\u0645\u0629 \u0627\u0646\u062a\u0638\u0627\u0631 EVRA. // \u062d\u0645\u0627\u064a\u0629 \u0644\u0635\u0641\u0642\u062a\u0643 \u0627\u0644\u0642\u0627\u062f\u0645\u0629.`,
    cardAlt: (name: string, num: string) =>
      `\u0628\u0637\u0627\u0642\u0629 \u0642\u0627\u0626\u0645\u0629 \u0627\u0646\u062a\u0638\u0627\u0631 EVRA \u0644\u0640 ${name}\u060c ${num}`,
  },
  landing: {
    "kicker": "نسخة تجريبية خاصة · شبكة Stellar التجريبية",
    "h1a": "صفقات علامات تجارية",
    "h1b": "لا يمكن تجاهلك فيها.",
    "sub": "تحجز العلامة المال قبل أن تنشر. إن وافقت يُحرَّر المبلغ، وإن صمتت يحرّره صانع المحتوى بعد انتهاء مهلة المراجعة.",
    "join": "انضم إلى قائمة الانتظار",
    "seeDeal": "شاهد كيف تسير الصفقة",
    "powered": "يعمل على بلوكتشين Stellar",
    "scroll": "مرّر",
    "proof": "أكثر من 50 صانع محتوى وعلامة، من أكثر من 15 دولة",
    "proofSub": "في قائمة الانتظار بالفعل.",
    "probKicker": "المشكلة",
    "probA": "ما زالت الصفقات تُدار بالرسائل",
    "probB": "والثقة.",
    "stats": [
      [
        "$32.55B",
        "أُنفقت على تسويق صنّاع المحتوى في 2025"
      ],
      [
        "48%",
        "من صنّاع المحتوى يتأخر أجرهم"
      ],
      [
        "62%",
        "من أجور صنّاع المحتوى تذهب لأعلى 10%"
      ]
    ],
    "gaps": [
      {
        "t": "التجاهل",
        "d": "بعد نشر المحتوى تستطيع العلامة ببساطة أن تتوقف عن الرد. أكثر من ثلث من تأخر أجرهم ينتظرون أكثر من شهر."
      },
      {
        "t": "لا سجل موثوق",
        "d": "العمل المُسلَّم في موعده يعيش في لقطات الشاشة، وتاريخ العلامة في التأخر عن الدفع لا يعيش في أي مكان."
      },
      {
        "t": "تعقيد المحافظ",
        "d": "المحافظ وعبارات الاسترداد توقف صنّاع المحتوى والعلامات الصغيرة قبل أول صفقة."
      }
    ],
    "dealKicker": "كيف تسير الصفقة",
    "dealA": "أربع خطوات.",
    "dealB": "بلا ملاحقة.",
    "steps": [
      {
        "n": "01",
        "t": "العلامة تحجز المال",
        "d": "تدخل الميزانية حساب ضمان مدقَّقًا على Stellar قبل بدء أي عمل."
      },
      {
        "n": "02",
        "t": "صانع المحتوى يسلّم",
        "d": "ينشر صانع المحتوى ويعلّم العمل كمُسلَّم، فتبدأ مهلة المراجعة."
      },
      {
        "n": "03",
        "t": "العلامة توافق، أو تنتهي المهلة",
        "d": "تستطيع العلامة الموافقة في أي وقت. وإن صمتت حتى نهاية المهلة يحرّر صانع المحتوى المال."
      },
      {
        "n": "04",
        "t": "يتحدّث السجلّان",
        "d": "تُكتب النتيجة في سجل عام لصانع المحتوى وللعلامة."
      }
    ],
    "sim": {
      "label": "صفقة للتوضيح · أموال تجريبية",
      "deal": "Glow Co. × Sara · فيديو قصير واحد",
      "amount": "$650",
      "tabs": [
        "العلامة توافق",
        "العلامة تصمت",
        "نزاع"
      ],
      "rows": [
        [
          "العلامة تحجز $650 في الضمان",
          "صانع المحتوى يعلّم التسليم",
          "العلامة توافق بمفتاح المرور",
          "تحرير $650 لصانع المحتوى",
          "السجل: في الموعد · موافقة من أول مرة"
        ],
        [
          "العلامة تحجز $650 في الضمان",
          "صانع المحتوى يعلّم التسليم",
          "انتهت مهلة المراجعة بلا رد",
          "صانع المحتوى يحرّر $650 بعد المهلة",
          "السجل: تحرير بعد انتهاء المهلة"
        ],
        [
          "العلامة تحجز $650 في الضمان",
          "صانع المحتوى يعلّم التسليم",
          "العلامة تفتح نزاعًا",
          "الطرفان يوقّعان قسمة: $455 للصانع · $195 للعلامة",
          "السجل: نزاع، سُوّي باتفاق الطرفين"
        ]
      ],
      "note": "لم يرد أحد على النزاع؟ بعد الموعد النهائي يستطيع أي شخص تفعيل القاعدة الافتراضية: استرداد كامل إن لم يُسلَّم شيء، وإلا تذهب رسوم الإلغاء المتفق عليها لصانع المحتوى."
    },
    "buildKicker": "ما نبنيه",
    "buildA": "ثلاث قطع،",
    "buildB": "كلها على Stellar.",
    "blocks": [
      {
        "tag": "الحسابات",
        "t": "وقّع بوجهك، لا بعبارة استرداد",
        "d": "يحصل كل صانع محتوى وعلامة على حساب ذكي محمي بمفتاح مرور على جهازه. بصمة الوجه أو الإصبع توقّع كل خطوة، ومفتاح مرور ثانٍ على جهاز آخر هو الاحتياط.",
        "foot": "Smart Account Kit · حسابات OpenZeppelin الذكية"
      },
      {
        "tag": "الضمان",
        "t": "مهلة مراجعة لا تستطيع علامة تعطيلها",
        "d": "عقد جديد واحد، EVRA Deal Terms، يعمل فوق ضمان Trustless Work المدقَّق. يضيف مهلة المراجعة وقاعدة نزاع لا يتحكم بها طرف واحد، ولا حتى EVRA.",
        "foot": "Soroban · Trustless Work، بتدقيق Runtime Verification"
      },
      {
        "tag": "السجل",
        "t": "سجل إنجاز لا يمكن تزويره",
        "d": "العقد الذي يحرّك المال هو من يكتب النتيجة. يُظهر صنّاع المحتوى التزامهم بالمواعيد، وتُظهر العلامات سرعة دفعها وكم مرة صمتت.",
        "foot": "يقرؤه أي تطبيق · بلا مُبلِّغ خارجي"
      }
    ],
    "recLabel": "سجل للتوضيح",
    "recCreator": "صانع المحتوى",
    "recBrand": "العلامة",
    "recC": [
      [
        "12",
        "صفقة مكتملة"
      ],
      [
        "11",
        "سُلّمت في موعدها"
      ],
      [
        "9",
        "موافقة من أول مرة"
      ],
      [
        "1",
        "نزاع"
      ]
    ],
    "recB": [
      [
        "8",
        "صفقات مدفوعة"
      ],
      [
        "2.1",
        "يوم للموافقة في المتوسط"
      ],
      [
        "0",
        "تحرير بعد انتهاء المهلة"
      ],
      [
        "1",
        "نزاع مفتوح"
      ]
    ],
    "trustKicker": "نموذج الثقة",
    "trustA": "العلامة وصانع المحتوى فقط",
    "trustB": "يحرّكان المال.",
    "trust": [
      "لا خادم يحتفظ بالمفاتيح. EVRA لا توقّع عن أحد.",
      "لا تستطيع EVRA استرداد أموال أحد أو تجميدها أو تحريكها.",
      "Evra، مساعدتنا الذكية، لا توقّع ولا توافق ولا تحرّر أي شيء.",
      "إن توقفت خوادم EVRA يستطيع الطرفان استدعاء العقود مباشرة.",
      "شبكة تجريبية فقط. لا شيء ينتقل للشبكة الرئيسية قبل تدقيق مستقل."
    ],
    "stellarKicker": "يعمل على بلوكتشين Stellar",
    "stellarA": "مبني من لبنات",
    "stellarB": "Stellar نفسها.",
    "stellarSub": "حسابات مفاتيح المرور الذكية والضمان المدقَّق موجودة على Stellar بالفعل. تضيف EVRA القطعة الناقصة: صفقة لا يمكن تجاهلها، كلبنة يستخدمها أي تطبيق لصنّاع المحتوى.",
    "stack": [
      "عقود Soroban الذكية",
      "Smart Account Kit",
      "حسابات OpenZeppelin الذكية",
      "ضمان Trustless Work",
      "Stellar Wallets Kit",
      "USDC"
    ],
    "protoN": "11 ثانية",
    "protoD": "من الموافقة إلى الدفع في نموذجنا الأول: صفقة تجريبية بقيمة $650 على شبكة Stellar التجريبية.",
    "repo": "اقرأ الكود",
    "wallKicker": "في قائمة الانتظار",
    "wallA": "أكثر من 50 صانع محتوى وعلامة.",
    "wallB": "أكثر من 15 دولة.",
    "wallSub": "كل من ينضم يحصل على بطاقة مرقّمة. هذه بطاقات حقيقية.",
    "sidesKicker": "طرفان، صفقة واحدة",
    "creatorsT": "لصنّاع المحتوى",
    "creatorsD": "لصنّاع المحتوى القصير وUGC، ومنهم المبتدئون. أجرك محجوز قبل أن تنشر، والعلامة الصامتة لا تستطيع حبسه.",
    "brandsT": "للعلامات التجارية",
    "brandsD": "للعلامات الصغيرة التي تطلب فيديوهات من صنّاع المحتوى. ادفع فقط مقابل العمل الذي توافق عليه، واختر بناءً على سجل التسليم لا عدد المتابعين.",
    "planKicker": "نبني علنًا",
    "planA": "الثلاثون يومًا القادمة،",
    "planB": "أسبوعًا بأسبوع.",
    "weeks": [
      {
        "n": "الأسبوع 1",
        "t": "حسابات مفاتيح المرور",
        "d": "التسجيل، ومفتاح مرور احتياطي، والتوقيع على الجهاز، على الشبكة التجريبية."
      },
      {
        "n": "الأسبوع 2",
        "t": "الموافقة ومهلة المراجعة",
        "d": "ربط Deal Terms بضمان Trustless Work من البداية للنهاية."
      },
      {
        "n": "الأسبوع 3",
        "t": "النزاعات والسجلات",
        "d": "القسمة الموقّعة، والقاعدة الافتراضية بعد الموعد، وقيد في السجل لكل نتيجة."
      },
      {
        "n": "الأسبوع 4",
        "t": "صفحة السجل العامة",
        "d": "إثبات كل مسار على الشبكة التجريبية بمعرّفات المعاملات، مع نموذج الثقة والتهديدات."
      }
    ],
    "magnetKicker": "مجاني لصنّاع المحتوى",
    "magnetTitle": "قائمة صفقات العلامات التجارية",
    "magnetDesc": "عشرة أمور تتفق عليها قبل أن تنشر: السعر وحقوق الاستخدام والمواعيد وشروط الدفع. دقيقتان للقراءة، وتوفّر عليك أشهرًا من الملاحقة.",
    "magnetBtn": "احصل على القائمة",
    "faqKicker": "الأسئلة الشائعة",
    "faqTitle": "أسئلة، باختصار.",
    "faq": [
      {
        "q": "ما هي EVRA؟",
        "a": "تتيح EVRA للعلامة وصانع المحتوى الاتفاق على ما سيُسلَّم، ومتى يجب أن تراجعه العلامة، وكيف يُحرَّر المال. يبقى المال في حساب ضمان على Stellar، وتُكتب كل صفقة منتهية في سجل يستطيع الطرفان عرضه."
      },
      {
        "q": "كيف يحصل صنّاع المحتوى على أجرهم؟",
        "a": "تحجز العلامة الميزانية قبل أن تنشر. وعندما توافق العلامة يُحرَّر المال لك."
      },
      {
        "q": "ماذا لو صمتت العلامة؟",
        "a": "لكل صفقة مهلة مراجعة. إن لم ترد العلامة قبل انتهائها تحرّر المال بنفسك. لا أحد يلاحق أحدًا."
      },
      {
        "q": "ماذا يحدث عند النزاع؟",
        "a": "يستطيع أي طرف فتح نزاع. يُسوّى بقسمة يوقّعها الطرفان. وإن لم يتحرك أحد قبل الموعد النهائي تُطبَّق قاعدة محددة من البداية: استرداد كامل إن لم يُسلَّم شيء، وإلا تذهب رسوم الإلغاء المتفق عليها لصانع المحتوى ويعود الباقي للعلامة."
      },
      {
        "q": "هل أحتاج إلى محفظة عملات رقمية؟",
        "a": "لا. تسجّل الدخول بمفتاح مرور: بصمة الوجه أو الإصبع على هاتفك. لا عبارات استرداد. وإن كنت تستخدم محفظة Stellar فهي تعمل أيضًا."
      },
      {
        "q": "من يحتفظ بالمال؟",
        "a": "عقد ضمان ذكي على Stellar، بنته Trustless Work ودقّقته Runtime Verification. لا تحتفظ EVRA بأي مفاتيح ولا تستطيع تحريك الأموال أو تجميدها أو استردادها."
      },
      {
        "q": "هل تعمل EVRA بأموال حقيقية؟",
        "a": "ليس بعد. كل شيء يعمل على شبكة Stellar التجريبية بأموال تجريبية. الأموال الحقيقية تأتي فقط بعد تدقيق مستقل."
      },
      {
        "q": "كيف أنضم؟",
        "a": "انضم إلى قائمة الانتظار. يُفتح الوصول المبكر على دفعات، ومن في القائمة يعرف أولًا."
      }
    ]
  },
  checklist: {
    "kicker": "مجاني · لصنّاع المحتوى",
    "title": "قائمة صفقات العلامات التجارية",
    "intro": "عشرة أمور تتفق عليها مع العلامة قبل أن تنشر. اكتبها، ولن تحدث معظم مشاكل الصفقات.",
    "updated": "آخر تحديث: نوفمبر 2026",
    "items": [
      {
        "t": "سعرك، مكتوبًا",
        "d": "المبلغ والعملة وما يشمله. رقم واحد يرجع إليه الطرفان."
      },
      {
        "t": "ما ستنشره بالضبط",
        "d": "الأشكال والعدد، مثلًا ريل واحد و3 ستوريز. أي إضافة صفقة جديدة."
      },
      {
        "t": "الموعد النهائي مع المنطقة الزمنية",
        "d": "«انشر يوم السبت» غامض. «انشر قبل السبت 7 نوفمبر، 11:59 مساءً» مع المنطقة الزمنية واضح."
      },
      {
        "t": "من يوافق، وبأي سرعة",
        "d": "مراجع واحد بالاسم، وعدد محدد من الأيام للموافقة. الصمت بعدها يُعد موافقة."
      },
      {
        "t": "عدد التعديلات",
        "d": "اتفقوا على عدد؛ مرة أو مرتان أمر طبيعي. تعديلات أكثر، أجر أكثر."
      },
      {
        "t": "حقوق الاستخدام",
        "d": "هل يمكن للعلامة نشر منشورك كإعلان؟ لأي مدة وأين؟ الاستخدام المدفوع يُسعَّر منفصلًا."
      },
      {
        "t": "الحصرية",
        "d": "إن كنت لا تستطيع العمل مع المنافسين، فاتفقوا على من ولأي مدة. الحصرية تستحق أجرًا إضافيًا."
      },
      {
        "t": "متى تحصل على أجرك",
        "d": "مقدمًا، أو عند الموافقة، أو مقسّمًا. لا تقبل «بعد 30 يومًا من الفاتورة» بلا تاريخ."
      },
      {
        "t": "دليل على وجود المال",
        "d": "اطلب حجز الميزانية قبل أن تنشر، حتى لا يعتمد أجرك على الملاحقة."
      },
      {
        "t": "ماذا يحدث إن ساءت الأمور",
        "d": "إن ألغت العلامة أو تأخر المنشور، من يدفع ماذا. قرروا ذلك الآن، لا لاحقًا."
      }
    ],
    "kitTitle": "احصل على نسخة PDF للطباعة",
    "kitDesc": "انضم إلى قائمة انتظار EVRA ونزّل القائمة كملف PDF من صفحة واحدة.",
    "kitDownload": "تنزيل PDF",
    "back": "العودة إلى EVRA",
    "evra": "تتولى EVRA الأمور العشرة نيابةً عنك: السعر والموجز والموعد، والمال محجوز قبل أن تنشر."
  },
  career: {
    kicker: "\u0627\u0639\u0645\u0644 \u0645\u0639\u0646\u0627",
    title: "\u0627\u0644\u0648\u0638\u0627\u0626\u0641",
    tagline: "\u0633\u0627\u0639\u062f\u0646\u0627 \u0641\u064a \u062a\u0634\u0643\u064a\u0644 \u0645\u0627 \u0647\u0648 \u0642\u0627\u062f\u0645.",
    roles: [
      { title: "\u0645\u0647\u0646\u062f\u0633 \u062a\u0635\u0645\u064a\u0645", meta: "\u0639\u0646 \u0628\u064f\u0639\u062f \u2014 \u062f\u0648\u0627\u0645 \u0643\u0627\u0645\u0644" },
      { title: "\u0642\u0627\u0626\u062f \u0634\u0631\u0627\u0643\u0627\u062a \u0635\u0646\u0651\u0627\u0639 \u0627\u0644\u0645\u062d\u062a\u0648\u0649", meta: "\u0639\u0646 \u0628\u064f\u0639\u062f \u2014 \u062f\u0648\u0627\u0645 \u0643\u0627\u0645\u0644" },
      { title: "\u0627\u0644\u0645\u062c\u062a\u0645\u0639 \u0648\u0627\u0644\u0641\u0639\u0627\u0644\u064a\u0627\u062a", meta: "\u0639\u0646 \u0628\u064f\u0639\u062f \u2014 \u062f\u0648\u0627\u0645 \u062c\u0632\u0626\u064a" },
    ],
    nothingFits: "\u0644\u0627 \u064a\u0646\u0627\u0633\u0628\u0643 \u0634\u064a\u0621\u061f \u0627\u0646\u0636\u0645 \u0625\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631",
  },
  cta: {
    where: "\u062d\u064a\u062b \u064a\u0644\u062a\u0642\u064a \u0635\u0646\u0651\u0627\u0639 \u0627\u0644\u0645\u062d\u062a\u0648\u0649 \u0628\u0627\u0644\u0639\u0644\u0627\u0645\u0627\u062a \u0627\u0644\u062a\u062c\u0627\u0631\u064a\u0629.",
    come: "\u062a\u0639\u0627\u0644 \u0643\u0645\u0627 \u0623\u0646\u062a.",
    lines: [
      "\u0623\u062d\u0636\u0631 \u0627\u0644\u0645\u062d\u062a\u0648\u0649 \u0648\u0646\u062d\u0646 \u0646\u062d\u0636\u0631",
      "\u0627\u0644\u0635\u0641\u0642\u0627\u062a \u2014 \u0645\u0646 \u0623\u0648\u0644 \u0645\u0648\u062c\u0632 \u0625\u0644\u0649 \u0622\u062e\u0631 \u062f\u0641\u0639\u0629.",
      "محجوز قبل أن تنشر. يُدفع عند الموافقة.",
    ],
    join: "\u0627\u0646\u0636\u0645 \u0625\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631",
  },
  philosophy: {
    lines: [
      "يتعرض صنّاع المحتوى للتجاهل، ولا شيء",
      "يثبت من يُعتمد عليه. فتذهب الصفقات",
      "لأصحاب المتابعين والعلاقات.",
      "EVRA صفقة تُسوّى بقواعد يتحقق منها",
      "الطرفان، وسجل لكل صفقة",
      "لا يستطيع أحد تزويره.",
    ],
  },
  privacy: {
    kicker: "\u0642\u0627\u0646\u0648\u0646\u064a",
    title: "\u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629",
    updated: "\u0622\u062e\u0631 \u062a\u062d\u062f\u064a\u062b: \u0623\u0643\u062a\u0648\u0628\u0631 2025",
    sections: [
      {
        h: "\u0645\u0627 \u0627\u0644\u0630\u064a \u0646\u062c\u0645\u0639\u0647",
        body: "\u0639\u0646\u062f \u0627\u0644\u0627\u0646\u0636\u0645\u0627\u0645 \u0625\u0644\u0649 \u0642\u0627\u0626\u0645\u0629 \u0627\u0646\u062a\u0638\u0627\u0631 EVRA \u0646\u062c\u0645\u0639 \u0627\u0633\u0645\u0643 \u0648\u0628\u0631\u064a\u062f\u0643 \u0627\u0644\u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a \u0648\u0623\u0633\u0645\u0627\u0621 \u0627\u0644\u0645\u0633\u062a\u062e\u062f\u0645 \u0627\u0644\u062a\u064a \u062a\u062e\u062a\u0627\u0631 \u0645\u0634\u0627\u0631\u0643\u062a\u0647\u0627 (X \u0648/\u0623\u0648 \u0625\u0646\u0633\u062a\u063a\u0631\u0627\u0645). \u0643\u0645\u0627 \u0646\u0633\u062c\u0651\u0644 \u0645\u0627 \u0625\u0630\u0627 \u0627\u0646\u0636\u0645\u0645\u062a \u0643\u0635\u0627\u0646\u0639 \u0645\u062d\u062a\u0648\u0649 \u0623\u0648 \u0639\u0644\u0627\u0645\u0629 \u062a\u062c\u0627\u0631\u064a\u0629.",
      },
      {
        h: "\u0643\u064a\u0641 \u0646\u0633\u062a\u062e\u062f\u0645\u0647",
        body: "\u0646\u0633\u062a\u062e\u062f\u0645 \u0628\u064a\u0627\u0646\u0627\u062a\u0643 \u0644\u062d\u062c\u0632 \u0645\u0643\u0627\u0646\u0643 \u0641\u064a \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631\u060c \u0648\u0625\u0646\u0634\u0627\u0621 \u0628\u0637\u0627\u0642\u0629 \u0627\u0644\u0648\u0635\u0648\u0644 \u0627\u0644\u0645\u0631\u0642\u0651\u0645\u0629\u060c \u0648\u0627\u0644\u062a\u0648\u0627\u0635\u0644 \u0645\u0639\u0643 \u0628\u0634\u0623\u0646 \u0627\u0644\u0648\u0635\u0648\u0644 \u0627\u0644\u0645\u0628\u0643\u0631 \u0648\u062a\u062d\u062f\u064a\u062b\u0627\u062a \u0627\u0644\u0645\u0646\u062a\u062c. \u0644\u0627 \u0646\u0628\u064a\u0639 \u0628\u064a\u0627\u0646\u0627\u062a\u0643 \u0648\u0644\u0627 \u0646\u0634\u0627\u0631\u0643\u0647\u0627 \u0645\u0639 \u0627\u0644\u0645\u0639\u0644\u0646\u064a\u0646.",
      },
      {
        h: "\u0623\u064a\u0646 \u062a\u064f\u062e\u0632\u0651\u0646",
        body: "\u062a\u064f\u062e\u0632\u0651\u0646 \u0637\u0644\u0628\u0627\u062a \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631 \u0628\u0623\u0645\u0627\u0646 \u0641\u064a Supabase\u060c \u0645\u0648\u0632\u0651\u0639 \u0642\u0648\u0627\u0639\u062f \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a \u0644\u062f\u064a\u0646\u0627. \u0627\u0644\u0648\u0635\u0648\u0644 \u0645\u0642\u064a\u0651\u062f \u0628\u0641\u0631\u064a\u0642 EVRA \u0648\u0645\u062d\u0645\u064a \u0628\u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0639\u062a\u0645\u0627\u062f \u062e\u0627\u062f\u0645\u0629 \u0644\u0627 \u062a\u064f\u0643\u0634\u0641 \u0644\u0644\u0645\u062a\u0635\u0641\u062d \u0623\u0628\u062f\u064b\u0627.",
      },
      {
        h: "\u062e\u064a\u0627\u0631\u0627\u062a\u0643",
        body: "\u064a\u0645\u0643\u0646\u0643 \u0637\u0644\u0628 \u062a\u0635\u062d\u064a\u062d \u0623\u0648 \u062d\u0630\u0641 \u062a\u0633\u062c\u064a\u0644\u0643 \u0641\u064a \u0623\u064a \u0648\u0642\u062a. \u062d\u0630\u0641 \u0627\u0644\u062a\u0633\u062c\u064a\u0644 \u064a\u062d\u0631\u0631 \u0631\u0642\u0645\u0643 \u0641\u064a \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631.",
      },
      {
        h: "\u0627\u0644\u062a\u062e\u0632\u064a\u0646 \u0627\u0644\u0645\u062d\u0644\u064a",
        body: "\u064a\u062e\u0632\u0651\u0646 \u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0642\u0639 \u062a\u0641\u0636\u064a\u0644 \u0627\u0644\u0644\u063a\u0629 \u0641\u064a \u0627\u0644\u062a\u062e\u0632\u064a\u0646 \u0627\u0644\u0645\u062d\u0644\u064a \u0644\u0645\u062a\u0635\u0641\u062d\u0643. \u064a\u0628\u0642\u0649 \u0647\u0630\u0627 \u0639\u0644\u0649 \u062c\u0647\u0627\u0632\u0643 \u0648\u0644\u0627 \u064a\u064f\u0631\u0633\u0644 \u0625\u0644\u064a\u0646\u0627 \u0623\u0628\u062f\u064b\u0627.",
      },
    ],
  },
  cookies: {
    kicker: "\u0642\u0627\u0646\u0648\u0646\u064a",
    title: "\u0645\u0644\u0641\u0627\u062a \u0627\u0644\u0627\u0631\u062a\u0628\u0627\u0637",
    updated: "\u0622\u062e\u0631 \u062a\u062d\u062f\u064a\u062b: \u0623\u0643\u062a\u0648\u0628\u0631 2025",
    sections: [
      {
        h: "\u0627\u0644\u062e\u0644\u0627\u0635\u0629",
        body: "\u0644\u0627 \u062a\u0633\u062a\u062e\u062f\u0645 EVRA \u0645\u0644\u0641\u0627\u062a \u0627\u0631\u062a\u0628\u0627\u0637 \u0644\u0644\u062a\u062a\u0628\u0639 \u0623\u0648 \u0627\u0644\u0625\u0639\u0644\u0627\u0646\u0627\u062a \u0623\u0648 \u062a\u062d\u0644\u064a\u0644\u0627\u062a \u0627\u0644\u0623\u0637\u0631\u0627\u0641 \u0627\u0644\u062b\u0627\u0644\u062b\u0629. \u0644\u0627 \u064a\u0648\u062c\u062f \u0634\u064a\u0621 \u0644\u0644\u0625\u0644\u063a\u0627\u0621 \u0644\u0623\u0646 \u0644\u0627 \u0634\u064a\u0621 \u064a\u062a\u062a\u0628\u0639\u0643.",
      },
      {
        h: "\u0645\u0627 \u0627\u0644\u0630\u064a \u0646\u062e\u0632\u0651\u0646\u0647",
        body: "\u064a\u0633\u062a\u062e\u062f\u0645 \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u062a\u062e\u0632\u064a\u0646 \u0627\u0644\u0645\u062d\u0644\u064a \u0644\u0645\u062a\u0635\u0641\u062d\u0643 \u0644\u0634\u064a\u0621 \u0648\u0627\u062d\u062f \u0641\u0642\u0637: \u062a\u0630\u0643\u0651\u0631 \u062a\u0641\u0636\u064a\u0644 \u0627\u0644\u0644\u063a\u0629 (\u0627\u0644\u0625\u0646\u062c\u0644\u064a\u0632\u064a\u0629 \u0623\u0648 \u0627\u0644\u0639\u0631\u0628\u064a\u0629) \u0644\u064a\u062a\u062d\u0645\u0651\u0644 \u0627\u0644\u0645\u0648\u0642\u0639 \u0643\u0645\u0627 \u062a\u0631\u0643\u062a\u0647. \u0644\u0627 \u062a\u063a\u0627\u062f\u0631 \u0647\u0630\u0647 \u0627\u0644\u0628\u064a\u0627\u0646\u0627\u062a \u062c\u0647\u0627\u0632\u0643 \u0623\u0628\u062f\u064b\u0627.",
      },
      {
        h: "\u0637\u0644\u0628\u0627\u062a \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631",
        body: "\u0639\u0646\u062f \u0625\u0631\u0633\u0627\u0644 \u0646\u0645\u0648\u0630\u062c \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631\u060c \u062a\u064f\u0631\u0633\u0644 \u0627\u0644\u062a\u0641\u0627\u0635\u064a\u0644 \u0627\u0644\u062a\u064a \u0623\u062f\u062e\u0644\u062a\u0647\u0627 (\u0627\u0644\u0627\u0633\u0645\u060c \u0627\u0644\u0628\u0631\u064a\u062f\u060c \u0623\u0633\u0645\u0627\u0621 \u0627\u0644\u0645\u0633\u062a\u062e\u062f\u0645) \u0625\u0644\u0649 \u062e\u0627\u062f\u0645\u0646\u0627 \u0644\u0625\u0646\u0634\u0627\u0621 \u062a\u0633\u062c\u064a\u0644\u0643. \u064a\u063a\u0637\u0651\u064a \u0630\u0644\u0643 \u0633\u064a\u0627\u0633\u0629 \u0627\u0644\u062e\u0635\u0648\u0635\u064a\u0629 \u0648\u0644\u064a\u0633 \u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062d\u0629.",
      },
      {
        h: "\u0645\u062d\u062a\u0648\u0649 \u0627\u0644\u0623\u0637\u0631\u0627\u0641 \u0627\u0644\u062b\u0627\u0644\u062b\u0629",
        body: "\u0644\u0627 \u0646\u0636\u0645\u0651\u0646 \u0623\u062f\u0648\u0627\u062a \u0623\u0637\u0631\u0627\u0641 \u062b\u0627\u0644\u062b\u0629 \u062a\u0636\u0639 \u0645\u0644\u0641\u0627\u062a \u0627\u0631\u062a\u0628\u0627\u0637. \u0625\u0646 \u0623\u0636\u0641\u0646\u0627 \u0645\u062d\u062a\u0648\u0649 \u0645\u0636\u0645\u0651\u0646\u064b\u0627 \u064a\u0648\u0645\u0627\u064b (\u0643\u0641\u064a\u062f\u064a\u0648 YouTube \u0645\u062b\u0644\u0627\u064b) \u0633\u0646\u062d\u062f\u0651\u062b \u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062d\u0629 \u0642\u0628\u0644 \u0625\u0637\u0644\u0627\u0642\u0647.",
      },
      {
        h: "\u0625\u062f\u0627\u0631\u0629 \u0627\u0644\u062a\u062e\u0632\u064a\u0646",
        body: "\u064a\u0645\u0643\u0646\u0643 \u0645\u0633\u062d \u0627\u0644\u062a\u062e\u0632\u064a\u0646 \u0627\u0644\u0645\u062d\u0644\u064a \u0644\u0644\u0645\u0648\u0642\u0639 \u0641\u064a \u0623\u064a \u0648\u0642\u062a \u0645\u0646 \u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0645\u062a\u0635\u0641\u062d\u0643. \u064a\u0639\u064a\u062f \u0630\u0644\u0643 \u0641\u0642\u0637 \u062a\u0641\u0636\u064a\u0644 \u0627\u0644\u0644\u063a\u0629.",
      },
      {
        h: "\u0627\u0644\u062a\u063a\u064a\u064a\u0631\u0627\u062a",
        body: "\u0625\u0646 \u062a\u063a\u064a\u0651\u0631 \u0627\u0633\u062a\u062e\u062f\u0627\u0645\u0646\u0627 \u0644\u0644\u0645\u0644\u0641\u0627\u062a \u0623\u0648 \u0627\u0644\u062a\u062e\u0632\u064a\u0646\u060c \u0633\u0646\u062d\u062f\u0651\u062b \u0647\u0630\u0647 \u0627\u0644\u0635\u0641\u062d\u0629 \u0648\u0646\u062f\u0648\u0651\u0646 \u0627\u0644\u062a\u0627\u0631\u064a\u062e \u0623\u0639\u0644\u0627\u0647.",
      },
    ],
  },
};

export const STRINGS: Record<Lang, Dict> = { en, ar };

export const SOCIAL_X = "https://x.com/evraworld";
export const SOCIAL_YT = "https://youtube.com/evra-world";
