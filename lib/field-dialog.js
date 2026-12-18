'use client'

/**
 * @import {JsonFormsCore, JsonFormsSubStates, JsonSchema, UISchemaElement} from '@jsonforms/core'
 * @import {ComponentType, FormEvent, ReactElement, ReactNode, SyntheticEvent} from 'react'
 * @import {FieldOptions, Marker} from './marker.js'
 * @import {Definition} from './schema.js'
 */

/**
 * @typedef {'choice' | 'date' | 'email' | 'longText' | 'number' | 'text' | 'wholeNumber' | 'yesNo'} FieldKind
 *   Kind of field that people choose in the dialog.
 */

/**
 * @typedef FieldValues
 *   What is filled in in the dialog.
 * @property {string | undefined} [choices]
 *   Choices, one per line; for `choice`.
 * @property {string | undefined} [description]
 *   Help text.
 * @property {FieldKind | undefined} [kind]
 *   Kind of field.
 * @property {string | undefined} [label]
 *   Label for people.
 * @property {number | undefined} [maximum]
 *   Highest value; for numbers.
 * @property {number | undefined} [maxLength]
 *   Most characters; for text.
 * @property {number | undefined} [minimum]
 *   Lowest value; for numbers.
 * @property {string | undefined} [name]
 *   Name of the property in the data.
 * @property {boolean | undefined} [required]
 *   Whether an answer is required.
 */

/**
 * @typedef FieldDialogProps
 *   Props for {@linkcode FieldDialog}.
 * @property {boolean} editing
 *   Whether an existing field is edited, instead of a new one created.
 * @property {FieldValues} initial
 *   Values to start with.
 * @property {(name: string) => boolean} isNameTaken
 *   Check whether a name is used by another property.
 * @property {() => undefined} onCancel
 *   Called when the dialog is closed without saving.
 * @property {(values: FieldValues) => undefined} onSubmit
 *   Called with valid values when saving.
 */

