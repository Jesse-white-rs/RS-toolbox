/**
 * 区域截屏叠加窗逻辑（渲染进程）
 * 负责：区域选择、标注（矩形/箭头/画笔/文字）、合成导出
 */
(function () {
  const capAPI = window.capAPI;
  if (!capAPI) {
    console.error("截屏叠加窗：未找到 capAPI");
    return;
  }

  const stage = document.getElementById("stage");
  const anno = document.getElementById("anno");
  const selEl = document.getElementById("selection");
  const sizeTip = document.getElementById("sizeTip");
  const hint = document.getElementById("hint");
  const toolbar = document.getElementById("toolbar");
  const textInput = document.getElementById("textInput");
  const textInputWrap = document.getElementById("textInputWrap");
  const textConfirm = document.getElementById("textConfirm");

  const ctx = anno.getContext("2d");

  const state = {
    dataUrl: "",
    width: 0,
    height: 0,
    scaleFactor: 1,
    autoCopy: true,
    saveToHistory: true,
    mode: "select", // select | annotate
    color: "#ff3b30",
    lineWidth: 3,
    tool: "rect",
    sel: { x: 0, y: 0, w: 0, h: 0 },
    shapes: [], // 标注图形（CSS 坐标）
    dpr: window.devicePixelRatio || 1,
    drawing: false,
    startPt: null,
    tempShape: null,
    resizing: null, // 缩放方向字符串
    moving: false,
    moveOrig: null, // { sel, mx, my }
    resizeStart: null, // { sel, mx, my }
  };

  // ============ 初始化 ============
  capAPI.onInit((data) => {
    state.dataUrl = data.dataUrl;
    state.width = data.width;
    state.height = data.height;
    state.scaleFactor = data.scaleFactor || 1;
    state.autoCopy = data.autoCopy !== false;
    state.saveToHistory = data.saveToHistory !== false;

    stage.style.width = data.width + "px";
    stage.style.height = data.height + "px";
    stage.style.backgroundImage = `url(${data.dataUrl})`;
    stage.style.backgroundSize = `${data.width}px ${data.height}px`;

    // 标注画布按 DPR 放大以保证清晰
    anno.width = Math.round(data.width * state.dpr);
    anno.height = Math.round(data.height * state.dpr);
    anno.style.width = data.width + "px";
    anno.style.height = data.height + "px";
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  });

  // ============ 选区绘制 ============
  function updateSelectionEl() {
    const s = state.sel;
    selEl.style.display = s.w > 0 && s.h > 0 ? "block" : "none";
    selEl.style.left = s.x + "px";
    selEl.style.top = s.y + "px";
    selEl.style.width = s.w + "px";
    selEl.style.height = s.h + "px";
    if (s.w > 0 && s.h > 0) {
      sizeTip.style.display = "block";
      sizeTip.style.left = s.x + "px";
      sizeTip.style.top = Math.max(2, s.y - 26) + "px";
      sizeTip.textContent = `${Math.round(s.w)} × ${Math.round(s.h)}`;
    } else {
      sizeTip.style.display = "none";
    }
  }

  // ============ 标注绘制 ============
  function drawShape(c, s) {
    c.save();
    c.strokeStyle = s.color;
    c.fillStyle = s.color;
    c.lineWidth = s.width;
    c.lineCap = "round";
    c.lineJoin = "round";
    if (s.type === "rect") {
      c.strokeRect(s.x, s.y, s.w, s.h);
    } else if (s.type === "arrow") {
      drawArrow(c, s.x1, s.y1, s.x2, s.y2);
    } else if (s.type === "pen") {
      if (s.points.length < 2) {
        c.restore();
        return;
      }
      c.beginPath();
      c.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        c.lineTo(s.points[i].x, s.points[i].y);
      }
      c.stroke();
    } else if (s.type === "text") {
      c.font = `${s.fontSize}px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif`;
      c.textBaseline = "top";
      c.fillText(s.text, s.x, s.y);
    }
    c.restore();
  }

  function drawArrow(c, x1, y1, x2, y2) {
    const head = Math.max(10, state.lineWidth * 3.5);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
    c.beginPath();
    c.moveTo(x2, y2);
    c.lineTo(
      x2 - head * Math.cos(angle - Math.PI / 6),
      y2 - head * Math.sin(angle - Math.PI / 6)
    );
    c.lineTo(
      x2 - head * Math.cos(angle + Math.PI / 6),
      y2 - head * Math.sin(angle + Math.PI / 6)
    );
    c.closePath();
    c.fill();
  }

  function redrawAnno() {
    ctx.clearRect(0, 0, state.width, state.height);
    // 标注画布铺满整屏并按绝对坐标绘制，无需平移（平移只在导出选区局部画布时使用）
    for (const s of state.shapes) drawShape(ctx, s);
    if (state.tempShape) drawShape(ctx, state.tempShape);
  }

  // ============ 选择模式交互 ============
  let selecting = false;
  let selStart = null;

  stage.addEventListener("mousedown", (e) => {
    if (state.mode !== "select") return;
    selecting = true;
    selStart = { x: e.clientX, y: e.clientY };
    state.sel = { x: selStart.x, y: selStart.y, w: 0, h: 0 };
    updateSelectionEl();
  });

  window.addEventListener("mousemove", (e) => {
    if (selecting) {
      const x = Math.min(selStart.x, e.clientX);
      const y = Math.min(selStart.y, e.clientY);
      const w = Math.abs(e.clientX - selStart.x);
      const h = Math.abs(e.clientY - selStart.y);
      state.sel = { x, y, w, h };
      updateSelectionEl();
    }
  });

  window.addEventListener("mouseup", () => {
    if (selecting) {
      selecting = false;
      if (state.sel.w > 5 && state.sel.h > 5) {
        enterAnnotateMode();
      } else {
        state.sel = { x: 0, y: 0, w: 0, h: 0 };
        updateSelectionEl();
      }
    }
  });

  // 双击确认（使用配置默认：复制/保存）
  stage.addEventListener("dblclick", () => {
    if (state.mode === "select" && state.sel.w > 5 && state.sel.h > 5) {
      finalize({ copy: state.autoCopy, save: state.saveToHistory });
    }
  });

  function enterAnnotateMode(defaultTool = "move") {
    state.mode = "annotate";
    state.tool = defaultTool;
    document
      .querySelectorAll(".tb-btn[data-tool]")
      .forEach((b) =>
        b.classList.toggle("active", b.getAttribute("data-tool") === defaultTool)
      );
    hint.style.opacity = "0";
    setTimeout(() => (hint.style.display = "none"), 200);
    toolbar.classList.add("show");
    anno.style.pointerEvents = "auto";
    document.body.style.cursor = "default";
    redrawAnno();
  }

  function resetSelection() {
    state.mode = "select";
    state.sel = { x: 0, y: 0, w: 0, h: 0 };
    state.shapes = [];
    state.tempShape = null;
    state.resizing = null;
    state.moving = false;
    state.moveOrig = null;
    state.resizeStart = null;
    anno.style.pointerEvents = "none";
    updateSelectionEl();
    redrawAnno();
    toolbar.classList.remove("show");
    anno.style.pointerEvents = "none";
    hint.style.display = "block";
    hint.style.opacity = "1";
    document.body.style.cursor = "crosshair";
  }

  // ============ 标注模式交互 ============
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // 命中 8 个缩放句柄之一？返回方向或 null
  function hitTestHandle(x, y) {
    const s = state.sel;
    const T = 9;
    const pts = {
      nw: [s.x, s.y],
      n: [s.x + s.w / 2, s.y],
      ne: [s.x + s.w, s.y],
      w: [s.x, s.y + s.h / 2],
      e: [s.x + s.w, s.y + s.h / 2],
      sw: [s.x, s.y + s.h],
      s: [s.x + s.w / 2, s.y + s.h],
      se: [s.x + s.w, s.y + s.h],
    };
    for (const dir in pts) {
      const [hx, hy] = pts[dir];
      if (Math.abs(x - hx) <= T && Math.abs(y - hy) <= T) return dir;
    }
    return null;
  }

  function insideSel(x, y) {
    const s = state.sel;
    return x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
  }

  function translateShape(s, dx, dy) {
    if (s.type === "rect") {
      s.x += dx;
      s.y += dy;
    } else if (s.type === "arrow") {
      s.x1 += dx;
      s.y1 += dy;
      s.x2 += dx;
      s.y2 += dy;
    } else if (s.type === "pen") {
      for (const p of s.points) {
        p.x += dx;
        p.y += dy;
      }
    } else if (s.type === "text") {
      s.x += dx;
      s.y += dy;
    }
  }

  function setResizeCursor(dir) {
    const map = {
      nw: "nwse-resize",
      se: "nwse-resize",
      ne: "nesw-resize",
      sw: "nesw-resize",
      n: "ns-resize",
      s: "ns-resize",
      e: "ew-resize",
      w: "ew-resize",
    };
    anno.style.cursor = map[dir] || "default";
  }

  function startResize(dir, x, y) {
    state.resizing = dir;
    state.resizeStart = { sel: { ...state.sel }, mx: x, my: y };
    setResizeCursor(dir);
  }

  function doResize(x, y) {
    const dir = state.resizing;
    const st = state.resizeStart.sel;
    const W = state.width;
    const H = state.height;
    const right = st.x + st.w;
    const bottom = st.y + st.h;
    let nx = st.x;
    let ny = st.y;
    let nw = st.w;
    let nh = st.h;
    if (dir.includes("w")) {
      nx = clamp(Math.min(x, right - 10), 0, right - 10);
      nw = right - nx;
    }
    if (dir.includes("e")) {
      nw = clamp(x - st.x, 10, W - st.x);
    }
    if (dir.includes("n")) {
      ny = clamp(Math.min(y, bottom - 10), 0, bottom - 10);
      nh = bottom - ny;
    }
    if (dir.includes("s")) {
      nh = clamp(y - st.y, 10, H - st.y);
    }
    state.sel = { x: nx, y: ny, w: nw, h: nh };
    updateSelectionEl();
  }

  function startMove(x, y) {
    state.moving = true;
    state.moveOrig = { sel: { ...state.sel }, mx: x, my: y };
    anno.style.cursor = "move";
  }

  function doMove(x, y) {
    const o = state.moveOrig;
    const W = state.width;
    const H = state.height;
    const nx = clamp(o.sel.x + (x - o.mx), 0, W - o.sel.w);
    const ny = clamp(o.sel.y + (y - o.my), 0, H - o.sel.h);
    if (nx !== state.sel.x || ny !== state.sel.y) {
      const adx = nx - state.sel.x;
      const ady = ny - state.sel.y;
      for (const s of state.shapes) translateShape(s, adx, ady);
      state.sel.x = nx;
      state.sel.y = ny;
      updateSelectionEl();
      redrawAnno();
    }
  }

  anno.addEventListener("mousedown", (e) => {
    if (state.mode !== "annotate") return;
    const x = e.clientX;
    const y = e.clientY;

    // 1) 命中缩放句柄 → 调整选区大小
    const dir = hitTestHandle(x, y);
    if (dir) {
      e.preventDefault();
      startResize(dir, x, y);
      return;
    }

    // 2) 移动工具 → 在选区内部拖动可移动整个选区（标注随之平移）
    if (state.tool === "move") {
      if (insideSel(x, y)) {
        e.preventDefault();
        startMove(x, y);
      }
      return;
    }

    if (state.tool === "text") {
      e.preventDefault();
      openTextInput(x, y);
      return;
    }
    state.drawing = true;
    state.startPt = { x, y };
    if (state.tool === "rect") {
      state.tempShape = {
        type: "rect",
        x,
        y,
        w: 0,
        h: 0,
        color: state.color,
        width: state.lineWidth,
      };
    } else if (state.tool === "arrow") {
      state.tempShape = {
        type: "arrow",
        x1: x,
        y1: y,
        x2: x,
        y2: y,
        color: state.color,
        width: state.lineWidth,
      };
    } else if (state.tool === "pen") {
      state.tempShape = {
        type: "pen",
        points: [{ x, y }],
        color: state.color,
        width: state.lineWidth,
      };
    }
  });

  window.addEventListener("mousemove", (e) => {
    if (state.resizing) {
      doResize(e.clientX, e.clientY);
      return;
    }
    if (state.moving) {
      doMove(e.clientX, e.clientY);
      return;
    }
    if (!state.drawing || !state.tempShape) return;
    const x = e.clientX;
    const y = e.clientY;
    const t = state.tempShape;
    if (t.type === "rect") {
      t.x = Math.min(state.startPt.x, x);
      t.y = Math.min(state.startPt.y, y);
      t.w = Math.abs(x - state.startPt.x);
      t.h = Math.abs(y - state.startPt.y);
    } else if (t.type === "arrow") {
      t.x2 = x;
      t.y2 = y;
    } else if (t.type === "pen") {
      t.points.push({ x, y });
    }
    redrawAnno();
  });

  window.addEventListener("mouseup", () => {
    if (state.resizing) {
      state.resizing = null;
      anno.style.cursor = "default";
      return;
    }
    if (state.moving) {
      state.moving = false;
      anno.style.cursor = "default";
      return;
    }
    if (state.drawing && state.tempShape) {
      const t = state.tempShape;
      let valid = false;
      if (t.type === "rect") valid = t.w > 1 && t.h > 1;
      else if (t.type === "arrow") valid = Math.abs(t.x2 - t.x1) > 3 || Math.abs(t.y2 - t.y1) > 3;
      else if (t.type === "pen") valid = t.points.length > 1;
      if (valid) state.shapes.push(t);
      state.tempShape = null;
      state.drawing = false;
      redrawAnno();
    }
  });

  // ============ 文字输入 ============
  let textAnchor = { x: 0, y: 0 };
  function openTextInput(x, y) {
    // 工具栏固定在顶部，若点击位置落在工具栏区域，输入框下移避免被遮挡/挡住按钮
    const TOOLBAR_BAND = 70;
    const ty = y < TOOLBAR_BAND ? TOOLBAR_BAND : y;
    textAnchor = { x, y: ty };
    textInputWrap.style.display = "flex";
    textInputWrap.style.left = x + "px";
    textInputWrap.style.top = ty + "px";
    textInput.value = "";
    // 延迟到下一帧聚焦，避免与 mousedown 默认焦点行为冲突导致拿不到焦点
    setTimeout(() => textInput.focus(), 0);
  }
  function commitText() {
    const text = textInput.value.trim();
    // 先清空，避免“Enter 提交后 blur 再次触发”或“Esc 取消后 blur 误提交”造成重复/多余文字
    textInput.value = "";
    textInputWrap.style.display = "none";
    if (text) {
      state.shapes.push({
        type: "text",
        x: textAnchor.x,
        y: textAnchor.y,
        text,
        color: state.color,
        fontSize: Math.max(14, state.lineWidth * 6),
      });
      redrawAnno();
    }
  }
  textInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commitText();
    } else if (e.key === "Escape") {
      e.preventDefault();
      textInput.value = "";
      textInputWrap.style.display = "none";
    }
  });
  textInput.addEventListener("blur", commitText);
  // 确认按钮：mousedown 阻止默认避免 input 先失焦，click 时提交文字
  textConfirm.addEventListener("mousedown", (e) => e.preventDefault());
  textConfirm.addEventListener("click", (e) => {
    e.preventDefault();
    commitText();
  });

  // ============ 工具栏 ============
  document.querySelectorAll(".tb-btn[data-tool]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tool = btn.getAttribute("data-tool");
      document
        .querySelectorAll(".tb-btn[data-tool]")
        .forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  document.getElementById("colorPicker").addEventListener("input", (e) => {
    state.color = e.target.value;
  });
  document.getElementById("widthInput").addEventListener("input", (e) => {
    const v = parseInt(e.target.value, 10);
    if (!isNaN(v)) state.lineWidth = Math.min(20, Math.max(1, v));
  });

  document.getElementById("undoBtn").addEventListener("click", () => {
    state.shapes.pop();
    redrawAnno();
  });
  document.getElementById("clearBtn").addEventListener("click", () => {
    state.shapes = [];
    redrawAnno();
  });
  document.getElementById("resetBtn").addEventListener("click", resetSelection);
  document.getElementById("cancelBtn").addEventListener("click", () => capAPI.cancel());
  document.getElementById("copyBtn").addEventListener("click", () =>
    finalize({ copy: true, save: false })
  );
  document.getElementById("saveBtn").addEventListener("click", () =>
    finalize({ copy: false, save: true })
  );
  document.getElementById("copySaveBtn").addEventListener("click", () =>
    finalize({ copy: true, save: true })
  );

  // ============ 合成导出 ============
  function buildComposite() {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const sf = state.scaleFactor;
        const cw = Math.max(1, Math.round(state.sel.w * sf));
        const ch = Math.max(1, Math.round(state.sel.h * sf));
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const c = canvas.getContext("2d");
        // 截取底图
        c.drawImage(
          img,
          state.sel.x * sf,
          state.sel.y * sf,
          state.sel.w * sf,
          state.sel.h * sf,
          0,
          0,
          cw,
          ch
        );
        // 叠加标注
        c.save();
        c.scale(sf, sf);
        c.translate(-state.sel.x, -state.sel.y);
        for (const s of state.shapes) drawShape(c, s);
        c.restore();
        canvas.toBlob((blob) => {
          if (!blob) return resolve(null);
          blob.arrayBuffer().then(resolve).catch(() => resolve(null));
        }, "image/png");
      };
      img.onerror = () => resolve(null);
      img.src = state.dataUrl;
    });
  }

  async function finalize(opts) {
    if (state.sel.w < 1 || state.sel.h < 1) return;
    const ab = await buildComposite();
    if (!ab) {
      capAPI.cancel();
      return;
    }
    capAPI.sendResult({
      buffer: ab,
      copy: !!opts.copy,
      save: !!opts.save,
    });
  }

  // ============ 快捷键 ============
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      capAPI.cancel();
    } else if (e.key === "Enter" && state.mode === "annotate") {
      e.preventDefault();
      finalize({ copy: state.autoCopy, save: state.saveToHistory });
    }
  });
})();
