// Auth.js handles every request to /api/auth/* here
// (sign in, sign out, session, CSRF token, providers, callbacks...)
import { handlers } from '@/auth'

export const { GET, POST } = handlers
