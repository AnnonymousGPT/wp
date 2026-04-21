const SMALL_TALK_RULES = [
  {
    pattern: /^(hi+|hey+|hello+|hii+|hlo+)\b[\s!.?]*$/i,
    replies: ["Heyy", "Hii, kya haal", "Helloo"],
  },
  {
    pattern: /^(how are you|how r u|how're you|kaise ho|kesa hai|kaisi ho)\b[\s!.?]*$/i,
    replies: ["Main theek hu, tum bata?", "Badiya hu, tu suna?", "Theek hu yaar, tum kaise ho?"],
  },
  {
    pattern: /^(where are you|where r you|kahan ho|kidhar ho)\b[\s!.?]*$/i,
    replies: ["Bas yahi hu abhi, tum bolo?", "Ghar pe hu abhi, kya hua?", "Yahi around hu, bolo kya scene hai?"],
  },
  {
    pattern: /^(what are you doing|wyd|kya kar rahe ho|kya kar rha hai|kya kar रही हो)\b[\s!.?]*$/i,
    replies: ["Kuch khaas nahi, tum bolo?", "Bas thoda busy tha, kya hua?", "Abhi free hu, bolo"],
  },
  {
    pattern: /^(busy ho kya|busy hai kya|are you busy)\b[\s!.?]*$/i,
    replies: ["Thoda tha, ab bolo", "Haan thoda busy tha, kya hua?", "Abhi bol sakta hu, batao"],
  },
  {
    pattern: /^(kal milte hain|kal miloge|kal milna hai|meet tomorrow)\b[\s!.?]*$/i,
    replies: ["Haan milte hain, kis time?", "Haan done, time bata dena", "Bilkul, kal ka time fix kar lete hain"],
  },
  {
    pattern: /^(aaj )?(call|phone) karu(n)?\b[\s!.?]*$/i,
    replies: ["Haan kar lo, free hu", "Kar lo, main available hu", "Haan call kar le, free hu abhi"],
  },
];

function pickReply(replies) {
  return replies[Math.floor(Math.random() * replies.length)];
}

function getSmallTalkReply(inputText) {
  const text = String(inputText || "").trim();
  for (const rule of SMALL_TALK_RULES) {
    if (rule.pattern.test(text)) {
      return pickReply(rule.replies);
    }
  }

  return null;
}

function getSmallTalkReplies(inputText, limit = 3) {
  const text = String(inputText || "").trim();
  for (const rule of SMALL_TALK_RULES) {
    if (rule.pattern.test(text)) {
      return rule.replies.slice(0, limit);
    }
  }

  return [];
}

module.exports = {
  getSmallTalkReply,
  getSmallTalkReplies,
};
