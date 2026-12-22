/** Text and prices for the home page. */

/** The only prices on the page. `after` is optional, once the site is paid. */
export const OFFER = {
  down: "$0",
  monthly: "$150",
  months: 12,
  after: "$50",
  ads: "$25",
} as const;

/** Address of the live sample site. While empty, no link to it is shown. */
export const SAMPLE_SITE_URL: string = "";

export const included = [
  {
    name: "A site for your work",
    text: "Your services, job photos and areas, in your colors, with your number one tap away.",
  },
  {
    name: "A quote form for your trade",
    text: "It asks what you need to know before you call back, and goes to your email.",
  },
  {
    name: "Your Google profile, kept current",
    text: "I set it up or fix it, and match your name and number on the main directories. You own it.",
  },
  {
    name: "A Google or social media post each month",
    text: "Text me a photo of a finished job and a sentence about it. I write the post, put it on Google or Facebook, and add the job to your site. Forgot? I use one of your older photos.",
  },
  {
    name: "An easy way to ask for reviews",
    text: "A link to text your customers, and a card with a code they can scan.",
  },
  {
    name: "A short report each month",
    text: "What I did, how many quote requests came in, and the calls Google counted.",
  },
  {
    name: "Hosting and small changes",
    text: "I keep the site online and make up to two small changes a month, like new photos or new hours.",
  },
];

export const steps = [
  {
    name: "Tell me about your business",
    text: "Use the form on this page. I reply within 24 hours.",
  },
  {
    name: "We talk for 45 minutes",
    text: "What you do, the jobs you want, where you work. Then you get the terms in writing.",
  },
  {
    name: "You send photos, I build",
    text: "It usually takes two weeks. You see it before anyone else does.",
  },
  {
    name: "Your site goes live",
    text: "I connect your domain, and requests start going to your email.",
  },
];

export const terms = [
  {
    name: "Leaving early",
    text: "Give 30 days' notice. The site comes down, unless you pay the remaining months and keep it.",
  },
  {
    name: "Bigger changes",
    text: "Quoted separately.",
  },
  {
    name: "Your domain",
    text: "You buy it, and it stays in your name.",
  },
];

export const bio = {
  facts: [
    "Web developer, based in Chalmette",
    "Veteran-owned",
    "B.S. in Computer Science, UMGC",
  ],
  text: "I take one project at a time, and you deal with me from the first call on.",
};
