'use client'

/**
 * @import {JsonFormsCellRendererRegistryEntry, JsonFormsCore, JsonFormsRendererRegistryEntry, JsonSchema, UISchemaElement} from '@jsonforms/core'
 * @import {BlockEditFeatureConfig} from '@milkdown/crepe/feature/block-edit'
 * @import {Ctx} from '@milkdown/kit/ctx'
 * @import {Node} from '@milkdown/kit/prose/model'
 * @import {Html, Nodes} from 'mdast'
 * @import {ChangeEvent, ReactElement} from 'react'
 * @import {OnChange} from './index.js'
 */

/**
 * @callback OnMarkdownChange
 *   Handle a change in the markdown.
 * @param {string} markdown
 *   Current markdown.
 * @returns {undefined | void}
 *   Nothing.
 */

/**
 * @typedef EditorOptions
 *   Configuration for {@linkcode MarkdownEditor}.
 * @property {Array<JsonFormsCellRendererRegistryEntry> | null | undefined} [cells]
 *   JSON Forms cells, used by `renderers` for the bare inputs
 *   (default: `vanillaCells` from `@jsonforms/vanilla-renderers`).
 * @property {unknown} [data]
 *   Form data to show in the fields (optional);
 *   pass the same reference between renders unless you want to reset the form.
 * @property {string | null | undefined} [defaultMarkdown]
 *   Markdown to start with (default: `''`);
 *   later changes are ignored: pass a different `key` to load another document.
 * @property {OnChange | null | undefined} [onChange]
 *   Called initially and when the form data or its validation errors change
 *   (optional).
 * @property {OnMarkdownChange | null | undefined} [onMarkdownChange]
 *   Called when the markdown changes (optional).
 * @property {Array<JsonFormsRendererRegistryEntry> | null | undefined} [renderers]
 *   JSON Forms renderers for the fields
 *   (default: `vanillaRenderers` from `@jsonforms/vanilla-renderers`).
 * @property {JsonSchema | null | undefined} [schema]
 *   JSON schema, whose properties can be inserted as fields
 *   (default: generated from `data`).
 * @property {UISchemaElement | null | undefined} [uischema]
 *   JSON Forms UI schema, whose controls configure the fields (optional).
 */

/**
 * @typedef Field
 *   Property that can be inserted as a field.
 * @property {string} label
 *   Name for humans.
 * @property {string} scope
 *   JSON pointer to the property in the schema.
 */

/**
 * @typedef FieldSelectProps
 *   Props for {@linkcode FieldSelect}.
 * @property {boolean} [disabled=false]
 *   Whether nothing can be chosen (default: `false`).
 * @property {ReadonlyArray<Field>} fields
 *   Fields to choose from.
 * @property {string} label
 *   Accessible name.
 * @property {(scope: string) => undefined} onScope
 *   Called with the scope of the field that is chosen.
 * @property {string} placeholder
 *   Text to show when `scope` is not one of `fields`.
 * @property {string} scope
 *   Scope of the current field.
 */

/**
 * @typedef InnerEditorProps
 *   Props for {@linkcode InnerEditor}.
 * @property {string} defaultMarkdown
 *   Markdown to start with.
 * @property {OnMarkdownChange | null | undefined} onMarkdownChange
 *   Called when the markdown changes.
 */

import {Resolve, encode} from '@jsonforms/core'
import {useJsonForms} from '@jsonforms/react'
import {CrepeBuilder} from '@milkdown/crepe/builder'
import {blockEdit} from '@milkdown/crepe/feature/block-edit'
import {cursor} from '@milkdown/crepe/feature/cursor'
import {linkTooltip} from '@milkdown/crepe/feature/link-tooltip'
import {listItem} from '@milkdown/crepe/feature/list-item'
import {table} from '@milkdown/crepe/feature/table'
import {toolbar} from '@milkdown/crepe/feature/toolbar'
import {editorViewCtx} from '@milkdown/kit/core'
import {htmlSchema} from '@milkdown/kit/preset/commonmark'
import {NodeSelection} from '@milkdown/kit/prose/state'
import {$nodeSchema, $remark, $view} from '@milkdown/kit/utils'
import {Milkdown, MilkdownProvider, useEditor} from '@milkdown/react'
import {
  ProsemirrorAdapterProvider,
  useNodeViewContext,
  useNodeViewFactory
} from '@prosemirror-adapter/react'
import {createElement, useEffect, useMemo, useRef} from 'react'
import {visit} from 'unist-util-visit'
import {MarkdownField, MarkdownForm} from './form.js'
import {formatMarker, splitMarkers} from './marker.js'

