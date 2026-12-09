import { config } from 'dotenv'

// Load .env so tests can read PAYPAL_CLIENT_ID etc. (quiet hides dotenv's log line)
config({ quiet: true })
