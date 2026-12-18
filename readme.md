<!--
  Notes for maintaining this document:

  * update the version of the link for `commonmark-html` once in a while
-->

# react-markdown-jsonform

[![Build][badge-build-image]][badge-build-url]

React component to render markdown, with support for forms.

This is a fork of [`react-markdown`][github-react-markdown] that can render
[JSON Forms][jsonforms] fields inside markdown.

For a short guide to get started, see the [user manual][file-manual].

## Feature highlights

* [x] **[safe][section-security] by default**
  (no `dangerouslySetInnerHTML` or XSS attacks)
* [x] **[components][section-components]**
  (pass your own component to use instead of `<h2>` for `## hi`)
* [x] **[plugins][section-plugins]**
  (many plugins you can pick and choose from)
* [x] **[compliant][section-syntax]**
  (100% to CommonMark, 100% to GFM with a plugin)
* [x] **[forms][section-forms]**
  (place form fields in markdown with comments)
* [x] **[editor][section-editor]**
  (optional WYSIWYG editor to write markdown with form fields)

## Contents

* [What is this?](#what-is-this)
* [When should I use this?](#when-should-i-use-this)
* [Install](#install)
* [Use](#use)
* [API](#api)
  * [`Markdown`](#markdown)
  * [`MarkdownAsync`](#markdownasync)
  * [`MarkdownHooks`](#markdownhooks)
  * [`MarkdownEditor`](#markdowneditor)
  * [`defaultUrlTransform(url)`](#defaulturltransformurl)
  * [`getSchema(markdown[, schema])`](#getschemamarkdown-schema)
  * [`AllowElement`](#allowelement)
  * [`Components`](#components)
  * [`EditorOptions`](#editoroptions)
  * [`ExtraProps`](#extraprops)
  * [`FormChange`](#formchange)
  * [`HooksOptions`](#hooksoptions)
  * [`OnChange`](#onchange)
  * [`OnMarkdownChange`](#onmarkdownchange)
  * [`Options`](#options)
  * [`UrlTransform`](#urltransform)
* [Examples](#examples)
  * [Use a plugin](#use-a-plugin)
  * [Use a plugin with options](#use-a-plugin-with-options)
  * [Use custom components (syntax highlight)](#use-custom-components-syntax-highlight)
  * [Use remark and rehype plugins (math)](#use-remark-and-rehype-plugins-math)
* [Forms](#forms)
  * [Define fields in the document](#define-fields-in-the-document)
* [Editor](#editor)
* [Plugins](#plugins)
* [Syntax](#syntax)
* [Compatibility](#compatibility)
* [Architecture](#architecture)
* [Appendix A: HTML in markdown](#appendix-a-html-in-markdown)
* [Appendix B: Components](#appendix-b-components)
* [Appendix C: line endings in markdown (and JSX)](#appendix-c-line-endings-in-markdown-and-jsx)
* [Security](#security)
* [Related](#related)
* [Contribute](#contribute)
* [License](#license)

## What is this?

This package is a [React][] component that can be given a string of markdown
that it’ll safely render to React elements.
You can pass plugins to change how markdown is transformed and pass components
that will be used instead of normal HTML elements.

* to learn markdown, see this [cheatsheet and tutorial][commonmark-help]
* to try out `react-markdown`, see [our demo][github-io-react-markdown]

## When should I use this?

There are other ways to use markdown in React out there so why use this one?
The three main reasons are that they often rely on `dangerouslySetInnerHTML`,
have bugs with how they handle markdown, or don’t let you swap elements for
components.
`react-markdown` builds a virtual DOM, so React only replaces what changed,
from a syntax tree.
That’s supported because we use [unified][github-unified],
specifically [remark][github-remark] for markdown and [rehype][github-rehype]
for HTML,
which are popular tools to transform content with plugins.

This package focusses on making it easy for beginners to safely use markdown in
React.
When you’re familiar with unified, you can use a modern hooks based alternative
[`react-remark`][github-react-remark] or [`rehype-react`][github-rehype-react]
manually.
If you instead want to use JavaScript and JSX *inside* markdown files, use
[MDX][github-mdx].

## Install

This package is [ESM only][esm].
In Node.js (version 16+), install with [npm][npm-install]:

```sh
npm install react-markdown-jsonform
```

In Deno with [`esm.sh`][esmsh]:

```js
import Markdown from 'https://esm.sh/react-markdown-jsonform@11'
```

In browsers with [`esm.sh`][esmsh]:

```html
<script type="module">
  import Markdown from 'https://esm.sh/react-markdown-jsonform@11?bundle'
</script>
```

## Use

A basic hello world:

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'

const markdown = '# Hi, *Pluto*!'

createRoot(document.body).render(<Markdown>{markdown}</Markdown>)
```

<details>
<summary>Show equivalent JSX</summary>

```js
<h1>
  Hi, <em>Pluto</em>!
</h1>
```

</details>

Here is an example that shows how to use a plugin
([`remark-gfm`][github-remark-gfm],
which adds support for footnotes, strikethrough, tables, tasklists and
URLs directly):

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'
import remarkGfm from 'remark-gfm'

const markdown = `Just a link: www.nasa.gov.`

createRoot(document.body).render(
  <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
)
```

<details>
<summary>Show equivalent JSX</summary>

```js
<p>
  Just a link: <a href="http://www.nasa.gov">www.nasa.gov</a>.
</p>
```

</details>

## API

This package exports the identifiers
[`MarkdownAsync`][api-markdown-async],
[`MarkdownHooks`][api-markdown-hooks],
[`defaultUrlTransform`][api-default-url-transform],
and
[`getSchema`][api-get-schema].
The default export is [`Markdown`][api-markdown].

It also exports the additional [TypeScript][] types
[`AllowElement`][api-allow-element],
[`Components`][api-components],
[`ExtraProps`][api-extra-props],
[`FormChange`][api-form-change],
[`HooksOptions`][api-hooks-options],
[`OnChange`][api-on-change],
[`Options`][api-options],
and
[`UrlTransform`][api-url-transform].

### `Markdown`

Component to render markdown.

This is a synchronous component.
When using async plugins,
see [`MarkdownAsync`][api-markdown-async] or
[`MarkdownHooks`][api-markdown-hooks].

###### Parameters

* `options` ([`Options`][api-options])
  — props

###### Returns

React element (`ReactElement`).

### `MarkdownAsync`

Component to render markdown with support for async plugins
through async/await.

Components returning promises are supported on the server.
For async support on the client,
see [`MarkdownHooks`][api-markdown-hooks].

###### Parameters

* `options` ([`Options`][api-options])
  — props

###### Returns

Promise to a React element (`Promise<ReactElement>`).

### `MarkdownHooks`

Component to render markdown with support for async plugins through hooks.

This uses `useEffect` and `useState` hooks.
Hooks run on the client and do not immediately render something.
For async support on the server,
see [`MarkdownAsync`][api-markdown-async].

###### Parameters

* `options` ([`Options`][api-options])
  — props

###### Returns

React node (`ReactNode`).

### `MarkdownEditor`

WYSIWYG editor for markdown with form fields.

It is exported from `react-markdown-jsonform/editor` and needs extra packages;
see [Editor][section-editor].

###### Parameters

* `options` ([`EditorOptions`][api-editor-options])
  — props

###### Returns

React element (`ReactElement`).

### `defaultUrlTransform(url)`

Make a URL safe.

This follows how GitHub works.
It allows the protocols `http`, `https`, `irc`, `ircs`, `mailto`, and `xmpp`,
and URLs relative to the current protocol (such as `/something`).

###### Parameters

* `url` (`string`)
  — URL

###### Returns

Safe URL (`string`).

### `getSchema(markdown[, schema])`

Get the JSON schema for the fields that a document
[defines][section-define-fields],
for example to check answers on a server.

###### Parameters

* `markdown` (`string`)
  — markdown document
* `schema` (`JsonSchema`, optional)
  — schema to add the definitions to;
  its own properties win over definitions in the document;
  it is not changed

###### Returns

Schema with the definitions in the document (`JsonSchema`);
`schema` itself if the document defines nothing.

### `AllowElement`

Filter elements (TypeScript type).

###### Parameters

* `node` ([`Element` from `hast`][github-hast-element])
  — element to check
* `index` (`number | undefined`)
  — index of `element` in `parent`
* `parent` ([`Node` from `hast`][github-hast-nodes])
  — parent of `element`

###### Returns

Whether to allow `element` (`boolean`, optional).

### `Components`

Map tag names to components (TypeScript type).

###### Type

```ts
import type {ExtraProps} from 'react-markdown-jsonform'
import type {ComponentProps, ElementType} from 'react'

type Components = {
  [Key in Extract<ElementType, string>]?: ElementType<ComponentProps<Key> & ExtraProps>
}
```

### `EditorOptions`

Configuration for [`MarkdownEditor`][api-markdown-editor] (TypeScript type);
exported from `react-markdown-jsonform/editor`.

###### Fields

* `cells`, `data`, `onChange`, `renderers`, `schema`, `uischema`
  — same as in [`Options`][api-options];
  the properties in `schema` are the fields that can be inserted
* `defaultMarkdown` (`string`, default: `''`)
  — markdown to start with;
  later changes are ignored: pass a different `key` to load another document
* `onMarkdownChange` ([`OnMarkdownChange`][api-on-markdown-change], optional)
  — called when the markdown changes

### `ExtraProps`

Extra fields we pass to components (TypeScript type).

###### Fields

* `node` ([`Element` from `hast`][github-hast-element], optional)
  — original node

### `FormChange`

State of the form (TypeScript type).

###### Fields

* `data` (`unknown`)
  — current form data
* `errors` (`Array<ErrorObject>` from `ajv`, optional)
  — validation errors;
  empty if `data` is valid

### `HooksOptions`

Configuration for [`MarkdownHooks`][api-markdown-hooks] (TypeScript type);
extends the regular [`Options`][api-options] with a `fallback` prop.

###### Extends

[`Options`][api-options].

###### Fields

* `fallback` (`ReactNode`, optional)
  — content to render while the processor processing the markdown

### `OnChange`

Handle a change in the form (TypeScript type).

###### Parameters

* `change` ([`FormChange`][api-form-change])
  — current form data and its validation errors

###### Returns

Nothing (`undefined`).

### `OnMarkdownChange`

Handle a change in the markdown (TypeScript type);
exported from `react-markdown-jsonform/editor`.

###### Parameters

* `markdown` (`string`)
  — current markdown

###### Returns

Nothing (`undefined`).

### `Options`

Configuration (TypeScript type).

###### Fields

* `allowElement` ([`AllowElement`][api-allow-element], optional)
  — filter elements;
  `allowedElements` / `disallowedElements` is used first
* `allowedElements` (`Array<string>`, default: all tag names)
  — tag names to allow;
  cannot combine w/ `disallowedElements`
* `cells` (`Array<JsonFormsCellRendererRegistryEntry>`, default:
  `vanillaCells` from `@jsonforms/vanilla-renderers`)
  — JSON Forms cells, used by `renderers` for the bare inputs
* `children` (`string`, optional)
  — markdown
* `components` ([`Components`][api-components], optional)
  — map tag names to components
* `data` (`unknown`, optional)
  — form data for the fields in the markdown;
  see [Forms][section-forms]
* `disallowedElements` (`Array<string>`, default: `[]`)
  — tag names to disallow;
  cannot combine w/ `allowedElements`
* `onChange` ([`OnChange`][api-on-change], optional)
  — called initially and when the form data or its validation errors change
* `rehypePlugins` (`Array<Plugin>`, optional)
  — list of [rehype plugins][github-rehype-plugins] to use
* `remarkPlugins` (`Array<Plugin>`, optional)
  — list of [remark plugins][github-remark-plugins] to use
* `remarkRehypeOptions`
  ([`Options` from `remark-rehype`][github-remark-rehype-options],
  optional)
  — options to pass through to `remark-rehype`
* `renderers` (`Array<JsonFormsRendererRegistryEntry>`, default:
  `vanillaRenderers` from `@jsonforms/vanilla-renderers`)
  — JSON Forms renderers for the fields;
  see [Forms][section-forms]
* `schema` (`JsonSchema`, default: generated from `data`)
  — JSON schema that describes `data`;
  fields [defined in the markdown][section-define-fields] are added where it
  has no such property
* `skipHtml` (`boolean`, default: `false`)
  — ignore HTML in markdown completely;
  form fields are still rendered
* `uischema` (`UISchemaElement`, optional)
  — JSON Forms UI schema,
  whose controls configure the fields at the same place
* `unwrapDisallowed` (`boolean`, default: `false`)
  — extract (unwrap) what’s in disallowed elements;
  normally when say `strong` is not allowed, it and it’s children are dropped,
  with `unwrapDisallowed` the element itself is replaced by its children
* `urlTransform` ([`UrlTransform`][api-url-transform], default:
  [`defaultUrlTransform`][api-default-url-transform])
  — change URLs

### `UrlTransform`

Transform URLs (TypeScript type).

###### Parameters

* `url` (`string`)
  — URL
* `key` (`string`, example: `'href'`)
  — property name
* `node` ([`Element` from `hast`][github-hast-element])
  — element to check

###### Returns

Transformed URL (`string`, optional).

## Examples

### Use a plugin

This example shows how to use a remark plugin.
In this case, [`remark-gfm`][github-remark-gfm],
which adds support for strikethrough, tables, tasklists and URLs directly:

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'
import remarkGfm from 'remark-gfm'

const markdown = `A paragraph with *emphasis* and **strong importance**.

> A block quote with ~strikethrough~ and a URL: https://reactjs.org.

* Lists
* [ ] todo
* [x] done

A table:

| a | b |
| - | - |
`

createRoot(document.body).render(
  <Markdown remarkPlugins={[remarkGfm]}>{markdown}</Markdown>
)
```

<details>
<summary>Show equivalent JSX</summary>

```js
<>
  <p>
    A paragraph with <em>emphasis</em> and <strong>strong importance</strong>.
  </p>
  <blockquote>
    <p>
      A block quote with <del>strikethrough</del> and a URL:{' '}
      <a href="https://reactjs.org">https://reactjs.org</a>.
    </p>
  </blockquote>
  <ul className="contains-task-list">
    <li>Lists</li>
    <li className="task-list-item">
      <input type="checkbox" disabled /> todo
    </li>
    <li className="task-list-item">
      <input type="checkbox" disabled checked /> done
    </li>
  </ul>
  <p>A table:</p>
  <table>
    <thead>
      <tr>
        <th>a</th>
        <th>b</th>
      </tr>
    </thead>
  </table>
</>
```

</details>

### Use a plugin with options

This example shows how to use a plugin and give it options.
To do that, use an array with the plugin at the first place, and the options
second.
[`remark-gfm`][github-remark-gfm] has an option to allow only double tildes for
strikethrough:

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'
import remarkGfm from 'remark-gfm'

const markdown = 'This ~is not~ strikethrough, but ~~this is~~!'

createRoot(document.body).render(
  <Markdown remarkPlugins={[[remarkGfm, {singleTilde: false}]]}>
    {markdown}
  </Markdown>
)
```

<details>
<summary>Show equivalent JSX</summary>

```js
<p>
  This ~is not~ strikethrough, but <del>this is</del>!
</p>
```

</details>

### Use custom components (syntax highlight)

This example shows how you can overwrite the normal handling of an element by
passing a component.
In this case, we apply syntax highlighting with the seriously super amazing
[`react-syntax-highlighter`][github-react-syntax-highlighter] by
[**@conorhastings**][github-conorhastings]:

<!-- To do: currently broken on actual ESM; let’s find an alternative? -->

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'
import {Prism as SyntaxHighlighter} from 'react-syntax-highlighter'
import {dark} from 'react-syntax-highlighter/dist/esm/styles/prism'

// Did you know you can use tildes instead of backticks for code in markdown? ✨
const markdown = `Here is some JavaScript code:

~~~js
console.log('It works!')
~~~
`

createRoot(document.body).render(
  <Markdown
    children={markdown}
    components={{
      code(props) {
        const {children, className, node, ...rest} = props
        const match = /language-(\w+)/.exec(className || '')
        return match ? (
          <SyntaxHighlighter
            {...rest}
            PreTag="div"
            children={String(children).replace(/\n$/, '')}
            language={match[1]}
            style={dark}
          />
        ) : (
          <code {...rest} className={className}>
            {children}
          </code>
        )
      }
    }}
  />
)
```

<details>
<summary>Show equivalent JSX</summary>

```js
<>
  <p>Here is some JavaScript code:</p>
  <pre>
    <SyntaxHighlighter language="js" style={dark} PreTag="div" children="console.log('It works!')" />
  </pre>
</>
```

</details>

### Use remark and rehype plugins (math)

This example shows how a syntax extension
(through [`remark-math`][github-remark-math])
is used to support math in markdown, and a transform plugin
([`rehype-katex`][github-rehype-katex]) to render that math.

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'
import rehypeKatex from 'rehype-katex'
import remarkMath from 'remark-math'
import 'katex/dist/katex.min.css' // `rehype-katex` does not import the CSS for you

const markdown = `The lift coefficient ($C_L$) is a dimensionless coefficient.`

createRoot(document.body).render(
  <Markdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
    {markdown}
  </Markdown>
)
```

<details>
<summary>Show equivalent JSX</summary>

```js
<p>
  The lift coefficient (
  <span className="katex">
    <span className="katex-mathml">
      <math xmlns="http://www.w3.org/1998/Math/MathML">{/* … */}</math>
    </span>
    <span className="katex-html" aria-hidden="true">
      {/* … */}
    </span>
  </span>
  ) is a dimensionless coefficient.
</p>
```

</details>

## Forms

Pass `schema` (or `data`) to render comments that contain a `path` as form
fields.
The path is the place of the property in the data: `#`, then the name of each
property, each after a `/`, such as `#/personalData/age`.
Names with `/` or `~` in them are escaped as in a JSON pointer: `~1` and `~0`.
For an example that you can run, see [`example/`][file-example].

```js
import React, {useState} from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'
import remarkGfm from 'remark-gfm'

const markdown = `# Registration

Tell us *who* you are:

<!-- {"path": "#/name"} -->

| Question | Answer |
| - | - |
| Your age | <!-- {"path": "#/personalData/age"} --> |
`

const schema = {
  type: 'object',
  properties: {
    name: {type: 'string', minLength: 3},
    personalData: {type: 'object', properties: {age: {type: 'integer'}}}
  }
}

const uischema = {
  type: 'VerticalLayout',
  elements: [
    {type: 'Control', scope: '#/properties/name', label: 'Full name'}
  ]
}

createRoot(document.body).render(<App />)

function App() {
  const [data, setData] = useState({})

  return (
    <Markdown
      children={markdown}
      data={data}
      onChange={({data}) => setData(data)}
      remarkPlugins={[remarkGfm]}
      schema={schema}
      uischema={uischema}
    />
  )
}
```

* all fields in a document share their data and validation
* instead of a `path`, a comment can have a `scope` as in the
  [UI schema of JSON Forms][jsonforms-uischema]:
  `{"scope": "#/properties/personalData/properties/age"}` is the same field as
  `{"path": "#/personalData/age"}`;
  the editor writes a `path`
* if `uischema` has a control for the same field, its `label`, `options`, and
  `rule` are used;
  otherwise you get a default control;
  controls in `uischema` always use a `scope`
* layouts, labels, and groups in `uischema` are ignored, including rules on
  them, because the markdown is the layout
* paragraphs that contain fields are rendered as `<div>` instead of `<p>`,
  because HTML does not allow the fields in paragraphs
* comments without a `path` or `scope` that starts with `#/` are handled like
  other HTML
* if a line *starts* with a comment, CommonMark treats that whole line as HTML,
  so markdown after the comment on that line does not work
* define `schema`, `uischema`, and `data` outside your component or keep them in
  state: new objects on every render reset the form
* fields are rendered with the vanilla renderers of JSON Forms by default, which
  are plain HTML form elements with class names but no CSS
* the `description` of a property is always shown, not only while its field
  has focus, so that the form does not move under the mouse;
  to show it only on focus, set `"showUnfocusedDescription": false` in the
  `options` of its control or comment

To render fields differently, pass `renderers` and `cells`.
They replace the defaults, so include the default ones if you only want to add
to them.
For example, to use your own component for booleans:

```js
import {isBooleanControl, rankWith} from '@jsonforms/core'
import {withJsonFormsControlProps} from '@jsonforms/react'
import {vanillaRenderers} from '@jsonforms/vanilla-renderers'

const renderers = [
  ...vanillaRenderers,
  {
    tester: rankWith(10, isBooleanControl),
    renderer: withJsonFormsControlProps(Toggle)
  }
]

function Toggle({data, handleChange, label, path}) {
  return (
    <button
      aria-pressed={Boolean(data)}
      onClick={() => handleChange(path, !data)}
      type="button"
    >
      {label}
    </button>
  )
}
```

For Material UI, install its renderers and what they need:

```sh
npm install @jsonforms/material-renderers @mui/material @mui/icons-material @mui/x-date-pickers @emotion/react @emotion/styled
```

Then pass them, to `Markdown` or to the [editor][section-editor]:

```js
import {materialCells, materialRenderers} from '@jsonforms/material-renderers'

<Markdown
  cells={materialCells}
  children={markdown}
  renderers={materialRenderers}
  schema={schema}
/>
```

Define your own `renderers` and `cells` outside your component too.

### Define fields in the document

A document can define its own fields, so that it does not need a `schema`.
Add a `schema` for the property to one of its comments:

```markdown
How old are you?
<!-- {"path": "#/age", "schema": {"type": "integer", "title": "Age", "minimum": 0}, "required": true} -->

Again, for the record: <!-- {"path": "#/age"} -->
```

* a document with a definition is a form, even without `schema` or `data`
* one comment per property is enough: other comments with the same `path` are
  the same field;
  if there are several definitions for a property, the first one is used
* properties in the `schema` prop win over definitions in the document,
  so a schema that you control cannot be changed by a document
* nested paths such as `#/personalData/age` create the objects on the way;
  definitions inside something that is not an object, or that is a `$ref`, are
  ignored
* `"required": true` makes an answer required
* definitions support a `type` of `string`, `number`, `integer`, or `boolean`,
  and the keywords `title`, `description`, `enum`, `default`, `minimum`,
  `maximum` (numbers), `minLength`, `maxLength`, and `format` (strings: `date`,
  `date-time`, `email`, `time`, or `uri`);
  other keywords, such as `pattern`, are dropped, because documents may come
  from people you do not trust
* any comment can have `options`, which apply to that one comment and win over
  the control in `uischema`, such as `{"path": "#/bio", "options": {"multi":
  true}}` for a text area;
  values of options can be booleans, numbers, strings, or lists of those
* to check answers on a server, get the same schema with
  [`getSchema`][api-get-schema]
  (see [`example/check.js`][file-example-check] for a full example):

```js
import Ajv from 'ajv'
import {getSchema} from 'react-markdown-jsonform'

const valid = new Ajv().validate(getSchema(markdown), answers)
```

## Editor

To let people write markdown with form fields, use the WYSIWYG editor, which is
built on [Milkdown][].
It is a separate entry point, so it does not affect you if you only show forms.
Install the packages it needs:

```sh
npm install @milkdown/crepe @milkdown/kit @milkdown/react @prosemirror-adapter/react
```

```js
import '@milkdown/crepe/theme/classic.css'
import React, {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MarkdownEditor} from 'react-markdown-jsonform/editor'
import 'react-markdown-jsonform/editor.css'

const schema = {
  type: 'object',
  properties: {age: {type: 'integer'}, name: {type: 'string'}}
}

createRoot(document.body).render(<App />)

function App() {
  const [markdown, setMarkdown] = useState(
    'Who are you? <!-- {"path": "#/name"} -->'
  )

  return (
    <MarkdownEditor
      defaultMarkdown={markdown}
      onMarkdownChange={setMarkdown}
      schema={schema}
    />
  )
}
```

* insert a field with the menu above the document, or by typing `/` on an empty
  line
* each field has a menu to use another property, and a button to remove it
* fields are live, so you can try the form, but what is filled in is form data:
  it goes to `onChange` and never to the markdown
* parts of the markdown that are not edited are kept as they were written
* definitions in the document are kept, and offered in the menus;
  when a field with a definition is removed or changed to another property,
  the definition moves to another field for the same property, if there is one
* “New field…”, in the menu above the document and in the `/` menu, opens a
  dialog to [define a field][section-define-fields] in the document:
  label, name, type (text, long text, number, whole number, yes / no, date,
  email, or choice), choices, whether it is required, help text, and limits;
  the name is made from the label if you leave it empty
* fields that the document defines have a ✎ button to edit them with the same
  dialog;
  a new name is used by all fields for the property, in one step that you can
  undo;
  answers saved under the old name are not moved
* the dialog uses `renderers` and `cells`, so it looks like the fields;
  fields that `schema` defines cannot be edited in the editor

## Plugins

We use [unified][github-unified],
specifically [remark][github-remark] for markdown and
[rehype][github-rehype] for HTML,
which are tools to transform content with plugins.
Here are three good ways to find plugins:

* [`awesome-remark`][github-awesome-remark] and
  [`awesome-rehype`][github-awesome-rehype]
  — selection of the most awesome projects
* [List of remark plugins][github-remark-plugins] and
  [list of rehype plugins][github-rehype-plugins]
  — list of all plugins
* [`remark-plugin`][github-topic-remark-plugin] and
  [`rehype-plugin`][github-topic-rehype-plugin] topics
  — any tagged repo on GitHub

## Syntax

`react-markdown` follows CommonMark, which standardizes the differences between
markdown implementations, by default.
Some syntax extensions are supported through plugins.

We use [`micromark`][github-micromark] under the hood for our parsing.
See its documentation for more information on markdown, CommonMark, and
extensions.

## Compatibility

Projects maintained by the unified collective are compatible with maintained
versions of Node.js.

When we cut a new major release, we drop support for unmaintained versions of
Node.
This means we try to keep the current release line, `react-markdown-jsonform@11`,
compatible with Node.js 16.

They work in all modern browsers (essentially: everything not IE 11).
You can use a bundler (such as esbuild, webpack, or Rollup) to use this package
in your project, and use its options (or plugins) to add support for legacy
browsers.

## Architecture

<pre><code>                                                           react-markdown
         +----------------------------------------------------------------------------------------------------------------+
         |                                                                                                                |
         |  +----------+        +----------------+        +---------------+       +----------------+       +------------+ |
         |  |          |        |                |        |               |       |                |       |            | |
<a href="https://commonmark.org">markdown</a>-+->+  <a href="https://github.com/remarkjs/remark">remark</a>  +-<a href="https://github.com/syntax-tree/mdast">mdast</a>->+ <a href="https://github.com/remarkjs/remark/blob/main/doc/plugins.md">remark plugins</a> +-<a href="https://github.com/syntax-tree/mdast">mdast</a>->+ <a href="https://github.com/remarkjs/remark-rehype">remark-rehype</a> +-<a href="https://github.com/syntax-tree/hast">hast</a>->+ <a href="https://github.com/rehypejs/rehype/blob/main/doc/plugins.md">rehype plugins</a> +-<a href="https://github.com/syntax-tree/hast">hast</a>->+ <a href="#appendix-b-components">components</a> +-+->react elements
         |  |          |        |                |        |               |       |                |       |            | |
         |  +----------+        +----------------+        +---------------+       +----------------+       +------------+ |
         |                                                                                                                |
         +----------------------------------------------------------------------------------------------------------------+
</code></pre>

To understand what this project does, it’s important to first understand what
unified does: please read through the [`unifiedjs/unified`][github-unified]
readme
(the part until you hit the API section is required reading).

`react-markdown` is a unified pipeline — wrapped so that most folks don’t need
to directly interact with unified.
The processor goes through these steps:

* parse markdown to mdast (markdown syntax tree)
* transform through remark (markdown ecosystem)
* transform mdast to hast (HTML syntax tree)
* transform through rehype (HTML ecosystem)
* render hast to React with components

## Appendix A: HTML in markdown

`react-markdown` typically escapes HTML (or ignores it, with `skipHtml`)
because it is dangerous and defeats the purpose of this library.

However, if you are in a trusted environment (you trust the markdown), and
can spare the bundle size (±60kb minzipped), then you can use
[`rehype-raw`][github-rehype-raw]:

```js
import React from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown-jsonform'
import rehypeRaw from 'rehype-raw'

const markdown = `<div class="note">

Some *emphasis* and <strong>strong</strong>!

</div>`

createRoot(document.body).render(
  <Markdown rehypePlugins={[rehypeRaw]}>{markdown}</Markdown>
)
```

<details>
<summary>Show equivalent JSX</summary>

```js
<div className="note">
  <p>
    Some <em>emphasis</em> and <strong>strong</strong>!
  </p>
</div>
```

</details>

**Note**: HTML in markdown is still bound by how [HTML works in
CommonMark][commonmark-html].
Make sure to use blank lines around block-level HTML that again contains
markdown!

## Appendix B: Components

You can also change the things that come from markdown:

```js
<Markdown
  components={{
    // Map `h1` (`# heading`) to use `h2`s.
    h1: 'h2',
    // Rewrite `em`s (`*like so*`) to `i` with a red foreground color.
    em(props) {
      const {node, ...rest} = props
      return <i style={{color: 'red'}} {...rest} />
    }
  }}
/>
```

The keys in components are HTML equivalents for the things you write with
markdown (such as `h1` for `# heading`).
Normally, in markdown, those are: `a`, `blockquote`, `br`, `code`, `em`, `h1`,
`h2`, `h3`, `h4`, `h5`, `h6`, `hr`, `img`, `li`, `ol`, `p`, `pre`, `strong`, and
`ul`.
With [`remark-gfm`][github-remark-gfm],
you can also use `del`, `input`, `table`, `tbody`, `td`, `th`, `thead`, and `tr`.
Other remark or rehype plugins that add support for new constructs will also
work with `react-markdown`.

The props that are passed are what you probably would expect: an `a` (link) will
get `href` (and `title`) props, and `img` (image) an `src`, `alt` and `title`,
etc.

Every component will receive a `node`.
This is the original [`Element` from `hast`][github-hast-element] element being
turned into a React element.

## Appendix C: line endings in markdown (and JSX)

You might have trouble with how line endings work in markdown and JSX.
We recommend the following, which solves all line ending problems:

```js
// If you write actual markdown in your code, put your markdown in a variable;
// **do not indent markdown**:
const markdown = `
# This is perfect!
`

// Pass the value as an expression as an only child:
const result = <Markdown>{markdown}</Markdown>
```

👆 That works.
Read on for what doesn’t and why that is.

You might try to write markdown directly in your JSX and find that it **does
not** work:

```js
<Markdown>
  # Hi

  This is **not** a paragraph.
</Markdown>
```

The is because in JSX the whitespace (including line endings) is collapsed to
a single space.
So the above example is equivalent to:

```js
<Markdown> # Hi This is **not** a paragraph. </Markdown>
```

Instead, to pass markdown to `Markdown`, you can use an expression:
with a template literal:

```js
<Markdown>{`
# Hi

This is a paragraph.
`}</Markdown>
```

Template literals have another potential problem, because they keep whitespace
(including indentation) inside them.
That means that the following **does not** turn into a heading:

```js
<Markdown>{`
    # This is **not** a heading, it’s an indented code block
`}</Markdown>
```

## Security

Use of `react-markdown` is secure by default.
Overwriting `urlTransform` to something insecure will open you up to XSS
vectors.
Furthermore, the `remarkPlugins`, `rehypePlugins`, and `components` you use may
be insecure.

To make sure the content is completely safe, even after what plugins do,
use [`rehype-sanitize`][github-rehype-sanitize].
It lets you define your own schema of what is and isn’t allowed.
It also removes [form fields][section-forms], unless you use it after
[`rehype-raw`][github-rehype-raw] and turn on `allowComments` in its schema.

## Related

* [`MDX`][github-mdx]
  — JSX *in* markdown
* [`remark-gfm`][github-remark-gfm]
  — add support for GitHub flavored markdown support
* [`react-remark`][github-react-remark]
  — hook based alternative
* [`rehype-react`][github-rehype-react]
  — turn HTML into React elements

## Contribute

Found a bug, or need help?
[Open an issue][github-issues].
If it also happens in [`react-markdown`][github-react-markdown] itself, please
report it there.

To work on this project:

```sh
npm install
npm run example # Show the examples on <http://localhost:8000>.
npm test # Build, format, lint, and test.
```

## License

[MIT][file-license] © [Espen Hovlandsdal][author] and Olivier Steck

[api-allow-element]: #allowelement

[api-components]: #components

[api-default-url-transform]: #defaulturltransformurl

[api-editor-options]: #editoroptions

[api-extra-props]: #extraprops

[api-form-change]: #formchange

[api-get-schema]: #getschemamarkdown-schema

[api-hooks-options]: #hooksoptions

[api-markdown]: #markdown

[api-markdown-async]: #markdownasync

[api-markdown-editor]: #markdowneditor

[api-markdown-hooks]: #markdownhooks

[api-on-change]: #onchange

[api-on-markdown-change]: #onmarkdownchange

[api-options]: #options

[api-url-transform]: #urltransform

[author]: https://espen.codes/

[badge-build-image]: https://github.com/cantica-tech/react-markdown-jsonform/actions/workflows/main.yml/badge.svg?branch=main

[badge-build-url]: https://github.com/cantica-tech/react-markdown-jsonform/actions/workflows/main.yml

[commonmark-help]: https://commonmark.org/help/

[commonmark-html]: https://spec.commonmark.org/0.31.2/#html-blocks

[esm]: https://gist.github.com/sindresorhus/a39789f98801d908bbc7ff3ecc99d99c

[esmsh]: https://esm.sh

[file-example]: example/

[file-example-check]: example/check.js

[file-license]: license

[file-manual]: manual.md

[github-awesome-rehype]: https://github.com/rehypejs/awesome-rehype

[github-awesome-remark]: https://github.com/remarkjs/awesome-remark

[github-conorhastings]: https://github.com/conorhastings

[github-hast-element]: https://github.com/syntax-tree/hast#element

[github-hast-nodes]: https://github.com/syntax-tree/hast#nodes

[github-io-react-markdown]: https://remarkjs.github.io/react-markdown/

[github-issues]: https://github.com/cantica-tech/react-markdown-jsonform/issues

[github-mdx]: https://github.com/mdx-js/mdx/

[github-micromark]: https://github.com/micromark/micromark

[github-react-markdown]: https://github.com/remarkjs/react-markdown

[github-react-remark]: https://github.com/remarkjs/react-remark

[github-react-syntax-highlighter]: https://github.com/react-syntax-highlighter/react-syntax-highlighter

[github-rehype]: https://github.com/rehypejs/rehype

[github-rehype-katex]: https://github.com/remarkjs/remark-math/tree/main/packages/rehype-katex

[github-rehype-plugins]: https://github.com/rehypejs/rehype/blob/main/doc/plugins.md#list-of-plugins

[github-rehype-raw]: https://github.com/rehypejs/rehype-raw

[github-rehype-react]: https://github.com/rehypejs/rehype-react

[github-rehype-sanitize]: https://github.com/rehypejs/rehype-sanitize

[github-remark]: https://github.com/remarkjs/remark

[github-remark-gfm]: https://github.com/remarkjs/remark-gfm

[github-remark-math]: https://github.com/remarkjs/remark-math

[github-remark-plugins]: https://github.com/remarkjs/remark/blob/main/doc/plugins.md#list-of-plugins

[github-remark-rehype-options]: https://github.com/remarkjs/remark-rehype#options

[github-topic-rehype-plugin]: https://github.com/topics/rehype-plugin

[github-topic-remark-plugin]: https://github.com/topics/remark-plugin

[github-unified]: https://github.com/unifiedjs/unified

[jsonforms]: https://jsonforms.io

[jsonforms-uischema]: https://jsonforms.io/docs/uischema/controls

[milkdown]: https://milkdown.dev

[npm-install]: https://docs.npmjs.com/cli/install

[react]: http://reactjs.org

[section-components]: #appendix-b-components

[section-define-fields]: #define-fields-in-the-document

[section-editor]: #editor

[section-forms]: #forms

[section-plugins]: #plugins

[section-security]: #security

[section-syntax]: #syntax

[typescript]: https://www.typescriptlang.org
