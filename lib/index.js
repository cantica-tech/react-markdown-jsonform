/**
 * @import {JsonFormsCellRendererRegistryEntry, JsonFormsCore, JsonFormsRendererRegistryEntry, JsonSchema, UISchemaElement} from '@jsonforms/core'
 * @import {Element, Nodes, Parents, Root, Text} from 'hast'
 * @import {Root as MdastRoot} from 'mdast'
 * @import {ComponentType, JSX, ReactElement, ReactNode} from 'react'
 * @import {Options as RemarkRehypeOptions} from 'remark-rehype'
 * @import {BuildVisitor} from 'unist-util-visit'
 * @import {PluggableList, Processor} from 'unified'
 */

/**
 * @callback AllowElement
 *   Filter elements.
 * @param {Readonly<Element>} element
 *   Element to check.
 * @param {number} index
 *   Index of `element` in `parent`.
 * @param {Readonly<Parents> | undefined} parent
 *   Parent of `element`.
 * @returns {boolean | null | undefined}
 *   Whether to allow `element` (default: `false`).
 */

/**
 * @typedef ExtraProps
 *   Extra fields we pass.
 * @property {Element | undefined} [node]
 *   passed when `passNode` is on.
 */

/**
 * @typedef {{
 *   [Key in keyof JSX.IntrinsicElements]?: ComponentType<JSX.IntrinsicElements[Key] & ExtraProps> | keyof JSX.IntrinsicElements
 * }} Components
 *   Map tag names to components.
 */

/**
 * @typedef Deprecation
 *   Change.
 * @property {string} from
 *   Old field.
 * @property {string} id
 *   ID in readme.
 * @property {keyof Options} [to]
 *   New field.
 */

/**
 * @typedef FormChange
 *   State of the form.
 * @property {unknown} data
 *   Current form data.
 * @property {JsonFormsCore['errors']} errors
 *   Validation errors (from `ajv`); empty if `data` is valid.
 */

/**
 * @callback OnChange
 *   Handle a change in the form.
 * @param {FormChange} change
 *   Current form data and its validation errors.
 * @returns {undefined | void}
 *   Nothing.
 */

/**
 * @typedef Options
 *   Configuration.
 * @property {AllowElement | null | undefined} [allowElement]
 *   Filter elements (optional);
 *   `allowedElements` / `disallowedElements` is used first.
 * @property {ReadonlyArray<string> | null | undefined} [allowedElements]
 *   Tag names to allow (default: all tag names);
 *   cannot combine w/ `disallowedElements`.
 * @property {Array<JsonFormsCellRendererRegistryEntry> | null | undefined} [cells]
 *   JSON Forms cells, used by `renderers` for the bare inputs
 *   (default: `vanillaCells` from `@jsonforms/vanilla-renderers`).
 * @property {string | null | undefined} [children]
 *   Markdown.
 * @property {Components | null | undefined} [components]
 *   Map tag names to components.
 * @property {unknown} [data]
 *   Form data for the fields in the markdown (optional);
 *   pass the same reference between renders unless you want to reset the form.
 * @property {ReadonlyArray<string> | null | undefined} [disallowedElements]
 *   Tag names to disallow (default: `[]`);
 *   cannot combine w/ `allowedElements`.
 * @property {OnChange | null | undefined} [onChange]
 *   Called initially and when the form data or its validation errors change
 *   (optional).
 * @property {PluggableList | null | undefined} [rehypePlugins]
 *   List of rehype plugins to use.
 * @property {PluggableList | null | undefined} [remarkPlugins]
 *   List of remark plugins to use.
 * @property {Readonly<RemarkRehypeOptions> | null | undefined} [remarkRehypeOptions]
 *   Options to pass through to `remark-rehype`.
 * @property {Array<JsonFormsRendererRegistryEntry> | null | undefined} [renderers]
 *   JSON Forms renderers for the fields
 *   (default: `vanillaRenderers` from `@jsonforms/vanilla-renderers`).
 * @property {JsonSchema | null | undefined} [schema]
 *   JSON schema that describes `data` (default: generated from `data`);
 *   when `schema` or `data` is given, comments such as
 *   `<!-- {"scope": "#/properties/name"} -->` are rendered as form fields.
 * @property {boolean | null | undefined} [skipHtml=false]
 *   Ignore HTML in markdown completely (default: `false`);
 *   form fields are still rendered.
 * @property {UISchemaElement | null | undefined} [uischema]
 *   JSON Forms UI schema (optional);
 *   its controls configure the fields with the same `scope`,
 *   its layouts are not used as the markdown is the layout.
 * @property {boolean | null | undefined} [unwrapDisallowed=false]
 *   Extract (unwrap) what’s in disallowed elements (default: `false`);
 *   normally when say `strong` is not allowed, it and it’s children are dropped,
 *   with `unwrapDisallowed` the element itself is replaced by its children.
 * @property {UrlTransform | null | undefined} [urlTransform]
 *   Change URLs (default: `defaultUrlTransform`)
 */

