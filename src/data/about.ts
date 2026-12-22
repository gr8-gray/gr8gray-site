type ClientQuote = { text: string; name: string; business: string };

/** One real quote from a past client, shown beside the bio. Until there is
 * one, this stays null and the page shows nothing in its place. */
export const clientQuote = null as ClientQuote | null;

export const about = {
  role: "Web developer, based in Chalmette",
  facts: ["Veteran-owned", "B.S. in Computer Science, UMGC"],
  paragraphs: [
    'I spent ten years in aviation supply chain before this. I learned what "this cannot go down" means, and I build websites the same way.',
    "I take one project at a time, and you deal with me from the first call on.",
  ],
};
