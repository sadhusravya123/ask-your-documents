import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { VectorStore } from '../../../lib/vectorStore';

export async function POST(req) {
  try {
    const { query, history = [] } = await req.json();
    
    // Support either environment variable or user-provided header API key
    const apiKey = req.headers.get('x-gemini-api-key') || process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Gemini API Key is missing. Please set it in your environment or Settings modal.' },
        { status: 400 }
      );
    }

    if (!query || query.trim().length === 0) {
      return NextResponse.json({ error: 'Query is empty' }, { status: 400 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const vectorStore = new VectorStore();
    
    // Verify we have documents in the store
    const documents = vectorStore.getDocuments();
    if (documents.length === 0) {
      return NextResponse.json({
        answer: "It looks like you haven't uploaded any documents yet! Please upload one or more documents in the sidebar first.",
        sources: []
      });
    }

    // 1. Determine the search query (rephrase if chat history exists)
    let searchQuery = query;
    const chatModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    
    if (history && history.length > 0) {
      try {
        const historyText = history
          .slice(-6) // Keep last 3 turns
          .map(msg => `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}`)
          .join('\n');
        
        const rephrasePrompt = `Given the following conversation history and a follow-up question, rewrite the follow-up question to be a standalone search query in the same language. Do not explain anything, just output the rephrased search query. If it doesn't need to be rephrased, output the original question exactly.
        
Conversation History:
${historyText}

Follow-up question: ${query}

Standalone search query:`;

        const rephraseResult = await chatModel.generateContent(rephrasePrompt);
        const rephrasedText = rephraseResult.response.text().trim();
        if (rephrasedText) {
          searchQuery = rephrasedText;
          console.log(`Rephrased query: "${query}" -> "${searchQuery}"`);
        }
      } catch (err) {
        console.error('Error rephrasing query, falling back to original:', err);
      }
    }

    // 2. Embed the search query
    const embeddingModel = genAI.getGenerativeModel({ model: 'text-embedding-004' });
    let queryEmbedding;
    try {
      const embedResult = await embeddingModel.embedContent(searchQuery);
      queryEmbedding = embedResult.embedding.values;
    } catch (embedError) {
      console.error('Query embedding error:', embedError);
      return NextResponse.json({ error: `Failed to embed search query: ${embedError.message}` }, { status: 500 });
    }

    // 3. Retrieve relevant chunks
    const topK = 5;
    const relevantChunks = vectorStore.query(queryEmbedding, topK);
    
    // Filter out chunks with low similarity to avoid irrelevant context (e.g. threshold of 0.3)
    const filteredChunks = relevantChunks.filter(chunk => chunk.similarity > 0.3);

    // If no context chunks match, explain that no relevant context was found
    if (filteredChunks.length === 0) {
      const promptNoContext = `You are a helpful document Q&A assistant. The user asked a question, but our document search engine could not find any relevant matches in the uploaded documents.
      
      User Question: ${query}
      
      Respond politely to the user, letting them know that you searched the uploaded documents but couldn't find any information directly addressing their question. Answer their question generally if possible, but clearly state that this general information is not from their documents.`;
      
      const response = await chatModel.generateContent(promptNoContext);
      return NextResponse.json({
        answer: response.response.text(),
        sources: []
      });
    }

    // 4. Construct context text
    const contextText = filteredChunks
      .map(chunk => `[Document: ${chunk.documentName} | Section #${chunk.index + 1}]\n${chunk.text}`)
      .join('\n\n---\n\n');

    // 5. Query LLM with context
    const promptWithContext = `You are an expert AI Document Q&A Assistant. You are provided with a set of retrieved text passages from the user's uploaded documents.
    
Your goal is to answer the user's question accurately using ONLY the provided document context.
- Base your answers strictly on the context. If the context does not contain enough information to answer, state that you cannot find the answer in the uploaded documents.
- Do not make up facts or use external knowledge not supported by the text.
- Be concise, direct, and factual.
- Format your response beautifully in Markdown. Use bold, headers, list items, and tables where appropriate to make it readable.
- Cite your sources in the text using inline markers like [Document Name | Section #N].

Retrieved Document Context:
${contextText}

---

User Question: ${query}
`;

    let generatedText = '';
    try {
      const result = await chatModel.generateContent(promptWithContext);
      generatedText = result.response.text();
    } catch (genError) {
      console.error('Generation error:', genError);
      return NextResponse.json({ error: `AI text generation failed: ${genError.message}` }, { status: 500 });
    }

    // 6. Return answer and source chunks (for interactive client highlights)
    // Simplify chunks for output response to save bytes
    const sources = filteredChunks.map(c => ({
      id: c.id,
      documentId: c.documentId,
      documentName: c.documentName,
      text: c.text,
      index: c.index,
      similarity: parseFloat(c.similarity.toFixed(4))
    }));

    return NextResponse.json({
      answer: generatedText,
      sources
    });
  } catch (error) {
    console.error('Error querying documents:', error);
    return NextResponse.json({ error: `Internal server error: ${error.message}` }, { status: 500 });
  }
}
