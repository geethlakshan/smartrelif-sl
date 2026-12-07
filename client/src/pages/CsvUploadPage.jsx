import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FileSpreadsheet,
  X,
  CheckCircle,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import { uploadTimetable } from '../services/masterDataService';

export default function CsvUploadPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  function selectFile(selectedFile) {
    setError('');

    if (!selectedFile) return;

    const isCSV =
      selectedFile.name.toLowerCase().endsWith('.csv');

    if (!isCSV) {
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

  function removeFile() {
    setFile(null);
    setError('');
  }

  async function submit() {
    setError('');
    setUploading(true);
    try {
      const result = await uploadTimetable(file);
      navigate('/timetable', { state: { imported: result.imported } });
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
    <>
      <PageHeader
        title="Upload Timetable CSV"
        description="Select a CSV file containing your school's timetable."
      />

      <div className="mx-auto mt-6 max-w-3xl">
        <button
          type="button"
          onClick={() => navigate('/timetable')}
          className="mb-5 flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-primary-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Master Timetable
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-slate-900">
              Select your timetable file
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Drag and drop your CSV file below, or browse your computer.
            </p>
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
            className={`flex min-h-64 flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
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
              or choose a file from your computer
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
            <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 p-4">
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
                onClick={removeFile}
                className="rounded-lg p-2 text-slate-500 hover:bg-red-100 hover:text-red-600"
                aria-label="Remove selected file"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          )}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/timetable')}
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
    </>
  );
}
