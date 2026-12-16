import { useState } from 'react';
import Button from '../../components/ui/Button';
import { respondToRelief } from '../../services/notificationService';

export default function ReliefResponseActions({ item, onResponded }) {
  const [rejecting, setRejecting] = useState(false);
  const [evidence, setEvidence] = useState(null);
  const [reason, setReason] = useState('');
  const [sending, setSending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function submit(decision) {
    setError('');
    if (decision === 'REJECTED' && (!evidence?.size || evidence.size > 5 * 1024 * 1024)) {
      setError('Choose one evidence file up to 5 MB.');
      return;
    }
    setSending(true);
    try {
      await respondToRelief(item.reliefId, decision, evidence, reason.trim());
      setSaved(true);
      onResponded(item, decision);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  if (saved) return null;

  return (
    <div className="space-y-3 border-t border-slate-100 px-3.5 py-3">
      {rejecting ? (
        <form noValidate className="space-y-3" onSubmit={(event) => { event.preventDefault(); submit('REJECTED'); }}>
          <label className="block text-sm font-medium text-slate-800">
            Reason for rejection <span className="font-normal text-slate-500">(optional)</span>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              maxLength={500}
              disabled={sending}
              className="mt-2 block w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-base font-normal"
            />
          </label>
          <label className="block text-sm font-medium text-slate-800">
            Evidence for rejection
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              required
              disabled={sending}
              onChange={(event) => setEvidence(event.target.files[0] ?? null)}
              className="mt-2 block w-full min-w-0 rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-700 file:mr-2 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:py-2 file:font-medium file:text-primary-700"
            />
          </label>
          <p className="text-xs text-slate-600">PDF, JPEG, PNG or WebP, up to 5 MB. Your school admin can review the file.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button className="min-h-11" variant="outline" disabled={sending} onClick={() => { setRejecting(false); setEvidence(null); setReason(''); setError(''); }}>Cancel</Button>
            <Button className="min-h-11" variant="danger" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Submit rejection'}</Button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button className="min-h-11" onClick={() => submit('ACCEPTED')} disabled={sending}>{sending ? 'Saving…' : 'Accept'}</Button>
          <Button className="min-h-11" variant="outline" disabled={sending} onClick={() => { setRejecting(true); setError(''); }}>Reject</Button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    </div>
  );
}
