// EML 邮件解析器（纯前端，无第三方依赖）
// 支持：RFC 2047 编码字解码、Base64 / Quoted-Printable / 7bit / 8bit 解码、
//       multipart/mixed、alternative、related 递归解析、附件与内嵌资源提取。

export interface Attachment {
  filename: string;
  mime: string;
  size: number;
  dataUrl: string;
}

export interface InlinePart {
  contentId: string;
  mime: string;
  dataUrl: string;
}

export interface ParsedMail {
  headers: Record<string, string>;
  from?: string;
  to?: string;
  cc?: string;
  bcc?: string;
  subject?: string;
  date?: string;
  replyTo?: string;
  messageId?: string;
  textBody?: string;
  htmlBody?: string;
  attachments: Attachment[];
  inlineParts: InlinePart[];
}

interface ContentType {
  type: string;
  params: Record<string, string>;
}

// ===== 字节 / 编码工具 =====

function b64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.replace(/\s+/g, "").replace(/[^A-Za-z0-9+/=]/g, "");
  let bin = "";
  try {
    bin = atob(cleaned);
  } catch {
    bin = "";
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function qpToBytes(qp: string): Uint8Array {
  const s = qp.replace(/=\r?\n/g, "");
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "=" && i + 2 < s.length && /[0-9A-Fa-f]{2}/.test(s.substr(i + 1, 2))) {
      bytes.push(parseInt(s.substr(i + 1, 2), 16));
      i += 2;
    } else {
      bytes.push(s.charCodeAt(i) & 0xff);
    }
  }
  return new Uint8Array(bytes);
}

function decodeBytes(bytes: Uint8Array, charset: string): string {
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    try {
      return new TextDecoder("utf-8").decode(bytes);
    } catch {
      return "";
    }
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let bin = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(bin);
}

function decodeBodyToText(body: string, enc: string, charset: string): string {
  if (enc === "base64") return decodeBytes(b64ToBytes(body), charset);
  if (enc === "quoted-printable") return decodeBytes(qpToBytes(body), charset);
  return body;
}

function bodyToBytes(body: string, enc: string): Uint8Array {
  if (enc === "base64") return b64ToBytes(body);
  if (enc === "quoted-printable") return qpToBytes(body);
  return new TextEncoder().encode(body);
}

// ===== RFC 2047 编码字解码 =====

function decodeRfc2047(input: string): string {
  if (!input) return input;
  return input.replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, (full, charset: string, enc: string, text: string) => {
    try {
      const cs = charset.toLowerCase();
      if (enc === "B" || enc === "b") {
        return decodeBytes(b64ToBytes(text), cs);
      }
      // Q 编码：先还原字节再按字符集解码
      const q = text.replace(/_/g, " ");
      return decodeBytes(qpToBytes("=" + q), cs);
    } catch {
      return full;
    }
  });
}

// ===== 头部解析 =====

function splitHeaderBody(raw: string): { headerText: string; body: string } {
  const normalized = raw.replace(/\r\n/g, "\n");
  const idx = normalized.search(/\n\n/);
  if (idx === -1) return { headerText: normalized, body: "" };
  return {
    headerText: normalized.substring(0, idx),
    body: normalized.substring(idx + 2),
  };
}

function parseHeaders(headerText: string): Record<string, string> {
  const headers: Record<string, string> = {};
  const lines = headerText.split("\n");
  let curKey: string | null = null;
  for (const line of lines) {
    if (/^[ \t]/.test(line)) {
      if (curKey) headers[curKey] += " " + line.trim();
    } else {
      const m = line.match(/^([^:]+):\s?(.*)$/);
      if (m) {
        curKey = m[1].trim().toLowerCase();
        headers[curKey] = m[2];
      } else {
        curKey = null;
      }
    }
  }
  return headers;
}

function parseContentType(value: string): ContentType {
  if (!value) return { type: "text/plain", params: {} };
  const parts = value.split(";").map((s) => s.trim());
  const type = (parts[0] || "text/plain").toLowerCase();
  const params: Record<string, string> = {};
  for (let i = 1; i < parts.length; i++) {
    const kv = parts[i].split("=");
    if (kv.length >= 2) {
      const k = kv[0].trim().toLowerCase();
      let v = kv.slice(1).join("=").trim();
      if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
      params[k] = v;
    }
  }
  return { type, params };
}

function getStarParam(header: string, name: string): string {
  const re = new RegExp(name + "\\*\\s*=\\s*([^']*)'([^']*)'([^;]+)", "i");
  const m = header.match(re);
  if (m && m[3]) {
    try {
      return decodeURIComponent(m[3]);
    } catch {
      return m[3];
    }
  }
  return "";
}