// Shown in the `/` menu.
const fieldIcon =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M3 7h18v10H3V7Zm2 2v6h14V9H5Zm1 1h1.5v4H6v-4Z"/></svg>'

/**
 * Give each marker its own node.
 *
 * Markdown sees several markers on a line as one piece of HTML.
 * What’s between them stays HTML, so that it is saved exactly as it was.
 */
const remarkSplitMarkers = $remark('jsonFormSplitMarkers', function () {
  return function () {
    return function (tree) {
      visit(
        /** @type {Nodes} */ (tree),
        'html',
        function (node, index, parent) {
          const parts = splitMarkers(node.value)

          if (parent && index !== undefined && parts && parts.length > 1) {
            /** @type {Array<Html>} */
            const nodes = parts.map(function (part) {
              return {
                type: 'html',
                value:
                  typeof part === 'string' ? part : formatMarker(part.scope)
              }
            })
            parent.children.splice(index, 1, ...nodes)
            return index + nodes.length
          }
        }
      )
    }
  }
})

/**
 * Field in the document; stored in markdown as a comment.
 */
const fieldSchema = $nodeSchema('json_form_field', function () {
  return {
    atom: true,
    attrs: {scope: {validate: 'string'}},
    group: 'inline',
    inline: true,
    // For copying and pasting.
    parseDOM: [
      {
        getAttrs(element) {
          return {scope: element.dataset.jsonFormField}
        },
        tag: 'span[data-json-form-field]'
      }
    ],
    toDOM(node) {
      return ['span', {'data-json-form-field': getScope(node)}]
    },
    parseMarkdown: {
      match(node) {
        return getMarkerScope(node) !== undefined
      },
      runner(state, node, type) {
        state.addNode(type, {scope: getMarkerScope(node)})
      }
    },
    toMarkdown: {
      match(node) {
        return node.type.name === 'json_form_field'
      },
      runner(state, node) {
        state.addNode('html', undefined, formatMarker(getScope(node)))
      }
    }
  }
})

/**
 * Regular HTML, which by default would also match the fields.
 */
const otherHtmlSchema = htmlSchema.extendSchema(function (previous) {
  return function (ctx) {
    const base = previous(ctx)
    return {
      ...base,
      parseMarkdown: {
        ...base.parseMarkdown,
        match(node) {
          return (
            base.parseMarkdown.match(node) && getMarkerScope(node) === undefined
          )
        }
      }
    }
  }
})

/**
 * WYSIWYG editor for markdown with form fields.
 *
 * Needs the optional peer dependencies `@milkdown/crepe`, `@milkdown/kit`,
 * `@milkdown/react`, and `@prosemirror-adapter/react`.
 *
 * @param {Readonly<EditorOptions>} options
 *   Props.
 * @returns {ReactElement}
 *   React element.
 */
export function MarkdownEditor(options) {
  const editor = createElement(InnerEditor, {
    defaultMarkdown: options.defaultMarkdown || '',
    onMarkdownChange: options.onMarkdownChange
  })
  const adapter = createElement(ProsemirrorAdapterProvider, undefined, editor)

  return createElement(MarkdownForm, {
    cells: options.cells,
    children: createElement(MilkdownProvider, undefined, adapter),
    data: options.data,
    onChange: options.onChange,
    renderers: options.renderers,
    schema: options.schema,
    uischema: options.uischema
  })
}

/**
 * Editor, inside the contexts it needs.
 *
 * @param {Readonly<InnerEditorProps>} props
 *   What to edit.
 * @returns {ReactElement}
 *   React element.
 */
