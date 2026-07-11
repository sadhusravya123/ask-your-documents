# Ask Your Documents

A full-stack AI-powered Document Question Answering System. Upload your PDF and TXT documents, and ask questions in natural language. The system uses Retrieval-Augmented Generation (RAG) with open-source Hugging Face AI models and an in-memory vector database to provide accurate, context-aware answers.

## Features
- Upload multiple PDF and TXT documents.
- Parse document contents and split into text chunks.
- Generate embeddings using Hugging Face Sentence Transformers (`all-MiniLM-L6-v2`).
- Store embeddings in a custom in-memory vector database using Cosine Similarity.
- Ask questions in natural language.
- Retrieve the most relevant chunks using semantic similarity (RAG).
- Return accurate context-aware answers using Hugging Face LLMs (e.g. `Mistral-7B`).
- Show uploaded documents list.
- Chat interface with question history.
- Loading indicators and error handling.
- Responsive modern UI using Tailwind CSS.

## Tech Stack
- **Frontend**: React, Vite, Tailwind CSS, Lucide React
- **Backend**: Node.js, Express, Multer, pdf-parse, Hugging Face Inference API
- **Vector Store**: Custom In-Memory Vector Store
- **AI Models**: Sentence Transformers, Mistral-7B

## Folder Structure
```
ask-your-documents/
├── client/          # Frontend React + Vite app
└── server/          # Backend Node.js Express app
```

## Installation

```bash
git clone <repository-url>
cd ask-your-documents
```

### Backend

```bash
cd server
npm install
```

Create a `.env` file in the `server` directory and add your Hugging Face API key:
```env
PORT=5000
HF_TOKEN=hf_your_api_key
```

```bash
npm start
```

### Frontend

```bash
cd ../client
npm install
npm run dev
```

## Running the Application
The application should run on:
- Frontend: http://localhost:5173
- Backend: http://localhost:5000

## API Endpoints
- `POST /api/upload`: Upload PDF or TXT documents.
- `POST /api/ask`: Ask a question and get a response based on uploaded documents.
- `GET /api/documents`: Get a list of uploaded documents.

## License
MIT License
