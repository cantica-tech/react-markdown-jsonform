/* @jsxRuntime automatic @jsxImportSource react */

/**
 * @import {JsonSchema} from '@jsonforms/core'
 * @import {FormChange} from 'react-markdown-jsonform'
 * @import {EditorOptions} from 'react-markdown-jsonform/editor'
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import 'global-jsdom/register'
import {isStringControl, rankWith} from '@jsonforms/core'
import {withJsonFormsControlProps} from '@jsonforms/react'
import {vanillaRenderers} from '@jsonforms/vanilla-renderers'
import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  waitFor
} from '@testing-library/react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MarkdownEditor} from 'react-markdown-jsonform/editor'

// Things that the editor needs but that `jsdom` does not have.
Object.assign(globalThis, {
  ResizeObserver: class {
    disconnect() {}

    observe() {}
  }
})
Object.assign(HTMLDialogElement.prototype, {
  /**
   * Open the dialog; modal dialogs are not in \`jsdom\`.
   *
   * @this {HTMLDialogElement}
   */
  showModal() {
    this.setAttribute('open', '')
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
        ['new', 'New field…'],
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
    const remove = findRemove(container)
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

  await t.test(
    'should offer a new field without properties',
    async function () {
      const {container} = await setup({schema: {type: 'object'}})
      paste(container, {'text/plain': '/'})
      await waitFor(function () {
        const menu = container.querySelector('.milkdown-slash-menu')
        assert.ok(menu)
        assert.match(menu.textContent, /Heading 1/)
        assert.match(menu.textContent, /Form fields/)
        assert.match(menu.textContent, /New field…/)
      })
    }
  )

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
    const remove = findRemove(container)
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

test('react-markdown-jsonform/editor (dialog)', async function (t) {
  t.afterEach(cleanup)

  await t.test('should create a field', async function () {
    const {changes, container, insert} = await setup({defaultMarkdown: 'a'})
    fireEvent.change(insert, {target: {value: 'new'}})
    const dialog = await findDialog(container)
    assert.equal(dialog.querySelector('h2')?.textContent, 'New field')
    // The name is made from the label.
    setValue(dialog, 'Label', 'Date of bïrth!')
    setValue(dialog, 'Type', 'date')
    fireEvent.click(getControl(dialog, 'Required'))
    setValue(dialog, 'Help text', ' As on your passport ')
    submit(dialog)
    await waitFor(function () {
      assert.equal(container.querySelector('dialog'), null)
      assert.equal(
        changes.at(-1)?.trim(),
        '<!-- {"path": "#/dateOfBirth", "schema": {"type": "string", "title": "Date of bïrth!", "description": "As on your passport", "format": "date"}, "required": true} -->a'
      )
    })
    // Now offered too.
    await waitFor(function () {
      assert.ok(
        [...insert.options].some(function (d) {
          return d.value === '#/properties/dateOfBirth'
        })
      )
    })
  })

  await t.test('should create all kinds of fields', async function () {
    const {changes, container, insert} = await setup({})

    await create('Notes', 'longText', {'Most characters': '9'})
    await create('Size', 'number', {'Highest value': '3', 'Lowest value': '1'})
    await create('Count', 'wholeNumber', {})
    await create('Agree', 'yesNo', {})
    await create('Mail', 'email', {})
    await create('Color', 'choice', {Choices: ' red\n\nblue\nred '})
    await create('Plain', 'text', {})

    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        [
          '<!-- {"path": "#/notes", "schema": {"type": "string", "title": "Notes", "maxLength": 9}, "options": {"multi": true}} -->',
          '<!-- {"path": "#/size", "schema": {"type": "number", "title": "Size", "minimum": 1, "maximum": 3}} -->',
          '<!-- {"path": "#/count", "schema": {"type": "integer", "title": "Count"}} -->',
          '<!-- {"path": "#/agree", "schema": {"type": "boolean", "title": "Agree"}} -->',
          '<!-- {"path": "#/mail", "schema": {"type": "string", "title": "Mail", "format": "email"}} -->',
          '<!-- {"path": "#/color", "schema": {"type": "string", "title": "Color", "enum": ["red", "blue"]}} -->',
          '<!-- {"path": "#/plain", "schema": {"type": "string", "title": "Plain"}} -->'
        ].join('')
      )
    })

    /**
     * Create a field with the dialog.
     *
     * @param {string} label
     *   Label for people.
     * @param {string} kind
     *   Kind of field.
     * @param {Record<string, string>} values
     *   Other values, by label.
     */
    async function create(label, kind, values) {
      fireEvent.change(insert, {target: {value: 'new'}})
      const dialog = await findDialog(container)
      setValue(dialog, 'Label', label)
      setValue(dialog, 'Type', kind)

      for (const [key, value] of Object.entries(values)) {
        setValue(dialog, key, value)
      }

      submit(dialog)
      await waitFor(function () {
        assert.equal(container.querySelector('dialog'), null)
      })
    }
  })

  await t.test('should check what is filled in', async function () {
    const {changes, container, insert} = await setup({})
    fireEvent.change(insert, {target: {value: 'new'}})
    const dialog = await findDialog(container)
    setValue(dialog, 'Type', '')
    submit(dialog)
    assert.deepEqual(getProblems(dialog), [
      'Add a label.',
      'Add a name with letters or digits.',
      'Choose a type.'
    ])
    setValue(dialog, 'Label', 'Name')
    setValue(dialog, 'Type', 'choice')
    await waitFor(function () {
      assert.deepEqual(getProblems(dialog), [
        'Another field already uses the name “name”.',
        'Add at least one choice.'
      ])
    })
    setValue(dialog, 'Name', 'a/b')
    setValue(dialog, 'Choices', 'x')
    setValue(dialog, 'Type', 'text')
    setValue(dialog, 'Most characters', '0')
    await waitFor(function () {
      assert.deepEqual(getProblems(dialog), [
        'A name cannot contain “/”.',
        'Allow at least 1 character.'
      ])
    })
    setValue(dialog, 'Name', ' b ')
    setValue(dialog, 'Most characters', '2')
    setValue(dialog, 'Type', 'choice')
    submit(dialog)
    await waitFor(function () {
      assert.equal(container.querySelector('dialog'), null)
      assert.equal(
        changes.at(-1)?.trim(),
        '<!-- {"path": "#/b", "schema": {"type": "string", "title": "Name", "enum": ["x"]}} -->'
      )
    })
  })

  await t.test('should cancel', async function () {
    const {changes, container, insert} = await setup({defaultMarkdown: 'a'})
    fireEvent.change(insert, {target: {value: 'new'}})
    const firstDialog = await findDialog(container)
    const cancelButton = [...firstDialog.querySelectorAll('button')].find(
      function (d) {
        return d.textContent === 'Cancel'
      }
    )
    assert.ok(cancelButton)
    fireEvent.click(cancelButton)
    await waitFor(function () {
      assert.equal(container.querySelector('dialog'), null)
    })
    fireEvent.change(insert, {target: {value: 'new'}})
    // Like pressing `Escape`.
    const secondDialog = await findDialog(container)
    fireEvent(
      secondDialog,
      createEvent('cancel', secondDialog, {cancelable: true})
    )
    await waitFor(function () {
      assert.equal(container.querySelector('dialog'), null)
    })
    assert.deepEqual(changes, [])
  })

  await t.test('should create a field from the `/` menu', async function () {
    // A schema without properties.
    const {changes, container} = await setup({schema: {type: 'object'}})
    paste(container, {'text/plain': '/new'})
    const item = await waitFor(function () {
      const menu = container.querySelector('.milkdown-slash-menu')
      const items = [...(menu?.querySelectorAll('li') || [])].filter(
        function (d) {
          return d.textContent.includes('New field…')
        }
      )
      assert.ok(items.length > 0)
      return items.at(-1)
    })
    assert.ok(item)
    fireEvent.pointerDown(item)
    fireEvent.pointerUp(item)
    const dialog = await findDialog(container)
    setValue(dialog, 'Label', 'X')
    submit(dialog)
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        '<!-- {"path": "#/x", "schema": {"type": "string", "title": "X"}} -->'
      )
    })
  })

  await t.test('should save unchanged fields unchanged', async function () {
    const markdown = [
      '<!-- {"path": "#/agree", "schema": {"type": "boolean", "title": "Agree"}} -->',
      '<!-- {"path": "#/age", "schema": {"type": "integer", "title": "Age", "minimum": 0, "maximum": 130}, "required": true} -->',
      '<!-- {"path": "#/height", "schema": {"type": "number", "title": "Height", "description": "In meters"}} -->',
      '<!-- {"path": "#/color", "schema": {"type": "string", "title": "Color", "enum": ["red", "blue"]}} -->',
      '<!-- {"path": "#/day", "schema": {"type": "string", "title": "Day", "format": "date"}} -->',
      '<!-- {"path": "#/mail", "schema": {"type": "string", "title": "Mail", "format": "email", "maxLength": 50}} -->',
      '<!-- {"path": "#/bio", "schema": {"type": "string", "title": "Bio"}, "options": {"multi": true}} -->',
      '<!-- {"path": "#/site", "schema": {"type": "string", "title": "Site", "format": "uri", "default": "x", "minLength": 1}} -->'
    ].join('\n\n')
    const {changes, container, insert} = await setup({
      defaultMarkdown: markdown
    })

    await save(0)
    await save(1)
    await save(2)
    await save(3)
    await save(4)
    await save(5)
    await save(6)
    await save(7)

    // Something else, so that there is a change to see.
    fireEvent.change(insert, {target: {value: '#/properties/name'}})
    await waitFor(function () {
      assert.equal(changes.at(-1)?.trim(), name + markdown)
    })

    /**
     * Open the dialog for a field and save it.
     *
     * @param {number} index
     *   Index of the field.
     */
    async function save(index) {
      const dialog = await openEdit(container, index)
      assert.equal(dialog.querySelector('h2')?.textContent, 'Edit field')
      submit(dialog)
      await waitFor(function () {
        assert.equal(container.querySelector('dialog'), null)
      })
    }
  })

  await t.test('should edit and rename a field', async function () {
    const {changes, container, editor} = await setup({
      defaultMarkdown: 'a ' + emailDefinition + ' b ' + email + ' c ' + name
    })
    // Fields from `schema` cannot be edited.
    assert.equal(
      container.querySelectorAll('[aria-label="Edit field"]').length,
      2
    )
    const dialog = await openEdit(container, 1)
    assert.equal(getControl(dialog, 'Label').value, 'Email')
    assert.equal(getControl(dialog, 'Name').value, 'email')
    assert.equal(getControl(dialog, 'Type').value, 'email')
    setValue(dialog, 'Label', 'Work email')
    // Editing keeps the name.
    await waitFor(function () {
      assert.equal(getControl(dialog, 'Label').value, 'Work email')
    })
    assert.equal(getControl(dialog, 'Name').value, 'email')
    setValue(dialog, 'Name', 'work~mail')
    setValue(dialog, 'Type', 'longText')
    submit(dialog)
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        'a <!-- {"path": "#/work~0mail", "schema": {"type": "string", "title": "Work email"}, "required": true, "options": {"multi": true, "tags": ["a", 1]}} --> b <!-- {"path": "#/work~0mail", "options": {"multi": true}} --> c ' +
          name
      )
    })

    // One step to undo.
    const mac = navigator.platform.startsWith('Mac')
    fireEvent.keyDown(editor, {ctrlKey: !mac, key: 'z', metaKey: mac})
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        'a ' + emailDefinition + ' b ' + email + ' c ' + name
      )
    })
  })

  await t.test('should edit the options of one field', async function () {
    const {changes, container} = await setup({
      defaultMarkdown: 'a ' + emailDefinition
    })
    const dialog = await openEdit(container, 0)
    setValue(dialog, 'Type', 'text')
    submit(dialog)
    await waitFor(function () {
      assert.equal(
        changes.at(-1)?.trim(),
        'a <!-- {"path": "#/email", "schema": {"type": "string", "title": "Email"}, "required": true, "options": {"tags": ["a", 1]}} -->'
      )
    })
  })

  await t.test('should use a name for a missing label', async function () {
    const {container} = await setup({
      defaultMarkdown:
        'a <!-- {"path": "#/x", "schema": {"type": "string"}} -->'
    })
    const dialog = await openEdit(container, 0)
    assert.equal(getControl(dialog, 'Label').value, 'x')
    assert.equal(getControl(dialog, 'Type').value, 'text')
  })

  await t.test('should use the renderers of the editor', async function () {
    const renderers = [
      ...vanillaRenderers,
      {
        renderer: withJsonFormsControlProps(function (props) {
          return <output>{props.label}</output>
        }),
        tester: rankWith(10, isStringControl)
      }
    ]
    const {container, insert} = await setup({renderers})
    fireEvent.change(insert, {target: {value: 'new'}})
    const dialog = await findDialog(container)
    assert.ok(
      [...dialog.querySelectorAll('output')].some(function (d) {
        return d.textContent === 'Label'
      })
    )
  })
})

