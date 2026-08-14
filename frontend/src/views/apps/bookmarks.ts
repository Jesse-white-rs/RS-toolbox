// 书签管理工具：数据模型 + localStorage 持久化 + HTML 书签导入导出
// 兼容 Chrome / Edge / Firefox 导出的 Netscape 书签格式

export interface Bookmark {
  id: string;
  title: string;
  url: string;
  icon?: string; // emoji 或图标字符
}

export interface Category {
  id: string;
  name: string;
  bookmarks: Bookmark[];
}

const STORE_KEY = "rs_apps_bookmarks";

// 生成唯一 id
export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ============ 内置默认书签（首次使用或重置时填充） ============
export function defaultCategories(): Category[] {
  return [
    {
      id: uid(),
      name: "AI工具大全",
      bookmarks: [
        { id: uid(), title: "ChatGPT", url: "https://chat.openai.com/", icon: "🤖" },
        { id: uid(), title: "Claude", url: "https://claude.ai/", icon: "🤖" },
        { id: uid(), title: "谷歌Gemini", url: "https://gemini.google.com/", icon: "✨" },
        { id: uid(), title: "通义千问", url: "https://tongyi.aliyun.com/", icon: "💡" },
        { id: uid(), title: "Kimi智能助手", url: "https://kimi.moonshot.cn/", icon: "🌙" },
        { id: uid(), title: "Midjourney", url: "https://www.midjourney.com/", icon: "🎨" },
        { id: uid(), title: "StableDiffusion", url: "https://stablediffusionweb.com/", icon: "🎨" },
        { id: uid(), title: "文心一格", url: "https://yige.baidu.com/", icon: "🖌️" },
        { id: uid(), title: "PixVerse", url: "https://www.pixverse.ai/", icon: "🎬" },
        { id: uid(), title: "Notion AI", url: "https://www.notion.so/product/ai", icon: "📝" },
        { id: uid(), title: "秘塔写作猫", url: "https://xiezuocat.com/", icon: "✍️" },
        { id: uid(), title: "火山写作", url: "https://xiezuo.volcengine.com/", icon: "🌋" },
        { id: uid(), title: "有道AI写作", url: "https://ai.youdao.com/", icon: "📚" },
        { id: uid(), title: "GitHubCopilot", url: "https://github.com/features/copilot", icon: "👨‍💻" },
        { id: uid(), title: "通义灵码", url: "https://tongyi.aliyun.com/lingma", icon: "💻" },
        { id: uid(), title: "百度Comate", url: "https://comate.baidu.com/", icon: "💻" },
        { id: uid(), title: "HeyGen", url: "https://www.heygen.com/", icon: "🎙️" },
        { id: uid(), title: "Clipchamp", url: "https://www.clipchamp.com/", icon: "🎞️" },
        { id: uid(), title: "配音秀AI", url: "https://www.ai-dubbing.com/", icon: "🔊" },
        { id: uid(), title: "PandasAI", url: "https://pandas-ai.com/", icon: "📊" },
        { id: uid(), title: "Excelly-AI", url: "https://excelly-ai.com/", icon: "📈" },
        { id: uid(), title: "DeepL翻译", url: "https://www.deepl.com/translator", icon: "🌐" },
        { id: uid(), title: "Remove.bg", url: "https://www.remove.bg/", icon: "🧹" },
        { id: uid(), title: "Speechify", url: "https://speechify.com/", icon: "🔉" },
        { id: uid(), title: "Perplexity AI", url: "https://www.perplexity.ai/", icon: "🔍" },
      ],
    },
    {
      id: uid(),
      name: "正版软件下载",
      bookmarks: [
        { id: uid(), title: "WPS", url: "https://www.wps.cn/", icon: "📄" },
        { id: uid(), title: "飞书", url: "https://www.feishu.cn/", icon: "💬" },
        { id: uid(), title: "微信", url: "https://pc.weixin.qq.com/", icon: "💚" },
        { id: uid(), title: "企业微信", url: "https://work.weixin.qq.com/#indexDownload", icon: "🏢" },
        { id: uid(), title: "QQ", url: "https://im.qq.com/pcqq/index.shtml", icon: "🐧" },
        { id: uid(), title: "企点", url: "https://qidian.qq.com/download.html", icon: "🐧" },
        { id: uid(), title: "Todesk", url: "https://www.todesk.com/", icon: "🖥️" },
        { id: uid(), title: "向日葵", url: "https://sunlogin.oray.com/download", icon: "🌻" },
        { id: uid(), title: "网易UU", url: "https://uuyc.163.com/", icon: "🎮" },
        { id: uid(), title: "PotPlayer", url: "https://potplayer.daum.net/", icon: "🎥" },
        { id: uid(), title: "VLC播放器", url: "https://www.videolan.org/vlc/", icon: "🎥" },
        { id: uid(), title: "暴风影音", url: "http://www.baofeng.com/", icon: "🌪️" },
        { id: uid(), title: "QQ影音", url: "https://player.qq.com/", icon: "🐧" },
        { id: uid(), title: "格式工厂", url: "http://www.pcgeshi.com/", icon: "🗜️" },
        { id: uid(), title: "Bandicam", url: "https://www.bandicam.com/", icon: "🎬" },
        { id: uid(), title: "Chrome", url: "https://www.google.cn/chrome/", icon: "🌐" },
        { id: uid(), title: "Edge", url: "https://www.microsoft.com/edge", icon: "🌐" },
        { id: uid(), title: "Firefox", url: "https://www.mozilla.org/firefox/", icon: "🦊" },
        { id: uid(), title: "360极速", url: "https://browser.360.cn/ee/", icon: "⚡" },
        { id: uid(), title: "QQ浏览器", url: "https://browser.qq.com/", icon: "🐧" },
        { id: uid(), title: "火绒安全", url: "https://www.huorong.cn/", icon: "🛡️" },
        { id: uid(), title: "360安全卫士", url: "https://www.360.cn/weishi/", icon: "🛡️" },
        { id: uid(), title: "腾讯电脑管家", url: "https://guanjia.qq.com/", icon: "🛡️" },
        { id: uid(), title: "7-Zip", url: "https://www.7-zip.org/", icon: "🗜️" },
        { id: uid(), title: "Bandizip", url: "https://www.bandisoft.com/bandizip/", icon: "🗜️" },
        { id: uid(), title: "WinRAR", url: "https://www.rarlab.com/", icon: "🗜️" },
        { id: uid(), title: "CPU-Z", url: "https://www.cpuid.com/softwares/cpu-z.html", icon: "⚙️" },
        { id: uid(), title: "Geek Uninstaller", url: "https://geekuninstaller.com/", icon: "🧹" },
        { id: uid(), title: "CCleaner", url: "https://www.ccleaner.com/", icon: "🧹" },
        { id: uid(), title: "Visual Studio Code", url: "https://code.visualstudio.com/", icon: "📝" },
        { id: uid(), title: "IntelliJ IDEA", url: "https://www.jetbrains.com/idea/", icon: "🧩" },
        { id: uid(), title: "PyCharm", url: "https://www.jetbrains.com/pycharm/", icon: "🐍" },
        { id: uid(), title: "WebStorm", url: "https://www.jetbrains.com/webstorm/", icon: "🕸️" },
        { id: uid(), title: "Postman", url: "https://www.postman.com/", icon: "📮" },
        { id: uid(), title: "Git", url: "https://git-scm.com/", icon: "🌿" },
        { id: uid(), title: "Node.js", url: "https://nodejs.org/", icon: "🟢" },
        { id: uid(), title: "Python", url: "https://www.python.org/", icon: "🐍" },
        { id: uid(), title: "MySQL", url: "https://www.mysql.com/", icon: "🐬" },
        { id: uid(), title: "Docker", url: "https://www.docker.com/", icon: "🐳" },
        { id: uid(), title: "Adobe Photoshop", url: "https://www.adobe.com/products/photoshop.html", icon: "🎨" },
        { id: uid(), title: "Adobe Illustrator", url: "https://www.adobe.com/products/illustrator.html", icon: "🎨" },
        { id: uid(), title: "Figma", url: "https://www.figma.com/", icon: "🎯" },
        { id: uid(), title: "Sketch", url: "https://www.sketch.com/", icon: "💎" },
        { id: uid(), title: "Canva", url: "https://www.canva.com/", icon: "🖼️" },
        { id: uid(), title: "GIMP", url: "https://www.gimp.org/", icon: "🎨" },
        { id: uid(), title: "Inkscape", url: "https://inkscape.org/", icon: "🖊️" },
        { id: uid(), title: "Blender", url: "https://www.blender.org/", icon: "🍌" },
        { id: uid(), title: "Adobe XD", url: "https://www.adobe.com/products/xd.html", icon: "🎨" },
        { id: uid(), title: "CorelDRAW", url: "https://www.coreldraw.com/", icon: "🎨" },
      ],
    },
  ];
}

