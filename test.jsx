/* @jsxRuntime automatic @jsxImportSource react */

/**
 * @import {JsonSchema, UISchemaElement} from '@jsonforms/core'
 * @import {Root} from 'hast'
 * @import {ComponentProps, ReactNode} from 'react'
 * @import {ExtraProps, FormChange} from 'react-markdown-jsonform'
 * @import {Plugin} from 'unified'
 */

/**
 * @typedef DeferredPlugin
 *   Wrapped plugin.
 * @property {Plugin<[]>} plugin
 *   Original plugin.
 * @property {(error: Error) => undefined} reject
 *   Reject the plugin.
 * @property {() => undefined} resolve
 *   Resolve the plugin.
 */

import assert from 'node:assert/strict'
import {PassThrough} from 'node:stream'
import {text} from 'node:stream/consumers'
import test from 'node:test'
import 'global-jsdom/register'
import {isStringControl, rankWith} from '@jsonforms/core'
import {
  withJsonFormsCellProps,
  withJsonFormsControlProps
} from '@jsonforms/react'
import {vanillaRenderers} from '@jsonforms/vanilla-renderers'
import {fireEvent, render, waitFor} from '@testing-library/react'
import {Component} from 'react'
import {renderToPipeableStream, renderToStaticMarkup} from 'react-dom/server'
import Markdown, {
  MarkdownAsync,
  MarkdownHooks,
  getSchema
} from 'react-markdown-jsonform'
import rehypeRaw from 'rehype-raw'
import rehypeStarryNight from 'rehype-starry-night'
import remarkGfm from 'remark-gfm'
import remarkToc from 'remark-toc'
import {visit} from 'unist-util-visit'

test('react-markdown (core)', async function (t) {
  await t.test('should expose the public api', async function () {
    assert.deepEqual(
      Object.keys(await import('react-markdown-jsonform')).sort(),
      [
        'MarkdownAsync',
        'MarkdownHooks',
        'default',
        'defaultUrlTransform',
        'getSchema'
      ]
    )
  })
})