function InnerEditor(props) {
  const {defaultMarkdown, onMarkdownChange} = props
  const fields = useFields()
  const nodeView = useNodeViewFactory()
  // The editor is created once: give it access to the latest values.
  const latest = useRef({fields, onMarkdownChange})

  useEffect(
    function () {
      latest.current = {fields, onMarkdownChange}
    },
    [fields, onMarkdownChange]
  )

  const {get, loading} = useEditor(function (root) {
    const crepe = new CrepeBuilder({
      defaultValue: defaultMarkdown,
      // Do not reformat what is not edited.
      preserveSource: true,
      root
    })

    crepe
      .addFeature(blockEdit, {
        buildMenu(builder) {
          addFieldsToMenu(builder, latest.current.fields)
        }
      })
      .addFeature(cursor)
      .addFeature(linkTooltip)
      .addFeature(listItem)
      .addFeature(table)
      .addFeature(toolbar)

    crepe.editor
      .use(remarkSplitMarkers)
      .use(fieldSchema)
      .use(otherHtmlSchema)
      .use(
        $view(fieldSchema.node, function () {
          return nodeView({as: 'span', component: FieldBlock, stopEvent})
        })
      )

    crepe.on(function (listener) {
      listener.markdownUpdated(function (_, markdown) {
        latest.current.onMarkdownChange?.(markdown)
      })
    })

    return crepe
  }, [])

  const insert = createElement(FieldSelect, {
    disabled: loading,
    fields,
    label: 'Insert field',
    onScope(scope) {
      get()?.action(function (ctx) {
        insertField(ctx, scope)
      })
    },
    placeholder: 'Insert field…',
    // Always show the placeholder: this is a menu, not a value.
    scope: ''
  })

  return createElement(
    'div',
    {className: 'markdown-editor'},
    createElement('div', {className: 'markdown-editor-bar'}, insert),
    createElement(Milkdown)
  )
}

/**
 * Field in the editor: the field itself, and controls to change or remove it.
 *
 * @returns {ReactElement}
 *   React element.
 */
function FieldBlock() {
  const {getPos, node, selected, setAttrs, view} = useNodeViewContext()
  const fields = useFields()
  const scope = getScope(node)
  const select = createElement(FieldSelect, {
    fields,
    label: 'Field',
    onScope(scope) {
      setAttrs({scope})
    },
    // Such as when the property was removed from the schema.
    placeholder: 'Unknown field',
    scope
  })
  const remove = createElement(
    'button',
    {
      'aria-label': 'Remove field',
      onClick() {
        const position = getPos()

        if (position !== undefined) {
          view.dispatch(
            view.state.tr.delete(position, position + node.nodeSize)
          )
          view.focus()
        }
      },
      type: 'button'
    },
    '×'
  )

  return createElement(
    'span',
    {
      className: 'markdown-editor-field',
      contentEditable: false,
      'data-selected': selected || undefined
    },
    createElement(
      'span',
      {className: 'markdown-editor-field-bar'},
      select,
      remove
    ),
    createElement(MarkdownField, {scope})
  )
}

/**
 * Menu to choose a field from.
 *
 * @param {Readonly<FieldSelectProps>} props
 *   What to choose from, and what to do with it.
 * @returns {ReactElement}
 *   React element.
 */
function FieldSelect(props) {
  const {disabled, fields, label, onScope, placeholder, scope} = props
  const known = fields.some(function (field) {
    return field.scope === scope
  })
  const options = fields.map(function (field) {
    const {label, scope} = field
    return createElement('option', {key: scope, value: scope}, label)
  })

  if (!known) {
    options.unshift(
      createElement(
        'option',
        {disabled: true, key: scope, value: scope},
        placeholder
      )
    )
  }

  return createElement(
    'select',
    {
      'aria-label': label,
      disabled,
      onChange,
      value: scope
    },
    options
  )

  /**
   * Handle a choice.
   *
   * @param {ChangeEvent<HTMLSelectElement>} event
   *   Event on the menu.
   * @returns {undefined}
   *   Nothing.
   */
  function onChange(event) {
    onScope(event.currentTarget.value)
  }
}

/**
 * Get the fields in the current schema.
 *
 * @returns {Array<Field>}
 *   Everything that can be inserted.
 */
function useFields() {
  // Always defined, as the editor is always in a `MarkdownForm`.
  const {schema} = /** @type {JsonFormsCore} */ (useJsonForms().core)

  return useMemo(
    function () {
      return collectFields(schema, {label: '', scope: '#'}, [schema])
    },
    [schema]
  )
}