// ============ 读写 ============
export function loadCategories(): Category[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) {
      const def = defaultCategories();
      saveCategories(def);
      return def;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch (e) {
    console.warn("读取书签失败，使用默认数据", e);
  }
  const def = defaultCategories();
  saveCategories(def);
  return def;
}

export function saveCategories(cats: Category[]): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(cats));
  } catch (e) {
    console.error("保存书签失败", e);
  }
}

export function resetCategories(): Category[] {
  const def = defaultCategories();
  saveCategories(def);
  return def;
}

// ============ 导入：解析 Netscape 书签 HTML ============
// 返回分类数组。文件夹（<H3>）映射为分类，其中的 <A HREF> 为书签。
export function parseBookmarkHtml(html: string): Category[] {
  const cats: Category[] = [];
  // 去除注释，避免干扰
  const clean = html.replace(/<!--[\s\S]*?-->/g, "");

  // 按顶层 <DL> 拆分文件夹。先定位所有 H3（文件夹名）。
  // 思路：把结构化的 DL 树拍平成「文件夹名 -> 书签列表」。
  const h3Regex = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;

  // 更稳健的方法：基于层级。我们用简单的栈来处理嵌套 DL。
  // 但如果浏览器只导出一层文件夹（最常见），直接按 H3 与其后的 A 处理即可。
  // 这里采用通用解析：识别每个 H3 后、下一个 H3 前（或 </DL>）的所有 <A>。

  const h3Matches: { name: string; index: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = h3Regex.exec(clean)) !== null) {
    h3Matches.push({ name: decodeEntities(m[1]).trim(), index: m.index });
  }

  if (h3Matches.length === 0) {
    // 没有文件夹：把所有链接丢进「导入书签」分类
    const bookmarks = extractLinks(clean);
    if (bookmarks.length) {
      cats.push({ id: uid(), name: "导入书签", bookmarks });
    }
    return cats;
  }

  for (let i = 0; i < h3Matches.length; i++) {
    const start = h3Matches[i].index;
    const end = i + 1 < h3Matches.length ? h3Matches[i + 1].index : clean.length;
    const block = clean.slice(start, end);
    const bookmarks = extractLinks(block);
    if (bookmarks.length) {
      cats.push({ id: uid(), name: h3Matches[i].name, bookmarks });
    }
  }
  return cats;
}

