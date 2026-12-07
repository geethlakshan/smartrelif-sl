const { Readable } = require('node:stream');
const csv = require('csv-parser');
const multer = require('multer');
const { serializable } = require('../lib/db');
const { RequestError, requireInput } = require('../lib/request');
const { SCHOOL_DAYS, PERIODS } = require('../lib/schedule');
const { timetableSlots } = require('./masterDataController');

const HEADERS = ['day_of_week', 'period', 'class', 'subject', 'teacher_email'];
const MAX_ROWS = 5000;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0, parts: 2 },
}).single('file');

function receiveCSV(req, res, next) {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') return next(new RequestError(413, 'Choose a CSV file smaller than 2 MB.'));
    return next(new RequestError(400, 'Upload one CSV file in the file field.'));
  });
}

async function readRows(buffer) {
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
  const parser = csv({ strict: true, maxRowBytes: 8192, mapHeaders: ({ header }) => header.trim() });
  let headers;
  parser.on('headers', (value) => { headers = value; });
  const rows = [];
  const source = Readable.from([text]);
  source.pipe(parser);
  try {
    for await (const row of parser) {
      requireInput(rows.length < MAX_ROWS, `Upload at most ${MAX_ROWS} timetable rows at a time.`);
      rows.push(row);
    }
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(400, `CSV row ${rows.length + 2}: use exactly five columns and check the CSV format.`);
  } finally {
    source.destroy();
  }
  requireInput(headers?.length === HEADERS.length && HEADERS.every((header) => headers.includes(header)),
    `Use the timetable CSV template with headers: ${HEADERS.join(', ')}.`);
  requireInput(rows.length, 'Add at least one lesson to the CSV file.');
  return rows;
}

const lookup = (records, key) => {
  const result = new Map();
  for (const record of records) {
    const label = key(record);
    result.set(label, result.has(label) ? null : record);
  }
  return result;
};

async function importTimetable(req, res) {
  requireInput(req.file && /\.csv$/i.test(req.file.originalname), 'Choose a .csv file.');
  const rows = await readRows(req.file.buffer);
  const imported = await serializable(async (db) => {
    const [teachers, subjects, classes, entries] = await Promise.all([
      db.user.findMany({ where: { role: { role_name: 'TEACHER' } }, select: { user_id: true, email: true } }),
      db.subject.findMany(),
      db.class.findMany(),
      db.timetable.findMany(),
    ]);
    const teacherByEmail = lookup(teachers, (teacher) => teacher.email.toLowerCase());
    const subjectByName = lookup(subjects, (subject) => subject.subject_name.trim().toLowerCase());
    const classByLabel = lookup(classes, (room) => `${room.grade}-${room.section.toUpperCase()}`);
    const slots = timetableSlots(entries);
    const errors = [];
    const valid = [];
    for (const [index, row] of rows.entries()) {
      const day = SCHOOL_DAYS.find((candidate) => candidate.toLowerCase() === row.day_of_week.trim().toLowerCase());
      const period = /^[1-8]$/.test(row.period.trim()) ? Number(row.period) : null;
      const teacher = teacherByEmail.get(row.teacher_email.trim().toLowerCase());
      const subject = subjectByName.get(row.subject.trim().toLowerCase());
      const room = classByLabel.get(row.class.trim().toUpperCase());
      const entry = {
        day_of_week: day, period, user_id: teacher?.user_id,
        subject_id: subject?.subject_id, class_id: room?.class_id,
      };
      const problems = [
        !day && 'Use a weekday from Monday to Friday.',
        !PERIODS.includes(period) && 'Period must be between 1 and 8.',
        !teacher && 'Teacher email is unknown or ambiguous.',
        !subject && 'Subject is unknown or ambiguous.',
        !room && 'Class is unknown or ambiguous. Use a label such as 10-A.',
      ].filter(Boolean);
      if (!problems.length) {
        const clash = slots.conflict(entry);
        if (clash) problems.push(clash);
      }
      if (problems.length) {
        errors.push({ row: index + 2, message: problems.join(' ') });
        continue;
      }
      slots.add(entry);
      valid.push(entry);
    }
    if (errors.length) {
      const [first] = errors;
      throw new RequestError(422, `CSV row ${first.row}: ${first.message}`, { errors });
    }
    return (await db.timetable.createMany({ data: valid })).count;
  });
  res.status(201).json({ success: true, imported });
}

module.exports = { receiveCSV, importTimetable };