/**
 * @typedef HooksOptionsOnly
 *   Configuration specifically for {@linkcode MarkdownHooks}.
 * @property {ReactNode | null | undefined} [fallback]
 *   Content to render while the processor processing the markdown (optional).
 */

/**
 * @typedef {Options & HooksOptionsOnly} HooksOptions
 *   Configuration for {@linkcode MarkdownHooks};
 *   extends the regular {@linkcode Options} with a `fallback` prop.
 */

/**
 * @callback UrlTransform
 *   Transform all URLs.
 * @param {string} url
 *   Web URL.
 * @param {string} key
 *   Property name (example: `'href'`).
 * @param {Readonly<Element>} node
 *   Element node.
 * @returns {string | null | undefined}
 *   Transformed URL (optional).
 */

import {unreachable} from 'devlop'
import {toJsxRuntime} from 'hast-util-to-jsx-runtime'
import {urlAttributes} from 'html-url-attributes'
import {Fragment, jsx, jsxs} from 'react/jsx-runtime'
import {useEffect, useMemo, useState} from 'react'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import {unified} from 'unified'
import {EXIT, visit} from 'unist-util-visit'
import {VFile} from 'vfile'
import {MarkdownField, MarkdownForm} from './form.js'

const changelog =
  'https://github.com/remarkjs/react-markdown/blob/main/changelog.md'

/** @type {PluggableList} */
const emptyPlugins = []
/** @type {Readonly<RemarkRehypeOptions>} */
const emptyRemarkRehypeOptions = {allowDangerousHtml: true}
// Name of the (internal) element that stands for a form field in the tree.
const fieldTagName = 'json-forms-field'
const safeProtocol = /^(?:https?|ircs?|mailto|xmpp)$/i

// Mutable because we `delete` any time it’s used and a message is sent.
/** @type {ReadonlyArray<Readonly<Deprecation>>} */
const deprecations = [
  {from: 'astPlugins', id: 'remove-buggy-html-in-markdown-parser'},
  {from: 'allowDangerousHtml', id: 'remove-buggy-html-in-markdown-parser'},
  {
    from: 'allowNode',
    id: 'replace-allownode-allowedtypes-and-disallowedtypes',
    to: 'allowElement'
  },
  {
    from: 'allowedTypes',
    id: 'replace-allownode-allowedtypes-and-disallowedtypes',
    to: 'allowedElements'
  },
  {from: 'className', id: 'remove-classname'},
  {
    from: 'disallowedTypes',
    id: 'replace-allownode-allowedtypes-and-disallowedtypes',
    to: 'disallowedElements'
  },
  {from: 'escapeHtml', id: 'remove-buggy-html-in-markdown-parser'},
  {from: 'includeElementIndex', id: '#remove-includeelementindex'},
  {
    from: 'includeNodeIndex',
    id: 'change-includenodeindex-to-includeelementindex'
  },
  {from: 'linkTarget', id: 'remove-linktarget'},
  {from: 'plugins', id: 'change-plugins-to-remarkplugins', to: 'remarkPlugins'},
  {from: 'rawSourcePos', id: '#remove-rawsourcepos'},
  {from: 'renderers', id: 'change-renderers-to-components', to: 'components'},
  {from: 'source', id: 'change-source-to-children', to: 'children'},
  {from: 'sourcePos', id: '#remove-sourcepos'},
  {from: 'transformImageUri', id: '#add-urltransform', to: 'urlTransform'},
  {from: 'transformLinkUri', id: '#add-urltransform', to: 'urlTransform'}
]

