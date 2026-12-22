import type { ImageMetadata } from "astro";
import bayou from "../assets/work/bayou.png";
import gcl from "../assets/work/gcl.png";
import ivHome from "../assets/work/iv-home.png";
import metron from "../assets/work/metron.png";
import ohw from "../assets/work/ohw.png";

export type PortfolioEntry = {
  name: string;
  url: string;
  blurb: string;
  image?: ImageMetadata; // imported from src/assets/work; the build converts and resizes it
  imageAlt?: string;
  lead?: boolean; // if true, render as large lead card
};

export const portfolio: PortfolioEntry[] = [
  {
    name: "Green Collar Landscaping",
    url: "https://gcl-wa.com",
    blurb:
      "A landscaping and hardscaping company in Washington state. The site lists each service, shows job photos and takes quote requests.",
    image: gcl,
    imageAlt:
      "Green Collar Landscaping services: paving, fencing, retaining walls and turf, each with a Get Estimate link.",
  },
  {
    name: "Bayou Charity Platform",
    url: "https://bayoucharity.org",
    blurb:
      "Donations, a member directory and event signup in one place, replacing three tools the nonprofit was paying for.",
    image: bayou,
    imageAlt:
      "Bayou Charity homepage — coastal hero with 'Bayou Family Fishing' title over open water.",
    lead: true,
  },
  {
    name: "Operation Healing Waters",
    url: "https://operationhealingwaters.org",
    blurb:
      "A one-page site for a veteran-led nonprofit that runs free guided fishing trips. It takes donations online.",
    image: ohw,
    imageAlt:
      "Operation Healing Waters homepage — 'Healing Happens on the Water' over a fishing scene.",
  },
  {
    name: "Immortal Vibes",
    url: "https://www.theimmortalvibes.com",
    blurb:
      "An online store where customers check out without leaving the site.",
    image: ivHome,
    imageAlt:
      "Immortal Vibes homepage — 'Rise Beyond the Mortal Plane' title over a galaxy/nebula hero.",
  },
  {
    name: "Metron Matrix Solutions",
    url: "https://metronmatrix.com",
    blurb:
      "A site for a government contractor that shows buyers what the company does.",
    image: metron,
    imageAlt:
      "Metron Matrix homepage — dark blue 'Mission-Critical Solutions for Defense and Government' hero.",
  },
];
