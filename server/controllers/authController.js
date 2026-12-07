const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../lib/db');
// Secret and lifetime come from the shared config
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/jwt');

// SRSL-26: POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.'
      });
    }

    // 1. Find user and their Role in Supabase PostgreSQL
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: { role: true }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // 2. SRSL-27: Verify password against bcrypt hash (10 salt rounds)
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    // 3. SRSL-28: Generate signed JWT containing userId, role, and fullName claims
    const tokenPayload = {
      userId: user.user_id,
      email: user.email,
      fullName: user.full_name,
      role: user.role.role_name
    };

    // Sign with the shared secret; lifetime is defined in config/jwt.js
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: tokenPayload
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication.'
    });
  }
};

// GET /api/auth/me (Verify current logged-in session)
const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user
  });
};

module.exports = { login, getMe };
