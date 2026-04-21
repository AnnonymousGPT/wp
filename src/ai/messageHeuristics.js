const ABUSE_PATTERN = /\b(chut|madarchod|bhosd|mc\b|bc\b|gaand|lund|harami|saale|fuck|shit|bitch)\b/i;
const TIME_PATTERN = /\b(what(?:'s| is)? the time|time right now|kitne baje|time kya hua|kitna time hua|abhi kya time hai)\b/i;
const REPETITION_PATTERN = /\b(why are you repeating|repeat mat|repeat kyu|you are repeating|still echoing|echoing|still repeating)\b/i;
const NAME_PATTERN = /\b(tumhara naam kya hai|tumara naam kyaa hai|your name|naam kya hai)\b/i;
const ACTIVITY_PATTERN = /\b(what are you doing|kya kar rahe ho|kya kar rha hai|kya kar rahe|wyd)\b/i;
const ARRIVAL_PATTERN = /\b(tum aaoge raat ko aaj|aaoge raat ko|aaj aaoge|raat ko aaoge)\b/i;
const LOCATION_PATTERN = /\b(where are you|where r you|kahan ho|kidhar ho|are kaha ho|abhi kaha ho|abhi kahan ho)\b/i;
const OD_DOCS_FOLLOWUP_PATTERN = /\b(salary slip|salary slips|bank statement|pan card|aadhaar|address proof|itr)\b/i;
const OD_DOCS_PATTERN = /\b(overdraft|od facility|od loan|over draft).*\b(document|documents|doc|paper|papers|kya kya lageg|kya kya chahiye|required)\b|\b(document|documents|doc|paper|papers|kya kya lageg|kya kya chahiye|required).*\b(overdraft|od facility|od loan|over draft)\b|\b(document|documents|doc|paper|papers|salary slip|salary slips|bank statement|pan card|aadhaar|address proof|itr)\b|\bkya kya document\b/i;
const OD_ELIGIBILITY_PATTERN = /\b(overdraft|od facility|od loan|over draft).*\b(eligib|eligible|eligibility|kaun le sakta|mil sakta|salary|cibil|credit score|age)\b|\b(eligib|eligible|eligibility|kaun le sakta|mil sakta|salary|cibil|credit score|age).*\b(overdraft|od facility|od loan|over draft)\b|\beligibility\b|\bcibil\b|\bcredit score\b/i;
const OD_INTEREST_PATTERN = /\b(overdraft|od facility|od loan|over draft).*\b(interest|rate|charges|processing|fees|cost|kitna padega)\b|\b(interest|rate|charges|processing|fees|cost|kitna padega).*\b(overdraft|od facility|od loan|over draft)\b|\brate of interest\b|\binterest kya\b|\bcharges kya\b|\bprocessing fee\b/i;
const OD_BENEFIT_PATTERN = /\b(overdraft|od facility|od loan|over draft).*\b(benefit|benefits|advantage|ka fayda|kyu lena|kaise kaam karta|how it works|use kya hai)\b|\b(benefit|benefits|advantage|ka fayda|kyu lena|kaise kaam karta|how it works|use kya hai).*\b(overdraft|od facility|od loan|over draft)\b|\bka fayda kya\b|\bkaise kaam karta\b/i;
const OD_GENERAL_PATTERN = /\b(overdraft|od facility|od loan|over draft)\b/i;
const SALES_OBJECTION_PATTERN = /\b(nahi chahiye|nahi lena|interest nahi hai|not interested|abhi nahi|baad me|zarurat nahi|skip karo|mat bhejo)\b/i;
const TASK_OPENER_PATTERN = /\b(ek kaam tha|ek baat thi|ek baat hai|kaam tha)\b/i;

function normalizeIncomingText(input) {
  let text = String(input || "").replace(/\s+/g, " ").trim();
  if (!text) {
    return text;
  }

  text = text
    .replace(/\b\d{1,2}:\d{2}\s?(?:am|pm)?\b/gi, "")
    .replace(/\b(?:today|yesterday)\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  text = text.replace(/\b(.+?)\s+\1\b/gi, "$1");

  const words = text.split(" ").filter(Boolean);
  const deduped = [];
  for (const word of words) {
    const recent = deduped.slice(-2).join(" ").toLowerCase();
    if (deduped[deduped.length - 1]?.toLowerCase() === word.toLowerCase()) {
      continue;
    }
    if (recent && `${recent} ${word.toLowerCase()}`.split(" ").length >= 3) {
      const triplet = deduped.slice(-2).concat(word).map((item) => item.toLowerCase()).join(" ");
      const previousTriplet = deduped.slice(-5, -2).map((item) => item.toLowerCase()).join(" ");
      if (triplet && triplet === previousTriplet) {
        continue;
      }
    }
    deduped.push(word);
  }

  text = deduped.join(" ").replace(/\s{2,}/g, " ").trim();

  const half = Math.floor(text.split(" ").length / 2);
  if (half >= 2) {
    const parts = text.split(" ");
    const first = parts.slice(0, half).join(" ").toLowerCase();
    const second = parts.slice(half).join(" ").toLowerCase();
    if (first && first === second) {
      return parts.slice(0, half).join(" ").trim();
    }
  }

  return text;
}

function classifyIncomingText(input) {
  const text = normalizeIncomingText(input);
  const lower = text.toLowerCase();

  if (!text) return "empty";
  if (ABUSE_PATTERN.test(lower)) return "abusive";
  if (OD_DOCS_FOLLOWUP_PATTERN.test(lower)) return "od_docs_followup";
  if (OD_DOCS_PATTERN.test(lower)) return "od_docs";
  if (OD_ELIGIBILITY_PATTERN.test(lower)) return "od_eligibility";
  if (OD_INTEREST_PATTERN.test(lower)) return "od_interest";
  if (OD_BENEFIT_PATTERN.test(lower)) return "od_benefits";
  if (SALES_OBJECTION_PATTERN.test(lower)) return "sales_objection";
  if (OD_GENERAL_PATTERN.test(lower)) return "od_general";
  if (TIME_PATTERN.test(lower)) return "time";
  if (REPETITION_PATTERN.test(lower)) return "repetition";
  if (NAME_PATTERN.test(lower)) return "identity";
  if (ACTIVITY_PATTERN.test(lower)) return "activity";
  if (ARRIVAL_PATTERN.test(lower)) return "arrival";
  if (/^(hi+|hey+|hello+|hii+|hlo+)\b/.test(lower)) return "greeting";
  if (/^(how are you|how r u|kaise ho|kaisi ho)\b/.test(lower)) return "status";
  if (LOCATION_PATTERN.test(lower)) return "location";
  if (/^(busy ho kya|busy hai kya|are you busy)\b/.test(lower)) return "busy";
  if (/^(aaj )?(call|phone) karu(n)?\b/.test(lower)) return "call";
  if (/^(kal milte hain|kal miloge|kal milna hai|meet tomorrow)\b/.test(lower)) return "meet";
  if (TASK_OPENER_PATTERN.test(lower)) return "task_opener";
  if (/\?$/.test(text)) return "question";
  return "general";
}

function getCuratedReplies(kind) {
  const map = {
    abusive: ["Araam se bolo, tab baat karte hain.", "Itna rude mat ho yaar.", "Calm ho ja, phir baat karte hain."],
    od_docs: [
      "Usually PAN, Aadhaar, address proof, bank statement aur income proof lagta hai. Exact list profile pe depend karti hai.",
      "OD ke liye basic docs me PAN, Aadhaar, address proof, salary slips ya bank statement lagte hain. Bank-wise thoda vary karta hai.",
      "Commonly KYC, recent bank statement aur income documents lagte hain. Aap salaried ho ya business?"
    ],
    od_docs_followup: [
      "Haan, salaried case me salary slip ya salary credit bank statement lag sakta hai. Exact lender pe depend karta hai.",
      "Ji, ye document maanga ja sakta hai, especially profile verification ke liye.",
      "Usually haan, but exact requirement bank aur profile ke hisab se vary karti hai."
    ],
    od_eligibility: [
      "OD eligibility mainly income, profile, credit aur bank policy pe depend karti hai. Aap salaried ho ya self-employed?",
      "Usually salary/income, CIBIL aur account profile dekha jata hai. Aapka monthly income kitna hai?",
      "Eligibility bank to bank vary karti hai, but stable income aur clean profile helpful rehta hai. Aapka case check karwa deta hu."
    ],
    od_interest: [
      "OD me interest usually sirf utilised amount par lagta hai, full limit par nahi. Rate profile aur lender pe depend karti hai.",
      "Charges bank-wise vary karte hain, but main benefit ye hai ki interest sirf used amount par hota hai.",
      "Exact ROI aur charges profile ke hisab se aate hain. Aap amount aur profile share karo, best option check kar deta hu."
    ],
    od_benefits: [
      "OD ka main fayda flexibility hai, jitna use karoge utne par hi interest lagta hai.",
      "OD facility me funds quickly mil jate hain aur repayment bhi flexible hota hai.",
      "Cash flow manage karne ke liye OD useful hota hai kyunki full sanctioned amount par interest nahi lagta."
    ],
    od_general: [
      "Ji, overdraft facility me aap approved limit tak amount use kar sakte ho aur interest sirf utilised amount par lagta hai.",
      "Overdraft short-term flexible facility hoti hai jisme limit milti hai aur usage ke hisab se interest lagta hai.",
      "OD facility account se linked flexible limit hoti hai. Aap docs, eligibility ya charges me se kis cheez ka detail chahte ho?"
    ],
    sales_objection: [
      "Koi issue nahi. Agar future me need ho to ping kar dena, main options clear kar dunga.",
      "Bilkul, no problem. Agar compare karna ho ya sirf info chahiye ho to bata dena.",
      "Theek hai. Agar baad me requirement aaye to main exact eligibility aur docs guide kar dunga."
    ],
    repetition: ["Haan, repeat ho gaya tha.", "Oops, repeat ho gaya. Ab bolo?", "My bad, ab sahi bol raha hu."],
    time: ["Abhi exact time dekh ke batata hu.", "Ek sec, time check karta hu.", "Abhi dekh ke bolta hu."],
    identity: ["Main tumhara WhatsApp assistant hu.", "Main assistant hu yaar.", "Bas assistant samajh lo mujhe."],
    activity: ["Kuch khaas nahi, tum bolo?", "Bas yahi hu, bolo kya hua?", "Abhi free hu, batao."],
    arrival: ["Haan aa jaunga, thoda late ho sakta hu.", "Most probably aaunga.", "Haan aaunga, time bata dena."],
    greeting: ["Heyy", "Hii, kya haal", "Helloo"],
    status: ["Main theek hu, tum bata?", "Badiya hu, tu suna?", "Theek hu yaar, tum kaise ho?"],
    location: ["Bas yahi hu abhi, tum bolo?", "Ghar pe hu abhi, kya hua?", "Yahi around hu, bolo kya scene hai?"],
    busy: ["Haan thoda busy tha, kya hua?", "Thoda tha, ab bolo", "Abhi bol sakta hu, batao"],
    call: ["Haan call kar le, free hu abhi", "Kar lo, main available hu", "Haan kar lo, free hu"],
    meet: ["Haan milte hain, kis time?", "Haan done, time bata dena", "Bilkul, kal ka time fix kar lete hain"],
    task_opener: ["Haan bolo, kya kaam tha?", "Batao, kya help chahiye?", "Ji bolo, kis cheez ka kaam tha?"],
    question: ["Haan bolo?", "Batao, kya hua?", "Bol na, sun raha hu."],
    general: [],
    empty: [],
  };

  return map[kind] || [];
}

module.exports = {
  normalizeIncomingText,
  classifyIncomingText,
  getCuratedReplies,
};
