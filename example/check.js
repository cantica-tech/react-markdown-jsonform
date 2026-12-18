/**
 * Example: check answers on a server.
 *
 * The schema comes from `schema.json` and from the fields that `form.md`
 * defines itself, exactly as the form in the browser sees it.
 *
 * Run `node example/check.js` to check `answers.json`,
 * or `node example/check.js some-answers.json` for other answers.
 */

import fs from 'node:fs/promises'
import process from 'node:process'
import {createAjv} from '@jsonforms/core'
import {getSchema} from 'react-markdown-jsonform'

const markdown = await fs.readFile(new URL('form.md', import.meta.url), 'utf8')
const baseSchema = JSON.parse(
  await fs.readFile(new URL('schema.json', import.meta.url), 'utf8')
)
const answers = JSON.parse(
  await fs.readFile(
    process.argv[2] || new URL('answers.json', import.meta.url),
    'utf8'
  )
)

// The same Ajv setup as JSON Forms uses in the browser, formats included,
// so that the server and the form agree on what is valid.
const validate = createAjv().compile(getSchema(markdown, baseSchema))

if (validate(answers)) {
  console.log('Valid answers')
} else {
  console.log('Invalid answers:')

  for (const error of validate.errors || []) {
    console.log('* ' + (error.instancePath || '/') + ' ' + error.message)
  }

  process.exitCode = 1
}
