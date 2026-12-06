import { hashPassword, verifyPassword } from '../utils/password.js'
import { signSession } from '../utils/token.js'
import { httpError } from '../utils/httpError.js'

export function createAuthService({ User, Teacher, Student, config }) {
  return {
    async register({ name, email, password, role }) {
      const normalizedEmail = email.toLowerCase()
      const existingUser = await User.findOne({ email: normalizedEmail }).select('+passwordHash')
      if (existingUser) throw httpError(409, 'An account with that email already exists.')

      const passwordHash = await hashPassword(password)
      const user = await User.create({ name, email: normalizedEmail, passwordHash, role })
      const Profile = role === 'teacher' ? Teacher : Student
      try {
        await Profile.create({ userId: user._id })
      } catch (error) {
        await User.deleteOne({ _id: user._id })
        throw error
      }
      return { user, token: signSession(user, config) }
    },

    async login({ email, password }) {
      const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash')
      if (!user || !(await verifyPassword(password, user.passwordHash))) {
        throw httpError(401, 'Email or password is incorrect.')
      }
      return { user, token: signSession(user, config) }
    },

    async getPublicUser(userId) {
      const user = await User.findById(userId)
      if (!user) throw httpError(401, 'Your account is no longer available. Please sign in again.')
      return user
    },
  }
}
