
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// GET /api/schedule?date=2026-12-08
const getSchedule = async (req, res) => {
  try {
    const userId = Number(req.user.userId);
    const dateParam = req.query.date;

    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authenticated user.'
      });
    }

    // Use the supplied date or today's date.
    const dateString = dateParam || new Date().toLocaleDateString('en-CA');

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return res.status(400).json({
        success: false,
        message: 'Date must use YYYY-MM-DD format.'
      });
    }

    const date = new Date(`${dateString}T00:00:00`);
    
    if (Number.isNaN(date.getTime()) ||
        date.toLocaleDateString('en-CA') !== dateString) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date.'
      });
    }

    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);

    const dayOfWeek = date.toLocaleDateString('en-US', {
      weekday: 'long'
    });

    // Fetch the teacher's normal timetable.
    const regularLessons = await prisma.timetable.findMany({
      where: {
        user_id: userId,
        day_of_week: dayOfWeek
      },
      include: {
        subject: true,
        class_room: true
      },
      orderBy: {
        period: 'asc'
      }
    });

    // Fetch relief duties assigned to this teacher on this date.
    const reliefDuties = await prisma.relief.findMany({
      where: {
        user_id: userId,
        date: {
          gte: date,
          lt: nextDate
        }
      },
      include: {
        timetable: {
          include: {
            subject: true,
            class_room: true,
            teacher: {
              select: {
                user_id: true,
                full_name: true
              }
            }
          }
        },
        attendance: {
          include: {
            teacher: {
              select: {
                user_id: true,
                full_name: true
              }
            }
          }
        }
      },
      orderBy: {
        period: 'asc'
      }
    });

    // Combine normal lessons and assigned relief duties.
    const schedule = [
      ...regularLessons.map((lesson) => ({
        type: 'REGULAR',
        period: lesson.period,
        entry_id: lesson.entry_id,
        subject: lesson.subject,
        class: lesson.class_room,
        teacher: {
          user_id: userId,
          full_name: req.user.fullName
        }
      })),

      ...reliefDuties.map((relief) => ({
        type: 'RELIEF',
        period: relief.period,
        relief_id: relief.relief_id,
        status: relief.status,
        subject: relief.timetable.subject,
        class: relief.timetable.class_room,
        absentTeacher: relief.attendance.teacher,
        originalTeacher: relief.timetable.teacher
      }))
    ].sort((a, b) => a.period - b.period);

    return res.status(200).json({
      success: true,
      date: dateString,
      day: dayOfWeek,
      teacher: {
        userId,
        fullName: req.user.fullName
      },
      summary: {
        regularLessons: regularLessons.length,
        reliefDuties: reliefDuties.length,
        totalEntries: schedule.length
      },
      schedule
    });

  } catch (error) {
    console.error('Fetch schedule error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch teacher schedule.'
    });
  }
};

module.exports = { getSchedule };
