"""Build the frozen release, then replace only the two English tool articles."""
from pathlib import Path
import hashlib
import html
import json
import runpy

P = Path(__file__).resolve().parent


def element(tag, value):
    return f'<{tag}>{html.escape(value)}</{tag}>'


def cleaner_article(copy):
    how = copy['howTo']
    example = copy['example']
    source = example['source']
    parts = [
        element('p', copy['intro']),
        '<h2 id="how-it-works">' + html.escape(how['title']) + '</h2>',
        '<ol>' + ''.join(element('li', step) for step in how['steps']) + '</ol>',
        element('h2', example['title']),
        '<p>Source: ' + html.escape(source['author']) + ', ' + element('cite', source['work'])
        + f' (<a href="{html.escape(source["href"])}">{html.escape(source["linkText"])}</a>).</p>',
        element('pre', source['original']),
        element('p', example['sourceNote']),
        element('p', example['instructions']),
        element('h3', example['inputLabel']),
        element('pre', example['input']),
        '<ul>' + ''.join(element('li', item) for item in example['whitespaceGuide']) + '</ul>',
    ]
    for result in example['results']:
        parts.extend([element('h3', result['label']), element('pre', result['output']), element('p', result['note'])])
    parts.append(element('p', example['preservationNote']))
    return parts, copy['faqTitle'], copy['returnLink']


def repeater_article(copy):
    example = copy['example']
    parts = [
        '<h2 id="how-it-works">' + html.escape(copy['how_title']) + '</h2>',
        element('p', copy['how']),
        element('h2', example['title']),
        element('p', example['instructions']),
        element('h3', example['input_label']),
        element('pre', example['input']),
        element('h3', example['output_label']),
        element('pre', example['output']),
        element('p', example['explanation']),
    ]
    return parts, copy['faq_title'], copy['return_link']


def render_page(page, input_id, render):
    copy = json.loads((P / 'content' / f'{page}-en.json').read_text(encoding='utf-8'))
    target = P / 'dist' / f'{page}.html'
    original = target.read_bytes().decode('utf-8')
    before, opening, rest = original.partition('<article id="tool-article">')
    _, closing, after = rest.partition('</article>')
    if not opening or not closing or opening in rest:
        raise ValueError(f'TEXT_ARTICLE_BOUNDARY_CHANGED {page}')
    parts, faq_title, link = render(copy)
    if link['href'] != f'#{input_id}' or before.count(f'id="{input_id}"') != 1:
        raise ValueError(f'TEXT_TOOL_ANCHOR_CHANGED {page}')
    parts.append(element('h2', faq_title))
    for item in copy['faq']:
        parts.extend([element('h3', item['q']), element('p', item['a'])])
    parts.append(f'<p><a href="{html.escape(link["href"])}">{html.escape(link["text"])}</a></p>')
    # Join without indenting or splitting the literal whitespace inside <pre>.
    return target, (before + opening + ''.join(parts) + closing + after).encode('utf-8')


def build():
    runpy.run_path(str(P / 'build-power.py'))['build']()
    pages = [
        render_page('text-cleaner', 'clean-input', cleaner_article),
        render_page('text-repeater', 'repeat-input', repeater_article),
    ]
    manifest_path = P / 'build-manifest-zalgo.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    for target, payload in pages:
        if target.name not in manifest['files']:
            raise ValueError(f'TEXT_ARTICLE_NOT_IN_MANIFEST {target.name}')
        manifest['files'][target.name] = hashlib.sha256(payload).hexdigest()
    for target, payload in pages:
        target.write_bytes(payload)
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding='utf-8')


if __name__ == '__main__':
    build()
