import fs from 'fs';
import path from 'path';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'store.json');

// Ensure database file and directory exist
function initDb() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ documents: [], chunks: [] }, null, 2), 'utf8');
  }
}

export class VectorStore {
  constructor() {
    initDb();
  }

  // Read current database state
  _read() {
    try {
      const data = fs.readFileSync(DB_FILE, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      console.error('Error reading vector store file:', error);
      return { documents: [], chunks: [] };
    }
  }

  // Write new database state
  _write(data) {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (error) {
      console.error('Error writing vector store file:', error);
    }
  }

  // Add a new document and its chunks
  addDocument(docMetadata, chunksWithEmbeddings) {
    const data = this._read();
    
    // Check if document already exists; if so, remove its old chunks first
    const existingDocIndex = data.documents.findIndex(d => d.id === docMetadata.id);
    if (existingDocIndex > -1) {
      data.documents[existingDocIndex] = docMetadata;
      data.chunks = data.chunks.filter(c => c.documentId !== docMetadata.id);
    } else {
      data.documents.push(docMetadata);
    }

    // Add new chunks
    // Each chunk format: { id, documentId, text, index, embedding }
    data.chunks.push(...chunksWithEmbeddings);
    
    this._write(data);
  }

  // Get all documents
  getDocuments() {
    const data = this._read();
    return data.documents;
  }

  // Delete a document and its chunks
  deleteDocument(docId) {
    const data = this._read();
    data.documents = data.documents.filter(d => d.id !== docId);
    data.chunks = data.chunks.filter(c => c.documentId !== docId);
    this._write(data);
  }

  // Query database for nearest chunks
  // queryEmbedding: number[]
  // topK: number
  // returns chunk objects with similarity score added
  query(queryEmbedding, topK = 5) {
    const data = this._read();
    if (!data.chunks || data.chunks.length === 0) {
      return [];
    }

    // Calculate similarity for all chunks
    const results = data.chunks.map(chunk => {
      const similarity = cosineSimilarity(queryEmbedding, chunk.embedding);
      
      // Get document metadata for this chunk
      const doc = data.documents.find(d => d.id === chunk.documentId);
      
      return {
        id: chunk.id,
        documentId: chunk.documentId,
        documentName: doc ? doc.name : 'Unknown Document',
        text: chunk.text,
        index: chunk.index,
        similarity
      };
    });

    // Sort by similarity descending
    results.sort((a, b) => b.similarity - a.similarity);

    // Return top K
    return results.slice(0, topK);
  }
}

// Compute cosine similarity between two vectors
function cosineSimilarity(vecA, vecB) {
  if (!vecA || !vecB || vecA.length !== vecB.length) {
    return 0;
  }
  
  let dotProduct = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  
  if (normA === 0 || normB === 0) {
    return 0;
  }
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
