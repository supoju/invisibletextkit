# English page copy freeze · batch1-v1

仅下列英文块为新页面可见文案；本文件中文说明不是用户正文。结构与错误触发见PRD/data-contract。无固定SEO字数阈值，以任务完整为准；实际词数由validator统计。无虚构证明/评分/价格/平台承诺，不将内部QA清单显示首屏。

## /text-repeater
Title: Text Repeater — Repeat Text with Your Choice of Separator
Meta: Repeat text, words or emoji. Choose the number of copies and a separator, then repeat and copy your result in one step.
H1: Text Repeater
Intro: Repeat text in seconds. Add your text, choose how many copies you need, and copy the result.

Input label: Your text
Input placeholder: Type or paste text to repeat
Count label: Number of copies
Count help: Enter a whole number from 1 to 10,000.
Separator label: Between copies
Separator options: None / Space / New line / Custom
Custom label: Custom separator
Custom placeholder: For example: | or —
Primary CTA: Repeat & Copy
Result label: Repeated text
Manual CTA: Select result
Secondary CTA: Copy result
Technical summary: Text details
Reset CTA: Reset

H2: How to repeat text
Steps: Add the text you want to repeat. Enter the number of copies. Choose what goes between copies, then select Repeat & Copy. Paste the result where you need it.
H2: Choose a separator
Body: Use None to join copies directly, Space to separate them with a regular space, or New line to put each copy on its own line. Custom adds exactly what you type between copies. The tool adds no extra separator at the end.
H2: Example
Example input: Hi
Example settings: 3 copies · Space
Example output: Hi Hi Hi
H2: Questions about repeating text
Q: Can I repeat emoji or more than one line?
A: Yes. Add them to Your text, then choose the number of copies and the separator. The result repeats the complete input each time.
Q: Can I change the number of copies without copying?
A: Yes. Editing the settings does not copy anything. Select Repeat & Copy when you are ready.
Q: How do I make a smaller result?
A: Use fewer copies, shorter input or a shorter separator. If the result is too large, the tool asks you to adjust it before repeating.
H2: Related tools
Links: Clean up spacing with Text Cleaner. / Copy an invisible character.

## /text-cleaner
Title: Text Cleaner — Remove Extra Spaces and Blank Lines
Meta: Clean up extra spaces and blank lines with selected options. Compare your original text with the result, then copy what you need.
H1: Text Cleaner
Intro: Clean up extra spaces and blank lines. Choose what to change, review the result, and copy it.

Input label: Original text
Input placeholder: Paste the text you want to clean
Options heading: What would you like to change?
Option trim label: Trim spaces and tabs at line edges
Option trim help: Removes regular spaces and tabs from the start and end of each line.
Option collapse label: Merge repeated spaces
Option collapse help: Replaces runs of regular spaces with one space. Tabs inside a line stay as they are.
Option remove label: Remove blank lines
Option remove help: Removes empty lines and lines containing only regular spaces or tabs.
Option normalize label: Use consistent line breaks
Option normalize help: Changes CRLF and CR line breaks to LF.
Primary CTA: Clean text
Result label: Cleaned text
Compare heading: Before and after
Diff heading: Changes
Diff summary: This is a large change. Compare the full text above.
Undo CTA: Undo last clean
Reset CTA: Reset
Copy CTA: Copy result
Manual CTA: Select result
Technical summary: Text details

H2: How to clean text
Steps: Paste your text. Select the spacing options you want. Choose Clean text to review the result alongside the original, then select Copy result.
H2: Start with the changes you need
Body: All options start off. Turn on only the changes you want to make. Your original stays in the input field while you review the cleaned result. Undo last clean returns to the previous result; Reset clears the tool.
H2: Example
Example input: A  B
Example option: Merge repeated spaces
Example output: A B
H2: Questions about cleaning text
Q: Will cleaning change emoji or accented letters?
A: The spacing options leave emoji, accented letters and non-English text in place. They target the regular spaces, tabs or line breaks described beside each option.
Q: What happens if I leave every option off?
A: The result matches the text in your input field.
Q: Can I check the result before copying?
A: Yes. Clean text shows the result without copying. Compare it with your original, then use Copy result.
Q: What counts as a blank line?
A: An empty line, or a line containing only regular spaces or tabs. Other types of spacing, such as non-breaking spaces, stay in place.
H2: Related tools
Links: Repeat text with Text Repeater. / Copy an invisible character.

## Shared visible state blocks
initial.repeater: Add text to get started.
initial.cleaner: Paste text and choose what to change.
dirty: Settings changed. Update the result to use it.
invalid.input_empty: Add some text to repeat.
invalid.input_limit: This text is too long. Use a shorter input.
invalid.invalid_unicode: Some text could not be read. Paste it again.
invalid.count: Enter a whole number from 1 to 10,000 without spaces or leading zeros.
invalid.separator: This separator is too long. Use a shorter one.
invalid.options: Choose the cleaning options again.
invalid.output_limit: Output is too long. Use fewer repeats or shorter text.
ready.cleaner: Text cleaned. Review the result below.
ready.no_change: No changes. Your text is ready to copy.
ready.empty: The result is empty.
empty.cleaner: Add text to clean.
pending: Copying…
hang: Still copying. Keep this page open for a moment.
success.repeater.one: Copied 1 copy. Ready to paste.
success.repeater.many: Copied {count} copies. Ready to paste.
success.cleaner: Copied. Ready to paste.
failure: Copy didn't finish. Select the result and press Ctrl/Cmd+C, or use your device's Copy command.
selected: Result selected. Use your device's Copy command.
selection_unavailable: Select the result directly, then use your device's Copy command.
reset: Text cleared. Settings reset.
preview.partial: Showing part of the result. Copy result uses the full text.
result.end: End of result
undo: Previous result restored.
undo.initial: Result cleared. Your original text is still here.
nojs: Turn on JavaScript to use this tool.
privacy.short: Text processing happens in your browser. Read our Privacy page for hosting and connection details.

## Navigation / schema / presentation contract
Header links: Invisible Character → / ; Text Repeater → /text-repeater ; Text Cleaner → /text-cleaner ; How to use → page's #how-it-works. On a new English tool page, either omit the language picker or label it “Invisible Character in other languages” and link to existing locale homepages; do not imply translated tool pages. Footer About/Privacy/Terms use existing English support URLs. No new /tools route this batch. New tool links on non-English pages explicitly add “(English)”; these links are English nav fragments, not a claim that tool translations exist.
FAQ正文必须公开可见；本次noindex开发包不新增JSON-LD/索引资格。未来获准结构化数据时只能从上述同源FAQ文本生成，不能声称FAQ富结果。用户文章不出现CONTRACT_READY、UNKNOWN、WATCH、测试通过或任何内部审批解释。privacy.short必须经实现网络检查后才接受，不能脱离实现宣传绝对隐私。

## Deliverables / Acceptance / Risks / Handoff
交付两页Title/Meta/H1、完整控件/帮助/步骤/例子/FAQ/互链和真实状态文案。首屏五秒内看到用途/输入/动作，错误仅在触发时呈现一条可操作指导；不堆免责声明。P0：假成功或隐私不实；P1：新文案与机器状态不符、翻译假回退；P2：英语可读性需产品实测。设计与工程按本稿物化，不自行加登录/upgrade/无限/100%安全/平台兼容宣称；default独立检查后冻结接受。
