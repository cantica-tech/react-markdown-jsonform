/* @jsxRuntime automatic @jsxImportSource react */

/**
 * @import {JsonSchema} from '@jsonforms/core'
 * @import {FormChange} from 'react-markdown-jsonform'
 * @import {EditorOptions} from 'react-markdown-jsonform/editor'
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import 'global-jsdom/register'
import {cleanup, fireEvent, render, waitFor} from '@testing-library/react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MarkdownEditor} from 'react-markdown-jsonform/editor'

// Things that the editor needs but that `jsdom` does not have.
Object.assign(globalThis, {
  ResizeObserver: class {
    disconnect() {}

    observe() {}
  }
})
Object.assign(Range.prototype, {
  getBoundingClientRect() {
    return document.createElement('div').getBoundingClientRect()
  },
  getClientRects() {
    return document.createElement('div').getClientRects()
  }
})

/** @type {JsonSchema} */
const schema = {
  type: 'object',
  definitions: {
    person: {
      type: 'object',
      properties: {
        'a/b': {type: 'string'},
        friend: {$ref: '#/definitions/person'}
      }
    }
  },
  properties: {
    age: {type: 'integer', title: 'Your age'},
    name: {type: 'string'},
    person: {$ref: '#/definitions/person'}
  }
}
const age = '<!-- {"path": "#/age"} -->'
const name = '<!-- {"path": "#/name"} -->'
const email = '<!-- {"path": "#/email"} -->'
const emailDefinition =
  '<!-- {"path": "#/email", "schema": {"type": "string", "title": "Email", "format": "email"}, "required": true, "options": {"multi": true, "tags": ["a", 1]}} -->'

