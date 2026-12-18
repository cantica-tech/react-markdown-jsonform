'use client'

/**
 * @import {JsonFormsCellRendererRegistryEntry, JsonFormsCore, JsonFormsRendererRegistryEntry, JsonSchema, UISchemaElement} from '@jsonforms/core'
 * @import {BlockEditFeatureConfig} from '@milkdown/crepe/feature/block-edit'
 * @import {Ctx} from '@milkdown/kit/ctx'
 * @import {Node, NodeType} from '@milkdown/kit/prose/model'
 * @import {Html, Nodes} from 'mdast'
 * @import {ChangeEvent, ReactElement} from 'react'
 * @import {OnChange} from './index.js'
 * @import {FieldOptions, Marker} from './marker.js'
 * @import {FieldValues} from './field-dialog.js'
 * @import {Definition} from './schema.js'
 */

/**
 * @typedef DialogState
 *   Open field dialog.
 * @property {FieldValues} initial
 *   Values to start with.
 * @property {number | undefined} [position]
 *   Position of the field that is edited; none for a new field.
 * @property {string | undefined} [scope]
 *   Scope of the field that is edited; none for a new field.
 */

/**
 * @typedef {(state: DialogState | undefined) => undefined | void} SetDialog
 *   Open the field dialog, or close it with `undefined`.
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
 * @typedef FieldAttributes
 *   Attributes of a field in the document.
 * @property {string} scope
 *   JSON pointer to the property in the schema.
 * @property {JsonSchema | null} schema
 *   Definition of the property, if this field defines it.
 * @property {boolean} required
 *   Whether an answer is required; only used with `schema`.
 * @property {FieldOptions | null} options
 *   Options for this field.
 */

/**
 * @typedef FieldPosition
 *   Field in the document, and where it is.
 * @property {Node} node
 *   Field.
 * @property {number} position
 *   Where it is.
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
 * @property {DialogState | undefined} dialog
 *   Open field dialog, if any.
 * @property {(definitions: Array<Definition>) => undefined} onDefinitions
 *   Called with the definitions in the document when it changes.
 * @property {OnMarkdownChange | null | undefined} onMarkdownChange
 *   Called when the markdown changes.
 * @property {SetDialog} setDialog
 *   Open or close the field dialog.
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
import {NodeSelection, Plugin} from '@milkdown/kit/prose/state'
import {$nodeSchema, $prose, $remark, $view} from '@milkdown/kit/utils'
import {Milkdown, MilkdownProvider, useEditor} from '@milkdown/react'
import {
  ProsemirrorAdapterProvider,
  useNodeViewContext,
  useNodeViewFactory
} from '@prosemirror-adapter/react'
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import {visit} from 'unist-util-visit'
import {FieldDialog, markerToValues, valuesToMarker} from './field-dialog.js'
import {MarkdownField, MarkdownForm} from './form.js'
import {formatMarker, sanitizeMarker, splitMarkers} from './marker.js'
import {getDefinitions} from './schema.js'

// Value of “New field…” in the insert menu; scopes always start with `#`.
const newField = 'new'

/** @type {FieldValues} */
const newFieldValues = {kind: 'text', required: false}

/**
 * Lets fields open the dialog of the editor that they are in;
 * fields are always in an editor.
 */
const DialogContext = createContext(
  /** @type {SetDialog} */ (/** @type {unknown} */ (undefined))
)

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
                value: typeof part === 'string' ? part : formatMarker(part)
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
    attrs: {
      options: {default: null},
      required: {default: false},
      schema: {default: null},
      scope: {validate: 'string'}
    },
    group: 'inline',
    inline: true,
    // For copying and pasting.
    parseDOM: [
      {
        getAttrs(element) {
          const marker = parseDomMarker(element)
          return marker ? markerToAttributes(marker) : false
        },
        tag: 'span[data-json-form-field]'
      }
    ],
    toDOM(node) {
      return [
        'span',
        {
          'data-json-form-field': getScope(node),
          'data-json-form-marker': JSON.stringify(getMarker(node))
        }
      ]
    },
    parseMarkdown: {
      match(node) {
        return getMarkdownMarker(node) !== undefined
      },
      runner(state, node, type) {
        const marker = /** @type {Marker} */ (getMarkdownMarker(node))
        state.addNode(type, markerToAttributes(marker))
      }
    },
    toMarkdown: {
      match(node) {
        return node.type.name === 'json_form_field'
      },
      runner(state, node) {
        state.addNode('html', undefined, formatMarker(getMarker(node)))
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
            base.parseMarkdown.match(node) &&
            getMarkdownMarker(node) === undefined
          )
        }
      }
    }
  }
})

