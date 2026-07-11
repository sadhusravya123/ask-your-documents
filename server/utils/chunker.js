/**
 * Splits text into chunks of roughly equal size with some overlap.
 */
export const chunkText = (text, chunkSize = 1000, overlap = 200) => {
  if (!text) return [];
  
  // Clean text
  const cleanText = text.replace(/\s+/g, ' ').trim();
  const chunks = [];
  
  let i = 0;
  while (i < cleanText.length) {
    let end = i + chunkSize;
    
    if (end < cleanText.length) {
      // Try to find a space to not cut words
      const lastSpace = cleanText.lastIndexOf(' ', end);
      if (lastSpace > i) {
        end = lastSpace;
      }
    } else {
      end = cleanText.length;
    }
    
    chunks.push(cleanText.slice(i, end).trim());
    
    if (end === cleanText.length) break;
    
    i = end - overlap; // overlap
  }
  
  return chunks;
};
