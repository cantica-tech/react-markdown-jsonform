/**
 * @import {JsonSchema} from '@jsonforms/core'
 */

/**
 * @typedef {boolean | number | string} OptionPrimitive
 *   Value that an option can have, or that a list option can hold.
 */

/**
 * @typedef {OptionPrimitive | Array<OptionPrimitive>} OptionValue
 *   Value of an option of a field.
 */

/**
 * @typedef {Record<string, OptionValue>} FieldOptions
 *   Options of one field, as in the `options` of a control in a UI schema
 *   (example: `{multi: true}`).
 */

/**
 * @typedef Marker
 *   Form field in markdown.
 * @property {string} scope
 *   JSON pointer to the property in the schema
 *   (example: `'#/properties/name'`);
 *   a marker written with a `path` gets the matching scope.
 * @property {JsonSchema} [schema]
 *   Definition of the property, if the document defines it;
 *   only the supported keywords are kept.
 * @property {boolean} [required]
 *   Whether an answer is required;
 *   only set, to `true`, together with `schema`.
 * @property {FieldOptions} [options]
 *   Options for this one field.
 */

/**
 * @typedef {'boolean' | 'integer' | 'number' | 'string'} FieldType
 *   Type of property that a document can define.
 */

const commentExpression = /<!--([\s\S]*?)-->/g

/** @type {ReadonlySet<string>} */
const fieldTypes = new Set(['boolean', 'integer', 'number', 'string'])

/** @type {ReadonlySet<string>} */
const stringFormats = new Set(['date', 'date-time', 'email', 'time', 'uri'])

/**
 * Split a piece of HTML into field markers and the things between them.
 *
 * One piece can contain several markers and other things,
 * because markdown sees everything up to the end of the line as HTML if a line
 * starts with a comment.
 *
 * @param {string} html
 *   Raw source, including the comment delimiters.
 * @returns {Array<Marker | string> | undefined}
 *   Markers, and the source between them;
 *   `undefined` if there are no markers.
 */
export function splitMarkers(html) {
  /** @type {Array<Marker | string>} */
  const parts = []
  let found = false
  let start = 0

  for (const match of html.matchAll(commentExpression)) {
    const marker = parseMarker(match[1])

    if (marker) {
      if (match.index > start) {
        parts.push(html.slice(start, match.index))
      }

      parts.push(marker)
      found = true
      start = match.index + match[0].length
    }
  }

  if (html.length > start) {
    parts.push(html.slice(start))
  }

  return found ? parts : undefined
}

/**
 * Create the comment that stands for a field in markdown.
 *
 * Written with a `path` when the scope only goes through properties,
 * which is the case for every field that the editor offers;
 * with the `scope` itself otherwise.
 *
 * @param {Readonly<Marker>} marker
 *   Field.
 * @returns {string}
 *   Comment (example: `'<!-- {"path": "#/name"} -->'`).
 */
export function formatMarker(marker) {
  const names = scopeToNames(marker.scope)
  /** @type {Record<string, unknown>} */
  const value = names ? {path: '#/' + names.join('/')} : {scope: marker.scope}

  if (marker.schema) {
    value.schema = marker.schema

    if (marker.required) {
      value.required = true
    }
  }

  if (marker.options) {
    value.options = marker.options
  }

  return '<!-- ' + formatJson(value) + ' -->'
}

/**
 * Check a field that comes from somewhere other than markdown,
 * such as from pasted HTML.
 *
 * @param {unknown} value
 *   Anything (example: `{scope: '#/properties/name'}`).
 * @returns {Marker | undefined}
 *   Field, with only what is supported;
 *   `undefined` if `value` is not a field.
 */
export function sanitizeMarker(value) {
  if (!isRecord(value)) {
    return
  }

  /** @type {string | undefined} */
  let scope

  if (typeof value.path === 'string' && value.path.startsWith('#/')) {
    scope = pathToScope(value.path)
  } else if (typeof value.scope === 'string' && value.scope.startsWith('#/')) {
    scope = value.scope
  }

  if (!scope) {
    return
  }

  /** @type {Marker} */
  const marker = {scope}
  const schema = sanitizeSchema(value.schema)
  const options = sanitizeOptions(value.options)

  // Definitions are only possible for properties of properties.
  if (schema && scopeToNames(scope)) {
    marker.schema = schema

    if (value.required === true) {
      marker.required = true
    }
  }

  if (options) {
    marker.options = options
  }

  return marker
}

/**
 * Get the property names in a scope, if it only goes through properties.
 *
 * @param {string} scope
 *   Scope (example: `'#/properties/personalData/properties/age'`).
 * @returns {Array<string> | undefined}
 *   Property names, escaped as in a JSON pointer
 *   (example: `['personalData', 'age']`),
 *   or `undefined` if the scope has other parts, such as `items`.
 */
export function scopeToNames(scope) {
  // Scopes always start with `#/`: markers and the editor make sure of that.
  const parts = scope.slice(2).split('/')

  if (parts.length % 2 !== 0) {
    return
  }

  /** @type {Array<string>} */
  const names = []

  for (let index = 0; index < parts.length; index += 2) {
    if (parts[index] !== 'properties') {
      return
    }

    names.push(parts[index + 1])
  }

  return names
}

/**
 * Turn a path into the scope of JSON Forms.
 *
 * @param {string} path
 *   Property names after `#`, each after a `/`, escaped as in a JSON pointer
 *   (example: `'#/personalData/age'`).
 * @returns {string}
 *   Scope (example: `'#/properties/personalData/properties/age'`).
 */