/**
 * Keep one definition per property in the document.
 *
 * Copying a field that defines its property copies the definition:
 * only one copy is kept.
 * Removing or changing a field that defines its property moves the definition
 * to another field for that property, if there is one.
 */
const fieldDefinitions = $prose(function (ctx) {
  return new Plugin({
    appendTransaction(transactions, oldState, newState) {
      if (
        transactions.every(function (transaction) {
          return !transaction.docChanged
        })
      ) {
        return
      }

      const type = fieldSchema.type(ctx)
      /** @type {Map<string, string>} */
      const before = new Map()

      for (const [scope, carriers] of findCarriers(oldState.doc, type)
        .carriers) {
        before.set(scope, getDefinitionKey(carriers[0].node))
      }

      const {carriers, first} = findCarriers(newState.doc, type)
      const tr = newState.tr

      for (const [scope, list] of carriers) {
        const keep =
          list.find(function (carrier) {
            return getDefinitionKey(carrier.node) === before.get(scope)
          }) || list[0]

        for (const carrier of list) {
          if (carrier !== keep) {
            tr.setNodeMarkup(carrier.position, undefined, {
              ...carrier.node.attrs,
              required: false,
              schema: null
            })
          }
        }
      }

      for (const [scope, key] of before) {
        const field = first.get(scope)

        if (field && !carriers.has(scope)) {
          tr.setNodeMarkup(field.position, undefined, {
            ...field.node.attrs,
            ...JSON.parse(key)
          })
        }
      }

      return tr.docChanged ? tr : undefined
    }
  })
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
  const defaultMarkdown = options.defaultMarkdown || ''
  const [dialog, setDialog] = useState(
    /** @type {DialogState | undefined} */ (undefined)
  )
  const [definitions, setDefinitions] = useState(function () {
    return getDefinitions(defaultMarkdown)
  })
  const editor = createElement(InnerEditor, {
    defaultMarkdown,
    dialog,
    onDefinitions(next) {
      setDefinitions(function (previous) {
        return JSON.stringify(previous) === JSON.stringify(next)
          ? previous
          : next
      })
    },
    onMarkdownChange: options.onMarkdownChange,
    setDialog
  })
  // Fields are rendered outside the editor component: they get the dialog
  // through this.
  const adapter = createElement(
    DialogContext.Provider,
    {value: setDialog},
    createElement(ProsemirrorAdapterProvider, undefined, editor)
  )

  return createElement(MarkdownForm, {
    cells: options.cells,
    children: createElement(MilkdownProvider, undefined, adapter),
    data: options.data,
    definitions,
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
  const {defaultMarkdown, dialog, onDefinitions, onMarkdownChange, setDialog} =
    props
  const fields = useFields()
  const nodeView = useNodeViewFactory()
  // Always defined, as the editor is always in a `MarkdownForm`.
  const {schema} = /** @type {JsonFormsCore} */ (useJsonForms().core)
  // The editor is created once: give it access to the latest values.
  const latest = useRef({fields, onDefinitions, onMarkdownChange})

  useEffect(
    function () {
      latest.current = {fields, onDefinitions, onMarkdownChange}
    },
    [fields, onDefinitions, onMarkdownChange]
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
          addFieldsToMenu(builder, latest.current.fields, function () {
            setDialog({initial: newFieldValues})
          })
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
      .use(fieldDefinitions)
      .use(otherHtmlSchema)
      .use(
        $view(fieldSchema.node, function () {
          return nodeView({as: 'span', component: FieldBlock, stopEvent})
        })
      )

    crepe.on(function (listener) {
      listener.markdownUpdated(function (ctx, markdown) {
        const {doc} = ctx.get(editorViewCtx).state
        latest.current.onDefinitions(
          findDefinitions(doc, fieldSchema.type(ctx))
        )
        latest.current.onMarkdownChange?.(markdown)
      })
    })

    return crepe
  }, [])

  const insert = createElement(FieldSelect, {
    disabled: loading,
    fields: [{label: 'New field…', scope: newField}, ...fields],
    label: 'Insert field',
    onScope(scope) {
      if (scope === newField) {
        setDialog({initial: newFieldValues})
      } else {
        get()?.action(function (ctx) {
          insertField(ctx, {scope})
        })
      }
    },
    placeholder: 'Insert field…',
    // Always show the placeholder: this is a menu, not a value.
    scope: ''
  })

  return createElement(
    'div',
    {className: 'markdown-editor'},
    createElement('div', {className: 'markdown-editor-bar'}, insert),
    createElement(Milkdown),
    dialog
      ? createElement(FieldDialog, {
          editing: dialog.scope !== undefined,
          initial: dialog.initial,
          isNameTaken(name) {
            const scope = '#/properties/' + encode(name)
            return (
              scope !== dialog.scope &&
              Object.hasOwn(schema.properties || {}, name)
            )
          },
          onCancel() {
            setDialog(undefined)
            get()?.action(function (ctx) {
              ctx.get(editorViewCtx).focus()
            })
          },
          onSubmit(values) {
            setDialog(undefined)
            get()?.action(function (ctx) {
              saveField(ctx, values, dialog)
            })
          }
        })
      : undefined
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
  const setDialog = useContext(DialogContext)
  const scope = getScope(node)
  // Only properties that the document defines can be edited here.
  const carrier = findCarriers(view.state.doc, node.type).carriers.get(
    scope
  )?.[0]
  const edit = carrier
    ? createElement(
        'button',
        {
          'aria-label': 'Edit field',
          onClick() {
            setDialog({
              initial: markerToValues(
                /** @type {Definition} */ (getMarker(carrier.node)),
                getAttributes(node).options
              ),
              position: getPos(),
              scope
            })
          },
          type: 'button'
        },
        '✎'
      )
    : undefined
  const select = createElement(FieldSelect, {
    fields,
    label: 'Field',
    onScope(scope) {
      // The definition is for the old property.
      setAttrs({required: false, schema: null, scope})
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
      edit,
      remove
    ),
    createElement(MarkdownField, {options: getAttributes(node).options, scope})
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
 * @param {() => undefined} openDialog
 *   Open the dialog to create a field.
 * @returns {undefined}
 *   Nothing.
 */
function addFieldsToMenu(builder, fields, openDialog) {
  const group = builder.addGroup('fields', 'Form fields')

  group.addItem(newField, {
    icon: fieldIcon,
    label: 'New field…',
    onRun(ctx) {
      removeTypedCommand(ctx)
      openDialog()
    }
  })

  for (const field of fields) {
    group.addItem(field.scope, {
      icon: fieldIcon,
      label: field.label,
      onRun(ctx) {
        removeTypedCommand(ctx)
        insertField(ctx, {scope: field.scope})
      }
    })
  }
}

/**
 * Remove the `/` and what was typed after it to choose from the menu.
 *
 * @param {Ctx} ctx
 *   Access to the state of the editor.
 * @returns {undefined}
 *   Nothing.
 */
function removeTypedCommand(ctx) {
  const view = ctx.get(editorViewCtx)
  const {$from} = view.state.selection
  view.dispatch(view.state.tr.delete($from.start(), $from.end()))
}

/**
 * Save what was filled in in the field dialog.
 *
 * A new field is inserted at the cursor.
 * An edited property gets the new definition,
 * the edited field gets its options,
 * and all fields for the property get the new name,
 * in one step that can be undone.
 *
 * @param {Ctx} ctx
 *   Access to the state of the editor.
 * @param {FieldValues} values
 *   Valid values from the dialog.
 * @param {DialogState} dialog
 *   What the dialog was opened for.
 * @returns {undefined}
 *   Nothing.
 */
function saveField(ctx, values, dialog) {
  const view = ctx.get(editorViewCtx)
  const {position, scope} = dialog

  if (scope === undefined || position === undefined) {
    insertField(ctx, markerToAttributes(valuesToMarker(values)))
    return
  }

  const type = fieldSchema.type(ctx)
  const {doc, tr} = view.state
  // The dialog only edits properties with a definition, and is modal:
  // the document has not changed.
  const carrier = /** @type {Array<FieldPosition>} */ (
    findCarriers(doc, type).carriers.get(scope)
  )[0]
  const edited = /** @type {Node} */ (doc.nodeAt(position))
  // The definition of the property, with the options of the edited field.
  const previous = getMarker(carrier.node)
  const options = getAttributes(edited).options
  delete previous.options

  if (options) {
    previous.options = options
  }

  const marker = valuesToMarker(values, previous)

  doc.descendants(function (node, nodePosition) {
    if (node.type === type && getScope(node) === scope) {
      /** @type {FieldAttributes} */
      const attributes = {...getAttributes(node), scope: marker.scope}

      if (nodePosition === carrier.position) {
        // Fields from the dialog always define their property.
        attributes.schema = /** @type {JsonSchema} */ (marker.schema)
        attributes.required = marker.required || false
      }

      if (nodePosition === position) {
        attributes.options = marker.options || null
      }

      tr.setNodeMarkup(nodePosition, undefined, attributes)
    }
  })

  view.dispatch(tr)
  view.focus()
}

/**
 * Insert a field at the cursor.
 *
 * @param {Ctx} ctx
 *   Access to the state of the editor.
 * @param {Partial<FieldAttributes> & {scope: string}} attributes
 *   Field; at least the JSON pointer to the property in the schema.
 * @returns {undefined}
 *   Nothing.
 */
function insertField(ctx, attributes) {
  const view = ctx.get(editorViewCtx)
  const field = fieldSchema.type(ctx).create(attributes)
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
 * Find the fields that define their property.
 *
 * @param {Node} doc
 *   Document.
 * @param {NodeType} type
 *   Type of fields.
 * @returns {{carriers: Map<string, Array<FieldPosition>>, first: Map<string, FieldPosition>}}
 *   Fields that define their property, by scope, in order;
 *   and the first field for each scope.
 */
function findCarriers(doc, type) {
  /** @type {Map<string, Array<FieldPosition>>} */
  const carriers = new Map()
  /** @type {Map<string, FieldPosition>} */
  const first = new Map()

  doc.descendants(function (node, position) {
    if (node.type === type) {
      const {schema, scope} = getAttributes(node)
      const field = {node, position}

      if (!first.has(scope)) {
        first.set(scope, field)
      }

      if (schema) {
        const list = carriers.get(scope)

        if (list) {
          list.push(field)
        } else {
          carriers.set(scope, [field])
        }
      }
    }
  })

  return {carriers, first}
}

/**
 * Get the definitions in the document.
 *
 * @param {Node} doc
 *   Document.
 * @param {NodeType} type
 *   Type of fields.
 * @returns {Array<Definition>}
 *   Definitions, the first one for each scope.
 */
function findDefinitions(doc, type) {
  return Array.from(findCarriers(doc, type).carriers.values(), function (list) {
    return /** @type {Definition} */ (getMarker(list[0].node))
  })
}

/**
 * Serialize the definition of a field, to compare it to others.
 *
 * @param {Node} node
 *   Field that defines its property.
 * @returns {string}
 *   Its `schema` and `required` attributes, as JSON.
 */
function getDefinitionKey(node) {
  const {required, schema} = getAttributes(node)
  return JSON.stringify({required, schema})
}

/**
 * Get the attributes of a field in the document.
 *
 * @param {Node} node
 *   Field.
 * @returns {FieldAttributes}
 *   Its scope, definition, and options.
 */
function getAttributes(node) {
  return /** @type {FieldAttributes} */ (node.attrs)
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
  return getAttributes(node).scope
}

/**
 * Get a field in the document as a marker.
 *
 * @param {Node} node
 *   Field.
 * @returns {Marker}
 *   Field as it is written in markdown.
 */
function getMarker(node) {
  const {options, required, schema, scope} = getAttributes(node)
  /** @type {Marker} */
  const marker = {scope}

  if (schema) {
    marker.schema = schema

    if (required) {
      marker.required = true
    }
  }

  if (options) {
    marker.options = options
  }

  return marker
}

/**
 * Get the attributes of a field in the document from a marker.
 *
 * @param {Marker} marker
 *   Field from markdown or from a copy.
 * @returns {FieldAttributes}
 *   Attributes for the node in the document.
 */
function markerToAttributes(marker) {
  return {
    options: marker.options || null,
    required: marker.required || false,
    schema: marker.schema || null,
    scope: marker.scope
  }
}

/**
 * Get the field in a copied element.
 *
 * Copied fields are not trusted: they could come from another page.
 *
 * @param {HTMLElement} element
 *   Element with a `data-json-form-field` attribute.
 * @returns {Marker | undefined}
 *   Field, if valid.
 */
function parseDomMarker(element) {
  /** @type {unknown} */
  let value = {scope: element.dataset.jsonFormField}

  try {
    value = JSON.parse(element.dataset.jsonFormMarker || '')
  } catch {
    // Only a scope, such as from an older version.
  }

  return sanitizeMarker(value)
}

/**
 * Get the field in a markdown node.
 *
 * @param {{type: string, value?: unknown}} node
 *   Node from `mdast`.
 * @returns {Marker | undefined}
 *   Field, or `undefined` if the node is not exactly one field.
 */
function getMarkdownMarker(node) {
  if (node.type === 'html' && typeof node.value === 'string') {
    const parts = splitMarkers(node.value)

    if (parts?.length === 1 && typeof parts[0] === 'object') {
      return parts[0]
    }
  }
}
