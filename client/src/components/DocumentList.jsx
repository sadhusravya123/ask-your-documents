import { useEffect, useState } from 'react';
import axios from 'axios';
import { FileText, Loader2 } from 'lucide-react';

export default function DocumentList({ refreshTrigger, onDocumentsUpdate }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDocuments = async () => {
      try {
        setLoading(true);
        const res = await axios.get('http://localhost:5000/api/documents');
        setDocuments(res.data);
        onDocumentsUpdate(res.data);
      } catch (error) {
        console.error('Failed to fetch documents', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchDocuments();
  }, [refreshTrigger, onDocumentsUpdate]);

  if (loading) {
    return <div className="flex justify-center p-4"><Loader2 className="w-6 h-6 animate-spin text-blue-500" /></div>;
  }

  if (documents.length === 0) {
    return (
      <div className="text-center text-slate-500 text-sm my-auto">
        No documents uploaded yet.
      </div>
    );
  }

  return (
    <ul className="space-y-2 overflow-y-auto">
      {documents.map((doc, idx) => (
        <li key={idx} className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-colors">
          <FileText className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-800 truncate" title={doc.filename}>{doc.filename}</p>
            <p className="text-xs text-slate-500">{(doc.size / 1024).toFixed(1)} KB • {new Date(doc.uploadDate).toLocaleDateString()}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
