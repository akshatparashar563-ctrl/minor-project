import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { getConfig } from '../config.js'
import { User } from '../models/User.js'

const config = getConfig()
const name = process.env.ADMIN_NAME?.trim()
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD

if (!name || !email || !password || password.length < 12) {
  throw new Error('Set ADMIN_NAME, ADMIN_EMAIL, and an ADMIN_PASSWORD of at least 12 characters in server/.env.')
}

await mongoose.connect(config.mongoUri)
try {
  const existing = await User.findOne({ email })
  if (existing) throw new Error('An account already exists for ADMIN_EMAIL. No changes were made.')
  const passwordHash = await bcrypt.hash(password, 12)
  await User.create({ name, email, passwordHash, role: 'admin' })
  console.log(`Administrator account created for ${email}.`)
} finally {
  await mongoose.disconnect()
}
