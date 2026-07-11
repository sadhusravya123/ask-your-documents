import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import { parseDocument } from '../services/documentService.js';
import { chunkText } from '../utils/chunker.js';
import { getEmbedding, generateAnswer } from '../services/embeddingService.js';
import { addDocument, getDocuments, addChunks, searchSimilar } from '../services/vectorStore.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'uploads/';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const upload = multer({ storage });

router.post('/upload', upload.array('documents'), async (req, res) => {
  try {
    const files = req.files;
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const processedFiles = [];

    for (const file of files) {
      // 1. Parse Document
      const text = await parseDocument(file.path, file.mimetype);
      
      // 2. Chunk text
      const textChunks = chunkText(text);
      
      const docId = crypto.randomUUID();
      
      // 3. Generate embeddings
      const chunkObjects = [];
      for (const chunk of textChunks) {
        if (!chunk.trim()) continue;
        const embedding = await getEmbedding(chunk);
        chunkObjects.push({
          docId,
          text: chunk,
          embedding
        });
      }
      
      // 4. Store in vector DB
      addDocument(docId, file.originalname, file.size, file.mimetype);
      addChunks(chunkObjects);
      
      processedFiles.push({
        id: docId,
        filename: file.originalname,
        chunksCount: chunkObjects.length
      });
      
      // Cleanup file after processing
      fs.unlinkSync(file.path);
    }

    res.json({ success: true, files: processedFiles });
  } catch (error) {
    console.error('Upload Error:', error);
    res.status(500).json({ error: 'Failed to process documents', details: error.message });
  }
});

router.post('/ask', async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    // 1. Generate embedding for the question
    const queryEmbedding = await getEmbedding(question);

    // 2. Search similar chunks
    const relevantChunks = searchSimilar(queryEmbedding, 3);
    
    if (relevantChunks.length === 0) {
      return res.json({ answer: "I don't have enough context from the documents to answer this question." });
    }

    // 3. Build context
    const context = relevantChunks.map(c => c.text).join('\n\n');

    // 4. Ask LLM
    const answer = await generateAnswer(question, context);

    res.json({ answer, context: relevantChunks.map(c => c.text) });
  } catch (error) {
    console.error('Ask Error:', error);
    res.status(500).json({ error: 'Failed to generate answer', details: error.message });
  }
});

router.get('/documents', (req, res) => {
  res.json(getDocuments());
});

export default router;
