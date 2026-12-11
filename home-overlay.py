"""Homepage-only overlay applied after the frozen product build."""
from pathlib import Path
import re

P = Path(__file__).resolve().parent


def replace_once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('HOME_OVERLAY_ANCHOR_CHANGED: ' + old)
    return source.replace(old, new, 1)


def section(source, anchor):
    match = re.search(r'<section id="' + re.escape(anchor) + r'">.*?</section>', source, re.DOTALL)
    if not match:
        raise ValueError('HOME_OVERLAY_SECTION_MISSING: ' + anchor)
    return match.group()


def apply(dist):
    target = dist / 'index.html'
    page = target.read_text(encoding='utf-8')
    page = replace_once(page, '<body>', '<body data-home-copy>')
    page = replace_once(page, '<section id="copy" class="generator"', '<section id="copy" tabindex="-1" class="generator"')
    page = replace_once(page, 'Click to copy blank characters, then paste where you need them.',
                        'Use this invisible character copy and paste tool to copy the exact quantity you need.')
    page = replace_once(page, '<p data-copy="tool.quick.label" class="eyebrow">Copy blank text</p>',
                        '<p class="eyebrow">Choose a quantity and copy</p>')

    # Promote the original form and status ahead of the shortcuts without changing their bindings.
    quick_start = page.index('<div class="quick">')
    form_start = page.index('<form id="copy-form"', quick_start)
    result_start = page.index('<div class="result-card">', form_start)
    shortcuts = page[quick_start:form_start]
    form_and_status = page[form_start:result_start]
    page = page[:quick_start] + form_and_status + shortcuts + page[result_start:]
    page = replace_once(page, '<form id="copy-form" novalidate class="custom">',
                        '<form id="copy-form" novalidate>')

    page = replace_once(page, '>Paste here to try it</h2>', '>Check what you copied</h2>')
    page = replace_once(page, 'Paste manually with your device. This checks only this field, not another app.',
                        'Paste into this field yourself and compare the U+3164 count with the quantity you copied. The check runs in your browser without reading the clipboard on its own or sending your text anywhere.')
    definition = section(page, 'definition')
    how = section(page, 'how-it-works')
    # Move the checking guidance before the definition without assuming adjacency.
    page = replace_once(page, how, '')
    page = replace_once(page, definition,
                        '<section id="how-it-works"><h2>How to check blank text before you paste elsewhere</h2>'
                        '<p>For blank text copy and paste, a blank-looking field is not enough to tell whether the copy worked. '
                        'If the checker shows the expected number of U+3164 characters and no extra text, '
                        'the text you pasted here matches what the tool generated.</p></section>' + definition)
    trouble = section(page, 'troubleshooting')
    page = replace_once(page, trouble, replace_once(
        trouble, 'If blank text disappears, respect that app’s rules rather than trying to bypass them.',
        'If the local count is wrong, clear the check field, copy again once the previous attempt has finished, '
        'and paste again. If the count is right here but the receiving app still removes or rejects the text, '
        'use a format the app supports or leave the field empty if allowed.'))
    page = replace_once(page, '</main>', '<p><a class="return" href="#copy">Back to the copy tool</a></p></main>')

    # Keep the accepted worker's existing asset URLs. The generated UI has one
    # opt-in branch, enabled only by the marker in the root HTML above.
    ui_target = dist / 'ui.mjs'
    ui = ui_target.read_text(encoding='utf-8')
    ui = replace_once(ui, "if($('#generated')){", "if($('#generated')){\n const homeCopy = document.body.hasAttribute('data-home-copy');")
    ui = replace_once(ui, "  set(pasteSummary,result.error?'inspector.state.too_long':'inspector.summary.'+user.kind,user);",
                      "  if(homeCopy&&!result.error){\n"
                      "   pasteSummary.dataset.copy='inspector.summary.'+user.kind;\n"
                      "   const text=homePasteMessage(inspection.value,user);\n"
                      "   if(pasteSummary.textContent!==text)pasteSummary.textContent=text;\n"
                      "  }else set(pasteSummary,result.error?'inspector.state.too_long':'inspector.summary.'+user.kind,user);")
    ui = replace_once(ui, '  set(status,block,{quantity:s.snapshot.quantity});',
                      "  if(homeCopy&&block==='tool.state.pending'){\n"
                      "   status.dataset.copy=block;\n"
                      "   const text='Copying… Wait for confirmation before checking the result.';\n"
                      "   if(status.textContent!==text)status.textContent=text;\n"
                      "  }else set(status,block,{quantity:s.snapshot.quantity});")
    addition = (P / 'app/src/home-copy-check.mjs').read_text(encoding='utf-8')
    ui_target.write_text(ui + '\n' + addition, encoding='utf-8')
    target.write_text(page, encoding='utf-8')
