import { z } from 'zod'

// Import before constructing dashboard schemas. The JIT capability probe itself violates CSP.
z.config({ jitless: true })
