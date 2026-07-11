import { useState, useRef } from 'react';
import axios from 'axios';
import { UploadCloud, File, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export default function UploadDocuments({ onUploadSuccess }) {
  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState('idle'); // idle, uploading, success, error
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef(null);

  const handleFileSelect = (e) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
      setStatus('idle');
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) {
      setFiles(Array.from(e.dataTransfer.files));
      setStatus('idle');
    }
  };

  const handleRemoveFile = (index) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
    if (files.length === 1) {
      setStatus('idle');
    }
  };

  const handleUpload = async () => {
    if (files.length === 0) return;

    setStatus('uploading');
    setErrorMessage('');

    const formData = new FormData();
    files.forEach(file => formData.append('documents', file));

    try {
      await axios.post('http://localhost:5000/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setStatus('success');
      setFiles([]);
      onUploadSuccess();
      setTimeout(() => setStatus('idle'), 3000);
    } catch (error) {
      console.error(error);
      setStatus('error');
      setErrorMessage(error.response?.data?.error || 'Upload failed');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div 
        className={cn(
          "border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors",
          isDragging ? "border-blue-500 bg-blue-50" : "border-slate-300 hover:border-slate-400 bg-slate-50"
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        <UploadCloud className="w-10 h-10 mx-auto text-slate-400 mb-2" />
        <p className="text-sm text-slate-600 font-medium">Click to upload or drag and drop</p>
        <p className="text-xs text-slate-500 mt-1">PDF or TXT up to 10MB</p>
        <input 
          type="file" 
          multiple 
          accept=".pdf,.txt" 
          className="hidden" 
          ref={fileInputRef}
          onChange={handleFileSelect}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file, i) => (
            <li key={i} className="flex items-center justify-between p-2 rounded bg-slate-100 text-sm">
              <div className="flex items-center gap-2 truncate">
                <File className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="truncate">{file.name}</span>
              </div>
              <button 
                onClick={() => handleRemoveFile(i)}
                className="text-slate-400 hover:text-red-500 transition-colors p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {status === 'error' && (
        <div className="text-red-500 text-sm flex items-center gap-2 bg-red-50 p-2 rounded">
          <AlertCircle className="w-4 h-4" /> {errorMessage}
        </div>
      )}

      {status === 'success' && (
        <div className="text-green-600 text-sm flex items-center gap-2 bg-green-50 p-2 rounded">
          <CheckCircle className="w-4 h-4" /> Upload successful!
        </div>
      )}

      <button
        onClick={handleUpload}
        disabled={files.length === 0 || status === 'uploading'}
        className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white rounded-lg font-medium transition-colors flex justify-center items-center gap-2"
      >
        {status === 'uploading' ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> Uploading...</>
        ) : 'Upload Documents'}
      </button>
    </div>
  );
}
