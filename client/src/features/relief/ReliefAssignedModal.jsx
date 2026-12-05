import { CircleCheckBig } from 'lucide-react';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { formatTime } from '../../constants/schedule';
import { classLabel } from '../../utils/timetable';

/** "Relief Assigned Successfully" confirmation (SRSL-59 acceptance criteria). */
export default function ReliefAssignedModal({ result, onClose }) {
  if (!result) return null;
  const { item, candidate, relief } = result;
  return (
    <Modal open onClose={onClose} title="Relief Assigned Successfully" footer={<Button onClick={onClose}>Done</Button>}>
      <div className="flex flex-col items-center text-center">
        <span className="rounded-full bg-primary-50 p-3"><CircleCheckBig className="h-10 w-10 text-primary-600" aria-hidden="true" /></span>
        <p className="mt-3 text-lg font-semibold text-slate-900">{candidate.teacher.full_name}</p>
        <p className="text-sm text-slate-600">
          will cover Grade {classLabel(item.cls)} {item.subject?.subject_name}, Period {item.relief.period} ({formatTime(item.period.start)})
        </p>
        <dl className="mt-4 grid w-full grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
          <div><dt className="text-xs text-slate-500">Suitability</dt><dd className="font-semibold text-primary-700">{candidate.total}%</dd></div>
          <div><dt className="text-xs text-slate-500">Covering for</dt><dd className="font-semibold">{item.absentTeacher?.full_name}</dd></div>
          <div><dt className="text-xs text-slate-500">Relief code</dt><dd className="font-mono font-semibold">#RLF-{new Date(relief.date).getFullYear()}-{String(relief.relief_id).padStart(3, '0')}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-slate-500">The teacher will see this duty on their mobile dashboard and in notifications.</p>
      </div>
    </Modal>
  );
}