import {decode, encode} from '@jsonforms/core'
import {
  JsonFormsDispatch,
  JsonFormsStateProvider,
  useJsonForms
} from '@jsonforms/react'
import {
  createElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import {sanitizeMarker} from './marker.js'

/** @type {ReadonlyArray<{const: FieldKind, title: string}>} */
const kinds = [
  {const: 'text', title: 'Text'},
  {const: 'longText', title: 'Long text'},
  {const: 'number', title: 'Number'},
  {const: 'wholeNumber', title: 'Whole number'},
  {const: 'yesNo', title: 'Yes / no'},
  {const: 'date', title: 'Date'},
  {const: 'email', title: 'Email'},
  {const: 'choice', title: 'Choice'}
]

/** @type {JsonSchema} */
const dialogSchema = {
  type: 'object',
  properties: {
    label: {type: 'string', title: 'Label'},
    name: {
      type: 'string',
      title: 'Name',
      description:
        'Name of the answer in the data; made from the label if empty'
    },
    kind: {type: 'string', title: 'Type', oneOf: [...kinds]},
    choices: {type: 'string', title: 'Choices', description: 'One per line'},
    required: {type: 'boolean', title: 'Required'},
    description: {type: 'string', title: 'Help text'},
    minimum: {type: 'number', title: 'Lowest value'},
    maximum: {type: 'number', title: 'Highest value'},
    maxLength: {type: 'integer', title: 'Most characters'}
  }
}

/**
 * @typedef StateProviderProps
 *   Props of the JSON Forms state provider, which are typed as `any`.
 * @property {ReactNode} [children]
 *   Content.
 * @property {JsonFormsSubStates} initState
 *   Initial state.
 * @property {(change: {data: unknown}) => undefined} onChange
 *   Called a moment after the data changes.
 */

const StateProvider = /** @type {ComponentType<StateProviderProps>} */ (
  /** @type {unknown} */ (JsonFormsStateProvider)
)

// The types of JSON Forms want its `RuleEffect` enum instead of strings.
const dialogUischema = /** @type {UISchemaElement} */ (
  /** @type {unknown} */ ({
    type: 'VerticalLayout',
    elements: [
      {type: 'Control', scope: '#/properties/label'},
      {type: 'Control', scope: '#/properties/name'},
      {type: 'Control', scope: '#/properties/kind'},
      {
        type: 'Control',
        options: {multi: true},
        rule: showFor(['choice']),
        scope: '#/properties/choices'
      },
      {type: 'Control', scope: '#/properties/required'},
      {type: 'Control', scope: '#/properties/description'},
      {
        type: 'Control',
        rule: showFor(['number', 'wholeNumber']),
        scope: '#/properties/minimum'
      },
      {
        type: 'Control',
        rule: showFor(['number', 'wholeNumber']),
        scope: '#/properties/maximum'
      },
      {
        type: 'Control',
        rule: showFor(['email', 'longText', 'text']),
        scope: '#/properties/maxLength'
      }
    ]
  })
)

/**
 * Dialog to create a field that the document defines, or to edit one.
 *
 * Built with JSON Forms and the renderers of the editor,
 * so that it looks like the fields in the document.
 *
 * The values are not passed back into JSON Forms:
 * it reports changes a moment later,
 * so passing them back could undo what was typed since.
 *
 * @param {Readonly<FieldDialogProps>} props
 *   What to start with, and what to do with the result.
 * @returns {ReactElement}
 *   React element.
 */
export function FieldDialog(props) {
  const {editing, initial, isNameTaken, onCancel, onSubmit} = props
  // Always defined, as the dialog is always in a `MarkdownForm`,
  // which always sets renderers and cells.
  const context = useJsonForms()
  const cells = /** @type {NonNullable<typeof context.cells>} */ (context.cells)
  const renderers = /** @type {NonNullable<typeof context.renderers>} */ (
    context.renderers
  )
  const dialog = useRef(/** @type {HTMLDialogElement | null} */ (null))
  // Current values, read when saving.
  const current = useRef(initial)
  const [problems, setProblems] = useState(
    /** @type {Array<string> | undefined} */ (undefined)
  )
  const titleId = 'markdown-editor-dialog-title'

  useEffect(function () {
    dialog.current?.showModal()
  }, [])

  const form = createElement(
    StateProvider,
    {
      initState: {
        cells,
        // Hiding descriptions on blur moves what is below, which can make a
        // click miss.
        config: {showUnfocusedDescription: true},
        core: {
          data: initial,
          schema: dialogSchema,
          uischema: dialogUischema,
          validationMode: 'NoValidation'
        },
        renderers
      },
      onChange: change
    },
    createElement(JsonFormsDispatch),
    createElement(DataReader, {target: current})
  )
  const problemList =
    problems && problems.length > 0
      ? createElement(
          'ul',
          {className: 'markdown-editor-dialog-problems', role: 'alert'},
          problems.map(function (problem) {
            return createElement('li', {key: problem}, problem)
          })
        )
      : undefined
  const cancel = createElement(
    'button',
    {onClick: onCancel, type: 'button'},
    'Cancel'
  )
  const save = createElement(
    'button',
    {type: 'submit'},
    editing ? 'Save' : 'Insert'
  )
  const buttons = createElement(
    'div',
    {className: 'markdown-editor-dialog-buttons'},
    cancel,
    save
  )
  const title = createElement(
    'h2',
    {id: titleId},
    editing ? 'Edit field' : 'New field'
  )

  return createElement(
    'dialog',
    {
      'aria-labelledby': titleId,
      className: 'markdown-editor-dialog',
      onCancel(/** @type {SyntheticEvent} */ event) {
        // Closed with `Escape`: let React remove the dialog.
        event.preventDefault()
        onCancel()
      },
      ref: dialog
    },
    createElement(
      'form',
      {noValidate: true, onSubmit: submit},
      title,
      form,
      problemList,
      buttons
    )
  )

  /**
   * Update the problems that are shown, once saving was tried.
   *
   * @param {{data: unknown}} change
   *   Values, a moment ago.
   * @returns {undefined}
   *   Nothing.
   */
  function change(change) {
    if (problems) {
      const values = /** @type {FieldValues} */ (change.data)
      setProblems(getProblems(values, isNameTaken))
    }
  }

  /**
   * Save, if the values are valid.
   *
   * @param {FormEvent<HTMLFormElement>} event
   *   Event from the form.
   * @returns {undefined}
   *   Nothing.
   */
  function submit(event) {
    event.preventDefault()
    const values = current.current
    const found = getProblems(values, isNameTaken)
    setProblems(found)

    if (found.length === 0) {
      onSubmit(values)
    }
  }
}

/**
 * Keep the current values of the JSON Forms state that this is in.
 *
 * @param {{target: {current: FieldValues}}} props
 *   Where to keep them.
 * @returns {undefined}
 *   Nothing.
 */
function DataReader(props) {
  const {target} = props
  // Always defined in a `JsonFormsStateProvider`.
  const {core} = useJsonForms()
  const data = /** @type {FieldValues} */ (
    /** @type {{data: unknown}} */ (core).data
  )

  useLayoutEffect(function () {
    target.current = data
  })
}

/**
 * Get what the dialog shows for a field.
 *
 * @param {Definition} definition
 *   Field that defines its property.
 * @param {FieldOptions | null | undefined} options
 *   Options of the field that is edited.
 * @returns {FieldValues}
 *   Values for the dialog.
 */
export function markerToValues(definition, options) {
  const {schema} = definition
  // Scopes of definitions only go through properties.
  const name = decode(
    /** @type {string} */ (definition.scope.split('/').at(-1))
  )
  /** @type {FieldValues} */
  const values = {
    kind: getKind(schema, options),
    label: schema.title || name,
    name,
    required: definition.required || false
  }

  if (schema.description) {
    values.description = schema.description
  }

  // `enum` is typed as `any[]`.
  const choices = /** @type {{enum?: unknown}} */ (schema).enum

  if (schema.type === 'string' && isList(choices)) {
    values.choices = choices.join('\n')
  }

  if (schema.minimum !== undefined) {
    values.minimum = schema.minimum
  }

  if (schema.maximum !== undefined) {
    values.maximum = schema.maximum
  }

  if (schema.maxLength !== undefined) {
    values.maxLength = schema.maxLength
  }

  return values
}

/**
 * Get the field for what is filled in in the dialog.
 *
 * Keywords that the dialog does not show,
 * such as a `default`, are kept when the kind of field stays the same.
 *
 * @param {FieldValues} values
 *   Valid values from the dialog.
 * @param {Marker | undefined} [previous]
 *   Field that is edited, if any.
 * @returns {Marker}
 *   Field that defines its property, with the options of the edited field.
 */
export function valuesToMarker(values, previous) {
  // Checked before saving.
  const kind = /** @type {FieldKind} */ (values.kind)
  const previousSchema = previous?.schema
  /** @type {JsonSchema} */
  const schema =
    previousSchema && getKind(previousSchema, undefined) === baseKind(kind)
      ? {...previousSchema}
      : createSchema(kind)

  schema.title = /** @type {string} */ (values.label).trim()
  setOrDelete(schema, 'description', values.description?.trim() || undefined)

  if (kind === 'choice') {
    // `enum` is typed as `any[]`.
    Object.assign(schema, {enum: getChoices(values.choices)})
  }

  const numeric = kind === 'number' || kind === 'wholeNumber'
  const textual = ['email', 'longText', 'text'].includes(kind)
  setOrDelete(schema, 'minimum', numeric ? values.minimum : undefined)
  setOrDelete(schema, 'maximum', numeric ? values.maximum : undefined)
  setOrDelete(schema, 'maxLength', textual ? values.maxLength : undefined)

  /** @type {Marker} */
  const marker = {
    scope: '#/properties/' + encode(getName(values)),
    schema
  }

  if (values.required) {
    marker.required = true
  }

  /** @type {FieldOptions} */
  const options = {...previous?.options}

  if (kind === 'longText') {
    options.multi = true
  } else {
    delete options.multi
  }

  if (Object.keys(options).length > 0) {
    marker.options = options
  }

  // Same order of keywords as when reading markdown,
  // so that saving without changes changes nothing.
  return /** @type {Marker} */ (sanitizeMarker(marker))
}

/**
 * Turn a label into a name for the data,
 * such as `'Date of birth'` into `'dateOfBirth'`.
 *
 * @param {string} label
 *   Label for people.
 * @returns {string}
 *   Name; empty if the label has no letters or digits.
 */
export function toName(label) {
  const words = label
    .normalize('NFKD')
    .replaceAll(/\p{Mark}/gu, '')
    .split(/[^\da-z]+/i)
    .filter(Boolean)

  return words
    .map(function (word, index) {
      const lower = word.toLowerCase()
      return index === 0
        ? lower
        : lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join('')
}

/**
 * Get the problems that the schema of the dialog does not check.
 *
 * @param {FieldValues} values
 *   Values in the dialog.
 * @param {(name: string) => boolean} isNameTaken
 *   Check whether a name is used by another property.
 * @returns {Array<string>}
 *   Problems, for people.
 */
function getProblems(values, isNameTaken) {
  /** @type {Array<string>} */
  const problems = []
  const name = getName(values)

  if (!values.label?.trim()) {
    problems.push('Add a label.')
  }

  if (!name) {
    problems.push('Add a name with letters or digits.')
  } else if (name.includes('/')) {
    problems.push('A name cannot contain “/”.')
  } else if (isNameTaken(name)) {
    problems.push('Another field already uses the name “' + name + '”.')
  }

  if (!values.kind) {
    problems.push('Choose a type.')
  } else if (
    values.kind === 'choice' &&
    getChoices(values.choices).length === 0
  ) {
    problems.push('Add at least one choice.')
  }

  if (values.maxLength !== undefined && values.maxLength < 1) {
    problems.push('Allow at least 1 character.')
  }

  return problems
}

/**
 * Get the name of the property: the one filled in, or one from the label.
 *
 * @param {FieldValues} values
 *   Values in the dialog.
 * @returns {string}
 *   Name; empty if there is none.
 */
function getName(values) {
  return values.name?.trim() || toName(values.label || '')
}

/**
 * Get the choices, one per line, without empty lines and duplicates.
 *
 * @param {string | undefined} value
 *   Choices as typed.
 * @returns {Array<string>}
 *   Trimmed choices.
 */
function getChoices(value) {
  const choices = (value || '').split('\n').map(function (line) {
    return line.trim()
  })
  return [...new Set(choices.filter(Boolean))]
}

/**
 * Get the kind of field for a definition.
 *
 * @param {JsonSchema} schema
 *   Definition.
 * @param {FieldOptions | null | undefined} options
 *   Options of the field; `undefined` to ignore text areas.
 * @returns {FieldKind}
 *   Kind of field.
 */
function getKind(schema, options) {
  if (schema.type === 'boolean') {
    return 'yesNo'
  }

  if (schema.type === 'integer') {
    return 'wholeNumber'
  }

  if (schema.type === 'number') {
    return 'number'
  }

  if (Array.isArray(schema.enum)) {
    return 'choice'
  }

  if (schema.format === 'date' || schema.format === 'email') {
    return schema.format
  }

  return options?.multi === true ? 'longText' : 'text'
}

/**
 * Get the kind of field without the difference between text and long text,
 * which is an option of a field and not part of its definition.
 *
 * @param {FieldKind} kind
 *   Kind of field.
 * @returns {FieldKind}
 *   Same kind, with `text` for `longText`.
 */
function baseKind(kind) {
  return kind === 'longText' ? 'text' : kind
}

/**
 * Create the definition for a kind of field.
 *
 * @param {FieldKind} kind
 *   Kind of field.
 * @returns {JsonSchema}
 *   Definition, without title and such.
 */
function createSchema(kind) {
  switch (kind) {
    case 'choice': {
      return {type: 'string'}
    }

    case 'date':
    case 'email': {
      return {type: 'string', format: kind}
    }

    case 'number': {
      return {type: 'number'}
    }

    case 'wholeNumber': {
      return {type: 'integer'}
    }

    case 'yesNo': {
      return {type: 'boolean'}
    }

    default: {
      return {type: 'string'}
    }
  }
}

/**
 * Set a keyword, or remove it when there is no value.
 *
 * @param {JsonSchema} schema
 *   Definition; changed.
 * @param {'description' | 'maxLength' | 'maximum' | 'minimum'} key
 *   Keyword.
 * @param {number | string | undefined} value
 *   Value, if any.
 * @returns {undefined}
 *   Nothing.
 */
function setOrDelete(schema, key, value) {
  if (value === undefined) {
    delete schema[key]
  } else {
    Object.assign(schema, {[key]: value})
  }
}

/**
 * Show a control only for some kinds of fields.
 *
 * @param {Array<FieldKind>} values
 *   Kinds of fields.
 * @returns {{condition: {schema: JsonSchema, scope: string}, effect: 'SHOW'}}
 *   Rule.
 */
function showFor(values) {
  return {
    condition: {schema: {enum: values}, scope: '#/properties/kind'},
    effect: 'SHOW'
  }
}

/**
 * Check whether a value is a list.
 *
 * @param {unknown} value
 *   Value to check.
 * @returns {value is Array<unknown>}
 *   Whether `value` is an array.
 */
function isList(value) {
  return Array.isArray(value)
}
