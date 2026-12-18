# User manual

A short guide to `react-markdown-jsonform`: show markdown in React, put form
fields in it, and let people write such documents themselves.
For every option, see the [readme][].

## Contents

* [Install](#install)
* [Show markdown](#show-markdown)
* [Add form fields](#add-form-fields)
* [Define fields in the document](#define-fields-in-the-document)
* [Read and check the answers](#read-and-check-the-answers)
* [Change how fields look](#change-how-fields-look)
* [Let people write documents](#let-people-write-documents)
* [Common problems](#common-problems)
* [Release a version](#release-a-version)
  * [Publishing to npm](#publishing-to-npm)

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
It holds a `path`: `#`, then the name of each property on the way to the
field, each after a `/`.

```markdown
# Registration

Your name: <!-- {"path": "#/name"} -->

Your age: <!-- {"path": "#/age"} -->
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
options, pass a `uischema` with a control for the same field.
Controls use a `scope` instead of a `path`, with `properties` before each name:
the path `#/name` is the scope `#/properties/name`.

```js
const uischema = {
  type: 'VerticalLayout',
  elements: [{type: 'Control', scope: '#/properties/name', label: 'Full name'}]
}
```

Only controls are used.
Layouts and groups in `uischema` are ignored, because the markdown is the
layout.

## Define fields in the document

A document can also describe its own fields, so you do not need a schema.
Put a `schema` for the property in the comment of the field:

```markdown
How old are you?
<!-- {"path": "#/age", "schema": {"type": "integer", "title": "Age", "minimum": 0}, "required": true} -->
```

Render it without any form props:

```js
<Markdown>{markdown}</Markdown>
```

* write the `schema` once per property: other comments with the same `path`
  are the same field
* `"required": true` makes an answer required
* a property can be a `string`, `number`, `integer`, or `boolean`, with
  `title`, `description`, `enum` (a choice), `default`, `minimum` and
  `maximum` for numbers, and `minLength`, `maxLength`, and `format` (`date`,
  `date-time`, `email`, `time`, or `uri`) for strings;
  anything else is dropped
* if you also pass a `schema`, its properties win: a document cannot change
  them
* `options` in any comment apply to that one field, such as
  `"options": {"multi": true}` for a bigger text field

To check the answers on your server, get the same schema with `getSchema`:

```js
import Ajv from 'ajv'
import {getSchema} from 'react-markdown-jsonform'

const schema = getSchema(markdown)
const valid = new Ajv().validate(schema, answers)
```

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

The `description` of a property is always shown below its field.
To show it only while someone is in the field, add
`"options": {"showUnfocusedDescription": false}` to its comment.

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
* fields that the document defines are kept, and you can insert them too
* choose “New field…” in either menu to create a field without a schema:
  give it a label, a type (text, long text, number, whole number, yes / no,
  date, email, or choice), and whether it is required;
  the name in the data is made from the label unless you type one
* use the ✎ button on a field that the document defines to change it;
  renaming changes every place it is used, and one undo reverts it
* renaming a field does not move answers that were already saved under the
  old name

Save the markdown you get from `onMarkdownChange`, and show it later with
`Markdown` and the same schema.

## Common problems

* **The form empties while typing.**
  You create `schema`, `uischema`, `data`, `renderers`, or `cells` inside your
  component, so they are new objects on every render.
  Define them outside the component or keep them in state.
* **A comment shows no field.**
  Its `path` must start with `#/`, and you must pass `schema` or `data`, or
  define a field in the document.
* **Markdown after a field is shown as plain text.**
  When a line starts with a comment, markdown treats the whole line as HTML.
  Put some text before the comment, or put it on a line of its own.
* **The editor ignores new `defaultMarkdown`.**
  It is only read at the start.
  Pass a different `key` to load another document.
* **Fields are in a `<div>`, not a `<p>`.**
  This is intended: HTML does not allow form fields in paragraphs.

## Release a version

This part is for maintainers of the package.
A release starts when a tag such as `v11.2.0` is pushed.
The [release workflow][file-release] then runs the tests, creates a GitHub
release with the package attached, and publishes that same package to npm.

1. Merge the work from `development` into `main` with a pull request.
2. Create a branch `release/<version>` from `main`.
   On it, set `version` in `package.json` and add a section to `changelog.md`
   with the heading `## <version> - <date>`, such as `## 11.2.0 - 2027-01-15`.
   That section becomes the release notes.
3. Merge that branch into `main` with a pull request.
4. Tag `main` and push the tag:

   ```sh
   git checkout main
   git pull
   git tag -a v11.2.0 -m "11.2.0"
   git push origin v11.2.0
   ```

The workflow stops if the tag does not match `version` in `package.json`, is
not on `main`, or has no section in `changelog.md`.

### Publishing to npm

Publishing is set up: each release is published to npm by the workflow.
The package is public on npm, even though this repository is private.

No npm token is stored.
npm trusts the identity of the workflow, through a trusted publisher in the
settings of the package on npmjs.com.
It works as long as these stay as they are:

* the trusted publisher for GitHub Actions: organization `cantica-tech`,
  repository `react-markdown-jsonform`, workflow `release.yml`, no
  environment, and allowed to publish
* the variable `NPM_PUBLISH` of this repository, which is `true`; set it to
  `false` to create GitHub releases without publishing to npm
* the name and place of the workflow file, and `id-token: write` on its `npm`
  job

If the `npm` job fails, the GitHub release still exists.
Fix the cause, then run only that job again, which publishes the same package:

```sh
gh run rerun <run-id> --failed --repo cantica-tech/react-markdown-jsonform
```

* **`404 Not Found` on publish.**
  npm does not recognize the workflow.
  Check the organization, repository, and workflow of the trusted publisher.
* **`403 Forbidden`, “OIDC permission denied for this action”.**
  npm recognizes the workflow, but the trusted publisher is not allowed to
  publish.
  Allow it in the settings of the trusted publisher.

[file-release]: .github/workflows/release.yml

[jsonforms-uischema]: https://jsonforms.io/docs/uischema/controls

[readme]: readme.md
