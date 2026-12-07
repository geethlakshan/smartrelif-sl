const bcrypt = require('bcryptjs');
const { prisma, serializable } = require('../lib/db');
const { RequestError, requireInput, positiveId, textValue } = require('../lib/request');
const { SCHOOL_DAYS, PERIODS } = require('../lib/schedule');

const teacherRole = { role_name: 'TEACHER' };
const teacherFields = {
  user_id: true, full_name: true, email: true, grades_taught: true,
  role: { select: { role_name: true } }, subjects: true, attendances: true, created_at: true,
};

function normalizedEmail(value) {
  const email = textValue(value, 'email address').toLowerCase();
  requireInput(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Enter a valid email address.');
  return email;
}

async function teacherData(db, body, id, passwordHash) {
  const full_name = textValue(body.full_name, 'full name', 3);
  const email = normalizedEmail(body.email);
  requireInput(Array.isArray(body.grades_taught) && body.grades_taught.length > 0, 'Pick at least one grade.');
  const grades_taught = [...new Set(body.grades_taught.map((value) => String(positiveId(value, 'grade'))))];
  requireInput(grades_taught.every((grade) => Number(grade) <= 13), 'Grades must be between 1 and 13.');
  grades_taught.sort((a, b) => Number(a) - Number(b));
  requireInput(Array.isArray(body.subject_ids) && body.subject_ids.length > 0, 'Pick at least one subject.');
  const ids = [...new Set(body.subject_ids.map((value) => positiveId(value, 'subject ID')))];
  requireInput(await db.subject.count({ where: { subject_id: { in: ids } } }) === ids.length, 'One or more subjects do not exist.');
  const emailConflict = await db.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' }, ...(id && { user_id: { not: id } }) },
    select: { user_id: true },
  });
  if (emailConflict) throw new RequestError(409, 'This email address is already in use.');
  const subjects = ids.map((subject_id) => ({ subject_id }));
  return {
    full_name, email, grades_taught,
    ...(passwordHash && { password_hash: passwordHash }),
    subjects: id ? { set: subjects } : { connect: subjects },
    ...(id ? {} : { role: { connect: teacherRole } }),
  };
}

async function subjectData(db, body, id) {
  const subject_name = textValue(body.subject_name, 'subject name', 2);
  const subject_group = textValue(body.subject_group, 'subject group');
  const duplicate = await db.subject.findFirst({
    where: { subject_name: { equals: subject_name, mode: 'insensitive' }, ...(id && { subject_id: { not: id } }) },
  });
  if (duplicate) throw new RequestError(409, 'This subject already exists.');
  return { subject_name, subject_group };
}

async function classData(db, body, id) {
  const grade = positiveId(body.grade, 'grade');
  const section = textValue(body.section, 'section', 1, 2).toUpperCase();
  requireInput(grade <= 13, 'Grade must be between 1 and 13.');
  requireInput(/^[A-Z]{1,2}$/.test(section), 'Use a section letter such as A.');
  const duplicate = await db.class.findFirst({
    where: { grade, section: { equals: section, mode: 'insensitive' }, ...(id && { class_id: { not: id } }) },
  });
  if (duplicate) throw new RequestError(409, `Grade ${grade}-${section} already exists.`);
  return { grade, section };
}

function timetableFields(body) {
  const day_of_week = textValue(body.day_of_week, 'day of week');
  requireInput(SCHOOL_DAYS.includes(day_of_week), 'Choose a weekday from Monday to Friday.');
  const period = positiveId(body.period, 'period');
  requireInput(PERIODS.includes(period), 'Period must be between 1 and 8.');
  return {
    day_of_week, period, user_id: positiveId(body.user_id, 'teacher ID'),
    subject_id: positiveId(body.subject_id, 'subject ID'), class_id: positiveId(body.class_id, 'class ID'),
  };
}

function timetableSlots(entries) {
  const teachers = new Set();
  const classes = new Set();
  for (const entry of entries) add(entry);
  return { add, conflict };

  function add(entry) {
    const slot = `${entry.day_of_week}:${entry.period}`;
    teachers.add(`${slot}:${entry.user_id}`);
    classes.add(`${slot}:${entry.class_id}`);
  }

  function conflict(entry) {
    const slot = `${entry.day_of_week}:${entry.period}`;
    if (teachers.has(`${slot}:${entry.user_id}`)) return 'The teacher already has a lesson in this period.';
    if (classes.has(`${slot}:${entry.class_id}`)) return 'The class already has a lesson in this period.';
    return null;
  }
}

