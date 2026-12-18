# Example

A form written in markdown, with its data and validation errors shown below it.

In the root of this repository, run:

```sh
npm install
npm run example
```

Then open <http://localhost:8000> for the form, or
<http://localhost:8000/editor.html> to edit its markdown.
Reload the page after you change a file.

## Files

* [`form.md`](form.md)
  — markdown, with comments where the fields go;
  the last two fields are defined in the document itself, not in the schema
* [`schema.json`](schema.json)
  — JSON schema: which fields there are, and what is valid
* [`uischema.json`](uischema.json)
  — UI schema: options for the fields;
  its layouts and labels are not used, because the markdown is the layout
* [`data.json`](data.json)
  — values to start with
* [`index.jsx`](index.jsx)
  — React code for the form
* [`editor.jsx`](editor.jsx)
  — React code for the editor