function getPlainParam(header: string, name: string): string {
  const re = new RegExp("(?:^|;)\\s*" + name + "\\s*=\\s*\"?([^\";]+)\"?", "i");
  const m = header.match(re);
  return m ? m[1].trim() : "";
}

function extractFilename(disposition: string, contentTypeHeader: string): string {
  const fn =
    getStarParam(disposition, "filename") ||
    getStarParam(contentTypeHeader, "name") ||
    getPlainParam(disposition, "filename") ||
    getPlainParam(contentTypeHeader, "name");
  const result = fn ? decodeRfc2047(fn) : "";
  return result || "attachment";
}

// ===== multipart 拆分 =====

function splitMultipart(body: string, boundary: string): string[] {
  const delim = "--" + boundary;
  const lines = body.split("\n");
  const parts: string[] = [];
  let cur: string[] = [];
  let inPart = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\r$/, "");
    if (line.startsWith(delim)) {
      if (inPart) {
        parts.push(cur.join("\n"));
        cur = [];
      }
      if (line.trim() === delim + "--") {
        inPart = false;
        break;
      }
      inPart = true;
    } else if (inPart) {
      cur.push(lines[i]);
    }
  }
  if (inPart && cur.length) parts.push(cur.join("\n"));
  return parts;
}

// ===== 递归解析实体 =====

function parseEntity(raw: string, mail: ParsedMail, depth: number): void {
  const { headerText, body } = splitHeaderBody(raw);
  const headers = parseHeaders(headerText);
  const contentTypeHeader = headers["content-type"] || "";
  const contentType = parseContentType(contentTypeHeader);
  const transferEncoding = (headers["content-transfer-encoding"] || "").trim().toLowerCase();
  const charset = (contentType.params.charset || "utf-8").toLowerCase();

  if (depth === 0) {
    mail.headers = headers;
    mail.from = normalizeAddress(headers["from"]);
    mail.to = normalizeAddress(headers["to"]);
    mail.cc = normalizeAddress(headers["cc"]);
    mail.bcc = normalizeAddress(headers["bcc"]);
    mail.subject = decodeRfc2047(headers["subject"] || "").replace(/\s+/g, " ").trim();
    mail.date = headers["date"] ? headers["date"].trim() : undefined;
    mail.replyTo = normalizeAddress(headers["reply-to"]);
    mail.messageId = headers["message-id"] ? headers["message-id"].trim() : undefined;
  }

  if (contentType.type.startsWith("multipart/")) {
    const boundary = contentType.params.boundary;
    if (boundary) {
      for (const part of splitMultipart(body, boundary)) {
        parseEntity(part, mail, depth + 1);
      }
    }
    return;
  }

  const decoded = decodeBodyToText(body, transferEncoding, charset);

  if (contentType.type === "text/plain") {
    if (!mail.textBody) mail.textBody = decoded;
    return;
  }
  if (contentType.type === "text/html") {
    // alternative 可能含多个 html，取最后解析到的
    mail.htmlBody = decoded;
    return;
  }

  // 非文本且非 multipart：视为附件 / 内嵌资源
  const disposition = headers["content-disposition"] || "";
  const cid = (headers["content-id"] || "").replace(/[<>]/g, "");
  const mime = contentType.type || "application/octet-stream";
  const bytes = bodyToBytes(body, transferEncoding);
  const dataUrl = `data:${mime};base64,${bytesToBase64(bytes)}`;
  const filename = extractFilename(disposition, contentTypeHeader);

  if (cid) {
    mail.inlineParts.push({ contentId: cid, mime, dataUrl });
  }
  // attachment 处置或带文件名 / content-id 的都进入附件列表
  if (disposition.toLowerCase().includes("attachment") || filename !== "attachment" || cid) {
    mail.attachments.push({ filename, mime, size: bytes.length, dataUrl });
  }
}

function normalizeAddress(value?: string): string | undefined {
  if (!value) return undefined;
  return decodeRfc2047(value).replace(/\s+/g, " ").trim();
}

function replaceCid(html: string, inlineParts: InlinePart[]): string {
  if (!inlineParts.length) return html;
  return html.replace(/cid:([^"')\s]+)/gi, (full, cid: string) => {
    const plain = cid.replace(/[<>]/g, "");
    const found = inlineParts.find(
      (p) => p.contentId === plain || p.contentId === cid || p.contentId === `<${plain}>`
    );
    return found ? found.dataUrl : full;
  });
}

// ===== 主入口 =====

export function parseEml(rawText: string): ParsedMail {
  const mail: ParsedMail = {
    headers: {},
    attachments: [],
    inlineParts: [],
  };
  parseEntity(rawText, mail, 0);
  if (mail.htmlBody) {
    mail.htmlBody = replaceCid(mail.htmlBody, mail.inlineParts);
  }
  return mail;
}