test('Markdown', async function (t) {
  await t.test('should work', function () {
    assert.equal(renderToStaticMarkup(<Markdown children="a" />), '<p>a</p>')
  })

  await t.test('should throw w/ `source`', function () {
    assert.throws(function () {
      // @ts-expect-error: check how the runtime handles untyped `source`.
      renderToStaticMarkup(<Markdown source="a" />)
    }, /Unexpected `source` prop, use `children` instead/)
  })

  await t.test('should throw w/ non-string children (number)', function () {
    assert.throws(function () {
      // @ts-expect-error: check how the runtime handles invalid `children`.
      renderToStaticMarkup(<Markdown children={1} />)
    }, /Unexpected value `1` for `children` prop, expected `string`/)
  })

  await t.test('should throw w/ non-string children (boolean)', function () {
    assert.throws(function () {
      // @ts-expect-error: check how the runtime handles invalid `children`.
      renderToStaticMarkup(<Markdown children={true} />)
    }, /Unexpected value `true` for `children` prop, expected `string`/)
  })

  await t.test('should support `null` as children', function () {
    assert.equal(renderToStaticMarkup(<Markdown children={null} />), '')
  })

  await t.test('should support `undefined` as children', function () {
    assert.equal(renderToStaticMarkup(<Markdown children={undefined} />), '')
  })

  await t.test('should warn w/ `allowDangerousHtml`', function () {
    assert.throws(function () {
      // @ts-expect-error: check how the runtime handles deprecated `allowDangerousHtml`.
      renderToStaticMarkup(<Markdown allowDangerousHtml />)
    }, /Unexpected `allowDangerousHtml` prop, remove it/)
  })

  await t.test('should support a block quote', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="> a" />),
      '<blockquote>\n<p>a</p>\n</blockquote>'
    )
  })

  await t.test('should support a break', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children={'a\\\nb'} />),
      '<p>a<br/>\nb</p>'
    )
  })

  await t.test('should support a code (block, flow; indented)', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="    a" />),
      '<pre><code>a\n</code></pre>'
    )
  })

  await t.test('should support a code (block, flow; fenced)', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children={'```js\na\n```'} />),
      '<pre><code class="language-js">a\n</code></pre>'
    )
  })

  await t.test('should support a delete (GFM)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown children="~a~" remarkPlugins={[remarkGfm]} />
      ),
      '<p><del>a</del></p>'
    )
  })

  await t.test('should support an emphasis', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="*a*" />),
      '<p><em>a</em></p>'
    )
  })

  await t.test('should support a footnote (GFM)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown children={'a[^x]\n\n[^x]: y'} remarkPlugins={[remarkGfm]} />
      ),
      '<p>a<sup><a href="#user-content-fn-x" id="user-content-fnref-x" data-footnote-ref="true" aria-describedby="footnote-label">1</a></sup></p>\n<section data-footnotes="true" class="footnotes"><h2 class="sr-only" id="footnote-label">Footnotes</h2>\n<ol>\n<li id="user-content-fn-x">\n<p>y <a href="#user-content-fnref-x" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></p>\n</li>\n</ol>\n</section>'
    )
  })

  await t.test('should support a heading', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="# a" />),
      '<h1>a</h1>'
    )
  })

  await t.test('should support an html (default)', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="<i>a</i>" />),
      '<p>&lt;i&gt;a&lt;/i&gt;</p>'
    )
  })

  await t.test('should support an html (w/ `rehype-raw`)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown children="<i>a</i>" rehypePlugins={[rehypeRaw]} />
      ),
      '<p><i>a</i></p>'
    )
  })

  await t.test('should support an image', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="![a](b)" />),
      // Note: React weirdly adds `rel="preload"`.
      '<link rel="preload" as="image" href="b"/><p><img src="b" alt="a"/></p>'
    )
  })

  await t.test('should support an image w/ a title', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="![a](b (c))" />),
      // Note: React weirdly adds `rel="preload"`.
      '<link rel="preload" as="image" href="b"/><p><img src="b" alt="a" title="c"/></p>'
    )
  })

  await t.test('should support an image reference / definition', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children={'![a]\n\n[a]: b'} />),
      // Note: React weirdly adds `rel="preload"`.
      '<link rel="preload" as="image" href="b"/><p><img src="b" alt="a"/></p>'
    )
  })

  await t.test('should support code (text, inline)', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="`a`" />),
      '<p><code>a</code></p>'
    )
  })

  await t.test('should support a link', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[a](b)" />),
      '<p><a href="b">a</a></p>'
    )
  })

  await t.test('should support a link w/ a title', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[a](b (c))" />),
      '<p><a href="b" title="c">a</a></p>'
    )
  })

  await t.test('should support a link reference / definition', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children={'[a]\n\n[a]: b'} />),
      '<p><a href="b">a</a></p>'
    )
  })

  await t.test('should support prototype poluting identifiers', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={
            '[][__proto__] [][constructor]\n\n[__proto__]: a\n[constructor]: b'
          }
        />
      ),
      '<p><a href="a"></a> <a href="b"></a></p>'
    )
  })

  await t.test('should support duplicate definitions', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children={'[a][]\n\n[a]: b\n[a]: c'} />),
      '<p><a href="b">a</a></p>'
    )
  })

  await t.test('should support a list (unordered) / list item', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="* a" />),
      '<ul>\n<li>a</li>\n</ul>'
    )
  })

  await t.test('should support a list (ordered) / list item', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="1. a" />),
      '<ol>\n<li>a</li>\n</ol>'
    )
  })

  await t.test('should support a paragraph', function () {
    assert.equal(renderToStaticMarkup(<Markdown children="a" />), '<p>a</p>')
  })

  await t.test('should support a strong', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="**a**" />),
      '<p><strong>a</strong></p>'
    )
  })

  await t.test('should support a table (GFM)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'| a |\n| - |\n| b |'}
          remarkPlugins={[remarkGfm]}
        />
      ),
      '<table><thead><tr><th>a</th></tr></thead><tbody><tr><td>b</td></tr></tbody></table>'
    )
  })

  await t.test('should support a table (GFM; w/ align)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'| a | b | c | d |\n| :- | :-: | -: | - |'}
          remarkPlugins={[remarkGfm]}
        />
      ),
      '<table><thead><tr><th style="text-align:left">a</th><th style="text-align:center">b</th><th style="text-align:right">c</th><th>d</th></tr></thead></table>'
    )
  })

  await t.test('should support a thematic break', function () {
    assert.equal(renderToStaticMarkup(<Markdown children="***" />), '<hr/>')
  })

  await t.test('should support ab absolute path', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](/a)" />),
      '<p><a href="/a"></a></p>'
    )
  })

  await t.test('should support an absolute URL', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](http://a.com)" />),
      '<p><a href="http://a.com"></a></p>'
    )
  })

  await t.test('should support a URL w/ uppercase protocol', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](HTTPS://A.COM)" />),
      '<p><a href="HTTPS://A.COM"></a></p>'
    )
  })

  await t.test('should make a `javascript:` URL safe', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](javascript:alert(1))" />),
      '<p><a href=""></a></p>'
    )
  })

  await t.test('should make a `vbscript:` URL safe', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](vbscript:alert(1))" />),
      '<p><a href=""></a></p>'
    )
  })

  await t.test('should make a `VBSCRIPT:` URL safe', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](VBSCRIPT:alert(1))" />),
      '<p><a href=""></a></p>'
    )
  })

  await t.test('should make a `file:` URL safe', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](file:///etc/passwd)" />),
      '<p><a href=""></a></p>'
    )
  })

  await t.test('should allow an empty URL', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[]()" />),
      '<p><a href=""></a></p>'
    )
  })

  await t.test('should support search (`?`) in a URL', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](a?javascript:alert(1))" />),
      '<p><a href="a?javascript:alert(1)"></a></p>'
    )
  })

  await t.test('should support hash (`&`) in a URL', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](a?b&c=d)" />),
      '<p><a href="a?b&amp;c=d"></a></p>'
    )
  })

  await t.test('should support hash (`#`) in a URL', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="[](a#javascript:alert(1))" />),
      '<p><a href="a#javascript:alert(1)"></a></p>'
    )
  })

  await t.test('should support `urlTransform` (`href` on `a`)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children="[a](https://b.com 'c')"
          urlTransform={function (url, key, node) {
            assert.equal(url, 'https://b.com')
            assert.equal(key, 'href')
            assert.equal(node.tagName, 'a')
            return ''
          }}
        />
      ),
      '<p><a href="" title="c">a</a></p>'
    )
  })

  await t.test('should support `urlTransform` w/ empty URLs', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children="[]()"
          urlTransform={function (url, key, node) {
            assert.equal(url, '')
            assert.equal(key, 'href')
            assert.equal(node.tagName, 'a')
            return ''
          }}
        />
      ),
      '<p><a href=""></a></p>'
    )
  })

  await t.test('should support `urlTransform` (`src` on `img`)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children="![a](https://b.com 'c')"
          urlTransform={function (url, key, node) {
            assert.equal(url, 'https://b.com')
            assert.equal(key, 'src')
            assert.equal(node.tagName, 'img')
            return null
          }}
        />
      ),
      '<p><img alt="a" title="c"/></p>'
    )
  })

  await t.test('should support `skipHtml`', function () {
    const actual = renderToStaticMarkup(
      <Markdown children="a<i>b</i>c" skipHtml />
    )
    assert.equal(actual, '<p>abc</p>')
  })

  await t.test(
    'should support `allowedElements` (drop unlisted nodes)',
    function () {
      assert.equal(
        renderToStaticMarkup(
          <Markdown
            children={'# *a*\n* b'}
            allowedElements={['h1', 'li', 'ul']}
          />
        ),
        '<h1></h1>\n<ul>\n<li>b</li>\n</ul>'
      )
    }
  )

  await t.test('should support `allowedElements` as a function', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children="*a* **b**"
          allowElement={function (element) {
            return element.tagName !== 'em'
          }}
        />
      ),
      '<p> <strong>b</strong></p>'
    )
  })
  await t.test('should support `disallowedElements`', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown children={'# *a*\n* b'} disallowedElements={['em']} />
      ),
      '<h1></h1>\n<ul>\n<li>b</li>\n</ul>'
    )
  })

  await t.test(
    'should fail for both `allowedElements` and `disallowedElements`',
    function () {
      assert.throws(function () {
        renderToStaticMarkup(
          <Markdown
            children=""
            allowedElements={['p']}
            disallowedElements={['a']}
          />
        )
      }, /Unexpected combined `allowedElements` and `disallowedElements`, expected one or the other/)
    }
  )

  await t.test(
    'should support `unwrapDisallowed` w/ `allowedElements`',
    function () {
      assert.equal(
        renderToStaticMarkup(
          <Markdown
            children="# *a*"
            unwrapDisallowed
            allowedElements={['h1']}
          />
        ),
        '<h1>a</h1>'
      )
    }
  )

  await t.test(
    'should support `unwrapDisallowed` w/ `disallowedElements`',
    function () {
      assert.equal(
        renderToStaticMarkup(
          <Markdown
            children="# *a*"
            unwrapDisallowed
            disallowedElements={['em']}
          />
        ),
        '<h1>a</h1>'
      )
    }
  )

  await t.test('should support `remarkRehypeOptions`', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'[^x]\n\n[^x]: a\n\n'}
          remarkPlugins={[remarkGfm]}
          remarkRehypeOptions={{clobberPrefix: 'b-'}}
        />
      ),
      '<p><sup><a href="#b-fn-x" id="b-fnref-x" data-footnote-ref="true" aria-describedby="footnote-label">1</a></sup></p>\n<section data-footnotes="true" class="footnotes"><h2 class="sr-only" id="footnote-label">Footnotes</h2>\n<ol>\n<li id="b-fn-x">\n<p>a <a href="#b-fnref-x" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></p>\n</li>\n</ol>\n</section>'
    )
  })

  await t.test('should support `components`', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="# a" components={{h1: 'h2'}} />),
      '<h2>a</h2>'
    )
  })

  await t.test('should support `components` as functions', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children="a"
          components={{
            p(props) {
              const {node, ...rest} = props
              assert.deepEqual(rest, {children: 'a'})
              return <div {...rest} />
            }
          }}
        />
      ),
      '<div>a</div>'
    )
  })

  await t.test('should fail on an invalid component', function () {
    assert.throws(function () {
      renderToStaticMarkup(
        <Markdown
          children="# a"
          components={{
            // @ts-expect-error: check how the runtime handles an invalid component.
            h1: 123
          }}
        />
      )
    }, /Element type is invalid/)
  })

  await t.test('should support `components` (headings)', function () {
    let calls = 0

    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'# a\n## b'}
          components={{h1: heading, h2: heading}}
        />
      ),
      '<h1>a</h1>\n<h2>b</h2>'
    )

    assert.equal(calls, 2)

    /**
     * Component.
     *
     * @param {ComponentProps<'h1'> & ExtraProps} props
     *   Properties.
     */
    function heading(props) {
      const {node, ...rest} = props
      assert.ok(node)
      assert.ok(node.tagName === 'h1' || node.tagName === 'h2')
      calls++
      return <node.tagName {...rest} />
    }
  })

  await t.test('should support `components` (code)', function () {
    let calls = 0
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'```\na\n```\n\n\tb\n\n`c`'}
          components={{
            code(props) {
              const {node, ...rest} = props
              assert.ok(node)
              assert.equal(node.tagName, 'code')
              calls++
              return <code {...rest} />
            }
          }}
        />
      ),
      '<pre><code>a\n</code></pre>\n<pre><code>b\n</code></pre>\n<p><code>c</code></p>'
    )

    assert.equal(calls, 3)
  })

  await t.test('should support `components` (li)', function () {
    let calls = 0

    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'* [x] a\n1. b'}
          components={{
            li(props) {
              const {node, ...rest} = props
              assert.ok(node)
              assert.equal(node.tagName, 'li')
              calls++
              return <li {...rest} />
            }
          }}
          remarkPlugins={[remarkGfm]}
        />
      ),
      '<ul class="contains-task-list">\n<li class="task-list-item"><input type="checkbox" disabled="" checked=""/> a</li>\n</ul>\n<ol>\n<li>b</li>\n</ol>'
    )

    assert.equal(calls, 2)
  })

  await t.test('should support `components` (ol)', function () {
    let calls = 0

    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children="1. a"
          components={{
            ol(props) {
              const {node, ...rest} = props
              assert.ok(node)
              assert.equal(node.tagName, 'ol')
              calls++
              return <ol {...rest} />
            }
          }}
        />
      ),
      '<ol>\n<li>a</li>\n</ol>'
    )

    assert.equal(calls, 1)
  })

  await t.test('should support `components` (ul)', function () {
    let calls = 0

    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children="* a"
          components={{
            ul(props) {
              const {node, ...rest} = props
              assert.ok(node)
              assert.equal(node.tagName, 'ul')
              calls++
              return <ul {...rest} />
            }
          }}
        />
      ),
      '<ul>\n<li>a</li>\n</ul>'
    )

    assert.equal(calls, 1)
  })

  await t.test('should support `components` (tr)', function () {
    let calls = 0

    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'|a|\n|-|\n|b|'}
          components={{
            tr(props) {
              const {node, ...rest} = props
              assert.ok(node)
              assert.equal(node.tagName, 'tr')
              calls++
              return <tr {...rest} />
            }
          }}
          remarkPlugins={[remarkGfm]}
        />
      ),
      '<table><thead><tr><th>a</th></tr></thead><tbody><tr><td>b</td></tr></tbody></table>'
    )

    assert.equal(calls, 2)
  })

  await t.test('should support `components` (td, th)', function () {
    let tdCalls = 0
    let thCalls = 0

    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'|a|\n|-|\n|b|'}
          components={{
            td(props) {
              const {node, ...rest} = props
              assert.ok(node)
              assert.equal(node.tagName, 'td')
              tdCalls++
              return <td {...rest} />
            },
            th(props) {
              const {node, ...rest} = props
              assert.ok(node)
              assert.equal(node.tagName, 'th')
              thCalls++
              return <th {...rest} />
            }
          }}
          remarkPlugins={[remarkGfm]}
        />
      ),
      '<table><thead><tr><th>a</th></tr></thead><tbody><tr><td>b</td></tr></tbody></table>'
    )

    assert.equal(tdCalls, 1)
    assert.equal(thCalls, 1)
  })

  await t.test('should pass `node` to components', function () {
    let calls = 0
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children="*a*"
          components={{
            em(props) {
              const {node, ...rest} = props
              assert.deepEqual(node, {
                type: 'element',
                tagName: 'em',
                properties: {},
                children: [
                  {
                    type: 'text',
                    value: 'a',
                    position: {
                      start: {line: 1, column: 2, offset: 1},
                      end: {line: 1, column: 3, offset: 2}
                    }
                  }
                ],
                position: {
                  start: {line: 1, column: 1, offset: 0},
                  end: {line: 1, column: 4, offset: 3}
                }
              })
              calls++
              return <em {...rest} />
            }
          }}
        />
      ),
      '<p><em>a</em></p>'
    )

    assert.equal(calls, 1)
  })

  await t.test('should support plugins (`remark-gfm`)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown children="a ~b~ c" remarkPlugins={[remarkGfm]} />
      ),
      '<p>a <del>b</del> c</p>'
    )
  })

  await t.test('should support plugins (`remark-toc`)', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'# a\n## Contents\n## b\n### c\n## d'}
          remarkPlugins={[remarkToc]}
        />
      ),
      `<h1>a</h1>
<h2>Contents</h2>
<ul>
<li><a href="#b">b</a>
<ul>
<li><a href="#c">c</a></li>
</ul>
</li>
<li><a href="#d">d</a></li>
</ul>
<h2>b</h2>
<h3>c</h3>
<h2>d</h2>`
    )
  })

  await t.test('should support aria properties', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="c" rehypePlugins={[plugin]} />),
      '<input id="a" aria-describedby="b" required=""/><p>c</p>'
    )

    function plugin() {
      /**
       * Transform.
       *
       * @param {Root} tree
       *   Tree to transform.
       * @returns {undefined}
       */
      return function (tree) {
        tree.children.unshift({
          type: 'element',
          tagName: 'input',
          properties: {id: 'a', ariaDescribedBy: ['b'], required: true},
          children: []
        })
      }
    }
  })

  await t.test('should support data properties', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="b" rehypePlugins={[plugin]} />),
      '<i data-whatever="a"></i><p>b</p>'
    )

    function plugin() {
      /**
       * Transform.
       *
       * @param {Root} tree
       *   Tree to transform.
       * @returns {undefined}
       */
      return function (tree) {
        tree.children.unshift({
          type: 'element',
          tagName: 'i',
          properties: {dataWhatever: 'a', dataIgnoreThis: undefined},
          children: []
        })
      }
    }
  })

  await t.test('should support comma separated properties', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="c" rehypePlugins={[plugin]} />),
      '<i accept="a, b"></i><p>c</p>'
    )

    function plugin() {
      /**
       * Transform.
       *
       * @param {Root} tree
       *   Tree to transform.
       * @returns {undefined}
       */
      return function (tree) {
        tree.children.unshift({
          type: 'element',
          tagName: 'i',
          properties: {accept: ['a', 'b']},
          children: []
        })
      }
    }
  })

  await t.test('should support `style` properties', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="a" rehypePlugins={[plugin]} />),
      '<i style="color:red;font-weight:bold"></i><p>a</p>'
    )

    function plugin() {
      /**
       * Transform.
       *
       * @param {Root} tree
       *   Tree to transform.
       * @returns {undefined}
       */
      return function (tree) {
        tree.children.unshift({
          type: 'element',
          tagName: 'i',
          properties: {style: 'color: red; font-weight: bold'},
          children: []
        })
      }
    }
  })

  await t.test(
    'should support `style` properties w/ vendor prefixes',
    function () {
      assert.equal(
        renderToStaticMarkup(
          <Markdown children="a" rehypePlugins={[plugin]} />
        ),
        '<i style="-ms-b:1;-webkit-c:2"></i><p>a</p>'
      )

      function plugin() {
        /**
         * Transform.
         *
         * @param {Root} tree
         *   Tree to transform.
         * @returns {undefined}
         */
        return function (tree) {
          tree.children.unshift({
            type: 'element',
            tagName: 'i',
            properties: {style: '-ms-b: 1; -webkit-c: 2'},
            children: []
          })
        }
      }
    }
  )

  await t.test('should support broken `style` properties', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="a" rehypePlugins={[plugin]} />),
      '<i></i><p>a</p>'
    )

    function plugin() {
      /**
       * Transform.
       *
       * @param {Root} tree
       *   Tree to transform.
       * @returns {undefined}
       */
      return function (tree) {
        tree.children.unshift({
          type: 'element',
          tagName: 'i',
          properties: {style: 'broken'},
          children: []
        })
      }
    }
  })

  await t.test('should support SVG elements', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="a" rehypePlugins={[plugin]} />),
      '<svg viewBox="0 0 500 500" xmlns="http://www.w3.org/2000/svg"><title>SVG `&lt;circle&gt;` element</title><circle cx="120" cy="120" r="100"></circle><path stroke-miterlimit="-1"></path></svg><p>a</p>'
    )

    function plugin() {
      /**
       * Transform.
       *
       * @param {Root} tree
       *   Tree to transform.
       * @returns {undefined}
       */
      return function (tree) {
        tree.children.unshift({
          type: 'element',
          tagName: 'svg',
          properties: {
            viewBox: '0 0 500 500',
            xmlns: 'http://www.w3.org/2000/svg'
          },
          children: [
            {
              type: 'element',
              tagName: 'title',
              properties: {},
              children: [{type: 'text', value: 'SVG `<circle>` element'}]
            },
            {
              type: 'element',
              tagName: 'circle',
              properties: {cx: '120', cy: '120', r: '100'},
              children: []
            },
            // `strokeMiterLimit` in hast, `strokeMiterlimit` in React.
            {
              type: 'element',
              tagName: 'path',
              properties: {strokeMiterLimit: -1},
              children: []
            }
          ]
        })
      }
    }
  })

  await t.test('should support comments (ignore them)', function () {
    const input = 'a'
    const actual = renderToStaticMarkup(
      <Markdown children={input} rehypePlugins={[plugin]} />
    )
    const expected = '<p>a</p>'
    assert.equal(actual, expected)

    function plugin() {
      /**
       * Transform.
       *
       * @param {Root} tree
       *   Tree to transform.
       * @returns {undefined}
       */
      return function (tree) {
        tree.children.unshift({type: 'comment', value: 'things!'})
      }
    }
  })

  await t.test('should support table cells w/ style', function () {
    assert.equal(
      renderToStaticMarkup(
        <Markdown
          children={'| a  |\n| :- |'}
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[plugin]}
        />
      ),
      '<table><thead><tr><th style="color:red;text-align:left">a</th></tr></thead></table>'
    )

    function plugin() {
      /**
       * Transform.
       *
       * @param {Root} tree
       *   Tree to transform.
       * @returns {undefined}
       */
      return function (tree) {
        visit(tree, 'element', function (node) {
          if (node.tagName === 'th') {
            node.properties = {...node.properties, style: 'color: red'}
          }
        })
      }
    }
  })

  await t.test('should not fail on a plugin replacing `root`', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children="a" rehypePlugins={[plugin]} />),
      ''
    )

    function plugin() {
      /**
       * Transform.
       *
       * @returns {Root}
       *   New tree.
       */
      return function () {
        // @ts-expect-error: check how non-roots are handled.
        return {type: 'comment', value: 'things!'}
      }
    }
  })
})