function extractLinks(block: string): Bookmark[] {
  const result: Bookmark[] = [];
  const aRegex = /<a\s+([^>]*?)>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = aRegex.exec(block)) !== null) {
    const attrs = m[1];
    const hrefMatch = /href\s*=\s*["']([^"']+)["']/i.exec(attrs);
    if (!hrefMatch) continue;
    const url = decodeEntities(hrefMatch[1]).trim();
    if (!/^https?:\/\//i.test(url)) continue; // 仅取网页书签
    const title = decodeEntities(m[2]).replace(/<[^>]+>/g, "").trim() || url;
    result.push({ id: uid(), title, url, icon: "🔗" });
  }
  return result;
}

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

// ============ 导出：生成 Netscape 书签 HTML ============
export function buildBookmarkHtml(cats: Category[]): string {
  const date = new Date().toUTCString();
  let body = "";
  for (const cat of cats) {
    body += `        <DT><H3>${escapeHtml(cat.name)}</H3>\n        <DL><p>\n`;
    for (const b of cat.bookmarks) {
      const icon = b.icon ? ` ICON="${escapeHtml(b.icon)}"` : "";
      body += `            <DT><A HREF="${escapeHtml(b.url)}"${icon}>${escapeHtml(b.title)}</A>\n`;
    }
    body += `        </DL><p>\n`;
  }

  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 ADD_DATE="${Math.floor(Date.now() / 1000)}" LAST_MODIFIED="${Math.floor(
    Date.now() / 1000,
  )}">RS-toolbox 书签</H3>\n    <DL><p>
${body}    </DL><p>
</DL><p>
<!-- Generated by RS-toolbox at ${date} -->
`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
