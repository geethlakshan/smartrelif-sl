import { useState } from 'react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import FormField, { inputClass } from '../../components/ui/FormField';
import { GRADES } from '../../constants/schedule';
import { validateClass } from '../../utils/validation';

export default function ClassFormModal({ open, onClose, onSave, cls, existingClasses, onRemove }) {
  const [values, setValues] = useState({ grade: cls?.grade ?? 6, section: cls?.section ?? '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    const found = validateClass(values, { existingClasses, editingId: cls?.class_id });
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
      title={cls ? `Edit Grade ${cls.grade}-${cls.section}` : 'Add Class Section'}
      footer={
        <>
          {onRemove && <Button variant="outline" className="mr-auto text-red-700" onClick={onRemove} disabled={saving}>Delete class</Button>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="class-form" disabled={saving}>{saving ? 'Saving…' : 'Save Class'}</Button>
        </>
      }
    >
      <form id="class-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {serverError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{serverError}</p>}
        <FormField label="Grade" error={errors.grade}>
          {(p) => (
            <select {...p} className={inputClass} value={values.grade} onChange={(e) => setValues((v) => ({ ...v, grade: Number(e.target.value) }))}>
              {GRADES.map((g) => <option key={g} value={g}>Grade {g}</option>)}
            </select>
          )}
        </FormField>
        <FormField label="Section" error={errors.section} hint="A letter, e.g. A">
          {(p) => <input {...p} maxLength={2} className={`${inputClass} uppercase`} value={values.section} onChange={(e) => setValues((v) => ({ ...v, section: e.target.value }))} />}
        </FormField>
      </form>
    </Modal>
  );
}
