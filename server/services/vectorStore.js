// In-memory vector store
const documents = [];
const chunks = [];

/**
 * Calculates cosine similarity between two vectors.
 */
const cosineSimilarity = (vecA, vecB) => {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

export const addDocument = (docId, filename, size, type) => {
  documents.push({ id: docId, filename, size, type, uploadDate: new Date() });
};

export const getDocuments = () => documents;

export const addChunks = (newChunks) => {
  chunks.push(...newChunks);
};

export const searchSimilar = (queryEmbedding, topK = 5) => {
  const similarities = chunks.map(chunk => ({
    ...chunk,
    similarity: cosineSimilarity(queryEmbedding, chunk.embedding)
  }));
  
  // Sort descending by similarity
  similarities.sort((a, b) => b.similarity - a.similarity);
  
  return similarities.slice(0, topK);
};
