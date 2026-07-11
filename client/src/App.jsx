import { useState } from 'react';
import UploadDocuments from './components/UploadDocuments';
import Chat from './components/Chat';
import DocumentList from './components/DocumentList';
import { Database, MessageSquare, Files } from 'lucide-react';

function App() {
  const [documents, setDocuments] = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleUploadSuccess = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  return (
    <div className="min-h-screen flex flex-col font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 text-white p-2 rounded-lg">
              <Database className="w-5 h-5" />
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600">Ask Your Documents</h1>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row gap-6 h-[calc(100vh-4rem)]">
        
        {/* Sidebar */}
        <div className="w-full md:w-1/3 lg:w-1/4 flex flex-col gap-6 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
            <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
              <Files className="w-5 h-5 text-blue-500" />
              Upload Documents
            </h2>
            <UploadDocuments onUploadSuccess={handleUploadSuccess} />
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex-1 flex flex-col min-h-[300px]">
            <h2 className="text-lg font-semibold flex items-center gap-2 mb-4">
              <Database className="w-5 h-5 text-indigo-500" />
              Knowledge Base
            </h2>
            <DocumentList refreshTrigger={refreshTrigger} onDocumentsUpdate={setDocuments} />
          </div>
        </div>

        {/* Chat Area */}
        <div className="w-full md:w-2/3 lg:w-3/4 bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-[calc(100vh-8rem)]">
          <div className="p-4 border-b border-slate-200 flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-blue-500" />
            <h2 className="text-lg font-semibold">Chat with Documents</h2>
          </div>
          <Chat documentsAvailable={documents.length > 0} />
        </div>

      </main>
    </div>
  );
}

export default App;