/**
 * Find the properties that can be a field: everything other than objects with
 * properties, whose properties are used instead.
 *
 * @param {JsonSchema} root
 *   Whole schema, for references.
 * @param {Readonly<Field>} parent
 *   Where `ancestors` ends, with an empty label for the whole schema.
 * @param {ReadonlyArray<JsonSchema>} ancestors
 *   Schema to search, after the schemas that it is in;
 *   used to not follow circular references forever.
 * @returns {Array<Field>}
 *   Everything that can be inserted.
 */
function collectFields(root, parent, ancestors) {
  const properties = /** @type {Record<string, JsonSchema>} */ (
    ancestors.at(-1)?.properties || {}
  )

  return Object.entries(properties).flatMap(function ([key, value]) {
    const property =
      (value.$ref && Resolve.schema(root, value.$ref, root)) || value
    const name = value.title || property.title || key
    const field = {
      label: parent.label ? parent.label + ' › ' + name : name,
      scope: parent.scope + '/properties/' + encode(key)
    }

    if (!property.properties) {
      return [field]
    }

    return ancestors.includes(property)
      ? []
      : collectFields(root, field, [...ancestors, property])
  })
}

/**
 * Add the fields to the menu that opens when typing `/`.
 *
 * @param {Parameters<NonNullable<BlockEditFeatureConfig['buildMenu']>>[0]} builder
 *   Builder of the groups and items that are shown.
 * @param {ReadonlyArray<Field>} fields
 *   Properties to offer.
 * @returns {undefined}
 *   Nothing.
 */
function addFieldsToMenu(builder, fields) {
  if (fields.length === 0) {
    return
  }

  const group = builder.addGroup('fields', 'Form fields')

  for (const field of fields) {
    group.addItem(field.scope, {
      icon: fieldIcon,
      label: field.label,
      onRun(ctx) {
        const view = ctx.get(editorViewCtx)
        const {$from} = view.state.selection
        // Drop the `/` and what was typed after it.
        view.dispatch(view.state.tr.delete($from.start(), $from.end()))
        insertField(ctx, field.scope)
      }
    })
  }
}

/**
 * Insert a field at the cursor.
 *
 * @param {Ctx} ctx
 *   Access to the state of the editor.
 * @param {string} scope
 *   JSON pointer to the property in the schema.
 * @returns {undefined}
 *   Nothing.
 */
function insertField(ctx, scope) {
  const view = ctx.get(editorViewCtx)
  const field = fieldSchema.type(ctx).create({scope})
  const {selection, tr} = view.state

  view.dispatch(
    // The first click in a table cell selects its whole paragraph:
    // add the field to it, instead of replacing the text.
    (selection instanceof NodeSelection && selection.node.isTextblock
      ? tr.insert(selection.to - 1, field)
      : tr.replaceSelectionWith(field)
    ).scrollIntoView()
  )
  view.focus()
}

/**
 * Let the controls in a field handle their own events,
 * so that typing in them does not change the document.
 *
 * @param {Event} event
 *   Event in a field.
 * @returns {boolean}
 *   Whether the editor should ignore it.
 */
function stopEvent(event) {
  const control =
    event.target instanceof Element &&
    event.target.closest('a, button, input, label, select, textarea, [role]')
  // Something around the editor can match too.
  return Boolean(control && control.closest('.markdown-editor-field'))
}

/**
 * Get the scope of a field in the document.
 *
 * @param {Node} node
 *   Field.
 * @returns {string}
 *   JSON pointer to the property in the schema.
 */
function getScope(node) {
  const attributes = /** @type {{scope: string}} */ (node.attrs)
  return attributes.scope
}

/**
 * Get the scope of a field in markdown.
 *
 * @param {{type: string, value?: unknown}} node
 *   Markdown node.
 * @returns {string | undefined}
 *   Scope, or `undefined` if the node is not exactly one field.
 */
function getMarkerScope(node) {
  if (node.type === 'html' && typeof node.value === 'string') {
    const parts = splitMarkers(node.value)

    if (parts?.length === 1 && typeof parts[0] === 'object') {
      return parts[0].scope
    }
  }
}
