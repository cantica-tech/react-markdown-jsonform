/**
 * @typedef Marker
 *   Form field in markdown.
 * @property {string} scope
 *   JSON pointer to the property in the schema
 *   (example: `'#/properties/name'`).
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
 * @param {string} scope
 *   JSON pointer to the property in the schema.
 * @returns {string}
 *   Comment (example: `'<!-- {"scope": "#/properties/name"} -->'`).
 */
export function formatMarker(scope) {
  // Escape `>`, because `-->` in a property name would end the comment.
  return (
    '<!-- {"scope": ' +
    JSON.stringify(scope).replaceAll('>', String.raw`\u003e`) +
    '} -->'
  )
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
