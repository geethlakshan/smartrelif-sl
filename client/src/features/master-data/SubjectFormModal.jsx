import { useState } from 'react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import FormField, { inputClass } from '../../components/ui/FormField';
import { validateSubject } from '../../utils/validation';

export default function SubjectFormModal({ open, onClose, onSave, subject, existingSubjects, onRemove }) {
  const [values, setValues] = useState({
    subject_name: subject?.subject_name ?? '',
    subject_group: subject?.subject_group ?? '',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);
  // Suggest existing departments so the admin doesn't create "Science" and "science dept".
  const groups = [...new Set(existingSubjects.map((s) => s.subject_group))].sort();

  const submit = async (e) => {
    e.preventDefault();
    const found = validateSubject(values, { existingSubjects, editingId: subject?.subject_id });
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setServerError(null);
    try {
      await onSave(values);
      onClose();
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      closeDisabled={saving}
      title={subject ? `Edit ${subject.subject_name}` : 'Add Subject'}
      footer={
        <>
          {onRemove && <Button variant="outline" className="mr-auto text-red-700" onClick={onRemove} disabled={saving}>Delete subject</Button>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="subject-form" disabled={saving}>{saving ? 'Saving…' : 'Save Subject'}</Button>
        </>
      }
    >
      <form id="subject-form" onSubmit={submit} noValidate className="space-y-4">
        {serverError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <FormField label="Subject name" error={errors.subject_name}>
          {(p) => <input {...p} className={inputClass} value={values.subject_name} onChange={(e) => setValues((v) => ({ ...v, subject_name: e.target.value }))} />}
        </FormField>
        <FormField label="Department / group" error={errors.subject_group} hint="Pick an existing group or type a new one.">
          {(p) => (
            <>
              <input {...p} list="subject-groups" className={inputClass} value={values.subject_group} onChange={(e) => setValues((v) => ({ ...v, subject_group: e.target.value }))} />
              <datalist id="subject-groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
            </>
          )}
        </FormField>
      </form>
    </Modal>
  );
}
