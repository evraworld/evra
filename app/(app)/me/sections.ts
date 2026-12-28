export type Section = "profile" | "accounts" | "rates" | "rules" | "work" | "manager" | "security";

export const SECTIONS: { key: Section; title: string; hint: string; lead: string }[] = [
  { key: "profile", title: "Profile", hint: "Picture, bio, what brands see", lead: "Your picture, your words and what brands can see." },
  { key: "accounts", title: "Social accounts", hint: "Followers and verification", lead: "Your followers, and how to get verified." },
  { key: "rates", title: "Rates", hint: "Your starting prices", lead: "Starting prices on your kit. Tap one to change it." },
  { key: "rules", title: "Agent rules", hint: "What your agent may do", lead: "Your agent stays inside these and logs what it does. It never agrees to a deal or moves money for you." },
  { key: "work", title: "Past work", hint: "Collabs and press", lead: "Brand work and press shown on your kit." },
  { key: "manager", title: "Manager", hint: "Who gets copied in", lead: "Someone who gets a copy of the requests you choose." },
  { key: "security", title: "Sign-in and privacy", hint: "Devices and your data", lead: "Your devices, your data and who has looked at it." },
];

export const PLATFORM: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", x: "X" };
export const DELIVERABLE: Record<string, string> = { reel: "Reel", story: "Story", post: "Post", short: "YouTube Short", video: "YouTube video", tiktok: "TikTok", ugc: "UGC", live: "Live", event: "Event" };
