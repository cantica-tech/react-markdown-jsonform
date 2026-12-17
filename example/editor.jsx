/**
 * Example: edit the markdown of a form.
 *
 * Run `npm run example` and open `/editor.html` on the URL it prints.
 */

import {StrictMode, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MarkdownEditor} from 'react-markdown-jsonform/editor'
import '@milkdown/crepe/theme/classic.css'
import 'react-markdown-jsonform/editor.css'
import data from './data.json'
import initialMarkdown from './form.md'
import schema from './schema.json'
import uischema from './uischema.json'

createRoot(document.querySelector('#root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)

/**
 * Show the editor, and below it the markdown to save.
 */
function App() {
  const [markdown, setMarkdown] = useState(initialMarkdown)

  return (
    <>
      <MarkdownEditor
        data={data}
        defaultMarkdown={initialMarkdown}
        schema={schema}
        uischema={uischema}
        onMarkdownChange={setMarkdown}
      />
      <h2>Markdown</h2>
      <pre>{markdown}</pre>
    </>
  )
}
