/** Every photo of a product: its main photos first, then the single photo of each variant (no repeats). */
export const allImages = (p: { images: string[]; variants?: { image?: string }[] }): string[] =>
  [...new Set([...(p.images ?? []), ...(p.variants ?? []).map(v => v.image ?? "")].filter(Boolean))];
