import { useRef, useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  X,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { uploadTimetable } from '../services/masterDataService';

export default function CsvUploadModal({ onClose, onDownloadTemplate, onImported }) {
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  function selectFile(selectedFile) {
    setError('');

    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith('.csv')) {
      setFile(null);
      setError('Please select a CSV file only.');
      return;
    }

    setFile(selectedFile);
  }

  function handleFileChange(event) {
    selectFile(event.target.files?.[0]);
    event.target.value = '';
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    selectFile(event.dataTransfer.files?.[0]);
  }

  async function submit() {
    setError('');
    setUploading(true);
    try {
      const result = await uploadTimetable(file);
      onImported(result.imported);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function formatFileSize(bytes) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={uploading ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-modal-title"
        className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h2
              id="csv-modal-title"
              className="text-xl font-bold text-slate-900"
            >
              Upload Timetable CSV
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Select a CSV file containing your school's timetable.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close upload modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setIsDragging(false);
          }}
          onDrop={handleDrop}
          className={`flex min-h-56 flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
            isDragging
              ? 'border-primary-500 bg-primary-50'
              : 'border-slate-300 bg-slate-50 hover:border-primary-400'
          }`}
        >
          <div className="mb-4 rounded-full bg-primary-100 p-4">
            <UploadCloud className="h-9 w-9 text-primary-600" />
          </div>

          <p className="font-semibold text-slate-800">
            Drag and drop your CSV file here
          </p>

          <p className="mt-2 text-sm text-slate-500">
            Or browse files from your computer
          </p>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
          >
            Browse Files
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <p className="mt-4 text-xs text-slate-400">
            Accepted format: CSV
          </p>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-5 w-5 shrink-0" />
            {error}
          </div>
        )}

        {file && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <FileSpreadsheet className="h-8 w-8 shrink-0 text-green-700" />

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800">
                  {file.name}
                </p>
                <p className="text-xs text-slate-500">
                  {formatFileSize(file.size)}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-green-700">
                  <CheckCircle className="h-3 w-3" />
                  CSV file selected
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setFile(null);
                setError('');
              }}
              className="rounded-lg p-2 text-slate-500 hover:bg-red-100 hover:text-red-600"
              aria-label="Remove selected file"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-between gap-3">
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Download Template
          </button>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!file || uploading}
              onClick={submit}
              className="rounded-lg bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? 'Uploading…' : 'Upload CSV'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
