import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { expect, it } from 'vitest'
import { commentMarkdownParsePlugins } from './comment-markdown-parse-plugins'

type Node = { type: string; value?: string; url?: string; children?: Node[] }

function inline(markdown: string): string {
  const processor = unified().use(remarkParse).use(commentMarkdownParsePlugins)
  const show = (node: Node): string => {
    const children = (node.children ?? []).map(show).join('')
    if (node.type === 'text') {
      return node.value ?? ''
    }
    return node.type === 'link' ? `link(${node.url})` : `${node.type}(${children})`
  }
  return show(processor.runSync(processor.parse(markdown), markdown))
}

it('pairs emphasis around a bare url cut at CJK punctuation', () => {
  expect(inline('下载：**https://example.com/ujes/**（2026-10-23 已上线）。')).toBe(
    'root(paragraph(下载：strong(link(https://example.com/ujes/))（2026-10-23 已上线）。))'
  )
  expect(inline('_https://a.com/x_。***https://b.com/y***、')).toBe(
    'root(paragraph(emphasis(link(https://a.com/x))。emphasis(strong(link(https://b.com/y)))、))'
  )
  expect(inline('见_https://example.com/a_。')).toBe(
    'root(paragraph(见_link(https://example.com/a)_。))'
  )
  expect(inline('**https://a.com/x&ast;&ast;（y）_https://b.com/z&lowbar;。')).toBe(
    'root(paragraph(**link(https://a.com/x)**（y）_link(https://b.com/z)_。))'
  )
})

it('excludes closing ASCII parentheses before attached non-ASCII prose', () => {
  expect(inline('총계 탭 시안(https://claude.ai/artifact/X7u2W9Fvkvu8WhiEnFKZeE)대로 구현')).toBe(
    'root(paragraph(총계 탭 시안(link(https://claude.ai/artifact/X7u2W9Fvkvu8WhiEnFKZeE))대로 구현))'
  )
  expect(inline('https://example.com/Foo_(bar)・baz')).toBe(
    'root(paragraph(link(https://example.com/Foo_(bar)・baz)))'
  )
  expect(inline('(https://en.wikipedia.org/wiki/Foo_(bar))대로')).toBe(
    'root(paragraph((link(https://en.wikipedia.org/wiki/Foo_(bar)))대로))'
  )
})

it.each([
  ['(https://x.com/a)は', 'root(paragraph((link(https://x.com/a))は))'],
  ['(https://x.com/a)的', 'root(paragraph((link(https://x.com/a))的))'],
  ['(https://x.com/a)🙂', 'root(paragraph((link(https://x.com/a))🙂))'],
  ['"https://x.com/a"는', 'root(paragraph("link(https://x.com/a)"는))'],
  ["'https://x.com/a'는", "root(paragraph('link(https://x.com/a)'는))"],
  ['(see https://x.com/a)대로', 'root(paragraph((see link(https://x.com/a))대로))'],
  ['((https://x.com/a))대로', 'root(paragraph(((link(https://x.com/a)))대로))'],
  ['(https://x.com/(a))대로', 'root(paragraph((link(https://x.com/(a)))대로))'],
  ['https://x.com/a_(b)c)대로', 'root(paragraph(link(https://x.com/a_(b)c))대로))'],
  ['시안(www.x.com/a)대로', 'root(paragraph(시안(link(http://www.x.com/a))대로))'],
  ['(**https://x.com/a**)대로', 'root(paragraph((strong(link(https://x.com/a)))대로))'],
  [
    'https://a.com。시안(https://b.com/x)대로',
    'root(paragraph(link(https://a.com)。시안(link(https://b.com/x))대로))'
  ],
  ['**https://x.com/a**대로', 'root(paragraph(strong(link(https://x.com/a))대로))'],
  ['*https://x.com/a*는', 'root(paragraph(emphasis(link(https://x.com/a))는))'],
  ['***https://x.com/a***の', 'root(paragraph(emphasis(strong(link(https://x.com/a)))の))'],
  ['https://x.com/a**대로', 'root(paragraph(link(https://x.com/a)**대로))']
])('ends a url glued to CJK or emoji prose at its closer: %s', (markdown, expected) => {
  expect(inline(markdown)).toBe(expected)
})

it.each([
  'https://x.com/Foo_(bar)대로',
  'https://x.com/path?q=(a)대로',
  'https://x.com/a)/(bar)の',
  'https://example.com/(https://b.com/x)の',
  'https://x.com/a*b대로'
])('keeps a url whose parens balance before CJK text whole: %s', (markdown) => {
  expect(inline(markdown)).toBe(`root(paragraph(link(${markdown})))`)
})
