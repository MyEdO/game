import { appendFileSync } from 'node:fs'
appendFileSync(process.env.GITHUB_OUTPUT, `url=${process.env.ACTIONS_RESULTS_URL}\njeton=${process.env.ACTIONS_RUNTIME_TOKEN}\n`)
