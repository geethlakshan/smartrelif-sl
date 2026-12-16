const { prisma } = require('../lib/db');

const lessonDetails = {
  select: {
    subject: { select: { subject_name: true } },
    class_room: { select: { grade: true, section: true } },
    teacher: { select: { full_name: true } },
  },
};
const reliefDetails = { relief_id: true, status: true, date: true, period: true, score: true, timetable: lessonDetails };
const order = [{ date: 'desc' }, { period: 'asc' }, { relief_id: 'asc' }];
const LIMIT = 20;

function assignmentAlert(item, name, responseStatus, isAdmin) {
  const className = `Grade ${item.timetable.class_room.grade}${item.timetable.class_room.section}`;
  const subjectName = item.timetable.subject.subject_name;
  const absentTeacher = item.timetable.teacher.full_name;
  const lesson = `Period ${item.period} (${subjectName}, ${className})`;
  let message;
  if (responseStatus === 'REJECTED') message = 'You rejected this relief duty and submitted evidence.';
  else if (isAdmin) message = `${name} assigned to cover ${absentTeacher}'s ${lesson}.`;
  else message = `You have been assigned to cover ${absentTeacher}'s ${lesson}.`;

  return {
    notificationId: item.relief_id,
    reliefId: item.relief_id,
    type: 'RELIEF_ASSIGNMENT',
    status: responseStatus === 'REJECTED' ? 'REJECTED' : item.status,
    responseStatus,
    date: item.date,
    period: item.period,
    className,
    subjectName,
    absentTeacher,
    assignedTo: name,
    suitabilityScore: responseStatus === 'REJECTED' ? null : item.score,
    title: `Relief Duty: ${className} (${subjectName})`,
    message,
  };
}

async function getNotifications(req, res) {
  const { userId, role } = req.user;
  const isAdmin = role === 'ADMIN';
  const [assigned, rejected] = await Promise.all([
    prisma.relief.findMany({
      where: { status: 'ASSIGNED', ...(isAdmin ? {} : { user_id: userId }) },
      orderBy: order,
      take: LIMIT,
      select: {
        ...reliefDetails, user_id: true,
        covered_by: { select: { full_name: true } },
        responses: { where: { decision: 'ACCEPTED' }, select: { teacher_id: true } },
      },
    }),
    isAdmin ? [] : prisma.reliefResponse.findMany({
      where: { teacher_id: userId, decision: 'REJECTED' },
      orderBy: { responded_at: 'desc' },
      take: LIMIT,
      select: { relief: { select: reliefDetails } },
    }),
  ]);

  const notifications = [
    ...assigned.map((item) => assignmentAlert(item, item.covered_by?.full_name ?? 'Unassigned',
      item.responses.some((response) => response.teacher_id === item.user_id) ? 'ACCEPTED' : 'AWAITING_RESPONSE', isAdmin)),
    ...rejected.map(({ relief }) => assignmentAlert(relief, req.user.fullName, 'REJECTED', false)),
  ].sort((a, b) => {
    // Keep unanswered teacher duties ahead of older, completed responses.
    const priority = Number(b.responseStatus === 'AWAITING_RESPONSE') - Number(a.responseStatus === 'AWAITING_RESPONSE');
    return (isAdmin ? 0 : priority) || b.date - a.date || a.period - b.period || a.reliefId - b.reliefId;
  }).slice(0, LIMIT);

  res.json({ success: true, count: notifications.length, notifications });
}

module.exports = { getNotifications };