/**
 * Component to render markdown.
 *
 * This is a synchronous component.
 * When using async plugins,
 * see {@linkcode MarkdownAsync} or {@linkcode MarkdownHooks}.
 *
 * @param {Readonly<Options>} options
 *   Props.
 * @returns {ReactElement}
 *   React element.
 */
export function Markdown(options) {
  const processor = createProcessor(options)
  const file = createFile(options)
  return post(processor.runSync(processor.parse(file), file), options)
}

/**
 * Component to render markdown with support for async plugins
 * through async/await.
 *
 * Components returning promises are supported on the server.
 * For async support on the client,
 * see {@linkcode MarkdownHooks}.
 *
 * @param {Readonly<Options>} options
 *   Props.
 * @returns {Promise<ReactElement>}
 *   Promise to a React element.
 */
export async function MarkdownAsync(options) {
  const processor = createProcessor(options)
  const file = createFile(options)
  const tree = await processor.run(processor.parse(file), file)
  return post(tree, options)
}

/**
 * Component to render markdown with support for async plugins through hooks.
 *
 * This uses `useEffect` and `useState` hooks.
 * Hooks run on the client and do not immediately render something.
 * For async support on the server,
 * see {@linkcode MarkdownAsync}.
 *
 * @param {Readonly<HooksOptions>} options
 *   Props.
 * @returns {ReactNode}
 *   React node.
 */
export function MarkdownHooks(options) {
  const processor = useMemo(
    function () {
      return createProcessor(options)
    },
    [options.rehypePlugins, options.remarkPlugins, options.remarkRehypeOptions]
  )
  const [error, setError] = useState(
    /** @type {Error | undefined} */ (undefined)
  )
  const [tree, setTree] = useState(/** @type {Root | undefined} */ (undefined))

  useEffect(
    function () {
      let cancelled = false
      const file = createFile(options)

      processor.run(processor.parse(file), file, function (error, tree) {
        if (!cancelled) {
          setError(error)
          setTree(tree)
        }
      })

      /**
       * Cancel.
       *
       * @returns {undefined}
       *   Nothing.
       */
      return function () {
        cancelled = true
      }
    },
    [options.children, processor]
  )

  if (error) {
    throw error
  }

  return tree ? post(tree, options) : options.fallback
}

/**
 * Set up the `unified` processor.
 *
 * @param {Readonly<Options>} options
 *   Props.
 * @returns {Processor<MdastRoot, MdastRoot, Root, undefined, undefined>}
 *   Result.
 */
function createProcessor(options) {
  const rehypePlugins = options.rehypePlugins || emptyPlugins
  const remarkPlugins = options.remarkPlugins || emptyPlugins
  const remarkRehypeOptions = options.remarkRehypeOptions
    ? {...options.remarkRehypeOptions, ...emptyRemarkRehypeOptions}
    : emptyRemarkRehypeOptions

  const processor = unified()
    .use(remarkParse)
    .use(remarkPlugins)
    .use(remarkRehype, remarkRehypeOptions)
    .use(rehypePlugins)

  return processor
}

/**
 * Set up the virtual file.
 *
 * @param {Readonly<Options>} options
 *   Props.
 * @returns {VFile}
 *   Result.
 */
