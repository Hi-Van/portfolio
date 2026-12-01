const origin = process.env.NEXT_PUBLIC_ASK_URL ?? 'https://ask.vansiriso.uk';

export const ASK_ENDPOINT = `${origin.replace(/\/$/, '')}/ask`;
