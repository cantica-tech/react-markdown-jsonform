# User manual

A short guide to `react-markdown-jsonform`: show markdown in React, put form
fields in it, and let people write such documents themselves.
For every option, see the [readme][].

## Contents

* [Install](#install)
* [Show markdown](#show-markdown)
* [Add form fields](#add-form-fields)
* [Read and check the answers](#read-and-check-the-answers)
* [Change how fields look](#change-how-fields-look)
* [Let people write documents](#let-people-write-documents)
* [Common problems](#common-problems)

## Install

You need React 18 or later.
The package is ESM only.

```sh
npm install react-markdown-jsonform
```

## Show markdown

Pass the markdown as the child of `Markdown`:

```js
import Markdown from 'react-markdown-jsonform'

export function Page() {
  return <Markdown>{'# Hi, *Pluto*!'}</Markdown>
}
```

Tables, strikethrough, and task lists need a plugin.
Install `remark-gfm` and pass it:

```js
import Markdown from 'react-markdown-jsonform'
import remarkGfm from 'remark-gfm'

export function Page({markdown}) {
  return <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
}
```

## Add form fields

A field is an HTML comment in the markdown.
It holds a `scope`: the place of a property in your JSON schema.

```markdown
# Registration

Your name: <!-- {"scope": "#/properties/name"} -->

Your age: <!-- {"scope": "#/properties/age"} -->
```

Describe the properties in a schema and pass it as `schema`:

```js
import {useState} from 'react'
import Markdown from 'react-markdown-jsonform'

const schema = {
  type: 'object',
  properties: {
    name: {type: 'string', minLength: 3},
    age: {type: 'integer'}
  }
}

export function Registration({markdown}) {
  const [data, setData] = useState({})

  return (
    <Markdown
      data={data}
      onChange={({data}) => setData(data)}
      schema={schema}
    >
      {markdown}
    </Markdown>
  )
}
```

The type of a property decides the kind of field: text for a string, a number
field for an integer, a checkbox for a boolean, a dropdown for an `enum`.

To give a field another label or other [JSON Forms][jsonforms-uischema]
options, pass a `uischema` with a control that has the same `scope`:

```js
const uischema = {
  type: 'VerticalLayout',
  elements: [{type: 'Control', scope: '#/properties/name', label: 'Full name'}]
}
```

Only controls are used.
Layouts and groups in `uischema` are ignored, because the markdown is the
layout.

## Read and check the answers

`onChange` is called each time someone changes a field, with:

* `data`: everything filled in so far, shaped like your schema
* `errors`: what does not match the schema; empty or absent when `data` is
  valid

```js
function handleChange({data, errors}) {
  setData(data)
  setCanSubmit(!errors || errors.length === 0)
}
```

All fields in one document share their data and are checked together.

## Change how fields look

By default, fields are plain HTML form elements with class names and no CSS.
Style them with your own CSS, or pass other `renderers` and `cells`.

For Material UI:

```sh
npm install @jsonforms/material-renderers @mui/material @mui/icons-material @mui/x-date-pickers @emotion/react @emotion/styled
```

```js
import {materialCells, materialRenderers} from '@jsonforms/material-renderers'
import Markdown from 'react-markdown-jsonform'

export function Form({markdown, schema}) {
  return (
    <Markdown
      cells={materialCells}
      renderers={materialRenderers}
      schema={schema}
    >
      {markdown}
    </Markdown>
  )
}
```

## Let people write documents

`MarkdownEditor` is a WYSIWYG editor in which people write the text and insert
fields from your schema.
It needs extra packages:

```sh
npm install @milkdown/crepe @milkdown/kit @milkdown/react @prosemirror-adapter/react
```

```js
import '@milkdown/crepe/theme/classic.css'
import {useState} from 'react'
import {MarkdownEditor} from 'react-markdown-jsonform/editor'
import 'react-markdown-jsonform/editor.css'

const schema = {
  type: 'object',
  properties: {age: {type: 'integer'}, name: {type: 'string'}}
}

export function Editor() {
  const [markdown, setMarkdown] = useState('')

  return (
    <MarkdownEditor
      defaultMarkdown={markdown}
      onMarkdownChange={setMarkdown}
      schema={schema}
    />
  )
}
```

In the editor:

* insert a field with the menu above the document, or type `/` on an empty
  line
* use the menu on a field to point it at another property, or its button to
  remove it
* try the fields: what you fill in goes to `onChange`, never into the markdown

Save the markdown you get from `onMarkdownChange`, and show it later with
`Markdown` and the same schema.

## Common problems

* **The form empties while typing.**
  You create `schema`, `uischema`, `data`, `renderers`, or `cells` inside your
  component, so they are new objects on every render.
  Define them outside the component or keep them in state.
* **A comment shows no field.**
  Its `scope` must start with `#/` and you must pass `schema` or `data`.
* **Markdown after a field is shown as plain text.**
  When a line starts with a comment, markdown treats the whole line as HTML.
  Put some text before the comment, or put it on a line of its own.
* **The editor ignores new `defaultMarkdown`.**
  It is only read at the start.
  Pass a different `key` to load another document.
* **Fields are in a `<div>`, not a `<p>`.**
  This is intended: HTML does not allow form fields in paragraphs.

[jsonforms-uischema]: https://jsonforms.io/docs/uischema/controls

[readme]: readme.md
