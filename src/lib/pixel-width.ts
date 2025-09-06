
// This is a simplified estimation. For more accurate results, a library that
// can access font metrics would be needed, which is complex on the server/client.
// This approach uses average widths for common character types.

// These values are rough estimates for a standard sans-serif font like Inter.
const WIDE_CHARS = 'WwM@#%'; // Characters that are typically wider
const NARROW_CHARS = 'Iiljt.f,;:![]{}()'; // Characters that are typically narrower

const AVG_WIDE_WIDTH = 1.4;   // Multiplier for wide characters
const AVG_NORMAL_WIDTH = 1.0; // Multiplier for normal characters
const AVG_NARROW_WIDTH = 0.6;  // Multiplier for narrow characters
const BASE_PIXEL_PER_CHAR = 7.5; // A baseline average pixel width per character at a typical font size

export function estimatePixelWidth(text: string): number {
  let estimatedWidth = 0;
  for (const char of text) {
    if (WIDE_CHARS.includes(char)) {
      estimatedWidth += AVG_WIDE_WIDTH;
    } else if (NARROW_CHARS.includes(char)) {
      estimatedWidth += AVG_NARROW_WIDTH;
    } else {
      estimatedWidth += AVG_NORMAL_WIDTH;
    }
  }
  // Multiply by a base value to scale it to something resembling pixels
  return Math.round(estimatedWidth * BASE_PIXEL_PER_CHAR);
}
