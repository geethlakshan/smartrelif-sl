import { useId, useState } from 'react';
import Button from '../../components/ui/Button';
import FormField, { inputClass } from '../../components/ui/FormField';
import Modal from '../../components/ui/Modal';
import { PERIODS, SCHOOL_DAYS } from '../../constants/schedule';
import { saveLesson } from '../../services/masterDataService';
import { classLabel } from '../../utils/timetable';

export default function LessonFormModal({ initial, teachers, subjects, classes, onClose, onSaved, onRemove }) {
  const formId = useId();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fields = [
    { name: 'day_of_week', label: 'Weekday', options: SCHOOL_DAYS.map((day) => [day, day]) },
    { name: 'period', label: 'Period', options: PERIODS.map(({ number }) => [number, number]) },
    { name: 'class_id', label: 'Class', options: classes.map((cls) => [cls.class_id, `Grade ${classLabel(cls)}`]) },
    { name: 'subject_id', label: 'Subject', options: subjects.map((subject) => [subject.subject_id, subject.subject_name]) },
    { name: 'user_id', label: 'Teacher', options: teachers.map((teacher) => [teacher.user_id, teacher.full_name]) },
  ];

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(fields.map(({ name }) => [name, name === 'day_of_week' ? form.get(name) : Number(form.get(name))]));
    setSaving(true);
    setError('');
    try {
      await saveLesson(values, initial.entry_id);
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} closeDisabled={saving} title={initial.entry_id ? 'Edit lesson' : 'Add lesson'}
      footer={(
        <>
          {initial.entry_id && <Button variant="outline" className="mr-auto text-red-700" onClick={onRemove} disabled={saving}>Delete lesson</Button>}
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form={formId} disabled={saving}>{saving ? 'Saving…' : 'Save lesson'}</Button>
        </>
      )}
    >
      <form id={formId} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{error}</p>}
        {fields.map(({ name, label, options }) => (
          <FormField key={name} label={label}>
            {(props) => (
              <select {...props} name={name} className={inputClass} defaultValue={initial[name] ?? ''} required>
                <option value="" disabled>Choose {label.toLowerCase()}</option>
                {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
              </select>
            )}
          </FormField>
        ))}
      </form>
    </Modal>
  );
}
