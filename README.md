# Ask Your Documents - AI-Powered RAG Workspace

An advanced, fullstack AI-powered Document Question Answering System. This application enables users to upload multiple documents (PDFs, TXT, MD) and interact with their contents using natural language. 

Built with **Next.js (App Router)**, **Vanilla CSS** (premium dark mode glassmorphism design), and **Google Gemini API**.

---

## Key Features

- 📁 **Multi-Document Upload**: Upload multiple PDFs, TXT, and Markdown files simultaneously.
- ⚡ **Dynamic Text Parsing & Chunking**: Automatic sliding-window chunking (800 characters with 150 characters overlap) with smart sentence-boundary fallback.
- 📦 **Fast Batch Embeddings**: Computes text embeddings in bulk using Google's `text-embedding-004` model.
- 💾 **Zero-Configuration Vector Store**: Custom, local file-backed JSON vector database implementing client-side/server-side cosine similarity search. No external database servers or Docker containers required.
- 💬 **Context-Aware Conversational QA**: Uses `gemini-2.5-flash` to answer questions. Includes query-rephrasing logic based on last-turn conversational history for multi-turn RAG chat.
- 🎯 **Interactive Source Citations**: AI answers include reference pills showing the match percentage. Clicking a pill slides open a context drawer highlighting the exact text snippet in the document.
- 🎨 **State-of-the-Art Dark Aesthetics**: Glassmorphic borders, radiant glow transitions, custom progress tracking, and fluid CSS animations.
- ⚙️ **Flexible API Key Setup**: Provide your Gemini API key via a `.env.local` file or configure it dynamically inside the web application settings modal (stored securely in browser `localStorage`).

---

## Tech Stack

- **Frontend & Backend Framework**: Next.js 16.2 (App Router)
- **Styling**: Vanilla CSS (Global Styles + custom CSS variables)
- **AI Models**: Google Gemini API via `@google/generative-ai`
  - Text Embedding: `text-embedding-004`
  - Generation & Rephrasing: `gemini-2.5-flash`
- **PDF Parser**: Modern ESM-friendly `pdf-parse` (TypeScript wrapper over `pdfjs-dist` legacy)

---

## Installation & Setup

### Prerequisites
- Node.js (version 20 or higher)
- NPM (comes with Node)
- A **Google Gemini API Key** (Get one at [Google AI Studio](https://aistudio.google.com/))

### Steps

1. **Clone or Extract the Project Directory**:
   ```bash
   cd ask-your-documents
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Configure the API Key**:
   Create a `.env.local` file in the root of the project directory and add your key:
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   ```
   *Note: If you do not create this file, the application will prompt you to enter your Gemini API Key in the UI Settings modal when you open it in the browser.*

4. **Run the Development Server**:
   ```bash
   npm run dev
   ```

5. **Access the Application**:
   Open [http://localhost:3000](http://localhost:3000) in your web browser.

---

## Project Structure

```
ask-your-documents/
├── app/
│   ├── api/
│   │   ├── documents/
│   │   │   └── route.js       # List & Delete documents
│   │   ├── query/
│   │   │   └── route.js       # RAG logic (Query rephrase, Cosine search, LLM answer)
│   │   └── upload/
│   │       └── route.js       # PDF/TXT parsing, chunking, and batch embedding
│   ├── globals.css            # Custom CSS variables, glassmorphic layout, animations
│   ├── layout.js              # Layout, font loader (Inter & Outfit)
│   └── page.js                # React chat workspace, upload handlers, citation drawer
├── data/
│   └── store.json             # Local database file containing chunks & embeddings
├── lib/
│   └── vectorStore.js         # In-memory JSON database manager & Cosine Similarity search
├── package.json
└── README.md
```

---

## How It Works (The RAG Pipeline)

1. **Document Parsing**: When a PDF or text file is uploaded, the backend reads it as a buffer and extracts clean text.
2. **Text Chunking**: The text is split into overlapping chunks to ensure semantic continuity across split boundaries.
3. **Batch Embeddings**: Each chunk is embedded in batches of up to 100 via Gemini's `text-embedding-004` API to produce a 768-dimensional vector.
4. **Local Vector Store**: The chunks, metadata (such as filename, page section, and character offsets), and embeddings are saved in `data/store.json`.
5. **Conversational Rephrasing**: If you ask a follow-up question (e.g. "What about the second one?"), Gemini rephrases it to a standalone query (e.g. "What does the document say about the second theme?").
6. **Similarity Retrieval**: The standalone query is embedded, and the vector store performs a cosine similarity lookup against all chunks, selecting the top 5 matches with a similarity index above `0.3`.
7. **Augmented Generation**: The matching passages are fed into `gemini-2.5-flash` alongside the question, and the model synthesizes a formatted Markdown response with inline citations.
8. **Interactive UI**: The UI renders the Markdown text and lists the referenced sources. Clicking a citation opens a panel showing the raw document chunk retrieved from the local store.
