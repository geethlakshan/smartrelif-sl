import { useState } from 'react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import FormField, { inputClass } from '../../components/ui/FormField';
import ChipToggleGroup from '../../components/ui/ChipToggleGroup';
import { GRADES } from '../../constants/schedule';
import { validateTeacher } from '../../utils/validation';

const EMPTY = { full_name: '', email: '', password: '', grades_taught: [], subject_ids: [] };

function toFormValues(teacher) {
  if (!teacher) return EMPTY;
  return {
    full_name: teacher.full_name,
    email: teacher.email,
    password: '',
    grades_taught: teacher.grades_taught.map(String),
    subject_ids: teacher.subjects.map((s) => s.subject_id),
  };
}

/**
 * One form for both "Add New Teacher" and "Edit Profile" (pass `teacher` to edit).
 * Sharing the form means a new field only has to be added once.
 * The parent renders it with key={teacher?.user_id ?? 'new'}, so React gives it
 * fresh state each time it opens for a different teacher.
 */
export default function TeacherFormModal({ open, onClose, onSave, teacher, subjects, existingTeachers, onRemove }) {
  const isEdit = Boolean(teacher);
  const [values, setValues] = useState(() => toFormValues(teacher));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);

  const set = (field) => (value) => setValues((v) => ({ ...v, [field]: value }));

  const submit = async (e) => {
    e.preventDefault();
    const found = validateTeacher(values, { existingTeachers, isEdit, editingId: teacher?.user_id });
    setErrors(found);
    if (Object.keys(found).length) return; // stop: show errors, don't call the API
    setSaving(true);
    setServerError(null);
    try {
      const payload = { ...values };
      if (isEdit) delete payload.password; // password changes are a separate, future feature
      await onSave(payload);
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
      size="lg"
      title={isEdit ? `Edit ${teacher.full_name}` : 'Add New Teacher'}
      description={isEdit ? 'Update this teacher’s details, subjects and grades.' : 'Create a staff account. The teacher can sign in with this email.'}
      footer={
        <>
          {onRemove && <Button variant="outline" className="mr-auto text-red-700" onClick={onRemove} disabled={saving}>Delete teacher</Button>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="teacher-form" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Teacher'}
          </Button>
        </>
      }
    >
      <form id="teacher-form" onSubmit={submit} noValidate className="space-y-4">
        {serverError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{serverError}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Full name" error={errors.full_name} hint="Include the title, e.g. Ms. N. Silva">
            {(p) => <input {...p} className={inputClass} value={values.full_name} onChange={(e) => set('full_name')(e.target.value)} />}
          </FormField>
          <FormField label="Official email" error={errors.email}>
            {(p) => <input {...p} type="email" className={inputClass} value={values.email} onChange={(e) => set('email')(e.target.value)} />}
          </FormField>
        </div>
        {!isEdit && (
          <FormField label="Temporary password" error={errors.password} hint="Share it with the teacher privately. At least 8 characters with a number.">
            {(p) => <input {...p} type="password" autoComplete="new-password" className={inputClass} value={values.password} onChange={(e) => set('password')(e.target.value)} />}
          </FormField>
        )}
        <ChipToggleGroup
          label="Subjects taught"
          options={subjects.map((s) => ({ value: s.subject_id, label: s.subject_name }))}
          selected={values.subject_ids}
          onChange={set('subject_ids')}
          error={errors.subject_ids}
        />
        <ChipToggleGroup
          label="Grades taught"
          options={GRADES.map((g) => ({ value: String(g), label: `Grade ${g}` }))}
          selected={values.grades_taught}
          onChange={set('grades_taught')}
          error={errors.grades_taught}
        />
      </form>
    </Modal>
  );
}