function createFile(options) {
  const children = options.children || ''
  const file = new VFile()

  if (typeof children === 'string') {
    file.value = children
  } else {
    unreachable(
      'Unexpected value `' +
        children +
        '` for `children` prop, expected `string`'
    )
  }

  return file
}

/**
 * Process the result from unified some more.
 *
 * @param {Nodes} tree
 *   Tree to walk.
 * @param {Readonly<Options>} options
 *   Props.
 * @returns {ReactElement}
 *   React element.
 */
function post(tree, options) {
  const allowedElements = options.allowedElements
  const allowElement = options.allowElement
  const components = options.components
  const disallowedElements = options.disallowedElements
  const isForm = Boolean(options.schema || options.data)
  const skipHtml = options.skipHtml
  const unwrapDisallowed = options.unwrapDisallowed
  const urlTransform = options.urlTransform || defaultUrlTransform

  for (const deprecation of deprecations) {
    if (
      Object.hasOwn(options, deprecation.from) &&
      // `renderers` was an object for markdown nodes in old versions;
      // it is now a list for JSON Forms.
      !(
        deprecation.from === 'renderers' &&
        (!options.renderers || Array.isArray(options.renderers))
      )
    ) {
      unreachable(
        'Unexpected `' +
          deprecation.from +
          '` prop, ' +
          (deprecation.to
            ? 'use `' + deprecation.to + '` instead'
            : 'remove it') +
          ' (see <' +
          changelog +
          '#' +
          deprecation.id +
          '> for more info)'
      )
    }
  }

  if (allowedElements && disallowedElements) {
    unreachable(
      'Unexpected combined `allowedElements` and `disallowedElements`, expected one or the other'
    )
  }

  visit(tree, transform)

  if (isForm) {
    visit(tree, 'element', paragraphToDiv)
  }

  const result = toJsxRuntime(tree, {
    Fragment,
    components: isForm
      ? /** @type {Components} */ ({
          ...components,
          [fieldTagName]: MarkdownField
        })
      : components,
    ignoreInvalidStyle: true,
    jsx,
    jsxs,
    passKeys: true,
    passNode: true
  })

  return isForm
    ? jsx(MarkdownForm, {
        cells: options.cells,
        children: result,
        data: options.data,
        onChange: options.onChange,
        renderers: options.renderers,
        schema: options.schema,
        uischema: options.uischema
      })
    : result

  /**
   * Transform the tree.
   *
   * @type {BuildVisitor<Root>}
   */
  function transform(node, index, parent) {
    if (
      isForm &&
      (node.type === 'comment' || node.type === 'raw') &&
      parent &&
      typeof index === 'number'
    ) {
      const nodes = createFields(
        node.type === 'raw' ? node.value : '<!--' + node.value + '-->',
        skipHtml
      )

      if (nodes) {
        parent.children.splice(index, 1, ...nodes)
        // Move past the fields: they are explicitly turned on, so they are not
        // subject to `allowedElements` and such.
        return index + nodes.length
      }
    }

    if (node.type === 'raw' && parent && typeof index === 'number') {
      if (skipHtml) {
        parent.children.splice(index, 1)
      } else {
        parent.children[index] = {type: 'text', value: node.value}
      }

      return index
    }

    if (node.type === 'element') {
      /** @type {string} */
      let key

      for (key in urlAttributes) {
        if (
          Object.hasOwn(urlAttributes, key) &&
          Object.hasOwn(node.properties, key)
        ) {
          const value = node.properties[key]
          const test = urlAttributes[key]
          if (test === null || test.includes(node.tagName)) {
            node.properties[key] = urlTransform(String(value || ''), key, node)
          }
        }
      }
    }

    if (node.type === 'element') {
      let remove = allowedElements
        ? !allowedElements.includes(node.tagName)
        : disallowedElements
          ? disallowedElements.includes(node.tagName)
          : false

      if (!remove && allowElement && typeof index === 'number') {
        remove = !allowElement(node, index, parent)
      }

      if (remove && parent && typeof index === 'number') {
        if (unwrapDisallowed && node.children) {
          parent.children.splice(index, 1, ...node.children)
        } else {
          parent.children.splice(index, 1)
        }

        return index
      }
    }
  }
}

