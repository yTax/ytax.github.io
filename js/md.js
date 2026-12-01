// a small markdown renderer for the posts. only what the posts use.
//   ## chapter        -> shows up in the chapter list
//   ![caption](src)   -> a figure that decrypts when you scroll to it
//   [[redacted:12|why]] -> a black bar, hover tells you why
(function () {
  'use strict';

  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function inline(s) {
    const code = [];
    s = s.replace(/`([^`]+)`/g, (m, c) => { code.push(c); return '\u0000' + (code.length - 1) + '\u0000'; });
    s = esc(s);
    s = s.replace(/\[\[redacted(?::(\d+))?(?:\|([^\]]+))?\]\]/g, (m, n, why) =>
      `<span class="redact" tabindex="0" data-why="${why || 'proprietary'}" data-n="${+n || 10}">${'█'.repeat(+n || 10)}</span>`);
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) =>
      `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
    return s.replace(/\u0000(\d+)\u0000/g, (m, i) => `<code>${esc(code[+i])}</code>`);
  }

  const START = /^(```|#{2,3}\s|>|\s*[-*]\s+|\s*\d+\.\s+|!\[[^\]]*\]\([^)]+\)\s*$)/;

  window.renderMd = function (src) {
    src = src.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '');
    const lines = src.split('\n'), out = [], chapters = [];
    let i = 0, fig = 0, m;
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }

      if ((m = l.match(/^```(\S*)/))) {
        const buf = []; i++;
        while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
        i++;
        out.push(`<pre class="code"${m[1] ? ` data-lang="${esc(m[1])}"` : ''}><code>${esc(buf.join('\n'))}</code></pre>`);
        continue;
      }
      if ((m = l.match(/^(#{2,3})\s+(.*)/))) {
        const t = m[2].trim(), id = slug(t);
        if (m[1].length === 2) chapters.push({ id, title: t });
        out.push(`<h${m[1].length} id="${id}">${inline(t)}</h${m[1].length}>`);
        i++; continue;
      }
      if ((m = l.match(/^!\[([^\]]*)\]\(([^)]+)\)\s*$/))) {
        fig++;
        out.push(`<figure class="fig" data-src="${esc(m[2])}"><div class="fig-box"><canvas></canvas><img alt="${esc(m[1])}"></div><figcaption><span>fig. ${fig}</span> ${inline(m[1])}</figcaption></figure>`);
        i++; continue;
      }
      if (l.startsWith('>')) {
        const buf = [];
        while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''));
        out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
        continue;
      }
      if (/^\s*[-*]\s+/.test(l) || /^\s*\d+\.\s+/.test(l)) {
        const ordered = /^\s*\d+\./.test(l), re = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/, buf = [];
        while (i < lines.length && re.test(lines[i])) buf.push(lines[i++].replace(re, ''));
        const tag = ordered ? 'ol' : 'ul';
        out.push(`<${tag}>${buf.map(x => `<li>${inline(x)}</li>`).join('')}</${tag}>`);
        continue;
      }
      const buf = [lines[i++]];
      while (i < lines.length && lines[i].trim() && !START.test(lines[i])) buf.push(lines[i++]);
      out.push(`<p>${inline(buf.join(' '))}</p>`);
    }
    return { html: out.join('\n'), chapters };
  };
})();