test('MarkdownAsync', async function (t) {
  await t.test('should support `MarkdownAsync` (1)', async function () {
    assert.throws(function () {
      renderToStaticMarkup(<MarkdownAsync children={'a'} />)
    }, /A component suspended while responding to synchronous input/)
  })

  await t.test('should support `MarkdownAsync` (2)', async function () {
    const stream = new PassThrough()

    renderToPipeableStream(<MarkdownAsync children={'a'} />).pipe(stream)

    assert.equal(await text(stream), '<p>a</p>')
  })

  await t.test(
    'should support async plugins w/ `MarkdownAsync` (`rehype-starry-night`)',
    async function () {
      const stream = new PassThrough()

      renderToPipeableStream(
        <MarkdownAsync
          children={'```js\nconsole.log(3.14)'}
          rehypePlugins={[rehypeStarryNight]}
        />
      ).pipe(stream)

      assert.equal(
        await text(stream),
        '<pre><code class="language-js"><span class="pl-en">console</span>.<span class="pl-c1">log</span>(<span class="pl-c1">3.14</span>)\n</code></pre>'
      )
    }
  )
})

// Note: hooks are not supported on the “server”.
test('MarkdownHooks', async function (t) {
  await t.test('should support `MarkdownHooks`', async function () {
    const plugin = deferPlugin()
    const result = render(
      <MarkdownHooks children={'a'} rehypePlugins={[plugin.plugin]} />
    )

    assert.equal(result.container.innerHTML, '')

    plugin.resolve()

    await waitFor(function () {
      assert.notEqual(result.container.innerHTML, '')
    })

    assert.equal(result.container.innerHTML, '<p>a</p>')
  })

  await t.test(
    'should support async plugins w/ `MarkdownHooks` (`rehype-starry-night`)',
    async function () {
      const plugin = deferPlugin()
      const result = render(
        <MarkdownHooks
          children={'```js\nconsole.log(3.14)'}
          rehypePlugins={[plugin.plugin, rehypeStarryNight]}
        />
      )

      assert.equal(result.container.innerHTML, '')

      plugin.resolve()

      await waitFor(function () {
        assert.notEqual(result.container.innerHTML, '')
      })

      assert.equal(
        result.container.innerHTML,
        '<pre><code class="language-js"><span class="pl-en">console</span>.<span class="pl-c1">log</span>(<span class="pl-c1">3.14</span>)\n</code></pre>'
      )
    }
  )

  await t.test('should support `fallback`', async function () {
    const plugin = deferPlugin()
    const result = render(
      <MarkdownHooks
        children={'a'}
        fallback="Loading"
        rehypePlugins={[plugin.plugin]}
      />
    )

    assert.equal(result.container.innerHTML, 'Loading')

    plugin.resolve()

    await waitFor(function () {
      assert.notEqual(result.container.innerHTML, 'Loading')
    })

    assert.equal(result.container.innerHTML, '<p>a</p>')
  })

  await t.test('should support plugins that error', async function () {
    const plugin = deferPlugin()
    const result = render(
      <ErrorBoundary>
        <MarkdownHooks children={'a'} rehypePlugins={[plugin.plugin]} />
      </ErrorBoundary>
    )

    assert.equal(result.container.innerHTML, '')

    console.info('\nNote: the below error (`Error: rejected`) is expected.\n')

    plugin.reject(new Error('rejected'))

    await waitFor(function () {
      assert.notEqual(result.container.innerHTML, '')
    })

    console.info('Note: the above error (`Error: rejected`) was expected.')

    assert.equal(result.container.innerHTML, 'Error: rejected')
  })

  await t.test('should support rerenders', async function () {
    const pluginA = deferPlugin()
    const pluginB = deferPlugin()

    const result = render(
      <MarkdownHooks children={'a'} rehypePlugins={[pluginA.plugin]} />
    )

    assert.equal(result.container.innerHTML, '')

    result.rerender(
      <MarkdownHooks children={'b'} rehypePlugins={[pluginB.plugin]} />
    )

    assert.equal(result.container.innerHTML, '')

    pluginA.resolve()
    pluginB.resolve()

    await waitFor(function () {
      assert.notEqual(result.container.innerHTML, '')
    })

    assert.equal(result.container.innerHTML, '<p>b</p>')
  })
})

