const { Router } = require('express');
const { masterDataHandlers } = require('../controllers/masterDataController');
const { receiveCSV, importTimetable } = require('../controllers/timetableImportController');
const { verifyToken, verifyAdmin } = require('../middleware/authMiddleware');

const router = Router();
router.use(['/teachers', '/subjects', '/classes', '/timetable'], verifyToken, verifyAdmin);

router.post('/timetable/import', receiveCSV, importTimetable);

for (const resource of ['teachers', 'subjects', 'classes', 'timetable']) {
  const { list, get, save, remove } = masterDataHandlers(resource);
  router.route(`/${resource}`).get(list).post(save);
  router.route(`/${resource}/:id`).get(get).put(save).delete(remove);
}

module.exports = router;
