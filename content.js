(function() {
  const isElement = (n) => n && n.nodeType === 1;
  const isText = (n) => n && n.nodeType === 3;

  function getLanguageFrom(el) {
    if (!el) return null;
    const attr = (name) => el.getAttribute && el.getAttribute(name);
    const dataLang = attr('data-code-language') || attr('data-language') || attr('data-lang');
    if (dataLang) return dataLang.toLowerCase();
    const classAttr = (attr('class') || '').toLowerCase();
    let m = classAttr.match(/(?:^|\s)(?:language-|lang-)([a-z0-9#+.\-]+)/);
    if (m) return m[1];
    m = classAttr.match(/(?:^|\s)hljs(?:\s+language-([a-z0-9#+.\-]+))?/);
    if (m && m[1]) return m[1];
    if (el.parentElement) return getLanguageFrom(el.parentElement);
    return null;
  }

  function dedent(text) {
    const lines = (text || '').replace(/\r\n?/g, '\n').split('\n');
    while (lines.length && lines[0].trim() === '') lines.shift();
    while (lines.length && lines[lines.length-1].trim() === '') lines.pop();
    let min = null;
    for (const line of lines) {
      if (!line.trim()) continue;
      const m = line.match(/^([ \t]+)/);
      const indent = m ? m[1].length : 0;
      if (min === null) min = indent;
      else min = Math.min(min, indent);
    }
    if (!min) return lines.join('\n');
    return lines.map(l => l.startsWith(' '.repeat(min)) ? l.slice(min) : l).join('\n');
  }

  function makeFence(content) {
    const ticks = (content.match(/`{3,}/g) || []).map(s => s.length);
    const need = ticks.length ? Math.max(...ticks) + 1 : 3;
    return '`'.repeat(need);
  }

  function getText(node) {
    if (isText(node)) return node.nodeValue;
    if (!isElement(node)) return '';
    if (['SCRIPT','STYLE','NOSCRIPT'].includes(node.nodeName)) return '';
    let out = '';
    node.childNodes.forEach(ch => out += getText(ch));
    return out;
  }

  function normalizeUrl(raw) {
    try {
      if (!raw) return '';
      if (/^(data:|https?:|file:|chrome-extension:)/i.test(raw)) return raw;
      const a = document.createElement('a');
      a.href = raw;
      return a.href;
    } catch {
      return raw || '';
    }
  }

  function render(node, ctx = { listDepth: 0, ordered: [] }) {
    if (isText(node)) {
      const t = node.nodeValue.replace(/\s+/g, ' ');
      return t;
    }
    if (!isElement(node)) return '';

    const name = node.nodeName;
    const children = Array.from(node.childNodes);
    const renderChildren = () => children.map(ch => render(ch, ctx)).join('');

    const style = node.ownerDocument.defaultView.getComputedStyle(node);
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return '';

    switch (name) {
      case 'H1': case 'H2': case 'H3': case 'H4': case 'H5': case 'H6': {
        const level = parseInt(name.substring(1), 10);
        return '\n' + '#'.repeat(level) + ' ' + getText(node).trim() + '\n\n'.replace(/\\n/g, '\n');
      }
      case 'P': {
        const text = renderChildren().trim();
        return (text ? '\n' + text + '\n\n' : '\n').replace(/\\n/g, '\n');
      }
      case 'A': {
        const dataType = (node.getAttribute('data-type') || '').toLowerCase();
        if (dataType === 'indexterm') return '';
        const href = node.getAttribute('href') || '';
        const title = getText(node).trim();
        if (!title && !href) return '';
        if (!href) return title;
        const abs = normalizeUrl(href);
        return `[${title || abs}](${abs})`;
      }
      case 'IMG': {
        // force empty alt text
        const alt = '';
        const src = node.src || node.getAttribute('src') || '';
        const abs = normalizeUrl(src);
        return `![](${abs})`;
      }
      case 'FIGURE': {
        const img = node.querySelector('img');
        let out = '';
        if (img) {
          const src = img.src || img.getAttribute('src') || '';
          out += `\n![](${normalizeUrl(src)})\n\n`;
        }
        const cap = node.querySelector('figcaption');
        if (cap) {
          const capText = getText(cap).trim();
          if (capText) out += `*${capText}*\n\n`;
        }
        if (!img && !node.querySelector('figcaption')) {
          out += renderChildren();
        }
        return out.replace(/\\n/g, '\n');
      }
      case 'BR': return '  \n'.replace(/\\n/g, '\n');
      case 'HR': return '\n---\n\n'.replace(/\\n/g, '\n');
      case 'EM': case 'I': return '*' + renderChildren().trim() + '*';
      case 'STRONG': case 'B': return '**' + renderChildren().trim() + '**';
      case 'CODE': {
        if (node.parentElement && node.parentElement.nodeName === 'PRE') return '';
        const txt = node.textContent || '';
        const runs = (txt.match(/`+/g) || []).map(x => x.length);
        const fenceLen = runs.length ? Math.max(...runs) + 1 : 1;
        const ticks = '`'.repeat(fenceLen);
        return ticks + txt + ticks;
      }
      case 'PRE': {
        const codeText = dedent(node.textContent || '');
        const lang = getLanguageFrom(node) || '';
        const fence = makeFence(codeText);
        const info = lang ? (' ' + lang) : '';
        return (`\n${fence}${info}\n${codeText}\n${fence}\n\n`).replace(/\\n/g, '\n');
      }
      case 'UL': {
        ctx.listDepth++;
        const body = children.map(ch => render(ch, ctx)).join('').replace(/\n{3,}/g, '\n\n');
        ctx.listDepth--;
        return ('\n' + body + '\n').replace(/\\n/g, '\n');
      }
      case 'OL': {
        ctx.listDepth++;
        ctx.ordered.push(1);
        const body = children.map(ch => render(ch, ctx)).join('').replace(/\n{3,}/g, '\n\n');
        ctx.ordered.pop();
        ctx.listDepth--;
        return ('\n' + body + '\n').replace(/\\n/g, '\n');
      }
      case 'LI': {
        const prefix = (ctx.ordered.length ? (ctx.ordered[ctx.ordered.length-1]++ + '. ') : '- ');
        const indent = '  '.repeat(Math.max(0, ctx.listDepth - 1));
        const txt = children.map(ch => render(ch, ctx)).join('').trim();
        return (indent + prefix + txt + '\n').replace(/\\n/g, '\n');
      }
      case 'BLOCKQUOTE': {
        const inner = renderChildren().split('\n').map(l => l ? '> ' + l : '>').join('\n');
        return ('\n' + inner + '\n\n').replace(/\\n/g, '\n');
      }
      case 'TABLE': {
        const rows = Array.from(node.querySelectorAll('tr'));
        const cells = rows.map(r => Array.from(r.children).map(c => getText(c).trim()));
        if (!cells.length) return '\n'.replace(/\\n/g, '\n');
        const header = cells[0];
        const body = cells.slice(1);
        const sep = header.map(() => '---');
        let out = '\n|' + header.join('|') + '|\n|' + sep.join('|') + '|\n';
        for (const row of body) out += '|' + row.join('|') + '|\n';
        return (out + '\n').replace(/\\n/g, '\n');
      }
      case 'DIV': case 'SECTION': case 'ARTICLE': case 'SPAN': case 'MAIN': case 'HEADER': case 'FOOTER': case 'NAV': case 'ASIDE': {
        return renderChildren();
      }
      default: {
        return renderChildren();
      }
    }
  }

  function convertDocumentToMarkdown() {
    const clone = document.documentElement.cloneNode(true);
    const rm = clone.querySelectorAll('script, style, noscript');
    rm.forEach(n => n.remove());
    let root = clone.querySelector('main, article') || clone.body || clone;
    let md = render(root).replace(/[ \t]+\n/g, '\n');
    md = md.replace(/\n{3,}/g, '\n\n');
    md = md.trim() + '\n';
    md = md.replace(/\\n/g, '\n');
    return md;
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg?.type === 'CONVERT_PAGE_TO_MD') {
      try {
        const md = convertDocumentToMarkdown();
        sendResponse(md);
      } catch (e) {
        sendResponse('# Conversion Error\n\n```\n' + String(e) + '\n```\n'.replace(/\\n/g, '\n'));
      }
      return true;
    }
  });
})();