/**
 * Create an async unified plugin that waits until a promise is resolved or
 * rejected from the outside.
 *
 * @returns {DeferredPlugin}
 *   Deferred plugin object.
 */
function deferPlugin() {
  /** @type {(error: Error) => void} */
  let hoistedReject
  /** @type {() => void} */
  let hoistedResolve
  /** @type {Promise<void>} */
  const promise = new Promise(function (resolve, reject) {
    hoistedResolve = resolve
    hoistedReject = reject
  })

  return {
    plugin() {
      return function () {
        return promise
      }
    },
    reject(error) {
      hoistedReject(error)
    },
    resolve() {
      hoistedResolve()
    }
  }
}

/**
 * Basic error boundary.
 */
class ErrorBoundary extends Component {
  state = {
    /**
     * @type {Error | undefined}
     *   Error.
     */
    error: undefined
  }

  /**
   * Basic error boundary.
   *
   * @param {Error} error
   *   Problem.
   * @returns {undefined}
   *   Nothing.
   */
  componentDidCatch(error) {
    this.setState({error})
  }

  render() {
    const props = /** @type {{children: ReactNode}} */ (this.props)

    return this.state.error ? String(this.state.error) : props.children
  }
}

test('forms', async function (t) {
  /** @type {JsonSchema} */
  const schema = {
    type: 'object',
    properties: {
      age: {type: 'integer'},
      name: {type: 'string', minLength: 3},
      personal: {type: 'object', properties: {height: {type: 'number'}}},
      nationality: {type: 'string', enum: ['DE', 'IT']},
      properties: {type: 'object', properties: {x: {type: 'string'}}}
    }
  }
  const age = '<!-- {"path": "#/age"} -->'
  const name = '<!-- {"path": "#/name"} -->'

  await t.test('should leave markers alone w/o `schema`, `data`', function () {
    assert.equal(
      renderToStaticMarkup(<Markdown children={'a ' + name} />),
      '<p>a &lt;!-- {&quot;path&quot;: &quot;#/name&quot;} --&gt;</p>'
    )
  })

  await t.test('should render a field between markdown', function () {
    const {container} = render(
      <Markdown
        children={'# a\n\n' + name + '\n\n*b*'}
        data={{name: 'Alice'}}
        schema={schema}
      />
    )
    assert.equal(container.querySelector('h1')?.textContent, 'a')
    assert.equal(container.querySelector('label')?.textContent, 'Name')
    assert.equal(container.querySelector('input')?.value, 'Alice')
    assert.equal(container.querySelector('em')?.textContent, 'b')
  })

  await t.test('should support nested paths and enums', function () {
    const {container} = render(
      <Markdown
        children={
          '<!-- {"path": "#/personal/height"} -->\n' +
          '<!-- {"path": "#/nationality"} -->'
        }
        data={{nationality: 'IT', personal: {height: 1.8}}}
        schema={schema}
      />
    )
    assert.equal(container.querySelector('input')?.value, '1.8')
    assert.equal(container.querySelector('select')?.value, 'IT')
  })

  await t.test('should support scopes of JSON Forms', function () {
    const {container} = render(
      <Markdown
        children={
          '<!-- {"scope": "#/properties/personal/properties/height"} -->\n' +
          '<!-- {"scope": "#/properties/nationality"} -->'
        }
        data={{nationality: 'IT', personal: {height: 1.8}}}
        schema={schema}
      />
    )
    assert.equal(container.querySelector('input')?.value, '1.8')
    assert.equal(container.querySelector('select')?.value, 'IT')
  })

  await t.test('should prefer `path` over `scope`', function () {
    const {container} = render(
      <Markdown
        children={'<!-- {"path": "#/age", "scope": "#/properties/name"} -->'}
        data={{age: 3, name: 'Alice'}}
        schema={schema}
      />
    )
    assert.equal(container.querySelector('label')?.textContent, 'Age')
    assert.equal(container.querySelector('input')?.value, '3')
  })

  await t.test('should support a property named `properties`', function () {
    const {container} = render(
      <Markdown
        children={'<!-- {"path": "#/properties/x"} -->'}
        data={{properties: {x: 'y'}}}
        schema={schema}
      />
    )
    assert.equal(container.querySelector('input')?.value, 'y')
  })

  await t.test('should use a `div` for paragraphs with fields', function () {
    const {container} = render(
      <Markdown children={'a **' + name + '** b\n\nc'} schema={schema} />
    )
    assert.equal(container.querySelectorAll(':scope p input').length, 0)
    assert.equal(
      container.querySelectorAll(':scope div > strong input').length,
      1
    )
    assert.equal(container.querySelector('p')?.textContent, 'c')
  })

  await t.test('should support several markers on a line', function () {
    const {container} = render(
      <Markdown children={name + ' x ' + age + ' y'} schema={schema} />
    )
    assert.equal(container.querySelectorAll('input').length, 2)
    assert.match(container.textContent, / x /)
    assert.match(container.textContent, / y$/)
  })

  await t.test('should support fields in GFM tables', function () {
    const {container} = render(
      <Markdown
        children={'| a |\n| - |\n| ' + name + ' |'}
        remarkPlugins={[remarkGfm]}
        schema={schema}
      />
    )
    assert.equal(container.querySelectorAll(':scope td input').length, 1)
  })

  await t.test('should support `skipHtml`', function () {
    const {container} = render(
      <Markdown children={name + ' x\n\n<!-- y -->'} schema={schema} skipHtml />
    )
    assert.equal(container.querySelectorAll('input').length, 1)
    assert.doesNotMatch(container.textContent, /[xy]/)
  })

  await t.test('should support `rehype-raw`', function () {
    const {container} = render(
      <Markdown
        children={'<section>' + name + '</section>\n\n<!-- y -->'}
        rehypePlugins={[rehypeRaw]}
        schema={schema}
      />
    )
    assert.equal(container.querySelectorAll(':scope section input').length, 1)
  })

  await t.test('should keep fields w/ `allowedElements`', function () {
    const {container} = render(
      <Markdown allowedElements={['p']} children={name} schema={schema} />
    )
    assert.equal(container.querySelectorAll('input').length, 1)
  })

  await t.test('should treat other comments as before', function () {
    const comments = [
      '<!-- a -->',
      '<!-- null -->',
      '<!-- 1 -->',
      '<!-- {} -->',
      '<!-- {"scope": 1} -->',
      '<!-- {"scope": "a"} -->',
      '<!-- {"path": 1} -->',
      '<!-- {"path": "a"} -->'
    ].join('\n')
    const {container} = render(<Markdown children={comments} schema={schema} />)
    assert.equal(container.textContent, comments)
  })

  await t.test('should use controls in `uischema`', function () {
    /** @type {UISchemaElement & {elements: Array<unknown>}} */
    const uischema = {
      type: 'VerticalLayout',
      elements: [
        {type: 'Label', text: 'x'},
        {
          type: 'HorizontalLayout',
          elements: [
            {
              type: 'Control',
              label: 'Full name',
              options: {multi: true},
              scope: '#/properties/name'
            }
          ]
        }
      ]
    }
    const {container} = render(
      <Markdown
        children={name + '\n' + age}
        schema={schema}
        uischema={uischema}
      />
    )
    const labels = [...container.querySelectorAll('label')].map(function (d) {
      return d.textContent
    })
    assert.deepEqual(labels, ['Full name', 'Age'])
    assert.equal(container.querySelectorAll('textarea').length, 1)
  })

  await t.test('should support `null` as `data`', async function () {
    /** @type {FormChange | undefined} */
    let change
    const {container} = render(
      <Markdown
        children={name}
        data={null}
        onChange={function (d) {
          change = d
        }}
        schema={schema}
      />
    )
    const input = container.querySelector('input')
    assert.ok(input)
    fireEvent.change(input, {target: {value: 'Alice'}})
    await waitFor(function () {
      assert.deepEqual(change?.data, {name: 'Alice'})
    })
  })

  await t.test('should support `renderers`', async function () {
    /** @type {FormChange | undefined} */
    let change
    const renderers = [
      ...vanillaRenderers,
      {
        renderer: withJsonFormsControlProps(function (props) {
          return (
            <button
              type="button"
              onClick={function () {
                props.handleChange(props.path, 'Bob')
              }}
            >
              {props.label}
            </button>
          )
        }),
        tester: rankWith(10, isStringControl)
      }
    ]
    const {container} = render(
      <Markdown
        children={name + '\n' + age}
        renderers={renderers}
        schema={schema}
        onChange={function (d) {
          change = d
        }}
      />
    )
    const button = container.querySelector('button')
    assert.ok(button)
    assert.equal(button.textContent, 'Name')
    assert.equal(container.querySelectorAll('input').length, 1)
    fireEvent.click(button)
    await waitFor(function () {
      assert.deepEqual(change?.data, {name: 'Bob'})
    })
  })

  await t.test('should throw w/ old, object, `renderers`', function () {
    assert.throws(function () {
      // @ts-expect-error: check how the runtime handles the old `renderers`.
      renderToStaticMarkup(<Markdown children="a" renderers={{}} />)
    }, /Unexpected `renderers` prop, use `components` instead/)
  })

  await t.test('should support missing `renderers`, `cells`', function () {
    const {container} = render(
      <Markdown
        cells={undefined}
        children={name}
        renderers={undefined}
        schema={schema}
      />
    )
    assert.equal(container.querySelectorAll('input').length, 1)
  })

  await t.test('should support `cells`', function () {
    const cells = [
      {
        cell: withJsonFormsCellProps(function (props) {
          return <output>{props.path}</output>
        }),
        tester: rankWith(10, isStringControl)
      }
    ]
    const {container} = render(
      <Markdown cells={cells} children={name} schema={schema} />
    )
    assert.equal(container.querySelector('label')?.textContent, 'Name')
    assert.equal(container.querySelector('output')?.textContent, 'name')
  })

  await t.test('should always show descriptions', function () {
    const {container} = render(
      <Markdown
        children={'<!-- {"path": "#/a"} -->\n<!-- {"path": "#/b"} -->'}
        schema={{
          type: 'object',
          properties: {
            a: {type: 'string', description: 'Hint a'},
            b: {type: 'string', description: 'Hint b'}
          }
        }}
        uischema={{
          type: 'Control',
          options: {showUnfocusedDescription: false},
          scope: '#/properties/b'
        }}
      />
    )
    assert.match(container.textContent, /Hint a/)
    // A control can still hide it.
    assert.doesNotMatch(container.textContent, /Hint b/)
  })

  await t.test('should generate a schema from `data`', function () {
    const {container} = render(<Markdown children={name} data={{name: 'a'}} />)
    assert.equal(container.querySelector('input')?.value, 'a')
  })

  await t.test('should call `onChange` and share state', async function () {
    /** @type {FormChange | undefined} */
    let change
    const {container} = render(
      <Markdown
        children={name + '\n\na\n\n' + name + '\n' + age}
        data={{age: 1}}
        onChange={function (d) {
          change = d
        }}
        schema={schema}
      />
    )
    const inputs = container.querySelectorAll('input')
    fireEvent.change(inputs[0], {target: {value: 'ab'}})

    await waitFor(function () {
      assert.deepEqual(change?.data, {age: 1, name: 'ab'})
    })
    assert.equal(change?.errors?.length, 1)
    assert.match(container.textContent, /fewer than 3 characters/)
    assert.equal(inputs[1].value, 'ab')
  })

  await t.test('should keep fields and data when editing', async function () {
    const data = {}
    const {container, rerender} = render(
      <Markdown children={'a\n\n' + name} data={data} schema={schema} />
    )
    const input = container.querySelector('input')
    assert.ok(input)
    fireEvent.change(input, {target: {value: 'Alice'}})
    rerender(
      <Markdown children={'# b\n\nc\n\n' + name} data={data} schema={schema} />
    )
    assert.equal(container.querySelector('input'), input)
    assert.equal(input.value, 'Alice')
    rerender(<Markdown children={age} data={data} schema={schema} />)
    assert.equal(container.querySelector('label')?.textContent, 'Age')
  })

  await t.test('should support SSR and `MarkdownAsync`', async function () {
    const chunks = text(
      renderToPipeableStream(
        <MarkdownAsync children={name} data={{name: 'Al'}} schema={schema} />
      ).pipe(new PassThrough())
    )
    assert.match(await chunks, /<input[^>]+value="Al"/)
  })

  await t.test('should support `MarkdownHooks`', async function () {
    const {container} = render(
      <MarkdownHooks children={name} schema={schema} />
    )
    await waitFor(function () {
      assert.equal(container.querySelectorAll('input').length, 1)
    })
  })
})

