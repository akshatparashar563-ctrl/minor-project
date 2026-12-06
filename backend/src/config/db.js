import mongoose from 'mongoose'

export async function connectDatabase(mongoUri) {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 })
  return mongoose.connection
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1
}
