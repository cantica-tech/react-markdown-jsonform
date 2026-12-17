/**
 * Example: a form written in markdown.
 *
 * Run `npm run example` and open the URL it prints.
 */

import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'
import remarkGfm from 'remark-gfm'
import initialData from './data.json'
import markdown from './form.md'
import schema from './schema.json'
import uischema from './uischema.json'

// Outside the component, so it stays the same between renders.
const remarkPlugins = [remarkGfm]

createRoot(document.querySelector('#root')).render(<App />)

/**
 * Show the form, and below it the current data and validation errors.
 */
function App() {
  const [data, setData] = useState(initialData)
  const [errors, setErrors] = useState([])

  return (
    <>
      <Markdown
        children={markdown}
        data={data}
        remarkPlugins={remarkPlugins}
        schema={schema}
        uischema={uischema}
        onChange={function (change) {
          setData(change.data)
          setErrors(change.errors || [])
        }}
      />
      <h2>Data</h2>
      <pre>{JSON.stringify(data, undefined, 2)}</pre>
      <h2>Errors</h2>
      <ul>
        {errors.map(function (error) {
          return (
            <li key={error.schemaPath + error.message}>
              <code>{error.instancePath || '/'}</code> {error.message}
            </li>
          )
        })}
      </ul>
    </>
  )
}
