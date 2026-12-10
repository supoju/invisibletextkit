"""Measure final real-browser English corpus; no keyword density threshold."""
from pathlib import Path
import json,re
P=Path(__file__).resolve().parents[1]
corpus=json.loads((P/'evidence/english-visible-corpus.json').read_text())
pattern=r"[A-Za-z0-9]+(?:[-’'][A-Za-z0-9]+)*"
words=lambda s:re.findall(pattern,s)
phrases=['invisible character','invisible text','blank text','blank space copy and paste','empty character','invisible space']
def frequency(s,p):return len(re.findall(r'(?<![A-Za-z0-9])'+re.escape(p)+r'(?![A-Za-z0-9])',s,re.I))
counts={k:len(words(v)) for k,v in corpus.items() if isinstance(v,str)}
counts['h2']=sum(len(words(t)) for t in corpus['h2'])
result={'method':'Real Chrome innerText before interaction; ASCII alphanumeric tokens, internal hyphen/apostrophe joined, numeric and identifier tokens included. Exact case-insensitive phrase boundaries; singular phrase does not count plural. Main includes initial dynamic UI, headings, explanatory article, visible FAQ and Other tools; excludes header/footer. Article includes visible FAQ. Body includes header/footer but closed language menu and operator text are not visible. NoJS and alternative dynamic states are not counted.','word_counts':counts,'phrase_stats':[]}
for phrase in phrases:
    n=frequency(corpus['main'],phrase);total=counts['main']
    result['phrase_stats'].append({'phrase':phrase,'main_occurrences':n,'main_occurrences_per_100_words':round(n/total*100,4),'main_phrase_token_percent':round(n*len(words(phrase))/total*100,4),'article_occurrences':frequency(corpus['article'],phrase),'body_occurrences':frequency(corpus['body'],phrase),'title':frequency(corpus['title'],phrase),'h1':frequency(corpus['h1'],phrase),'h2':sum(frequency(t,phrase) for t in corpus['h2']),'first_paragraph':frequency(corpus['first'],phrase),'faq':frequency(corpus['faq'],phrase)})
result['distribution']={k:corpus[k] for k in ['title','h1','h2','first']}
(P/'evidence/seo-metrics.json').write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False,indent=2))
