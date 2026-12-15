const jwt = require('jsonwebtoken');

// Secret now comes from the shared config (no hardcoded fallback any more)
const { JWT_SECRET } = require('../config/jwt');

// SRSL-33: Verify JWT Token Middleware
const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authentication token provided.'
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    // Only accept tokens signed with HS256, the algorithm our login uses.
    // This blocks "algorithm confusion" tricks where an attacker picks a weaker one.
    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    req.user = decoded; // Contains { userId, email, fullName, role }
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.'
    });
  }
};

// SRSL-33: Role-Based Access Control (RBAC) for Admin-only routes (NFR-03)
const verifyAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: School Admin / Principal privileges required.'
    });
  }
  next();
};

const verifyTeacher = (req, res, next) => {
  if (req.user?.role !== 'TEACHER') {
    return res.status(403).json({ success: false, message: 'Teacher privileges required.' });
  }
  next();
};

module.exports = { verifyToken, verifyAdmin, verifyTeacher };
