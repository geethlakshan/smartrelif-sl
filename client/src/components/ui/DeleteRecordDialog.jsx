import { useState } from 'react';
import Button from './Button';
import Modal from './Modal';

export default function DeleteRecordDialog({ label, onClose, onDelete }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  async function remove() {
    setError('');
    setDeleting(true);
    try {
      await onDelete();
      onClose();
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  }

  return (
    <Modal open onClose={onClose} closeDisabled={deleting} title={`Delete ${label}?`}
      footer={(
        <>
          <Button variant="outline" onClick={onClose} disabled={deleting}>Cancel</Button>
          <Button variant="danger" onClick={remove} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete'}</Button>
        </>
      )}
    >
      <p className="text-sm text-slate-600">This permanently removes the record from the school registry.</p>
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
    </Modal>
  );
}
