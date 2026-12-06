import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDatabase } from '../config/db.js'
import { getConfig } from '../config/env.js'
import { User } from '../models/User.js'
import { hashPassword } from '../utils/password.js'

const config = getConfig()
const name = process.env.ADMIN_NAME?.trim()
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD

if (!name || name.length < 2 || name.length > 120) {
  throw new Error('Set ADMIN_NAME to a name between 2 and 120 characters.')
}
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Set ADMIN_EMAIL to a valid email address.')
}
if (!password || password.length < 12 || password.length > 128) {
  throw new Error('Set ADMIN_PASSWORD to a password between 12 and 128 characters.')
}

try {
  await connectDatabase(config.mongoUri)
  const existingUser = await User.findOne({ email })
  if (existingUser) throw new Error('An account with ADMIN_EMAIL already exists.')
  await User.create({ name, email, passwordHash: await hashPassword(password), role: 'admin' })
  console.log('Administrator account created.')
} finally {
  await mongoose.disconnect()
}