test('react-markdown-jsonform/editor', async function (t) {
  t.afterEach(cleanup)

  await t.test('should expose the public api', async function () {
    assert.deepEqual(
      Object.keys(await import('react-markdown-jsonform/editor')),
      ['MarkdownEditor']
    )
  })

  await t.test('should support SSR', function () {
    assert.match(
      renderToStaticMarkup(<MarkdownEditor schema={schema} />),
      /Insert field/
    )
  })

  await t.test('should show fields between markdown', async function () {
    const {container} = await setup({
      data: {name: 'Alice'},
      defaultMarkdown: '# a\n\n' + name + '\n\n* b ' + age
    })
    assert.equal(container.querySelector('h1')?.textContent, 'a')
    assert.equal(findFields(container).length, 2)
    assert.equal(findField(container, 'input')?.value, 'Alice')
  })

  await t.test('should offer the fields in the schema', async function () {
    const {insert} = await setup({})
    assert.deepEqual(
      Array.from(insert.options, function (d) {
        return [d.value, d.textContent]
      }),
      [
        ['', 'Insert field…'],
        ['#/properties/age', 'Your age'],
        ['#/properties/name', 'name'],
        ['#/properties/person/properties/a~1b', 'person › a/b']
      ]
    )
  })

  await t.test('should insert a field', async function () {
    const {changes, container, insert} = await setup({defaultMarkdown: 'a'})
    fireEvent.change(insert, {target: {value: '#/properties/name'}})
    await waitFor(function () {
      assert.equal(findFields(container).length, 1)
      assert.equal(changes.at(-1)?.trim(), name + 'a')
    })
  })

  await t.test('should change and remove a field', async function () {
    const {changes, container} = await setup({
      defaultMarkdown: 'a ' + name + ' b\n\n- c\n- _d_'
    })
    const select = findField(container, 'select')
    assert.ok(select)
    fireEvent.change(select, {target: {value: '#/properties/age'}})
    await waitFor(function () {
      // What is not edited is not reformatted.
      assert.equal(changes.at(-1)?.trim(), 'a ' + age + ' b\n\n- c\n- _d_')
    })
    const remove = findField(container, 'button')
    assert.ok(remove)
    fireEvent.click(remove)
    await waitFor(function () {
      assert.equal(findFields(container).length, 0)
      assert.equal(changes.at(-1)?.includes('<!--'), false)
    })
  })

  await t.test('should support fields on one line', async function () {
    const {changes, container, insert} = await setup({
      defaultMarkdown: name + ' *x* ' + age + '\n\n<!-- y -->\n\nz'
    })
    assert.equal(findFields(container).length, 2)
    fireEvent.change(insert, {target: {value: '#/properties/age'}})
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        age + name + ' *x* ' + age + '\n\n<!-- y -->\n\nz'
      )
    })
  })

  await t.test('should keep scopes that are not edited', async function () {
    const scope = '<!-- {"scope": "#/properties/name"} -->'
    const {changes, container, insert} = await setup({
      defaultMarkdown: 'a\n\nb ' + scope
    })
    assert.equal(findField(container, 'select')?.value, '#/properties/name')
    fireEvent.change(insert, {target: {value: '#/properties/age'}})
    await waitFor(function () {
      assert.equal(changes.at(-1)?.trim(), age + 'a\n\nb ' + scope)
    })
  })

  await t.test('should write a path for an edited scope', async function () {
    const {changes, container} = await setup({
      defaultMarkdown: 'a <!-- {"scope": "#/properties/name"} -->'
    })
    const select = findField(container, 'select')
    assert.ok(select)
    fireEvent.change(select, {target: {value: '#/properties/age'}})
    await waitFor(function () {
      assert.equal(changes.at(-1)?.trim(), 'a ' + age)
    })
  })

  await t.test('should keep scopes that are not a path', async function () {
    const items = '<!-- {"scope": "#/properties/list/items"} -->'
    const other = '<!-- {"scope": "#/items/x"} -->'
    const {changes, insert} = await setup({
      defaultMarkdown:
        '<!-- {"scope": "#/properties/name"} --> ' + items + ' ' + other
    })
    fireEvent.change(insert, {target: {value: '#/properties/age'}})
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        age + name + ' ' + items + ' ' + other
      )
    })
  })

  await t.test('should show unknown fields', async function () {
    const {container} = await setup({
      defaultMarkdown: '<!-- {"scope": "#/properties/x"} -->'
    })
    const select = findField(container, 'select')
    assert.ok(select)
    assert.equal(select.value, '#/properties/x')
    assert.equal(select.selectedOptions[0].textContent, 'Unknown field')
  })

  await t.test('should insert a field from the `/` menu', async function () {
    const {changes, container} = await setup({})
    paste(container, {'text/plain': '/your'})
    const item = await waitFor(function () {
      const menu = container.querySelector('.milkdown-slash-menu')
      const items = [...(menu?.querySelectorAll('li') || [])].filter(
        function (d) {
          return d.textContent.includes('Your age')
        }
      )
      assert.ok(items.length > 0)
      return items.at(-1)
    })
    assert.ok(item)
    fireEvent.pointerDown(item)
    fireEvent.pointerUp(item)
    await waitFor(function () {
      assert.equal(changes.at(-1)?.trim(), age)
    })
  })

  await t.test('should not add an empty `/` menu group', async function () {
    const {container} = await setup({schema: {type: 'object'}})
    paste(container, {'text/plain': '/'})
    await waitFor(function () {
      const menu = container.querySelector('.milkdown-slash-menu')
      assert.ok(menu)
      assert.match(menu.textContent, /Heading 1/)
      assert.doesNotMatch(menu.textContent, /Form fields/)
    })
  })

  await t.test('should copy and paste fields', async function () {
    const {changes, container, editor} = await setup({
      defaultMarkdown: 'a ' + name
    })
    /** @type {Record<string, string>} */
    const data = {}
    const mac = navigator.platform.startsWith('Mac')
    fireEvent.keyDown(editor, {ctrlKey: !mac, key: 'a', metaKey: mac})
    fireEvent.copy(editor, {
      clipboardData: {
        clearData() {},
        /**
         * Store copied data.
         *
         * @param {string} type
         *   Media type.
         * @param {string} value
         *   Serialized document.
         */
        setData(type, value) {
          data[type] = value
        }
      }
    })
    assert.match(
      data['text/html'],
      /data-json-form-field="#\/properties\/name" data-json-form-marker="\{&quot;scope&quot;:&quot;#\/properties\/name&quot;\}"/
    )
    paste(container, {
      'text/html':
        '<p>b <span data-json-form-field="#/properties/age"></span></p>'
    })
    await waitFor(function () {
      assert.equal(changes.at(-1)?.trim(), 'b ' + age)
    })
  })

  await t.test('should add to the text in table cells', async function () {
    const {changes, container, insert} = await setup({
      defaultMarkdown: 'c\n\n| a |\n| - |\n| b |'
    })
    const cell = container.querySelector(':scope td p')
    assert.ok(cell)
    // Not in `jsdom`.
    const original = document.elementFromPoint
    document.elementFromPoint = function () {
      return cell
    }

    fireEvent.mouseDown(cell)
    fireEvent.mouseUp(cell)
    fireEvent.click(cell)
    document.elementFromPoint = original
    // The editor selects the text of the cell on the next frame.
    await waitFor(function () {
      assert.ok(cell.classList.contains('ProseMirror-selectednode'))
    })
    fireEvent.change(insert, {target: {value: '#/properties/name'}})
    await waitFor(function () {
      assert.match(changes.at(-1) || '', /\| b<!-- .*name"\} --> \|/)
    })
  })

  await t.test('should ignore keys pressed in a field', async function () {
    const {changes, container, editor} = await setup({
      defaultMarkdown: name + ' a'
    })
    const input = findField(container, 'input')
    assert.ok(input)
    const mac = navigator.platform.startsWith('Mac')
    fireEvent.keyDown(editor, {ctrlKey: !mac, key: 'a', metaKey: mac})
    fireEvent.keyDown(input, {key: 'Backspace'})
    assert.equal(findFields(container).length, 1)
    // While it works outside fields.
    fireEvent.keyDown(editor, {key: 'Backspace'})
    await waitFor(function () {
      assert.equal(changes.at(-1)?.trim(), '')
    })
  })

  await t.test('should keep definitions and offer them', async function () {
    const {changes, container, insert} = await setup({
      defaultMarkdown: 'a ' + emailDefinition + ' b ' + name + '\n\nc ' + email
    })
    assert.equal(findFields(container).length, 3)
    // Options apply to the field that has them.
    assert.equal(container.querySelectorAll('textarea').length, 1)
    assert.equal(findField(container, 'select')?.value, '#/properties/email')
    assert.ok(
      [...insert.options].some(function (d) {
        return d.textContent === 'Email'
      })
    )
    fireEvent.change(insert, {target: {value: '#/properties/email'}})
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        email + 'a ' + emailDefinition + ' b ' + name + '\n\nc ' + email
      )
    })
  })

  await t.test('should move a definition to another field', async function () {
    const {changes, container} = await setup({
      defaultMarkdown: 'a ' + emailDefinition + '\n\nb ' + email
    })
    const remove = findField(container, 'button')
    assert.ok(remove)
    fireEvent.click(remove)
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        'a \n\nb ' +
          emailDefinition.replace(
            ', "options": {"multi": true, "tags": ["a", 1]}',
            ''
          )
      )
    })
  })

  await t.test('should drop a definition for another field', async function () {
    const {changes, container, insert} = await setup({
      defaultMarkdown: 'a ' + emailDefinition
    })
    const select = findField(container, 'select')
    assert.ok(select)
    fireEvent.change(select, {target: {value: '#/properties/name'}})
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        'a <!-- {"path": "#/name", "options": {"multi": true, "tags": ["a", 1]}} -->'
      )
      assert.ok(
        [...insert.options].every(function (d) {
          return d.textContent !== 'Email'
        })
      )
    })
  })

  await t.test('should keep one definition when pasting', async function () {
    const {changes, container} = await setup({
      defaultMarkdown: 'a ' + emailDefinition
    })
    const other = JSON.stringify({
      scope: '#/properties/email',
      schema: {type: 'string', title: 'Other'}
    })
    paste(container, {
      'text/html':
        "<p><span data-json-form-field='#/properties/email' data-json-form-marker='" +
        other +
        "'></span></p>"
    })
    await waitFor(function () {
      assert.equal(changes.at(-1)?.trim(), email + 'a ' + emailDefinition)
    })
  })

  await t.test('should keep the first new definition', async function () {
    const {changes, container} = await setup({})
    /**
     * Create a copied field that defines its property.
     *
     * @param {string} title
     *   Title of the property.
     */
    function span(title) {
      const marker = JSON.stringify({
        scope: '#/properties/email',
        schema: {type: 'string', title}
      })
      return (
        "<span data-json-form-field='#/properties/email' data-json-form-marker='" +
        marker +
        "'></span>"
      )
    }

    paste(container, {
      'text/html':
        '<p>' +
        span('A') +
        ' ' +
        span('B') +
        '<span data-json-form-field="#/properties/name" data-json-form-marker="x"></span>' +
        '<span data-json-form-field="a">c</span></p>'
    })
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        '<!-- {"path": "#/email", "schema": {"type": "string", "title": "A"}} --> ' +
          email +
          name +
          'c'
      )
    })
  })

  await t.test('should use form data, not change markdown', async function () {
    /** @type {FormChange | undefined} */
    let change
    const {changes, container} = await setup({
      defaultMarkdown: name,
      onChange(d) {
        change = d
      }
    })
    const input = findField(container, 'input')
    assert.ok(input)
    fireEvent.change(input, {target: {value: 'Bob'}})
    await waitFor(function () {
      assert.deepEqual(change?.data, {name: 'Bob'})
    })
    assert.deepEqual(changes, [])
  })
})

