/**
 * @typedef Marker
 *   Form field in markdown.
 * @property {string} scope
 *   JSON pointer to the property in the schema
 *   (example: `'#/properties/name'`);
 *   a marker written with a `path` gets the matching scope.
 */

const commentExpression = /<!--([\s\S]*?)-->/g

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
    const scope = parseScope(match[1])

    if (scope) {
      if (match.index > start) {
        parts.push(html.slice(start, match.index))
      }

      parts.push({scope})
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
 * @param {string} scope
 *   JSON pointer to the property in the schema.
 * @returns {string}
 *   Comment (example: `'<!-- {"path": "#/name"} -->'`).
 */
export function formatMarker(scope) {
  const path = scopeToPath(scope)
  const key = path === undefined ? 'scope' : 'path'
  // Escape `>`, because `-->` in a property name would end the comment.
  return (
    '<!-- {"' +
    key +
    '": ' +
    JSON.stringify(path ?? scope).replaceAll('>', String.raw`\u003e`) +
    '} -->'
  )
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
 * Turn a scope of JSON Forms into a path, if it only goes through properties.
 *
 * @param {string} scope
 *   Scope (example: `'#/properties/personalData/properties/age'`).
 * @returns {string | undefined}
 *   Path (example: `'#/personalData/age'`),
 *   or `undefined` if the scope has other parts, such as `items`.
 */
function scopeToPath(scope) {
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

  return '#/' + names.join('/')
}

/**
 * Get the scope from the contents of a comment.
 *
 * The comment holds a `path` (example: `'#/personalData/age'`),
 * or a `scope` as in JSON Forms
 * (example: `'#/properties/personalData/properties/age'`);
 * `path` wins when there are both.
 *
 * @param {string} value
 *   Contents of a comment (example: `' {"path": "#/name"} '`).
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

  if (!marker || typeof marker !== 'object') {
    return
  }

  if (
    'path' in marker &&
    typeof marker.path === 'string' &&
    marker.path.startsWith('#/')
  ) {
    return pathToScope(marker.path)
  }

  if (
    'scope' in marker &&
    typeof marker.scope === 'string' &&
    marker.scope.startsWith('#/')
  ) {
    return marker.scope
  }
}