async function timetableData(db, body, id) {
  const entry = timetableFields(body);
  const [teacher, subject, classRoom, entries] = await Promise.all([
    db.user.findFirst({ where: { user_id: entry.user_id, role: teacherRole }, select: { user_id: true } }),
    db.subject.findUnique({ where: { subject_id: entry.subject_id }, select: { subject_id: true } }),
    db.class.findUnique({ where: { class_id: entry.class_id }, select: { class_id: true } }),
    db.timetable.findMany({
      where: { day_of_week: entry.day_of_week, period: entry.period, ...(id && { entry_id: { not: id } }) },
    }),
  ]);
  requireInput(teacher && subject && classRoom, 'Choose an existing teacher, subject and class.');
  const conflict = timetableSlots(entries).conflict(entry);
  if (conflict) throw new RequestError(409, conflict);
  if (id && await db.relief.count({ where: { entry_id: id } })) {
    const current = await db.timetable.findUnique({ where: { entry_id: id } });
    if (Object.keys(entry).some((field) => current[field] !== entry[field])) {
      throw new RequestError(409, 'This timetable entry has relief records and cannot be changed.');
    }
  }
  return entry;
}

const resources = {
  teachers: {
    model: 'user', idField: 'user_id', one: 'teacher', where: { role: teacherRole },
    orderBy: [{ full_name: 'asc' }, { user_id: 'asc' }], select: teacherFields, data: teacherData,
  },
  subjects: { model: 'subject', idField: 'subject_id', one: 'subject', orderBy: { subject_name: 'asc' }, data: subjectData },
  classes: { model: 'class', idField: 'class_id', one: 'class', orderBy: [{ grade: 'asc' }, { section: 'asc' }], data: classData },
  timetable: {
    model: 'timetable', idField: 'entry_id', one: 'entry', many: 'entries',
    orderBy: [{ day_of_week: 'asc' }, { period: 'asc' }, { class_id: 'asc' }], data: timetableData,
  },
};

function masterDataHandlers(resource) {
  const { model, idField, one, many = resource, where, orderBy, select, data } = resources[resource];
  const findRecord = async (db, id) => {
    const record = await db[model].findFirst({ where: { ...where, [idField]: id }, select });
    if (!record) throw new RequestError(404, 'The requested record does not exist.');
    return record;
  };

  return {
    async list(req, res) {
      res.json({ success: true, [many]: await prisma[model].findMany({ where, orderBy, select }) });
    },
    async get(req, res) {
      res.json({ success: true, [one]: await findRecord(prisma, positiveId(req.params.id)) });
    },
    async save(req, res) {
      const id = req.params.id === undefined ? null : positiveId(req.params.id);
      const body = req.body ?? {};
      let passwordHash;
      if (resource === 'teachers' && (!id || Object.hasOwn(body, 'password'))) {
        const password = body.password;
        requireInput(typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password) <= 72
          && /[0-9]/.test(password) && /[a-z]/i.test(password), 'Use a password with at least 8 characters, including a letter and a number, and at most 72 bytes.');
        passwordHash = await bcrypt.hash(password, 10);
      }
      const record = await serializable(async (db) => {
        if (id) await findRecord(db, id);
        const values = await data(db, body, id, passwordHash);
        return id
          ? db[model].update({ where: { [idField]: id }, data: values, select })
          : db[model].create({ data: values, select });
      });
      res.status(id ? 200 : 201).json({ success: true, [one]: record });
    },
    async remove(req, res) {
      const id = positiveId(req.params.id);
      await serializable(async (db) => {
        await findRecord(db, id);
        if (resource === 'teachers' && await db.relief.count({ where: { user_id: id } })) {
          throw new RequestError(409, 'This teacher has relief history and cannot be deleted.');
        }
        try {
          await db[model].delete({ where: { [idField]: id } });
        } catch (error) {
          if (error.code === 'P2003') throw new RequestError(409, 'Existing school records use this item. Remove the references before deleting it.');
          throw error;
        }
      });
      res.json({ success: true });
    },
  };
}

module.exports = { masterDataHandlers, timetableSlots, normalizedEmail, teacherFields };
