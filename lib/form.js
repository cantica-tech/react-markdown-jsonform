'use client'

/**
 * @import {ControlElement, JsonFormsCellRendererRegistryEntry, JsonFormsCore, JsonFormsRendererRegistryEntry, JsonSchema, UISchemaElement} from '@jsonforms/core'
 * @import {ReactElement, ReactNode} from 'react'
 * @import {OnChange} from './index.js'
 * @import {FieldOptions} from './marker.js'
 * @import {Definition} from './schema.js'
 */

/**
 * @typedef FieldProps
 *   Props for {@linkcode MarkdownField}.
 * @property {string} scope
 *   JSON pointer to the property in the schema
 *   (example: `'#/properties/name'`).
 * @property {FieldOptions | null | undefined} [options]
 *   Options for this field, over those of its control in the UI schema.
 */

/**
 * @typedef FormProps
 *   Props for {@linkcode MarkdownForm}.
 * @property {Array<JsonFormsCellRendererRegistryEntry> | null | undefined} cells
 *   Cells, used by renderers for the bare inputs; vanilla cells when missing.
 * @property {ReactNode} children
 *   Rendered markdown, with fields somewhere in it.
 * @property {ReadonlyArray<Definition>} definitions
 *   Definitions of properties from the markdown,
 *   added to the schema where it does not have them.
 * @property {unknown} data
 *   Form data.
 * @property {OnChange | null | undefined} onChange
 *   Called when the data or the validation errors change.
 * @property {Array<JsonFormsRendererRegistryEntry> | null | undefined} renderers
 *   Renderers for the fields; vanilla renderers when missing.
 * @property {JsonSchema | null | undefined} schema
 *   JSON schema; generated from `data` when missing,
 *   and empty when there is no `data` either.
 * @property {UISchemaElement | null | undefined} uischema
 *   UI schema, whose controls configure the fields.
 */

import {Generate} from '@jsonforms/core'
import {
  JsonFormsDispatch,
  JsonFormsStateProvider,
  useJsonForms
} from '@jsonforms/react'
import {vanillaCells, vanillaRenderers} from '@jsonforms/vanilla-renderers'
import {useMemo} from 'react'
import {jsx} from 'react/jsx-runtime'
import {addDefinitions, createEmptySchema} from './schema.js'

// JSON Forms needs some UI schema in its state; what is rendered, and where,
// is decided by the markdown instead.
/** @type {Readonly<UISchemaElement>} */
const emptyUischema = {type: 'VerticalLayout'}

// Show descriptions always, not only while a field has focus:
// hiding one moves what is below it, so a click there can miss.
// A control in the UI schema can still set `showUnfocusedDescription`.
const config = {showUnfocusedDescription: true}

/**
 * Share one JSON Forms state between all fields in a markdown document.
 *
 * @param {Readonly<FormProps>} props
 *   Form state and rendered markdown.
 * @returns {ReactElement}
 *   React element.
 */
export function MarkdownForm(props) {
  const {cells, children, data, onChange, renderers, schema, uischema} = props
  // Definitions are new objects for each render of the markdown:
  // compare them by value, as a new schema resets the form.
  const definitionsKey = JSON.stringify(props.definitions)
  const schemaToUse = useMemo(
    function () {
      const base =
        schema ||
        (data === null || data === undefined
          ? createEmptySchema()
          : Generate.jsonSchema(/** @type {object} */ (data)))
      return addDefinitions(
        base,
        /** @type {Array<Definition>} */ (JSON.parse(definitionsKey))
      )
    },
    // With a schema, data does not matter.
    [definitionsKey, schema, schema ? undefined : data]
  )

  return jsx(JsonFormsStateProvider, {
    children,
    initState: {
      cells: cells || vanillaCells,
      config,
      core: {
        data: data === null ? undefined : data,
        schema: schemaToUse,
        uischema: uischema || emptyUischema
      },
      renderers: renderers || vanillaRenderers
    },
    onChange
  })
}

/**
 * Render one form field.
 *
 * Uses the control for `scope` in the UI schema if there is one,
 * so that its label, options, and rule apply,
 * and a default control otherwise;
 * options of the field itself win over those of the control.
 *
 * @param {Readonly<FieldProps>} props
 *   Which field to render.
 * @returns {ReactElement}
 *   React element.
 */
export function MarkdownField(props) {
  const {scope} = props
  // Options are new objects for each render: compare them by value.
  const optionsKey = props.options ? JSON.stringify(props.options) : undefined
  // Always defined, as fields are always in a `MarkdownForm`.
  const {schema, uischema} = /** @type {JsonFormsCore} */ (useJsonForms().core)
  // Memoized because JSON Forms compares controls by identity.
  const control = useMemo(
    function () {
      /** @type {ControlElement} */
      const control = findControl(uischema, scope) || {type: 'Control', scope}

      if (!optionsKey) {
        return control
      }

      /** @type {FieldOptions} */
      const options = JSON.parse(optionsKey)
      return {...control, options: {...control.options, ...options}}
    },
    [optionsKey, scope, uischema]
  )

  return jsx(
    JsonFormsDispatch,
    {schema, uischema: control},
    // JSON Forms creates the field’s ID only once: remount for another scope.
    scope
  )
}

/**
 * Find the first control for `scope`, at any depth.
 *
 * @param {UISchemaElement} element
 *   UI schema element to search.
 * @param {string} scope
 *   JSON pointer to the property in the schema.
 * @returns {ControlElement | undefined}
 *   Control, if found.
 */
function findControl(element, scope) {
  if (
    element.type === 'Control' &&
    'scope' in element &&
    element.scope === scope
  ) {
    return /** @type {ControlElement} */ (element)
  }

  if ('elements' in element && Array.isArray(element.elements)) {
    const elements = /** @type {Array<UISchemaElement>} */ (element.elements)

    for (const child of elements) {
      const result = findControl(child, scope)
      if (result) {
        return result
      }
    }
  }
}
