import { NextResponse } from 'next/server';
import { VectorStore } from '../../../lib/vectorStore';

export async function GET() {
  try {
    const vectorStore = new VectorStore();
    const docs = vectorStore.getDocuments();
    return NextResponse.json({ documents: docs });
  } catch (error) {
    console.error('Error fetching documents:', error);
    return NextResponse.json({ error: 'Failed to fetch documents' }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }

    const vectorStore = new VectorStore();
    vectorStore.deleteDocument(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting document:', error);
    return NextResponse.json({ error: 'Failed to delete document' }, { status: 500 });
  }
}
