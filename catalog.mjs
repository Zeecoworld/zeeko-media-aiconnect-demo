// The service catalog for Zeeko Media (Isaac Yakubu's AI video service) and the
// MCP tools the chat uses to answer visitors. Prices and packages are Isaac's
// real offer as of Dec 2026: Launch $2,000 / 5 videos, Growth $3,500,
// Retainer $2,500/month, for ecommerce/Shopify owners, real estate and fashion.

export const SERVICES = [
  {
    id: 'launch',
    name: 'Launch',
    priceUsd: 2000,
    priceNote: '$2,000 one-time',
    videos: 5,
    niches: ['ecommerce', 'fashion'],
    blurb: 'Five AI videos to launch a product or collection: product spots, a founder story and social cuts.',
    includes: ['5 AI videos', 'Hook-first scripts', 'Captions and social cuts', '1 revision round'],
  },
  {
    id: 'growth',
    name: 'Growth',
    priceUsd: 3500,
    priceNote: '$3,500 one-time',
    videos: 10,
    niches: ['ecommerce', 'real-estate', 'fashion'],
    blurb: 'Ten AI videos across a month of campaigns: product, lifestyle and testimonial-style spots.',
    includes: ['10 AI videos', 'Hook-first scripts', 'Captions and social cuts', '2 revision rounds', 'Posting calendar'],
  },
  {
    id: 'retainer',
    name: 'Retainer',
    priceUsd: 2500,
    priceNote: '$2,500 / month',
    videos: 8,
    niches: ['ecommerce', 'real-estate', 'fashion'],
    blurb: 'Eight AI videos every month, always on: new drops, listings and seasonal campaigns.',
    includes: ['8 AI videos / month', 'Hook-first scripts', 'Captions and social cuts', 'Priority turnaround', 'Monthly strategy call'],
  },
];

export const NICHES = [...new Set(SERVICES.flatMap((s) => s.niches))].sort();
export const SEARCH_SERVICES = 'search_services';
export const GET_SERVICE = 'get_service';

const HIGHEST_PRICE = Math.max(...SERVICES.map((s) => s.priceUsd));

export const SERVICE_TOOLS = [
  {
    name: SEARCH_SERVICES,
    description:
      'Find Zeeko Media AI video packages by niche and maximum price. With no arguments it lists every package.',
    inputSchema: {
      type: 'object',
      properties: {
        niche: {
          type: 'string',
          enum: NICHES,
          description: 'The visitor business type: ecommerce, real-estate or fashion. Leave it out for any niche.',
        },
        maxPriceUsd: {
          type: 'number',
          maximum: HIGHEST_PRICE,
          description: 'The most the visitor wants to spend in USD. Leave it out for any price.',
        },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: GET_SERVICE,
    description: 'Get the full details of one package by its id (launch, growth or retainer).',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', enum: SERVICES.map((s) => s.id), description: 'The package id.' },
      },
      required: ['id'],
    },
    annotations: { readOnlyHint: true },
  },
];

// A price may arrive as a numeric string ("2000"), so that counts; null or no
// value means any price. Anything else is an error the model reads and corrects.
export function readMaxPrice(value) {
  if (value === undefined || value === null) {
    return { maxPriceUsd: Infinity };
  }
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof number === 'number' && Number.isFinite(number)) {
    return { maxPriceUsd: number };
  }
  return { error: `maxPriceUsd must be a number of USD, such as 2000, or left out. It was ${JSON.stringify(value)}.` };
}

export function searchServices(args) {
  const limit = readMaxPrice(args.maxPriceUsd);
  if ('error' in limit) {
    return limit;
  }
  const niche = typeof args.niche === 'string' ? args.niche.toLowerCase() : null;
  return {
    services: SERVICES.filter(
      (s) => (!niche || s.niches.includes(niche)) && s.priceUsd <= limit.maxPriceUsd,
    ).map((s) => ({ id: s.id, name: s.name, priceNote: s.priceNote, videos: s.videos, niches: s.niches, blurb: s.blurb })),
  };
}

export function getService(args) {
  const found = SERVICES.find((s) => s.id === args.id);
  if (!found) {
    return { error: `No package with id ${JSON.stringify(args.id)}. Use launch, growth or retainer.` };
  }
  return { service: found };
}