test('definitions', async function (t) {
  const age =
    '<!-- {"path": "#/age", "schema": {"type": "integer", "title": "Your age", "minimum": 0}, "required": true} -->'

  await t.test('should collect definitions with `getSchema`', function () {
    assert.deepEqual(
      getSchema(
        [
          age,
          '<!-- {"path": "#/age", "schema": {"type": "string"}} -->',
          '',
          'a <!-- {"path": "#/person/email", "schema": {"type": "string", "title": "Email", "description": "Work email", "format": "email", "enum": ["a@b.c"], "default": "a@b.c", "minLength": 3, "maxLength": 99}} --> b',
          '',
          '<!-- {"scope": "#/properties/person/properties/size", "schema": {"type": "number", "minimum": 0.5, "maximum": 3, "enum": [1, 1.5]}, "required": "yes"} -->'
        ].join('\n')
      ),
      {
        type: 'object',
        properties: {
          age: {type: 'integer', title: 'Your age', minimum: 0},
          person: {
            type: 'object',
            properties: {
              email: {
                type: 'string',
                title: 'Email',
                description: 'Work email',
                format: 'email',
                enum: ['a@b.c'],
                default: 'a@b.c',
                minLength: 3,
                maxLength: 99
              },
              size: {type: 'number', enum: [1, 1.5], minimum: 0.5, maximum: 3}
            }
          }
        },
        required: ['age']
      }
    )
  })

  await t.test('should keep only supported keywords', function () {
    /** @type {Array<[string, JsonSchema | undefined]>} */
    const cases = [
      ['"string"', undefined],
      ['{}', undefined],
      ['{"type": 1}', undefined],
      ['{"type": "object", "properties": {}}', undefined],
      ['{"type": ["string", "null"]}', undefined],
      [
        '{"type": "boolean", "title": 1, "enum": [true], "default": true, "minimum": 1}',
        {type: 'boolean', default: true}
      ],
      [
        '{"type": "integer", "enum": [1, 1.5], "default": 2, "minimum": 1e400}',
        {type: 'integer', default: 2}
      ],
      [
        '{"type": "number", "format": "date", "default": "x", "minLength": 1}',
        {type: 'number'}
      ],
      [
        '{"type": "string", "$ref": "#", "enum": [], "format": "regex", "maximum": 1, "maxLength": 1.5, "minLength": -1, "pattern": "(a+)+$"}',
        {type: 'string'}
      ],
      ['{"type": "string", "enum": "a", "format": 1}', {type: 'string'}]
    ]

    assert.deepEqual(
      cases.map(function ([input]) {
        return getSchema('<!-- {"path": "#/x", "schema": ' + input + '} -->')
          .properties?.x
      }),
      cases.map(function ([, expected]) {
        return expected
      })
    )
  })

  await t.test('should not define properties of other things', function () {
    assert.deepEqual(
      getSchema(
        [
          '<!-- {"scope": "#/properties/a/items", "schema": {"type": "string"}} -->',
          '<!-- {"scope": "#/properties", "schema": {"type": "string"}} -->',
          '<!-- {"path": "#/b", "required": true} -->'
        ].join('\n')
      ),
      {type: 'object', properties: {}}
    )
  })

  await t.test('should let the given schema win', function () {
    /** @type {JsonSchema} */
    const schema = {
      type: 'object',
      properties: {
        age: {type: 'string'},
        list: {type: 'array'},
        other: {$ref: '#/definitions/other'},
        person: {type: 'object'}
      },
      required: ['name']
    }
    const copy = structuredClone(schema)
    const result = getSchema(
      [
        age,
        '<!-- {"path": "#/list/x", "schema": {"type": "string"}} -->',
        '<!-- {"path": "#/other/x", "schema": {"type": "string"}} -->',
        '<!-- {"path": "#/person/x", "schema": {"type": "string"}} -->',
        '<!-- {"path": "#/name", "schema": {"type": "string"}, "required": true} -->'
      ].join('\n'),
      schema
    )

    assert.deepEqual(schema, copy)
    assert.deepEqual(result, {
      type: 'object',
      properties: {
        ...copy.properties,
        name: {type: 'string'},
        person: {type: 'object', properties: {x: {type: 'string'}}}
      },
      required: ['name']
    })
    assert.equal(getSchema('a', schema), schema)
    assert.deepEqual(getSchema(age, {}), {
      properties: {age: {type: 'integer', title: 'Your age', minimum: 0}},
      required: ['age']
    })
  })

  await t.test('should support escaped and odd names', function () {
    const result = getSchema(
      [
        '<!-- {"path": "#/a~1b", "schema": {"type": "string"}} -->',
        '<!-- {"path": "#/__proto__/x", "schema": {"type": "string"}} -->'
      ].join('\n')
    )
    assert.deepEqual(result.properties?.['a/b'], {type: 'string'})
    assert.ok(result.properties)
    assert.ok(Object.hasOwn(result.properties, '__proto__'))
    assert.equal(
      /** @type {unknown} */ (Object.getPrototypeOf(result.properties)),
      /** @type {unknown} */ (Object.getPrototypeOf({}))
    )
  })

  await t.test('should render fields without a schema', async function () {
    /** @type {FormChange | undefined} */
    let change
    const {container} = render(
      <Markdown
        children={'a\n\n' + age + '\n\n<!-- {"path": "#/age"} -->'}
        onChange={function (d) {
          change = d
        }}
      />
    )
    const inputs = container.querySelectorAll('input')
    assert.equal(inputs.length, 2)
    const label = container.querySelector('label')
    assert.ok(label)
    assert.match(label.textContent, /^Your age/)
    fireEvent.change(inputs[1], {target: {value: '-1'}})
    await waitFor(function () {
      assert.deepEqual(change?.data, {age: -1})
      assert.equal(change?.errors?.[0]?.keyword, 'minimum')
    })
    fireEvent.change(inputs[0], {target: {value: ''}})
    await waitFor(function () {
      assert.deepEqual(change?.data, {})
      assert.equal(change?.errors?.[0]?.keyword, 'required')
    })
  })

  await t.test('should add definitions to `data`', function () {
    const {container} = render(
      <Markdown
        children={'<!-- {"path": "#/name"} -->\n' + age}
        data={{name: 'a'}}
      />
    )
    assert.equal(container.querySelectorAll('input').length, 2)
    assert.equal(container.querySelector('input')?.value, 'a')
  })

  await t.test('should keep the form when rendering again', function () {
    const {container, rerender} = render(<Markdown children={age} />)
    const input = container.querySelector('input')
    assert.ok(input)
    fireEvent.change(input, {target: {value: '3'}})
    rerender(<Markdown children={'# b\n\n' + age} />)
    assert.equal(container.querySelector('input'), input)
    assert.equal(input.value, '3')
  })

  await t.test('should support options per field', function () {
    const renderers = [
      ...vanillaRenderers,
      {
        renderer: withJsonFormsControlProps(function (props) {
          return <output>{JSON.stringify(props.uischema.options)}</output>
        }),
        tester: rankWith(10, isStringControl)
      }
    ]
    const {container} = render(
      <Markdown
        children={[
          '<!-- {"path": "#/name", "schema": {"type": "string"}, "options": {"multi": true, "__proto__": {"x": 1}, "list": ["a", 1, false], "bad": [{}], "big": 1e400, "nested": {"a": 1}}} -->',
          '<!-- {"path": "#/name"} -->',
          '<!-- {"path": "#/name", "options": {"bad": null}} -->',
          '<!-- {"path": "#/name", "options": ["a"]} -->'
        ].join('\n')}
        renderers={renderers}
        uischema={{
          type: 'Control',
          options: {multi: false, trim: true},
          scope: '#/properties/name'
        }}
      />
    )
    assert.deepEqual(
      [...container.querySelectorAll('output')].map(function (d) {
        return d.textContent
      }),
      [
        '{"multi":true,"trim":true,"list":["a",1,false]}',
        '{"multi":false,"trim":true}',
        '{"multi":false,"trim":true}',
        '{"multi":false,"trim":true}'
      ]
    )
  })

  await t.test('should escape `-->` in definitions', function () {
    const {container} = render(
      <Markdown
        children={String.raw`<!-- {"path": "#/a", "schema": {"type": "string", "title": "a \u002D-\u003e b"}} -->`}
      />
    )
    assert.equal(container.querySelector('label')?.textContent, 'a --> b')
  })
})
