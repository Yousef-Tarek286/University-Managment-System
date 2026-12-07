// =================================================================
// config/prisma.js — Shared Prisma Database Client
// =================================================================

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL || "";
const useSsl =
  process.env.DB_SSL === "true" ||
  connectionString.includes("azure.com") ||
  connectionString.includes("sslmode=require");

const adapter = new PrismaPg({
  connectionString,
  ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

const prisma = new PrismaClient({ adapter });

export default prisma;
