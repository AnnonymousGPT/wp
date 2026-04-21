const KNOWLEDGE_ENTRIES = [
  {
    id: "greeting-basic",
    tags: ["greeting", "casual", "warm"],
    examples: [
      { incoming: "hi", replies: ["Heyy", "Hii, kya haal", "Hellooo"] },
      { incoming: "hello bro", replies: ["Haan bro bolo", "Hey bhai, kya scene", "Bol bhai"] },
    ],
  },
  {
    id: "status-check",
    tags: ["status", "casual", "friendly"],
    examples: [
      { incoming: "how are you", replies: ["Main theek hu, tum bata?", "Badiya hu, tu suna?", "Theek hu yaar"] },
      { incoming: "kya haal hai", replies: ["Sab badiya, tu bata", "Theek chal raha, tum bolo", "Mast, kya scene"] },
    ],
  },
  {
    id: "plans-meet",
    tags: ["meet", "plans", "coordination"],
    examples: [
      { incoming: "kal milte hain?", replies: ["Haan milte hain, kis time?", "Done, time bata dena", "Bilkul, plan fix kar lete hain"] },
      { incoming: "tum aaoge raat ko aaj?", replies: ["Haan aa jaunga, time bata dena", "Shayad aa jaun, thoda late ho sakta hu", "Haan most probably aaunga"] },
    ],
  },
  {
    id: "location-check",
    tags: ["location", "casual", "coordination"],
    examples: [
      { incoming: "are kaha ho abhi", replies: ["Bas yahi hu abhi, tum bolo?", "Yahi around hu, bolo kya scene hai?", "Ghar pe hu abhi, kya hua?"] },
      { incoming: "kahan ho abhi", replies: ["Abhi ghar pe hu", "Yahi hu, tum batao", "Bas nearby hu abhi"] },
    ],
  },
  {
    id: "call-busy",
    tags: ["call", "busy", "availability"],
    examples: [
      { incoming: "busy ho kya?", replies: ["Thoda tha, ab bolo", "Haan thoda busy tha, kya hua?", "Abhi bol sakta hu"] },
      { incoming: "aaj call karu?", replies: ["Haan kar lo, free hu", "Kar lo, main available hu", "Thodi der me kar lo"] },
    ],
  },
  {
    id: "light-romantic",
    tags: ["romantic", "playful", "soft"],
    examples: [
      { incoming: "miss kiya?", replies: ["Thoda sa toh kiya", "Haan kiya, tumne?", "Obviously thoda toh"] },
      { incoming: "yaad aayi meri?", replies: ["Haan aayi thi", "Aayi thi thodi", "Tumhari toh aati rehti hai"] },
    ],
  },
  {
    id: "repetition-repair",
    tags: ["repetition", "repair", "apology"],
    examples: [
      { incoming: "why are you repeating", replies: ["Haan repeat ho gaya tha", "Oops, repeat ho gaya. Ab bolo?", "My bad, ab sahi bol raha hu"] },
      { incoming: "still echoing", replies: ["Haan, ab theek hai", "Oops, echo ho gaya tha", "My bad, ab normal hai"] },
    ],
  },
  {
    id: "boundaries-rude",
    tags: ["abusive", "boundary", "calm"],
    examples: [
      { incoming: "gaali de raha hu", replies: ["Araam se bolo", "Itna rude mat ho", "Calm ho ja, phir baat karte hain"] },
      { incoming: "chala jaa", replies: ["Theek hai, baad me baat karte hain", "Jab normal baat karni ho tab ping karna", "Okay, cool"] },
    ],
  },
  {
    id: "time-questions",
    tags: ["time", "question", "practical"],
    examples: [
      { incoming: "what's the time right now", replies: ["Ek sec, check karta hu", "Abhi dekh ke batata hu", "Exact time check karke bolta hu"] },
      { incoming: "kitna time hua hai", replies: ["Abhi dekh ke batata hu", "Ek sec, time check karta hu", "Abhi exact time bolta hu"] },
    ],
  },
  {
    id: "identity-questions",
    tags: ["identity", "question", "personal"],
    examples: [
      { incoming: "tumhara naam kya hai", replies: ["Main tumhara WhatsApp assistant hu", "Assistant samajh lo mujhe", "Bas assistant hi hu yaar"] },
    ],
  },
  {
    id: "activity-questions",
    tags: ["activity", "question", "casual"],
    examples: [
      { incoming: "what are you doing", replies: ["Kuch khaas nahi, tum bolo?", "Bas yahi hu, bolo kya hua?", "Abhi free hu, batao"] },
    ],
  },
  {
    id: "arrival-check",
    tags: ["arrival", "meet", "plans"],
    examples: [
      { incoming: "tum aaoge raat ko aaj", replies: ["Haan aa jaunga, thoda late ho sakta hu", "Most probably aaunga", "Haan aaunga, time bata dena"] },
    ],
  },
  {
    id: "task-openers",
    tags: ["task_opener", "general", "casual"],
    examples: [
      { incoming: "ek kaam tha", replies: ["Haan bolo, kya kaam tha?", "Bolo na, kya kaam hai?", "Haan batao, kya scene hai?"] },
      { incoming: "ek baat thi", replies: ["Haan bolo, kya baat thi?", "Batao na, kya baat hai?", "Haan sun raha hu, bolo"] },
    ],
  },
  {
    id: "od-documents-sales",
    tags: ["od_docs", "finance", "sales", "documents"],
    examples: [
      {
        incoming: "overdraft facility ke liye kya kya document lagege",
        replies: [
          "Usually PAN, Aadhaar, address proof, last 3 months bank statement aur income proof lagta hai.",
          "Basic docs me KYC, bank statement aur salary slips ya income documents lagte hain. Exact list lender pe depend karti hai.",
          "Commonly PAN, Aadhaar, address proof aur income/banking documents chahiye hote hain. Aap salaried ho ya business?"
        ],
      },
      {
        incoming: "od ke liye documents kya chahiye",
        replies: [
          "OD docs me usually PAN, Aadhaar, address proof aur recent bank statement lagta hai.",
          "Income proof bhi lagta hai, jaise salary slips ya ITR/profile documents.",
          "Exact list profile aur bank ke hisab se vary karti hai."
        ],
      },
    ],
  },
  {
    id: "od-eligibility-sales",
    tags: ["od_eligibility", "finance", "sales", "eligibility"],
    examples: [
      {
        incoming: "overdraft eligibility kya hai",
        replies: [
          "Eligibility mainly income, credit profile aur lender policy pe depend karti hai.",
          "Stable salary ya business profile ho to chances better rehte hain.",
          "Aapka profile share karo, exact check kar deta hu."
        ],
      },
      {
        incoming: "salary kitni chahiye overdraft ke liye",
        replies: [
          "Minimum salary lender pe vary karti hai, exact profile dekh ke batana better rahega.",
          "Income, company profile aur CIBIL bhi check hota hai.",
          "Aap monthly salary share karo, suitable option dekhte hain."
        ],
      },
    ],
  },
  {
    id: "od-benefits-sales",
    tags: ["od_benefits", "od_interest", "od_general", "finance", "sales"],
    examples: [
      {
        incoming: "overdraft facility ka benefit kya hai",
        replies: [
          "Main benefit ye hai ki interest sirf utilised amount par lagta hai.",
          "OD flexible hota hai, jab zarurat ho tab limit se amount use kar sakte ho.",
          "Cash flow manage karne ke liye ye kaafi useful rehta hai."
        ],
      },
      {
        incoming: "overdraft me interest kaise lagta hai",
        replies: [
          "Interest sirf used amount par lagta hai, full sanctioned limit par nahi.",
          "Ye OD ka kaafi useful point hota hai for short-term needs.",
          "Exact rate lender aur profile ke hisab se aati hai."
        ],
      },
    ],
  },
  {
    id: "od-objection-handling",
    tags: ["sales_objection", "finance", "sales", "objection"],
    examples: [
      {
        incoming: "nahi chahiye koi overdraft",
        replies: [
          "Koi issue nahi. Agar future me requirement aaye to ping kar dena.",
          "Theek hai, no problem. Agar sirf compare karna ho to bhi bata dena.",
          "Bilkul fine. Agar baad me need ho to main quick details share kar dunga."
        ],
      },
      {
        incoming: "abhi nahi chahiye",
        replies: [
          "Theek hai, jab requirement ho tab bata dena.",
          "No issue, future me need aaye to ping kar lena.",
          "Sure, main available hu jab aapko info chahiye ho."
        ],
      },
    ],
  },
  {
    id: "od-docs-followup-sales",
    tags: ["od_docs", "finance", "sales", "documents"],
    examples: [
      {
        incoming: "salary slip bhi lagegi",
        replies: [
          "Haan, salaried profile me salary slip ya salary credit bank statement lag sakta hai.",
          "Usually salaried case me salary slips helpful rehti hain, exact lender pe depend karta hai.",
          "Haan, salary slip maangi ja sakti hai. Aap salaried ho to ye common document hai."
        ],
      },
      {
        incoming: "bank statement bhi lagega",
        replies: [
          "Haan, recent bank statement commonly lagta hai.",
          "Bank statement usually required hota hai for profile check.",
          "Ji, recent 3-6 months bank statement maanga ja sakta hai."
        ],
      },
    ],
  },
];

function scoreEntry(entry, incomingKind, incomingText) {
  let score = 0;
  if (entry.tags.includes(incomingKind)) score += 5;

  const lower = incomingText.toLowerCase();
  for (const example of entry.examples) {
    const exampleLower = example.incoming.toLowerCase();
    if (lower.includes(exampleLower) || exampleLower.includes(lower)) {
      score += 4;
    }

    const overlap = exampleLower.split(/\s+/).filter((word) => word && lower.includes(word)).length;
    score += Math.min(overlap, 3);
  }

  return score;
}

function getKnowledgeExamples({ incomingKind, incomingText, limit = 3 }) {
  return KNOWLEDGE_ENTRIES
    .map((entry) => ({
      entry,
      score: scoreEntry(entry, incomingKind, incomingText),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.entry);
}

function renderKnowledgeExamples(entries) {
  if (!entries.length) {
    return "";
  }

  return entries
    .map((entry) => {
      const body = entry.examples
        .map((example) => `Incoming: ${example.incoming}\nGood replies: ${example.replies.join(" | ")}`)
        .join("\n");
      return `Knowledge: ${entry.id}\n${body}`;
    })
    .join("\n\n");
}

module.exports = {
  getKnowledgeExamples,
  renderKnowledgeExamples,
};
