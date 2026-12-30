/* Reads a small spreadsheet (.csv, .tsv, .txt or .xlsx, first sheet) into rows of text, in the browser. Nothing is
   uploaded: the file is read on the user's computer. window.SheetReader.read(file) -> Promise<string[][]> */
(function (root) {
  "use strict";
  const MAX_BYTES = 5e6, MAX_XML = 2e7;

  function parseCsv(text) {
    text = text.replace(/^﻿/, "");
    const head = text.split(/\r?\n/).slice(0, 5).join("\n"), count = (c) => head.split(c).length;
    const sep = [",", ";", "\t"].reduce((a, c) => (count(c) > count(a) ? c : a), ",");
    const rows = [[]];
    let cell = "", quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else if (c === '"') quoted = true;
      else if (c === sep) { rows[rows.length - 1].push(cell); cell = ""; }
      else if (c === "\n") { rows[rows.length - 1].push(cell); cell = ""; rows.push([]); }
      else if (c !== "\r") cell += c;
    }
    rows[rows.length - 1].push(cell);
    return rows;
  }

  // an .xlsx file is a ZIP archive of XML files
  async function unzip(buf, wanted) {
    const v = new DataView(buf), n = buf.byteLength, out = {};
    let e = -1;
    for (let i = n - 22; i >= Math.max(0, n - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error("not an Excel workbook");
    let p = v.getUint32(e + 16, true);
    for (let k = v.getUint16(e + 10, true); k > 0; k--) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), full = v.getUint32(p + 24, true),
        ln = v.getUint16(p + 28, true), lx = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, ln));
      if (wanted(name)) {
        if (full > MAX_XML) throw new Error("the sheet is too large");
        const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), data = new Uint8Array(buf, start, size);
        if (method === 0) out[name] = new TextDecoder().decode(data);
        else out[name] = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
      }
      p += 46 + ln + lx + lc;
    }
    return out;
  }
  async function parseXlsx(buf) {
    const z = await unzip(buf, (f) => f === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(f));
    const xml = (t) => new DOMParser().parseFromString(t, "application/xml");
    const textOf = (el) => [...el.getElementsByTagName("t")].map((t) => t.textContent).join("");
    const shared = z["xl/sharedStrings.xml"] ? [...xml(z["xl/sharedStrings.xml"]).getElementsByTagName("si")].map(textOf) : [];
    const sheet = Object.keys(z).filter((k) => k.includes("worksheets")).sort((a, b) => a.match(/\d+/)[0] - b.match(/\d+/)[0])[0];
    if (!sheet) throw new Error("no sheet found");
    return [...xml(z[sheet]).getElementsByTagName("row")].map((r) => {
      const out = [];
      for (const c of r.getElementsByTagName("c")) {
        const col = [...((c.getAttribute("r") || "").match(/^[A-Z]+/) || [""])[0]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        const t = c.getAttribute("t"), val = c.getElementsByTagName("v")[0];
        const x = t === "inlineStr" ? textOf(c) : val ? (t === "s" ? shared[Number(val.textContent)] || "" : val.textContent) : "";
        if (col < 100) out[col >= 0 ? col : out.length] = x;
      }
      return Array.from(out, (x) => (x == null ? "" : x));
    });
  }
  async function read(file) {
    if (file.size > MAX_BYTES) throw new Error("the file is larger than 5 MB");
    if (/\.xls$/i.test(file.name)) throw new Error("old .xls files cannot be read; save it as .xlsx or .csv");
    if (/\.xlsx$/i.test(file.name)) return parseXlsx(await file.arrayBuffer());
    if (/\.(png|jpe?g|gif|webp|heic|bmp|tiff?|pdf|docx?|pptx?|zip|json|html?|mp4|mov)$/i.test(file.name)) throw new Error("choose a .csv, .tsv, .txt or .xlsx file");
    const text = await file.text();
    if (/[\u0000-\u0008\uFFFD]/.test(text.slice(0, 4000))) throw new Error("it is not a text or Excel file; choose a .csv, .tsv, .txt or .xlsx file");
    return parseCsv(text);
  }
  root.SheetReader = { read, parseCsv };
})(window);
