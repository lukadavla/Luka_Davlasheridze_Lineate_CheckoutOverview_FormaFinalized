const words = text => text.toLowerCase().split(/\s+/).filter(Boolean);

/** Every word typed must begin a word of the product's name or category. */
export function matchesSearch({ name, category }, query) {
  const keywords = words(name + ' ' + category);
  return words(query).every(typed => keywords.some(keyword => keyword.startsWith(typed)));
}
