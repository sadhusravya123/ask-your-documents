import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { PDFParse } from 'pdf-parse';
import { VectorStore } from '../../../lib/vectorStore';

export async function POST(req) {
  try {
    const formData = await req.formData();
    const files = formData.getAll('files');
    
    // Support either environment variable or user-provided header API key
    const apiKey = req.headers.get('x-gemini-api-key') || process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Gemini API Key is missing. Please set it in your environment or Settings modal.' },
        { status: 400 }
      );
    }

    if (!files || files.length === 0) {
      return NextResponse.json({ error: 'No files uploaded' }, { status: 400 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const embeddingModel = genAI.getGenerativeModel({ model: 'text-embedding-004' });
    const vectorStore = new VectorStore();
    const processedDocs = [];

    for (const file of files) {
      const filename = file.name;
      const filetype = file.type || filename.split('.').pop() || '';
      const filesize = file.size;
      const buffer = Buffer.from(await file.arrayBuffer());
      
      let text = '';
      
      if (filename.toLowerCase().endsWith('.pdf') || filetype === 'application/pdf') {
        try {
          const parser = new PDFParse({ data: buffer });
          const pdfData = await parser.getText();
          text = pdfData.text;
        } catch (pdfError) {
          console.error('Error parsing PDF:', pdfError);
          return NextResponse.json({ error: `Failed to parse PDF document (${filename}): ${pdfError.message}` }, { status: 500 });
        }
      } else {
        // Assume text file
        text = buffer.toString('utf8');
      }

      if (!text || text.trim().length === 0) {
        return NextResponse.json({ error: `No readable text found in document: ${filename}` }, { status: 400 });
      }

      // Chunk the text
      const chunks = chunkText(text, 800, 150);
      
      if (chunks.length === 0) {
        return NextResponse.json({ error: `Failed to split document into chunks: ${filename}` }, { status: 400 });
      }

      // Batch embed chunks to save API requests and time
      // The API supports batch embedding. For the Google Gen AI SDK:
      // model.batchEmbedContents({ requests: [...] })
      // Let's split into batches of 100 to avoid request size limits if documents are huge.
      const batchSize = 100;
      const embeddings = [];
      
      for (let i = 0; i < chunks.length; i += batchSize) {
        const chunkBatch = chunks.slice(i, i + batchSize);
        const embedRequests = chunkBatch.map(c => ({
          content: { parts: [{ text: c }] }
        }));
        
        try {
          const result = await embeddingModel.batchEmbedContents({
            requests: embedRequests
          });
          
          if (result.embeddings) {
            embeddings.push(...result.embeddings.map(e => e.values));
          } else {
            throw new Error('No embeddings returned from API');
          }
        } catch (embedError) {
          console.error('Embedding API error:', embedError);
          return NextResponse.json({ error: `Gemini API embedding error: ${embedError.message}` }, { status: 500 });
        }
      }

      const docId = 'doc_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      
      // Map embeddings to chunk structures
      const chunksWithEmbeddings = chunks.map((textChunk, index) => ({
        id: `${docId}-c${index}`,
        documentId: docId,
        text: textChunk,
        index,
        embedding: embeddings[index]
      }));

      const docMetadata = {
        id: docId,
        name: filename,
        type: filename.split('.').pop().toLowerCase(),
        size: filesize,
        uploadDate: new Date().toISOString(),
        chunkCount: chunks.length
      };

      vectorStore.addDocument(docMetadata, chunksWithEmbeddings);
      processedDocs.push(docMetadata);
    }

    return NextResponse.json({ success: true, documents: processedDocs });
  } catch (error) {
    console.error('Error uploading file:', error);
    return NextResponse.json({ error: `Internal server error: ${error.message}` }, { status: 500 });
  }
}

// Chunks text into sliding windows of targetSize with overlap
function chunkText(text, targetSize = 800, overlap = 150) {
  // Normalize whitespace
  const cleanText = text.replace(/\s+/g, ' ').trim();
  const chunks = [];
  let index = 0;

  if (cleanText.length <= targetSize) {
    return [cleanText];
  }

  while (index < cleanText.length) {
    let end = index + targetSize;
    
    // If not at the end of the text, try to find a smart boundary (sentence end or space)
    if (end < cleanText.length) {
      // Look back up to 80 chars for sentence endings (.!?)
      let boundaryFound = false;
      const searchWindow = cleanText.substring(end - 80, end);
      const match = searchWindow.match(/[.!?]\s+[^.!?]*$/); // last sentence end in window
      
      if (match) {
        end = end - 80 + match.index + 2; // Split just after the punctuation and space
        boundaryFound = true;
      }
      
      // Fallback: look back for a space to avoid splitting words
      if (!boundaryFound) {
        const lastSpace = cleanText.lastIndexOf(' ', end);
        if (lastSpace > index) {
          end = lastSpace + 1;
        }
      }
    } else {
      end = cleanText.length;
    }

    const chunk = cleanText.substring(index, end).trim();
    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    // Move next chunk start, accounting for overlap
    index = end - overlap;
    
    // Prevent infinite loops in case overlap is configured incorrectly
    if (index >= end) {
      index = end;
    }
  }

  return chunks;
}