function pathToScope(path) {
  let scope = '#'

  for (const name of path.slice(2).split('/')) {
    scope += '/properties/' + name
  }

  return scope
}

/**
 * Get the field from the contents of a comment.
 *
 * The comment holds a `path` (example: `'#/personalData/age'`),
 * or a `scope` as in JSON Forms
 * (example: `'#/properties/personalData/properties/age'`);
 * `path` wins when there are both.
 *
 * @param {string} value
 *   Contents of a comment (example: `' {"path": "#/name"} '`).
 * @returns {Marker | undefined}
 *   Field, or `undefined` if this is a regular comment.
 */
function parseMarker(value) {
  /** @type {unknown} */
  let marker

  try {
    marker = JSON.parse(value)
  } catch {
    // Regular comment.
    return
  }

  return sanitizeMarker(marker)
}

/**
 * Keep the parts of a definition that documents can use.
 *
 * Others are dropped: they could make validation slow (`pattern`),
 * or point elsewhere (`$ref`).
 *
 * @param {unknown} value
 *   Definition from a document.
 * @returns {JsonSchema | undefined}
 *   Definition with the supported keywords,
 *   or `undefined` if it does not have a supported `type`.
 */
function sanitizeSchema(value) {
  if (
    !isRecord(value) ||
    typeof value.type !== 'string' ||
    !fieldTypes.has(value.type)
  ) {
    return
  }

  const type = /** @type {FieldType} */ (value.type)
  /** @type {JsonSchema} */
  const schema = {type}

  if (typeof value.title === 'string') {
    schema.title = value.title
  }

  if (typeof value.description === 'string') {
    schema.description = value.description
  }

  if (
    type === 'string' &&
    typeof value.format === 'string' &&
    stringFormats.has(value.format)
  ) {
    schema.format = value.format
  }

  if (
    type !== 'boolean' &&
    isList(value.enum) &&
    value.enum.length > 0 &&
    value.enum.every(function (item) {
      return isOfType(type, item)
    })
  ) {
    // `enum` is typed as `any[]`.
    Object.assign(schema, {enum: [...value.enum]})
  }

  if (isOfType(type, value.default)) {
    // `default` is typed as `any`.
    Object.assign(schema, {default: value.default})
  }

  if (type === 'integer' || type === 'number') {
    if (isOfType('number', value.minimum)) {
      schema.minimum = /** @type {number} */ (value.minimum)
    }

    if (isOfType('number', value.maximum)) {
      schema.maximum = /** @type {number} */ (value.maximum)
    }
  } else if (type === 'string') {
    if (isLength(value.minLength)) {
      schema.minLength = value.minLength
    }

    if (isLength(value.maxLength)) {
      schema.maxLength = value.maxLength
    }
  }

  return schema
}

/**
 * Keep the options whose values are simple:
 * booleans, numbers, strings, or lists of those.
 *
 * @param {unknown} value
 *   Options from a document.
 * @returns {FieldOptions | undefined}
 *   Options, or `undefined` if there are none.
 */
function sanitizeOptions(value) {
  if (!isRecord(value)) {
    return
  }

  const entries = Object.entries(value).filter(function ([key, value]) {
    return (
      key !== '__proto__' &&
      (isPrimitive(value) ||
        (isList(value) &&
          value.every(function (item) {
            return isPrimitive(item)
          })))
    )
  })

  return entries.length > 0
    ? /** @type {FieldOptions} */ (Object.fromEntries(entries))
    : undefined
}

/**
 * Serialize JSON with spaces after colons and commas,
 * and with `>` escaped, as `-->` would end the comment.
 *
 * @param {unknown} value
 *   Value to serialize.
 * @returns {string}
 *   Serialized value.
 */
function formatJson(value) {
  if (isList(value)) {
    return (
      '[' +
      value
        .map(function (item) {
          return formatJson(item)
        })
        .join(', ') +
      ']'
    )
  }

  if (isRecord(value)) {
    return (
      '{' +
      Object.entries(value)
        .map(function ([key, value]) {
          return formatJson(key) + ': ' + formatJson(value)
        })
        .join(', ') +
      '}'
    )
  }

  return JSON.stringify(value).replaceAll('>', String.raw`\u003e`)
}

/**
 * Check whether a value fits a type.
 *
 * @param {FieldType} type
 *   Type to check against.
 * @param {unknown} value
 *   Value to check.
 * @returns {boolean}
 *   Whether `value` is of `type`.
 */
function isOfType(type, value) {
  if (type === 'integer') {
    return Number.isSafeInteger(value)
  }

  if (type === 'number') {
    // JSON can hold numbers too big to be finite, such as `1e400`.
    return Number.isFinite(value)
  }

  return typeof value === type
}

/**
 * Check whether a value is a length: a whole number that is not negative.
 *
 * @param {unknown} value
 *   Value to check.
 * @returns {value is number}
 *   Whether `value` is a length.
 */
function isLength(value) {
  return Number.isSafeInteger(value) && /** @type {number} */ (value) >= 0
}

/**
 * Check whether a value can be an option or be in a list option.
 *
 * @param {unknown} value
 *   Value to check.
 * @returns {value is OptionPrimitive}
 *   Whether `value` is a boolean, a finite number, or a string.
 */
function isPrimitive(value) {
  return (
    typeof value === 'boolean' ||
    typeof value === 'string' ||
    Number.isFinite(value)
  )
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

/**
 * Check whether a value is an object that is not a list.
 *
 * @param {unknown} value
 *   Value to check.
 * @returns {value is Record<string, unknown>}
 *   Whether `value` is a plain object.
 */
function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