/**
 * Render an editor and wait until it is ready.
 *
 * @param {EditorOptions} options
 *   Configuration.
 */
async function setup(options) {
  /** @type {Array<string>} */
  const changes = []
  const {container} = render(
    <MarkdownEditor
      schema={schema}
      onMarkdownChange={function (d) {
        changes.push(d)
      }}
      {...options}
    />
  )
  const insert = container.querySelector('select')
  assert.ok(insert)
  await waitFor(function () {
    assert.equal(insert.disabled, false)
    assert.ok(container.querySelector('.ProseMirror'))
  })
  const editor = container.querySelector('.ProseMirror')
  assert.ok(editor instanceof HTMLElement)
  // `jsdom` does not focus editable elements otherwise.
  editor.tabIndex = 0
  editor.focus()
  return {changes, container, editor, insert}
}

/**
 * Find the fields in the editor.
 *
 * @param {Element} container
 *   Where to search.
 */
function findFields(container) {
  return container.querySelectorAll(':scope .markdown-editor-field .control')
}

/**
 * Find something in the first field in the editor.
 *
 * @template {'button' | 'input' | 'select'} T
 *   Kind.
 * @param {Element} container
 *   Where to search.
 * @param {T} tagName
 *   Tag name of what to find.
 */
function findField(container, tagName) {
  const field = container.querySelector('.markdown-editor-field')
  return field?.querySelector(tagName)
}

/**
 * Paste into the editor.
 *
 * @param {Element} container
 *   Where the editor is.
 * @param {Record<string, string>} data
 *   Map of media types to values.
 */
function paste(container, data) {
  const editor = container.querySelector('.ProseMirror')
  assert.ok(editor)
  fireEvent.paste(editor, {
    clipboardData: {
      files: [],
      /**
       * Get pasted data.
       *
       * @param {string} type
       *   Media type.
       */
      getData(type) {
        return data[type] || ''
      },
      items: [],
      types: Object.keys(data)
    }
  })
}