/**
 * Turn the field markers in a piece of HTML into field elements.
 *
 * One piece can contain several markers and other things,
 * because markdown sees everything up to the end of the line as HTML if a line
 * starts with a comment.
 *
 * @param {string} html
 *   Raw source, including the comment delimiters.
 * @param {boolean | null | undefined} skipHtml
 *   Whether to drop everything other than fields.
 * @returns {Array<Element | Text> | undefined}
 *   Fields, and the things between them as text;
 *   `undefined` if there are no fields.
 */
function createFields(html, skipHtml) {
  /** @type {Array<Element | Text>} */
  const nodes = []
  let found = false
  let start = 0

  for (const match of html.matchAll(/<!--([\s\S]*?)-->/g)) {
    const scope = parseScope(match[1])

    if (scope) {
      addText(match.index)
      nodes.push({
        type: 'element',
        tagName: fieldTagName,
        properties: {scope},
        children: []
      })
      found = true
      start = match.index + match[0].length
    }
  }

  addText(html.length)

  return found ? nodes : undefined

  /**
   * Add what’s between the last field and `end`.
   *
   * @param {number} end
   *   Where the text ends.
   * @returns {undefined}
   *   Nothing.
   */
  function addText(end) {
    if (!skipHtml && end > start) {
      nodes.push({type: 'text', value: html.slice(start, end)})
    }
  }
}

/**
 * Get the scope from the contents of a comment.
 *
 * @param {string} value
 *   Contents of a comment (example: `' {"scope": "#/properties/name"} '`).
 * @returns {string | undefined}
 *   Scope, or `undefined` if this is a regular comment.
 */
function parseScope(value) {
  /** @type {unknown} */
  let marker

  try {
    marker = JSON.parse(value)
  } catch {
    // Regular comment.
    return
  }

  if (
    marker &&
    typeof marker === 'object' &&
    'scope' in marker &&
    typeof marker.scope === 'string' &&
    marker.scope.startsWith('#/')
  ) {
    return marker.scope
  }
}

/**
 * Turn a paragraph that contains fields into a `div`.
 *
 * Fields render as `div`s, which are not allowed in a `p`:
 * browsers would close the paragraph early, which breaks hydration.
 *
 * @param {Element} node
 *   Element to check; changed if needed.
 * @returns {undefined}
 *   Nothing.
 */
function paragraphToDiv(node) {
  if (node.tagName === 'p') {
    visit(node, {tagName: fieldTagName}, function () {
      node.tagName = 'div'
      return EXIT
    })
  }
}

/**
 * Make a URL safe.
 *
 * This follows how GitHub works.
 * It allows the protocols `http`, `https`, `irc`, `ircs`, `mailto`, and `xmpp`,
 * and URLs relative to the current protocol (such as `/something`).
 *
 * @satisfies {UrlTransform}
 * @param {string} value
 *   Unsafe URL.
 * @returns {string}
 *   Safe URL.
 */
export function defaultUrlTransform(value) {
  // Same as:
  // <https://github.com/micromark/micromark/blob/929275e/packages/micromark-util-sanitize-uri/dev/index.js#L34>
  // But without the `encode` part.
  const colon = value.indexOf(':')
  const questionMark = value.indexOf('?')
  const numberSign = value.indexOf('#')
  const slash = value.indexOf('/')

  if (
    // If there is no protocol, it’s relative.
    colon === -1 ||
    // If the first colon is after a `?`, `#`, or `/`, it’s not a protocol.
    (slash !== -1 && colon > slash) ||
    (questionMark !== -1 && colon > questionMark) ||
    (numberSign !== -1 && colon > numberSign) ||
    // It is a protocol, it should be allowed.
    safeProtocol.test(value.slice(0, colon))
  ) {
    return value
  }

  return ''
}
