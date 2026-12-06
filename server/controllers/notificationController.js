const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// SRSL-102: GET /api/notifications
// Fetches relief assignment alerts for the logged-in Teacher (or school-wide alerts for Admin)
const getNotifications = async (req, res) => {
  try {
    const { userId, role } = req.user;

    // 1. If Teacher: show relief periods directly assigned to this teacher
    //    If Admin: show recent relief assignments across the school
    const whereClause =
      role === 'ADMIN' ? { status: 'ASSIGNED' } : { user_id: userId, status: 'ASSIGNED' };

    const reliefs = await prisma.relief.findMany({
      where: whereClause,
      orderBy: [
        { date: 'desc' },
        { period: 'asc' }
      ],
      take: 20,
      include: {
        timetable: {
          include: {
            subject: true,
            class_room: true,
            teacher: { select: { full_name: true } } // The absent teacher
          }
        },
        covered_by: { select: { full_name: true } } // The substitute teacher
      }
    });

    // 2. Format database rows into clean UI notification cards
    const notifications = reliefs.map((item) => {
      const className = `Grade ${item.timetable.class_room.grade}${item.timetable.class_room.section}`;
      const subjectName = item.timetable.subject.subject_name;
      const absentTeacher = item.timetable.teacher.full_name;
      const substituteName = item.covered_by ? item.covered_by.full_name : 'Unassigned';

      return {
        notificationId: item.relief_id,
        type: 'RELIEF_ASSIGNMENT',
        status: item.status,
        date: item.date,
        period: item.period,
        className,
        subjectName,
        absentTeacher,
        assignedTo: substituteName,
        suitabilityScore: item.score,
        title: `Relief Duty: ${className} (${subjectName})`,
        message:
          role === 'ADMIN'
            ? `${substituteName} assigned to cover ${absentTeacher}'s Period ${item.period} (${subjectName}, ${className}).`
            : `You have been assigned to cover ${absentTeacher}'s Period ${item.period} (${subjectName}) for ${className}.`
      };
    });

    return res.status(200).json({
      success: true,
      count: notifications.length,
      notifications
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve notifications.'
    });
  }
};

module.exports = { getNotifications };