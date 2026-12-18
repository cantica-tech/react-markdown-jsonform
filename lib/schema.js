/**
 * @import {JsonSchema} from '@jsonforms/core'
 * @import {Marker} from './marker.js'
 */

/**
 * @typedef {Marker & {schema: JsonSchema}} Definition
 *   Field that defines its property.
 */

import {decode} from '@jsonforms/core'
import remarkParse from 'remark-parse'
import {unified} from 'unified'
import {visit} from 'unist-util-visit'
import {scopeToNames, splitMarkers} from './marker.js'

/**
 * Get the JSON schema for the fields that a markdown document defines.
 *
 * Fields can define their property, such as
 * `<!-- {"path": "#/age", "schema": {"type": "integer"}, "required": true} -->`;
 * this collects those definitions into one schema,
 * for example to check answers on a server.
 *
 * @param {string} markdown
 *   Markdown document.
 * @param {JsonSchema | null | undefined} [schema]
 *   Schema to add the definitions to (optional);
 *   its own properties win over definitions in the document;
 *   it is not changed.
 * @returns {JsonSchema}
 *   Schema with the definitions in the document;
 *   `schema` itself if the document defines nothing.
 */
export function getSchema(markdown, schema) {
  return addDefinitions(schema || createEmptySchema(), getDefinitions(markdown))
}

/**
 * Get the definitions in a markdown document.
 *
 * @param {string} markdown
 *   Markdown document.
 * @returns {Array<Definition>}
 *   Definitions, at most one per scope.
 */
export function getDefinitions(markdown) {
  const tree = unified().use(remarkParse).parse(markdown)
  /** @type {Array<string>} */
  const values = []

  visit(tree, 'html', function (node) {
    values.push(node.value)
  })

  return collectDefinitions(values)
}

/**
 * Collect the definitions in pieces of HTML.
 *
 * The first definition of a property wins.
 *
 * @param {ReadonlyArray<string>} values
 *   Pieces of HTML, including the comment delimiters.
 * @returns {Array<Definition>}
 *   Definitions, at most one per scope.
 */
export function collectDefinitions(values) {
  /** @type {Array<Definition>} */
  const definitions = []
  /** @type {Set<string>} */
  const scopes = new Set()

  for (const value of values) {
    const parts = splitMarkers(value)

    if (parts) {
      for (const part of parts) {
        if (
          typeof part === 'object' &&
          part.schema &&
          !scopes.has(part.scope)
        ) {
          definitions.push(/** @type {Definition} */ (part))
          scopes.add(part.scope)
        }
      }
    }
  }

  return definitions
}

/**
 * Create a schema for an object without properties yet.
 *
 * @returns {JsonSchema}
 *   New schema.
 */
export function createEmptySchema() {
  return {type: 'object', properties: {}}
}

/**
 * Add definitions to a schema.
 *
 * Properties that the schema already has win:
 * their definitions are ignored.
 * Objects on the way to a property are created if needed;
 * a definition is ignored if something on the way is not an object,
 * or is a reference.
 *
 * @param {JsonSchema} schema
 *   Schema; not changed.
 * @param {ReadonlyArray<Definition>} definitions
 *   Definitions to add.
 * @returns {JsonSchema}
 *   New schema with the definitions,
 *   or `schema` itself if there are no definitions.
 */
export function addDefinitions(schema, definitions) {
  let result = schema

  for (const definition of definitions) {
    // Definitions only exist for scopes that only go through properties.
    const names = /** @type {Array<string>} */ (scopeToNames(definition.scope))
    result =
      addDefinition(
        result,
        names.map(function (name) {
          return decode(name)
        }),
        definition
      ) || result
  }

  return result
}

/**
 * Add one definition, copying what changes.
 *
 * @param {JsonSchema} schema
 *   Schema of an object; not changed.
 * @param {ReadonlyArray<string>} names
 *   Property names from `schema` to the defined property.
 * @param {Definition} definition
 *   Definition to add.
 * @returns {JsonSchema | undefined}
 *   New schema, or `undefined` if the definition cannot be added.
 */
function addDefinition(schema, names, definition) {
  if (schema.$ref !== undefined || (schema.type ?? 'object') !== 'object') {
    return
  }

  const [name, ...rest] = names
  const properties = schema.properties || {}
  const existing = Object.hasOwn(properties, name)
    ? properties[name]
    : undefined
  /** @type {JsonSchema | undefined} */
  let child

  if (rest.length > 0) {
    child = addDefinition(existing || createEmptySchema(), rest, definition)
  } else if (!existing) {
    child = definition.schema
  }

  if (!child) {
    return
  }

  // The union of schema versions cannot be spread into without a cast.
  const result = /** @type {JsonSchema} */ (
    /** @type {unknown} */ ({
      ...schema,
      properties: {...properties, [name]: child}
    })
  )
  const required = schema.required || []

  if (rest.length === 0 && definition.required && !required.includes(name)) {
    result.required = [...required, name]
  }

  return result
}
