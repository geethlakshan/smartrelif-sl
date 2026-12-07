const { PrismaClient, Prisma } = require('@prisma/client');

const prisma = new PrismaClient();

async function serializable(work) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 15000,
      });
    } catch (error) {
      if (error.code !== 'P2034' || attempt >= 3) throw error;
    }
  }
}

module.exports = { prisma, serializable };
