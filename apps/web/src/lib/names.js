/** First word of a person's name, for friendly greetings. */
export const firstName = (name = '') => name.trim().split(/\s+/)[0];