/**
 * Wait for the field dialog.
 *
 * @param {Element} container
 *   Where the editor is.
 * @returns {Promise<HTMLDialogElement>}
 *   Open dialog.
 */
async function findDialog(container) {
  return waitFor(function () {
    const dialog = container.querySelector('dialog')
    assert.ok(dialog)
    assert.ok(dialog.open)
    return dialog
  })
}

/**
 * Open the dialog to edit a field.
 *
 * @param {Element} container
 *   Where the editor is.
 * @param {number} index
 *   Index of the field, among those that can be edited.
 * @returns {Promise<HTMLDialogElement>}
 *   Dialog.
 */
async function openEdit(container, index) {
  const button = container.querySelectorAll('[aria-label="Edit field"]')[index]
  assert.ok(button)
  fireEvent.click(button)
  return findDialog(container)
}

/**
 * Get a control in the dialog by its label.
 *
 * @param {Element} dialog
 *   Field dialog.
 * @param {string} label
 *   Label, without the asterisk for required fields.
 * @returns {HTMLInputElement}
 *   Control (could also be a `select` or `textarea`).
 */
function getControl(dialog, label) {
  const element = [...dialog.querySelectorAll('label')].find(function (d) {
    return d.textContent.replace(/\*$/, '') === label
  })
  assert.ok(element, label)
  // IDs of JSON Forms contain `#` and `/`.
  const control = document.querySelector(
    '[id="' + element.htmlFor.replaceAll('"', String.raw`\"`) + '"]'
  )
  assert.ok(control, label)
  return /** @type {HTMLInputElement} */ (control)
}

/**
 * Change a control in the dialog.
 *
 * @param {Element} dialog
 *   Field dialog.
 * @param {string} label
 *   Label of the control.
 * @param {string} value
 *   New value.
 */
function setValue(dialog, label, value) {
  fireEvent.change(getControl(dialog, label), {target: {value}})
}

/**
 * Get the problems shown in the dialog.
 *
 * @param {Element} dialog
 *   Field dialog.
 * @returns {Array<string>}
 *   Text of each problem.
 */
function getProblems(dialog) {
  return [...dialog.querySelectorAll(':scope [role="alert"] li')].map(
    function (d) {
      return d.textContent
    }
  )
}

/**
 * Submit the dialog.
 *
 * @param {Element} dialog
 *   Field dialog.
 */
function submit(dialog) {
  const form = dialog.querySelector('form')
  assert.ok(form)
  fireEvent.submit(form)
}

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
 * Find the remove button of the first field in the editor.
 *
 * @param {Element} container
 *   Where to search.
 */
function findRemove(container) {
  const field = container.querySelector('.markdown-editor-field')
  return field?.querySelector('[aria-label="Remove field"]')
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
