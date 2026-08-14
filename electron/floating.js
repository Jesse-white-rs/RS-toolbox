/**
 * 高级 AI 桌宠系统 v2 — 渲染进程核心逻辑
 * 
 * 支持双模式：
 * - Sprite Mode (v2): 从 spritesheet (8×N, 192×208/格) 渲染动画帧
 * - GIF Mode (v1): 传统 GIF 动图渲染 (向后兼容)
 *
 * 功能：
 * - 多状态机 (IDLE/WANDER/HAPPY/THINKING/SLEEPY/EXCITED/SAD)
 * - 9 个动画状态 + 16 方向注视
 * - Canvas 精灵图渲染引擎
 * - 心情系统 / 等级系统 / 粒子特效 / AI 对话 / 拖拽交互
 */
;(function () {
  const api = window.electronAPI && window.electronAPI.floating
  if (!api) { console.error('悬浮窗：未找到 electronAPI.floating'); return }

  // ============ 常量 ============
  const BUBBLE_ROOM = 18
  const COLLAPSED_W = 200
  const DEFAULT_BALL_SIZE = 88

  const STATE = {
    IDLE: 'idle',
    WANDER: 'wander',
    HAPPY: 'happy',
    THINKING: 'thinking',
    SLEEPY: 'sleepy',
    EXCITED: 'excited',
    SAD: 'sad',
  }

  // ============ DOM 引用 ============
  const ball = document.getElementById('ball')
  const ballCanvas = document.getElementById('ballCanvas')
  const ballCtx = ballCanvas.getContext('2d', { alpha: true })
  const panel = document.getElementById('panel')
  const dragHandle = document.getElementById('dragHandle')
  const collapseBtn = document.getElementById('collapseBtn')
  const hideBtn = document.getElementById('hideBtn')
  const actions = document.querySelectorAll('.action')
  const bubble = document.getElementById('bubble')
  const heartsLayer = document.getElementById('heartsLayer')
  const moodFill = document.getElementById('moodFill')

  // 面板内状态卡片
  const panelPetName = document.getElementById('panelPetName')
  const speciesEmoji = document.getElementById('speciesEmoji')
  const panelLevelBadge = document.getElementById('panelLevelBadge')
  const panelXpFill = document.getElementById('panelXpFill')
  const panelXpVal = document.getElementById('panelXpVal')
  const panelMoodFill = document.getElementById('panelMoodFill')
  const panelMoodVal = document.getElementById('panelMoodVal')

  // 互动按钮
  const feedBtn = document.getElementById('feedBtn')
  const pinchBtn = document.getElementById('pinchBtn')
  const feedLabel = document.getElementById('feedLabel')
  const pinchLabel = document.getElementById('pinchLabel')
  const playBtn = document.getElementById('playBtn')
  const hugBtn = document.getElementById('hugBtn')
  const bathBtn = document.getElementById('bathBtn')
  const playLabel = document.getElementById('playLabel')
  const hugLabel = document.getElementById('hugLabel')
  const bathLabel = document.getElementById('bathLabel')

  // 物种 → emoji 映射
  const SPECIES_EMOJI = {
    '猫': '🐱', '狗': '🐶', '兔子': '🐰', '狐狸': '🦊',
    '仓鼠': '🐹', '熊猫': '🐼', '小鸡': '🐤', '企鹅': '🐧',
  }

  // ============ 全局状态 ============
  let expanded = false
  let dragging = false, moved = false
  let dragLastDir = 0  // 上次拖拽奔跑方向，避免每帧重启动画
  let dragLastVert = false // 上次拖拽是否为垂直方向（跳动）
  let startX = 0, startY = 0
  let currentBallSize = DEFAULT_BALL_SIZE
  let longPressTimer = null, longPressFired = false
  let bubbleTimer = null
  let bubbleExtra = 0  // 当前气泡撑出的额外高度，用于动态撑高窗口
  let apiConfigured = false, isThinking = false
  let apiConfig = { hasKey: false, baseUrl: 'https://api.deepseek.com', model: 'deepseek-v4-flash' }

  // ★ Codex 精灵图桌宠包状态
  let petPackActive = false        // 是否启用宠物包模式
  let petPackSource = 'default'    // 'default' | 'user'
  let petPackId = ''              // 宠物包文件夹名（如 gangzi.codex-pet）
  let petPackData = null          // 当前包的完整数据
  let spriteImg = new Image()     // spritesheet 图片
  let spriteLoaded = false        // spritesheet 是否加载完成
  let spriteError = false         // 加载失败
  let currentActionRow = 0        // 当前播放动作的行号 (0-10)
  let currentFrameCol = 0         // 当前帧列号 (0-7)
  let frameInterval = 150         // 每帧毫秒数
  let lastFrameTime = 0           // 上次切换帧的时间戳
  let mouseRelativeX = 0          // 鼠标相对位置
  let mouseRelativeY = 0

  // ★ 鼠标悬浮注视（Look right / Look left 动画）
  let hoverLookActive = false     // 鼠标是否在球上悬浮
  let hoverLookSide = 0           // 悬浮侧: -1=左, 0=无, 1=右

  // ★ JS 驱动的呼吸/弹跳（替代 CSS transform 动画，避免透明窗口合成闪烁）
  let breathPhase = 0             // 呼吸相位（0..2π 循环）
  let breathScale = 1             // 当前呼吸缩放系数
  let bounceStart = 0             // 弹跳动画起始时间戳（0=无）
  let bounceOffsetY = 0           // 当前弹跳 Y 偏移（像素，向上为负）

  // ★ 宠物状态机
  let petState = STATE.IDLE
  let petStateTimer = null
  let idleBehaviorTimer = null
  let wanderTimer = null
  let petMood = 70
  let petXp = 0
  let petLevel = 1
  let lastInteraction = Date.now()
  let chatHistory = []
  let moveAnimTimer = null
  let isWandering = false
  let wanderEnabledCfg = true
  let autoChatEnabledCfg = true
  let behaviorFreqCfg = 3

  // ★ 宠物性格配置（本地缓存，与主进程 petData 同步）
  let petPersonalityCfg = {
    petName: '小任', petSpecies: '猫', petPersonality: '俏皮可爱',
    petSpeechTag: '喵~', petOwnerTitle: '主人', customPersonality: '',
  }

  // ★ 互动冷却计时器
  const INTERACT_CFG = {
    feed: { cd: 30, label: '投喂' },
    pinch: { cd: 15, label: '捏脸' },
    play: { cd: 25, label: '玩耍' },
    hug: { cd: 20, label: '抱抱' },
    bath: { cd: 35, label: '洗澡' },
  }
  // 统一冷却管理: { key: { remain, timer } }
  const cooldowns = {}
  Object.keys(INTERACT_CFG).forEach(k => { cooldowns[k] = { remain: 0, timer: null } })

  function startCooldown(key, btn, labelEl) {
    const cfg = INTERACT_CFG[key]
    if (!cfg) return
    cooldowns[key].remain = cfg.cd
    updateCooldownUI(key, btn, labelEl)
  }
  function updateCooldownUI(key, btn, labelEl) {
    clearInterval(cooldowns[key].timer)
    if (!btn || !labelEl) return
    btn.classList.add('cooling')
    labelEl.setAttribute('data-cd', '(' + cooldowns[key].remain + 's)')
    cooldowns[key].timer = setInterval(() => {
      cooldowns[key].remain--
      if (cooldowns[key].remain <= 0) {
        clearInterval(cooldowns[key].timer)
        cooldowns[key].timer = null
        btn.classList.remove('cooling')
        labelEl.removeAttribute('data-cd')
        labelEl.textContent = INTERACT_CFG[key].label
      } else {
        labelEl.setAttribute('data-cd', '(' + cooldowns[key].remain + 's)')
      }
    }, 1000)
  }
  function isOnCooldown(key) { return cooldowns[key] && cooldowns[key].remain > 0 }

  // 通用按钮弹跳
  function popBtn(btn) {
    if (!btn) return
    btn.classList.remove('action-pop')
    void btn.offsetWidth
    btn.classList.add('action-pop')
  }

  // ============ Canvas 精灵图渲染 ============
  const SPRITE_FRAME_W = 192
  const SPRITE_FRAME_H = 208
  // ★ 自动检测的每行实际帧数（加载 spritesheet 后计算，替代硬编码）
  let spriteFramesPerRow = {}  // row → 帧数
  let spriteTotalCols = 8      // 总列数
  let spriteTotalRows = 11     // 总行数

  function detectSpriteFrames() {
    const totalCols = Math.floor(spriteImg.naturalWidth / SPRITE_FRAME_W)
    const totalRows = Math.floor(spriteImg.naturalHeight / SPRITE_FRAME_H)
    spriteTotalCols = totalCols
    spriteTotalRows = totalRows

    ensureProbe()
    const framesPerRow = {}
    for (let row = 0; row < totalRows; row++) {
      let frames = 0  // ★ 从 0 开始，全空行正确报告为 0 帧
      for (let col = totalCols - 1; col >= 0; col--) {
        probeCtx.clearRect(0, 0, SPRITE_FRAME_W, SPRITE_FRAME_H)
        probeCtx.drawImage(spriteImg,
          col * SPRITE_FRAME_W, row * SPRITE_FRAME_H,
          SPRITE_FRAME_W, SPRITE_FRAME_H,
          0, 0, SPRITE_FRAME_W, SPRITE_FRAME_H)
        const { data } = probeCtx.getImageData(0, 0, SPRITE_FRAME_W, SPRITE_FRAME_H)
        let hasPixel = false
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] > 8) { hasPixel = true; break }
        }
        if (hasPixel) { frames = col + 1; break }
      }
      framesPerRow[row] = frames
    }
    spriteFramesPerRow = framesPerRow
    console.log('[浮动窗] spritesheet 检测:', totalCols + '列 × ' + totalRows + '行, 帧数:', framesPerRow)
  }

  function framesForRow(row) {
    // ★ 行号超出 spritesheet 实际行数 → 返回 0 帧（该动作不存在，回退到 idle）
    if (row >= spriteTotalRows) return 0
    return spriteFramesPerRow[row] != null ? spriteFramesPerRow[row] : spriteTotalCols
  }
  let canvasAnimFrame = null
  let lastRenderedCol = -1  // 跟踪已渲染的列号，避免重复绘制同一帧
  let lastBreathScale = -1   // 跟踪上次呼吸系数，避免无变化时重绘
  let lastBounceY = -9999    // 跟踪上次弹跳偏移
  let dprCache = 1
  let canvasW = 0
  let canvasH = 0

  function resizeCanvas(size) {
    dprCache = window.devicePixelRatio || 1
    canvasW = Math.round(size * dprCache)
    canvasH = Math.round(size * dprCache)

    ballCanvas.width = canvasW
    ballCanvas.height = canvasH
    ballCanvas.style.width = size + 'px'
    ballCanvas.style.height = size + 'px'
    ballCtx.setTransform(1, 0, 0, 1, 0, 0)

    // 尺寸变化后强制重绘
    lastRenderedCol = -1
    lastBreathScale = -1
    lastBounceY = -9999
  }

  // ★ 用一张离屏 canvas 检测源图某帧是否全透明（只在切换动作行时检测一次，缓存结果）
  let emptyFrameCache = null  // Map: "row,col" -> bool
  let probeCanvas = null
  let probeCtx = null
  function ensureProbe() {
    if (!probeCanvas) {
      probeCanvas = document.createElement('canvas')
      probeCanvas.width = SPRITE_FRAME_W
      probeCanvas.height = SPRITE_FRAME_H
      probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true })
    }
  }
  function probeFrameEmpty(col, row) {
    ensureProbe()
    const key = row + ',' + col
    if (emptyFrameCache && emptyFrameCache.has(key)) return emptyFrameCache.get(key)
    probeCtx.clearRect(0, 0, SPRITE_FRAME_W, SPRITE_FRAME_H)
    probeCtx.drawImage(spriteImg,
      col * SPRITE_FRAME_W, row * SPRITE_FRAME_H,
      SPRITE_FRAME_W, SPRITE_FRAME_H,
      0, 0, SPRITE_FRAME_W, SPRITE_FRAME_H)
    const { data } = probeCtx.getImageData(0, 0, SPRITE_FRAME_W, SPRITE_FRAME_H)
    let hasPixel = false
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] > 8) { hasPixel = true; break }
    }
    if (!emptyFrameCache) emptyFrameCache = new Map()
    emptyFrameCache.set(key, !hasPixel)
    return !hasPixel
  }

  function startCanvasLoop() {
    if (canvasAnimFrame) return
    function loop(now) {
      if (ballCanvas.style.display !== 'none' && spriteLoaded) {
        // 帧切换（按当前行动的实际帧数循环，避免循环到空帧列闪屏）
        let frameChanged = false
        if (now - lastFrameTime > frameInterval) {
          const frames = Math.max(1, framesForRow(currentActionRow))  // ★ 防 0 帧导致 % 0 = NaN
          currentFrameCol = (currentFrameCol + 1) % frames
          lastFrameTime = now
          frameChanged = true
        }

        // 呼吸系数（仅 idle 态轻微呼吸）
        let breathChanged = false
        if (petState === STATE.IDLE) {
          breathPhase += 0.045
          if (breathPhase > Math.PI * 2) breathPhase -= Math.PI * 2
          const s = 1 + Math.sin(breathPhase) * 0.025  // ±2.5%
          if (Math.abs(s - breathScale) > 0.002) { breathScale = s; breathChanged = true }
        } else if (breathScale !== 1) {
          breathScale = 1; breathChanged = true
        }

        // 弹跳偏移（HAPPY 触发，0.8s 衰减）
        let bounceChanged = false
        if (bounceStart && now - bounceStart < 800) {
          const t = (now - bounceStart) / 800
          const y = -Math.sin(t * Math.PI * 3) * 10 * (1 - t)  // 三段衰减弹跳
          if (Math.abs(y - bounceOffsetY) > 0.3) { bounceOffsetY = y; bounceChanged = true }
        } else if (bounceOffsetY !== 0) {
          bounceOffsetY = 0; bounceChanged = true
          bounceStart = 0
        }

        const needRedraw = frameChanged || lastRenderedCol !== currentFrameCol ||
                           breathChanged || bounceChanged ||
                           lastBreathScale !== breathScale || lastBounceY !== bounceOffsetY

        if (needRedraw) {
          lastRenderedCol = currentFrameCol
          lastBreathScale = breathScale
          lastBounceY = bounceOffsetY

          // ★ 空帧/空行回退：源行无帧时改用 idle (row 0)；源帧透明时不擦除保留上一帧
          const srcRow = framesForRow(currentActionRow) > 0 ? currentActionRow : 0
          const empty = probeFrameEmpty(currentFrameCol, srcRow)
          ballCtx.imageSmoothingEnabled = false
          ballCtx.clearRect(0, 0, canvasW, canvasH)
          if (!empty) {
            ballCtx.setTransform(dprCache, 0, 0, dprCache, 0, 0)
            const size = currentBallSize * breathScale
            const offsetY = bounceOffsetY * dprCache
            // 以底部为基准做缩放 + 弹跳，避免位置漂移
            ballCtx.drawImage(spriteImg,
              currentFrameCol * SPRITE_FRAME_W, srcRow * SPRITE_FRAME_H,
              SPRITE_FRAME_W, SPRITE_FRAME_H,
              (currentBallSize - size) / 2, currentBallSize - size + offsetY,
              size, size)
          }
          // 空帧时直接保留上一帧（不清也不画），画面不闪
        }
      }
      canvasAnimFrame = requestAnimationFrame(loop)
    }
    loop(performance.now())
  }

  function showCanvas() {
    ballCanvas.style.display = ''
    lastRenderedCol = -1
    lastBreathScale = -1
    lastBounceY = -9999
    if (!canvasAnimFrame) startCanvasLoop()
  }

  function hideCanvas() {
    ballCanvas.style.display = 'none'
    if (canvasAnimFrame) { cancelAnimationFrame(canvasAnimFrame); canvasAnimFrame = null }
    ballCtx.clearRect(0, 0, ballCanvas.width, ballCanvas.height)
  }

  // ============ 尺寸管理 ============
  const SIZE = {
    collapsed: { w: COLLAPSED_W, h: 88 + BUBBLE_ROOM },
    expanded: { w: 260, h: 580 },
  }

  function applyBallSize(size) {
    currentBallSize = size
    ball.style.width = size + 'px'
    ball.style.height = size + 'px'
    document.documentElement.style.setProperty('--ball-size', size + 'px')
    resizeCanvas(size)
    resizeCollapsed()
  }

  // 收缩态下根据球大小 + 气泡高度动态撑高/撑宽窗口，避免长文本气泡/大球被裁切
  function collapsedWidth() {
    return Math.max(COLLAPSED_W, currentBallSize + 24)
  }
  function resizeCollapsed() {
    if (expanded) return
    const extra = bubble.style.display !== 'none' ? bubbleExtra : 0
    api.resize(collapsedWidth(), currentBallSize + BUBBLE_ROOM + extra, 'collapse', currentBallSize)
  }

  async function loadBallSize() {
    try {
      const size = await api.ballSize.get()
      if (size && size >= 36) applyBallSize(size)
      else applyBallSize(DEFAULT_BALL_SIZE)
    } catch (e) { applyBallSize(DEFAULT_BALL_SIZE) }
  }

  // ============ 对话语料 ============
  const DIALOGUES = [
    '嗯？找我？', '你是不是想摸我？', '摸够了吗？我要收费了😼',
    '今天天气不错，带我出去玩吧~', '别老坐着，起来动动！',
    '喵呜~有点无聊呢', '你在干嘛？分我看看？',
    '再摸我就要睡着了💤', '嘿嘿，抓到你了~', '有什么需要帮忙的吗？',
    '主人真勤快！', '我是不是超可爱？😸', '点击太快啦，歇一歇~',
    '哼！不理你了（才怪）', '你知道吗？你是我最重要的人💕',
  ]
  let dialogueIndex = 0
  function getRandomDialogue() {
    let idx
    do { idx = Math.floor(Math.random() * DIALOGUES.length) }
    while (idx === dialogueIndex && DIALOGUES.length > 1)
    dialogueIndex = idx
    return DIALOGUES[idx]
  }

  const MOOD_DIALOGUES = {
    low: ['主人好久没理我了…🥺', '有点孤单呢…', '喵…(委屈)', '是不是不喜欢我了？😿'],
    high: ['主人最好啦！💕', '今天超开心~✨', '和主人在一起真好😻', '喵喵喵~幸福！'],
  }
  const AI_GREETINGS = ['嗨~', '喵~', '在吗？', '你好呀！', '主人~', '喵呜~', '嘿嘿', '今天怎么样？', '有没有想我？', '（蹭蹭你）']
  let greetingIdx = 0
  function getRandomGreeting() {
    let idx
    do { idx = Math.floor(Math.random() * AI_GREETINGS.length) }
    while (idx === greetingIdx && AI_GREETINGS.length > 1)
    greetingIdx = idx
    return AI_GREETINGS[idx]
  }

  // ============ 对话气泡 ============
  function showBubble(text) {
    if (bubbleTimer) clearTimeout(bubbleTimer)
    bubble.textContent = text
    bubble.style.display = ''
    bubble.style.animation = 'none'
    void bubble.offsetWidth
    // 测量气泡实际高度，动态撑高窗口，长文本也不会被顶部裁切
    bubbleExtra = bubble.offsetHeight || 0
    resizeCollapsed()
    bubble.style.animation = 'bubbleIn 0.3s ease-out forwards, bubbleOut 0.3s ease-in 2.8s forwards'
    bubbleTimer = setTimeout(() => {
      bubble.style.display = 'none'
      bubbleExtra = 0
      resizeCollapsed()
    }, 3200)
  }
  function hideBubble() {
    if (bubbleTimer) { clearTimeout(bubbleTimer); bubbleTimer = null }
    bubble.style.display = 'none'
    bubbleExtra = 0
    // 展开态下面板占满窗口，不要回缩；仅收起态才恢复窗口高度
    if (!expanded) resizeCollapsed()
  }

  // ============ 粒子系统 ============
  function spawnParticle(type, count) {
    count = count || 1
    const emojis = {
      heart: ['❤️','💕','💖','💗','💝','😻','✨'],
      star: ['⭐','🌟','✨','💫','🎀'],
      zzz: ['💤','💤','💤'],
      question: ['❓','❔'],
      sparkle: ['✨','💫','⚡','🌟'],
    }
    const list = emojis[type] || emojis.heart
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const p = document.createElement('span')
        p.className = 'particle'
        p.textContent = list[Math.floor(Math.random() * list.length)]
        const hx = (Math.random() - 0.5) * 60
        p.style.setProperty('--hx', hx + 'px')
        p.style.left = (25 + Math.random() * 50) + '%'
        p.style.fontSize = (14 + Math.random() * 12) + 'px'
        p.style.animationDuration = (1.0 + Math.random() * 1.2) + 's'
        heartsLayer.appendChild(p)
        setTimeout(() => { if (p.parentNode) p.parentNode.removeChild(p) }, 1800)
      }, i * 100)
    }
  }

  // ============ 状态 → 动作行号映射 ============
  const ACTION_FOR_STATE = {
    [STATE.IDLE]: 0,     // idle
    [STATE.HAPPY]: 3,    // waving
    [STATE.THINKING]: 8, // review
    [STATE.SLEEPY]: 6,   // waiting
    [STATE.EXCITED]: 4,  // jumping
    [STATE.SAD]: 5,      // failed
  }
  // 方向动作 (WANDER用)
  const ACTION_ROW = {
    'idle': 0, 'running-right': 1, 'running-left': 2, 'waving': 3,
    'jumping': 4, 'failed': 5, 'waiting': 6, 'running': 7,
    'review': 8, 'look-right-side': 9, 'look-left-side': 10,
  }

  // ============ ★ 状态机核心 ★ ============
  function setPetState(newState, duration) {
    if (petState === newState) return
    const oldState = petState
    petState = newState

    if (petPackActive) {
      const row = ACTION_FOR_STATE[newState] != null ? ACTION_FOR_STATE[newState] : 0
      switchActionRow(row)
    }

    if (petStateTimer) { clearTimeout(petStateTimer); petStateTimer = null }
    handleStateTransition(oldState, newState)

    if (duration && duration > 0) {
      petStateTimer = setTimeout(() => {
        if (petState === newState) setPetState(STATE.IDLE)
      }, duration)
    }
    scheduleIdleBehavior()
  }

  // 切换到指定动作行，重置帧计数
  function switchActionRow(row) {
    // ★ 若目标行无帧，回退到 idle (row 0)
    if (row !== 0 && framesForRow(row) === 0) {
      row = 0
    }
    if (currentActionRow === row) return
    currentActionRow = row
    currentFrameCol = 0
    lastFrameTime = performance.now()
    lastRenderedCol = -1 // 强制重绘
    emptyFrameCache = null // 不同行的空帧分布不同，清空缓存重新探测
  }

  function playActionByName(actionName) {
    const row = ACTION_ROW[actionName]
    if (row != null) switchActionRow(row)
  }

  // ★ 根据鼠标悬浮位置播放注视动画（仅在 IDLE 态生效）
  function updateHoverLook(e) {
    if (!petPackActive || petState !== STATE.IDLE || expanded || dragging) return
    const rect = ball.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const side = e.clientX < cx ? -1 : 1
    if (side !== hoverLookSide) {
      hoverLookSide = side
      // ★ 目标张望行若无帧则不切换，保持 idle（避免切换到空行动作闪空）
      const actionName = side > 0 ? 'look-right-side' : 'look-left-side'
      const row = ACTION_ROW[actionName]
      if (row != null && framesForRow(row) > 0) {
        playActionByName(actionName)
      }
    }
  }

  function handleStateTransition(from, to) {
    // ★ 呼吸/弹跳改由 JS 在 Canvas 内部绘制实现，不再操作 CSS 动画类
    switch (to) {
      case STATE.HAPPY: bounceStart = performance.now(); spawnParticle('heart', 3); break
      case STATE.EXCITED: spawnParticle('sparkle', 6); break
      case STATE.SLEEPY: spawnParticle('zzz', 2); ball.style.opacity = '0.75'; break
      case STATE.THINKING: spawnParticle('question', 2); break
      case STATE.SAD: ball.style.opacity = '0.65'; break
      case STATE.WANDER: startWander(); break
      case STATE.IDLE:
        breathPhase = 0
        ball.style.opacity = '1'
        ball.style.transition = ''
        ball.style.transform = ''
        // ★ 如果鼠标正悬浮在球上，恢复注视动画而不是 idle
        if (petPackActive && hoverLookActive && hoverLookSide !== 0) {
          playActionByName(hoverLookSide > 0 ? 'look-right-side' : 'look-left-side')
        }
        break
    }
    if (from === STATE.WANDER) stopWander()
    if (from === STATE.SLEEPY || from === STATE.SAD) ball.style.opacity = '1'
  }

  // ============ 闲时行为调度 ============
  function scheduleIdleBehavior() {
    if (idleBehaviorTimer) { clearTimeout(idleBehaviorTimer); idleBehaviorTimer = null }
    if (expanded || dragging || isThinking || petState !== STATE.IDLE) return

    const freq = behaviorFreqCfg || 3
    const baseDelay = 65000 - freq * 10000
    const delay = baseDelay + Math.random() * 25000
    idleBehaviorTimer = setTimeout(() => {
      if (expanded || dragging || isThinking) { scheduleIdleBehavior(); return }
      const behaviors = buildBehaviorList()
      const behavior = pickWeighted(behaviors)
      if (behavior) executeBehavior(behavior)
      scheduleIdleBehavior()
    }, delay)
  }

  function buildBehaviorList() {
    const behaviors = []
    behaviors.push({ name: 'idleAnimation', weight: 25 })
    if (autoChatEnabledCfg) behaviors.push({ name: 'randomBubble', weight: 18 })
    else behaviors.push({ name: 'randomBubble', weight: 18 })
    if (petMood >= 50 && wanderEnabledCfg) { behaviors.push({ name: 'wander', weight: 22 }); behaviors.push({ name: 'happyDance', weight: 8 }) }
    if (petMood >= 70 && wanderEnabledCfg) behaviors.push({ name: 'wander', weight: 10 })
    if (petMood < 40) { behaviors.push({ name: 'sleepy', weight: 18 }); behaviors.push({ name: 'sadLook', weight: 8 }) }
    if (petPackActive) behaviors.push({ name: 'lookSide', weight: 12 })
    const idleMinutes = (Date.now() - lastInteraction) / 60000
    if (idleMinutes > 10) behaviors.push({ name: 'sleepy', weight: 25 })
    if (idleMinutes > 30) behaviors.push({ name: 'sleepy', weight: 35 })
    return behaviors
  }

  function pickWeighted(behaviors) {
    const total = behaviors.reduce((s, b) => s + b.weight, 0)
    let r = Math.random() * total
    for (let i = 0; i < behaviors.length; i++) { r -= behaviors[i].weight; if (r <= 0) return behaviors[i].name }
    return behaviors[behaviors.length - 1]?.name
  }

  function executeBehavior(behavior) {
    switch (behavior) {
      case 'idleAnimation':
        if (petPackActive) playActionByName('idle')
        break
      case 'randomBubble':
        if (apiConfigured && !isThinking && Math.random() > 0.5) sendAiChat(true)
        else showBubble(getRandomDialogue())
        break
      case 'wander': setPetState(STATE.WANDER, 8000); break
      case 'happyDance': setPetState(STATE.HAPPY, 4000); break
      case 'sleepy': setPetState(STATE.SLEEPY, 15000); break
      case 'sadLook': setPetState(STATE.SAD, 5000); break
      case 'lookSide':
        if (petPackActive) {
          // ★ 只从有实际帧的张望方向中随机选择
          const candidates = []
          if (framesForRow(ACTION_ROW['look-right-side']) > 0) candidates.push('look-right-side')
          if (framesForRow(ACTION_ROW['look-left-side']) > 0) candidates.push('look-left-side')
          if (candidates.length > 0) {
            const a = candidates[Math.floor(Math.random() * candidates.length)]
            playActionByName(a)
            setTimeout(() => { if (petState === STATE.IDLE) playActionByName('idle') }, 2800)
          }
        }
        break
    }
  }

  // ============ 漫步 ============
  async function startWander() {
    if (isWandering) return
    isWandering = true
    try {
      const workArea = await api.getWorkArea()
      if (workArea) {
        const targetX = Math.floor(workArea.x + Math.random() * (workArea.w - 150))
        const targetY = Math.floor(workArea.y + 80 + Math.random() * (workArea.h - 200))
        api.moveTo(targetX, targetY, 3000, currentBallSize)
      }
    } catch (e) { /* ignore */ }
    // 漫步方向动画
    if (petPackActive) {
      const dir = Math.random() > 0.5 ? 'running-right' : 'running-left'
      playActionByName(dir)
    }
    wanderTimer = setTimeout(() => { isWandering = false; if (petState === STATE.WANDER) setPetState(STATE.IDLE) }, 5000)
  }

  function stopWander() {
    isWandering = false
    if (wanderTimer) { clearTimeout(wanderTimer); wanderTimer = null }
    try { api.stopMove() } catch (e) { /* ignore */ }
  }

  // ============ 心情系统 ============
  function updateMood(delta) { petMood = Math.max(0, Math.min(100, petMood + delta)); updateMoodUI(); savePetData() }
  function addXp(amount) {
    petXp += amount
    const newLevel = Math.floor(Math.sqrt(petXp / 100)) + 1
    if (newLevel > petLevel) {
      petLevel = newLevel
      updateLevelBadge()
      spawnParticle('sparkle', 8)
      showBubble('升级啦！Lv.' + petLevel + ' 🎉')
    }
    updateXpUI(); updateMoodUI(); savePetData()
  }

  function updateLevelBadge() {
    // 面板内等级徽章
    if (panelLevelBadge) {
      panelLevelBadge.textContent = 'Lv.' + petLevel
      panelLevelBadge.classList.remove('level-up')
      void panelLevelBadge.offsetWidth
      panelLevelBadge.classList.add('level-up')
    }
  }

  function updateXpUI() {
    // 面板内经验条
    const xpForCurrentLevel = 100 * Math.pow(Math.max(0, petLevel - 1), 2)
    const xpForNextLevel = 100 * Math.pow(petLevel, 2)
    const xpInLevel = petXp - xpForCurrentLevel
    const xpNeeded = xpForNextLevel - xpForCurrentLevel
    const pct = Math.min(100, Math.max(0, (xpInLevel / xpNeeded) * 100))

    if (panelXpFill) panelXpFill.style.width = pct + '%'
    if (panelXpVal) panelXpVal.textContent = xpInLevel + '/' + xpNeeded
  }

  // 更新面板内所有状态显示
  function updatePanelStatus() {
    if (panelPetName) panelPetName.textContent = petPersonalityCfg.petName
    if (speciesEmoji) speciesEmoji.textContent = SPECIES_EMOJI[petPersonalityCfg.petSpecies] || '🐱'
    updateLevelBadge()
    updateXpUI()
    updatePanelMoodUI()
  }

  function updateMoodUI() {
    // 球下方心情条
    if (moodFill) {
      moodFill.style.width = petMood + '%'
      if (petMood < 30) moodFill.style.background = 'linear-gradient(90deg, #ff6b6b, #ff8787)'
      else if (petMood < 60) moodFill.style.background = 'linear-gradient(90deg, #ffd43b, #fab005)'
      else moodFill.style.background = 'linear-gradient(90deg, #51cf66, #40c057)'
    }
    // 面板内心情条
    updatePanelMoodUI()
  }

  function updatePanelMoodUI() {
    if (panelMoodFill) {
      panelMoodFill.style.width = petMood + '%'
      panelMoodFill.classList.remove('med', 'low')
      if (petMood < 30) panelMoodFill.classList.add('low')
      else if (petMood < 60) panelMoodFill.classList.add('med')
    }
    if (panelMoodVal) panelMoodVal.textContent = petMood
  }

  function applyMoodDecay() {
    const minutes = (Date.now() - lastInteraction) / 60000
    if (minutes > 3) {
      const decay = Math.floor((minutes - 3) * 0.5)
      if (decay > 0 && petMood > 10) { petMood = Math.max(10, petMood - Math.min(decay, 20)); updateMoodUI() }
    }
    setTimeout(applyMoodDecay, 60000)
  }

  function updateMoodUI() {
    if (moodFill) {
      moodFill.style.width = petMood + '%'
      if (petMood < 30) moodFill.style.background = 'linear-gradient(90deg, #ff6b6b, #ff8787)'
      else if (petMood < 60) moodFill.style.background = 'linear-gradient(90deg, #ffd43b, #fab005)'
      else moodFill.style.background = 'linear-gradient(90deg, #51cf66, #40c057)'
    }
  }

  // ============ 点击交互 ============
  function onBallClick() {
    if (isThinking) return
    lastInteraction = Date.now()
    addXp(1)
    if (petState === STATE.SLEEPY) { showBubble('嗯…怎么了？😴'); setPetState(STATE.IDLE); updateMood(2); return }
    if (apiConfigured) sendAiChat(false)
    else {
      updateMood(3)
      if (petMood < 30 && Math.random() > 0.5) showBubble(MOOD_DIALOGUES.low[Math.floor(Math.random() * MOOD_DIALOGUES.low.length)])
      else if (petMood > 70 && Math.random() > 0.5) showBubble(MOOD_DIALOGUES.high[Math.floor(Math.random() * MOOD_DIALOGUES.high.length)])
      else showBubble(getRandomDialogue())
    }
    setPetState(STATE.HAPPY, 3000)
  }

  function petMode() {
    lastInteraction = Date.now(); addXp(5); updateMood(8)
    ball.style.animation = 'none'; void ball.offsetWidth
    ball.style.transition = 'transform 0.08s ease'
    let shakes = 0
    const shakeInterval = setInterval(() => {
      if (shakes >= 8) { clearInterval(shakeInterval); ball.style.transform = 'scale(1)'; ball.style.transition = 'transform 0.15s ease'; return }
      ball.style.transform = 'scale(1.08) translateX(' + (shakes % 2 === 0 ? 4 : -4) + 'px)'
      shakes++
    }, 80)
    spawnParticle('heart', 6)
    setTimeout(() => spawnParticle('star', 4), 400)
    showBubble(['喵呜~ 好舒服😻','再摸一下嘛~💕','哼哼~这里也要！','主人最好了✨','啊~太幸福了喵！','嘿嘿嘿…💖'][Math.floor(Math.random()*6)])
    setPetState(STATE.EXCITED, 4000)
  }

  // ============ 投喂互动 ============
  function feedAction() {
    if (isOnCooldown('feed')) return
    startCooldown('feed', feedBtn, feedLabel)
    lastInteraction = Date.now()
    addXp(10); updateMood(8)
    spawnFoodParticles()
    popBtn(feedBtn)
    const feedDialogue = [
      '好吃好吃！谢谢' + petPersonalityCfg.petOwnerTitle + '🍖',
      '呜哇~太好吃了！' + petPersonalityCfg.petSpeechTag,
      '还有吗还有吗？😋',
      '嘿嘿，' + petPersonalityCfg.petOwnerTitle + '最好了💕',
      '吧唧吧唧~幸福感满满✨',
      '哇！是我最爱吃的！' + petPersonalityCfg.petSpeechTag,
    ]
    showBubble(feedDialogue[Math.floor(Math.random() * feedDialogue.length)])
    setPetState(STATE.EXCITED, 4000)
    collapse()
  }

  function spawnFoodParticles() {
    const foods = ['🍖','🍗','🐟','🍰','🍎','🍕','🧁','🍩','🍪','🍭']
    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        const p = document.createElement('span')
        p.className = 'food-particle'
        p.textContent = foods[Math.floor(Math.random() * foods.length)]
        const fx = (Math.random() - 0.5) * 80
        p.style.setProperty('--fx', fx + 'px')
        p.style.left = (20 + Math.random() * 60) + '%'
        p.style.bottom = (10 + Math.random() * 30) + '%'
        p.style.fontSize = (16 + Math.random() * 14) + 'px'
        p.style.animationDuration = (1.5 + Math.random() * 1.0) + 's'
        ball.appendChild(p)
        setTimeout(() => { if (p.parentNode) p.parentNode.removeChild(p) }, 2200)
      }, i * 80)
    }
  }

  // ============ 捏脸互动 ============
  function pinchAction() {
    if (isOnCooldown('pinch')) return
    startCooldown('pinch', pinchBtn, pinchLabel)
    lastInteraction = Date.now()
    addXp(3); updateMood(2)
    ball.classList.remove('pinch-shake')
    void ball.offsetWidth
    ball.classList.add('pinch-shake')
    spawnParticle('heart', 3)
    popBtn(pinchBtn)
    const pinchDialogue = [
      '啊！别捏我脸啦~😆',
      '脸要被捏大了！' + petPersonalityCfg.petSpeechTag,
      '唔…轻一点嘛>' + '<',
      '哼哼！捏一下要收费的！😼',
      '呜…' + petPersonalityCfg.petOwnerTitle + '欺负我~',
      '嘿嘿，才不怕你捏呢😝',
    ]
    showBubble(pinchDialogue[Math.floor(Math.random() * pinchDialogue.length)])
    setPetState(STATE.HAPPY, 3000)
    collapse()
  }

  // ============ 玩耍互动 ============
  function interactPlay() {
    if (isOnCooldown('play')) return
    startCooldown('play', playBtn, playLabel)
    lastInteraction = Date.now()
    addXp(8); updateMood(6)
    spawnParticle('sparkle', 8)
    popBtn(playBtn)
    bounceStart = performance.now()  // ★ JS 弹跳，替代 CSS happy-bounce
    const playDialogue = [
      '哈哈，接住啦！🎾',
      '再来一次再来一次！' + petPersonalityCfg.petSpeechTag,
      '看我的厉害~✨',
      '呀呼~好好玩！😆',
      petPersonalityCfg.petOwnerTitle + '扔得好准！',
      '嘿！这难不倒我~' + petPersonalityCfg.petSpeechTag,
    ]
    showBubble(playDialogue[Math.floor(Math.random() * playDialogue.length)])
    setPetState(STATE.EXCITED, 4000)
    collapse()
  }

  // ============ 抱抱互动 ============
  function hugAction() {
    if (isOnCooldown('hug')) return
    startCooldown('hug', hugBtn, hugLabel)
    lastInteraction = Date.now()
    addXp(5); updateMood(7)
    spawnParticle('heart', 10)
    popBtn(hugBtn)
    const hugDialogue = [
      '呜~好温暖！💕',
      '嘿嘿，' + petPersonalityCfg.petOwnerTitle + '的怀抱最舒服了~',
      '抱紧！不许走！' + petPersonalityCfg.petSpeechTag,
      '好幸福呀~😻',
      '再抱一会嘛…😊',
      '蹭蹭~' + petPersonalityCfg.petOwnerTitle + '真好💖',
    ]
    showBubble(hugDialogue[Math.floor(Math.random() * hugDialogue.length)])
    setPetState(STATE.HAPPY, 4000)
    // 短暂的缩放效果模拟拥抱
    ball.style.transition = 'transform 0.3s ease'
    ball.style.transform = 'scale(0.9)'
    setTimeout(() => { ball.style.transform = 'scale(1)'; setTimeout(() => { ball.style.transition = 'transform 0.1s ease' }, 300) }, 300)
    collapse()
  }

  // ============ 洗澡互动 ============
  function bathAction() {
    if (isOnCooldown('bath')) return
    startCooldown('bath', bathBtn, bathLabel)
    lastInteraction = Date.now()
    addXp(7); updateMood(5)
    // 水花粒子
    if (bathBtn) { spawnBathBubbles() }
    popBtn(bathBtn)
    const bathDialogue = [
      '噗噜噜~好舒服！🫧',
      '洗干净啦，香喷喷✨',
      '哎呀，耳朵进水了…' + petPersonalityCfg.petSpeechTag,
      '哗啦啦~' + petPersonalityCfg.petOwnerTitle + '轻一点啦~',
      '洗完澡精神百倍！💪',
      '嘿嘿，是不是变好看了？😎',
    ]
    showBubble(bathDialogue[Math.floor(Math.random() * bathDialogue.length)])
    setPetState(STATE.HAPPY, 4000)
    collapse()
  }

  function spawnBathBubbles() {
    const bubbles = ['🫧','💧','💦','✨','🧼','🫧']
    for (let i = 0; i < 10; i++) {
      setTimeout(() => {
        const p = document.createElement('span')
        p.className = 'food-particle'
        p.textContent = bubbles[Math.floor(Math.random() * bubbles.length)]
        const fx = (Math.random() - 0.5) * 100
        p.style.setProperty('--fx', fx + 'px')
        p.style.left = (15 + Math.random() * 70) + '%'
        p.style.bottom = (5 + Math.random() * 25) + '%'
        p.style.fontSize = (12 + Math.random() * 16) + 'px'
        p.style.animationDuration = (1.8 + Math.random() * 1.2) + 's'
        ball.appendChild(p)
        setTimeout(() => { if (p.parentNode) p.parentNode.removeChild(p) }, 2200)
      }, i * 70)
    }
  }

  // ============ Codex 宠物包加载 & 精灵图渲染 ============
  // 加载 spritesheet 图片
  function loadSpritesheet(spritesheetPath) {
    spriteLoaded = false
    spriteError = false
    hideCanvas()

    // 通过 file:// 协议加载本地 spritesheet
    const fileUrl = 'file:///' + spritesheetPath.replace(/\\/g, '/')
    spriteImg.onload = () => {
      // ★ 自动检测 spritesheet 帧结构（替代硬编码）
      detectSpriteFrames()
      emptyFrameCache = null  // 重置空帧缓存，新图需要重新检测

      const done = () => {
        spriteLoaded = true
        spriteError = false
        currentFrameCol = 0
        lastFrameTime = performance.now()
        showCanvas()
      }
      if (typeof spriteImg.decode === 'function') {
        spriteImg.decode().then(done).catch(done)
      } else {
        done()
      }
    }
    spriteImg.onerror = () => {
      spriteError = true
      spriteLoaded = false
      console.error('[浮动窗] spritesheet 加载失败:', spritesheetPath)
    }
    spriteImg.src = fileUrl
  }

  // 加载并激活一个 .codex-pet 包
  function loadPetPack(pack) {
    if (!pack || !pack.spritesheetPath) {
      petPackActive = false
      hideCanvas()
      return
    }
    petPackActive = true
    petPackSource = pack.source || 'default'
    petPackId = pack.id
    petPackData = pack

    // 加载 spritesheet
    loadSpritesheet(pack.spritesheetPath)

    // 设置初始动作
    currentActionRow = pack.actionRows?.idle || 0
    currentFrameCol = 0
    lastFrameTime = performance.now()
  }

  async function loadCurrentGif() {
    try {
      const pack = await window.electronAPI?.petPack?.getCurrent()
      if (pack && pack.spritesheetPath) {
        loadPetPack(pack)
        return
      }
    } catch (e) { /* ignore */ }
    hideCanvas()
  }

  // ============ 展开/收起 ============
  function expand() {
    expanded = true
    ball.classList.add('hidden'); panel.classList.remove('hidden')
    hideBubble()
    updatePanelStatus()
    api.resize(SIZE.expanded.w, SIZE.expanded.h, 'expand', currentBallSize)
    if (idleBehaviorTimer) { clearTimeout(idleBehaviorTimer); idleBehaviorTimer = null }
  }

  function collapse() {
    panel.classList.add('hidden'); ball.classList.remove('hidden')
    expanded = false
    resizeCollapsed()
    scheduleIdleBehavior()
  }

  // ============ 拖拽逻辑 ============
  // 拖拽时按方向播放对应动作：水平→奔跑，垂直→跳动
  function playDragAnim(dx, dy) {
    if (!petPackActive) return
    let action
    if (Math.abs(dy) > Math.abs(dx)) {
      action = 'jumping'
    } else if (dx > 0) {
      action = 'running-right'
    } else {
      action = 'running-left'
    }
    playActionByName(action)
  }

  function onDragMove(e) {
    if (!dragging) return
    if (Math.abs(e.clientX - startX) > 3 || Math.abs(e.clientY - startY) > 3) {
      moved = true
      if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null }
    }
    // ★ 计算鼠标相对于窗口的方向 (用于 direction look)
    const ballRect = ball.getBoundingClientRect()
    mouseRelativeX = e.clientX - (ballRect.left + ballRect.width / 2)
    mouseRelativeY = e.clientY - (ballRect.top + ballRect.height / 2)
    currentDirection = Math.atan2(mouseRelativeY, mouseRelativeX) * (180 / Math.PI)

    // 拖拽中：按移动方向播放对应 GIF（仅方向改变时切换，避免每帧重启动画）
    if (moved) {
      const dx = e.movementX || 0
      const dy = e.movementY || 0
      if (dx !== 0 || dy !== 0) {
        const isVert = Math.abs(dy) > Math.abs(dx)
        const dir = isVert ? 2 : (dx > 0 ? 1 : -1)
        const dirChanged = isVert !== dragLastVert || (!isVert && dir !== dragLastDir)
        if (dirChanged) {
          dragLastDir = isVert ? 2 : dir
          dragLastVert = isVert
          playDragAnim(dx, dy)
        }
      }
    }

    api.drag(e.movementX || 0, e.movementY || 0)
  }

  function onDragEnd(e) {
    dragging = false
    document.removeEventListener('mousemove', onDragMove)
    document.removeEventListener('mouseup', onDragEnd)
    if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null }
    if (longPressFired) { longPressFired = false; moved = false; scheduleIdleBehavior(); return }
    // 拖拽结束：方向归零，回归待机动画
    dragLastDir = 0
    dragLastVert = false
    if (moved && petPackActive) playActionByName('idle')
    if (!expanded && !moved) onBallClick()
    moved = false
    if (!expanded) scheduleIdleBehavior()
  }

  function startDrag(e) {
    if (e.button === 2) return
    dragging = true; moved = false; longPressFired = false
    startX = e.clientX; startY = e.clientY
    document.addEventListener('mousemove', onDragMove)
    document.addEventListener('mouseup', onDragEnd)
    if (idleBehaviorTimer) { clearTimeout(idleBehaviorTimer); idleBehaviorTimer = null }
    longPressTimer = setTimeout(() => {
      if (dragging && !moved) {
        longPressFired = true; petMode(); dragging = false
        document.removeEventListener('mousemove', onDragMove)
        document.removeEventListener('mouseup', onDragEnd)
      }
    }, 1500)
  }

  ball.addEventListener('mousedown', startDrag)
  ball.addEventListener('dragstart', e => e.preventDefault())
  document.addEventListener('dragstart', e => { if (e.target.tagName === 'IMG') e.preventDefault() })
  ball.addEventListener('contextmenu', e => { e.preventDefault(); expand() })
  ball.addEventListener('dblclick', e => {
    e.preventDefault()
    if (expanded) return
    addXp(3); updateMood(5)
    setPetState(STATE.HAPPY, 4000)
    spawnParticle('sparkle', 5)
    showBubble('啊！别戳我~😆')
  })

  // ★ 鼠标悬浮注视：左侧 → look-left，右侧 → look-right
  ball.addEventListener('mouseenter', e => {
    hoverLookActive = true
    updateHoverLook(e)
  })
  ball.addEventListener('mousemove', e => {
    if (!hoverLookActive) hoverLookActive = true
    updateHoverLook(e)
  })
  ball.addEventListener('mouseleave', () => {
    hoverLookActive = false
    hoverLookSide = 0
    if (petPackActive && petState === STATE.IDLE && !expanded) {
      playActionByName('idle')
    }
  })

  dragHandle.addEventListener('mousedown', startDrag)
  collapseBtn.addEventListener('click', e => { e.stopPropagation(); collapse() })

  actions.forEach(el => {
    el.addEventListener('click', () => {
      const action = el.getAttribute('data-action')
      if (action === 'screenshot') {
        const shotApi = window.electronAPI && window.electronAPI.screenshot
        if (shotApi && shotApi.start) shotApi.start()
        collapse(); return
      }
      const interact = el.getAttribute('data-interact')
      if (interact === 'feed') { feedAction(); return }
      if (interact === 'pinch') { pinchAction(); return }
      if (interact === 'play') { interactPlay(); return }
      if (interact === 'hug') { hugAction(); return }
      if (interact === 'bath') { bathAction(); return }
      const route = el.getAttribute('data-route')
      if (route) { api.navigate(route); collapse() }
    })
  })
  hideBtn.addEventListener('click', () => { api.hide() })

  // ============ IPC 事件监听 ============
  if (window.electronAPI && window.electronAPI.onFloatingShowBubble) {
    window.electronAPI.onFloatingShowBubble(function (text) {
      if (ball.classList.contains('hidden')) ball.classList.remove('hidden')
      setPetState(STATE.EXCITED, 4000)
      showBubble(text || '主人！起来活动一下，喝杯水吧？')
    })
  }

  // 球大小变更通知（从设置页触发，主进程广播到浮动窗口）
  if (window.electronAPI && window.electronAPI.onBallSizeChanged) {
    window.electronAPI.onBallSizeChanged(function (size) {
      console.log('[浮动窗] 球大小变更:', size)
      if (size && size >= 36) {
        applyBallSize(size)
      }
    })
  }

  if (window.electronAPI && window.electronAPI.onPetDataChanged) {
    window.electronAPI.onPetDataChanged(function (data) {
      console.log('[浮动窗] 数据变更:', Object.keys(data || {}))
      if (data) {
        // 注意：不要在这里重绘 GIF，桌宠包模式下会把动作图覆盖成旧皮肤
        if (typeof data.wanderEnabled === 'boolean') wanderEnabledCfg = data.wanderEnabled
        if (typeof data.autoChatEnabled === 'boolean') autoChatEnabledCfg = data.autoChatEnabled
        if (typeof data.behaviorFreq === 'number') behaviorFreqCfg = data.behaviorFreq
        // 性格配置
        if (data.petName !== undefined) petPersonalityCfg.petName = data.petName
        if (data.petSpecies !== undefined) petPersonalityCfg.petSpecies = data.petSpecies
        if (data.petPersonality !== undefined) petPersonalityCfg.petPersonality = data.petPersonality
        if (data.petSpeechTag !== undefined) petPersonalityCfg.petSpeechTag = data.petSpeechTag
        if (data.petOwnerTitle !== undefined) petPersonalityCfg.petOwnerTitle = data.petOwnerTitle
        if (data.customPersonality !== undefined) petPersonalityCfg.customPersonality = data.customPersonality
        scheduleIdleBehavior()
      }
    })
  }

  // ============ 设置页互动指令（让浮动窗播放对应动作/气泡/粒子） ============
  if (window.electronAPI && window.electronAPI.onFloatingInteractDo) {
    window.electronAPI.onFloatingInteractDo(function (type) {
      console.log('[浮动窗] 收到互动指令:', type)
      switch (type) {
        case 'feed': feedAction(); break
        case 'pinch': pinchAction(); break
        case 'play': interactPlay(); break
        case 'hug': hugAction(); break
        case 'bath': bathAction(); break
        default: break
      }
    })
  }

  // ============ 桌宠包变更通知 ============
  if (window.electronAPI && window.electronAPI.onPetPackChanged) {
    window.electronAPI.onPetPackChanged(function (pack) {
      console.log('[浮动窗] 桌宠包变更:', pack?.name)
      if (pack && pack.spritesheetPath) {
        loadPetPack(pack)
      } else {
        petPackActive = false
        hideCanvas()
      }
      scheduleIdleBehavior()
    })
  }

  // ============ AI 对话 ============
  async function sendAiChat(isAuto) {
    if (isThinking || !apiConfigured) return
    isThinking = true
    setPetState(STATE.THINKING, 4000)
    let message = isAuto ? getRandomGreeting() : getRandomGreeting()
    showBubble('思考中... 💭')
    const context = { mood: petMood, level: petLevel, timeSinceLastInteraction: Math.floor((Date.now() - lastInteraction) / 60000) }
    try {
      const result = await api.chat.send(message, context, chatHistory.slice(-6))
      if (result && result.success && result.reply) {
        chatHistory.push({ role: 'user', content: message })
        chatHistory.push({ role: 'assistant', content: result.reply })
        if (chatHistory.length > 20) chatHistory = chatHistory.slice(-20)
        showBubble(result.reply); updateMood(2); addXp(2)
      } else { showBubble((result && result.error || '唔…脑袋卡住了') + ' 😿') }
    } catch (e) { showBubble('网络好像不太行…等会再试试？😿') }
    finally { isThinking = false; if (petState === STATE.THINKING) setPetState(STATE.IDLE) }
  }

  // ============ 数据持久化 ============
  async function loadPetData() {
    try {
      const data = await api.petData.get()
      if (data) {
        if (typeof data.mood === 'number') petMood = data.mood
        if (typeof data.xp === 'number') petXp = data.xp
        petLevel = Math.floor(Math.sqrt(petXp / 100)) + 1
        if (typeof data.lastInteraction === 'number') lastInteraction = data.lastInteraction
        if (typeof data.wanderEnabled === 'boolean') wanderEnabledCfg = data.wanderEnabled
        if (typeof data.autoChatEnabled === 'boolean') autoChatEnabledCfg = data.autoChatEnabled
        if (typeof data.behaviorFreq === 'number') behaviorFreqCfg = data.behaviorFreq
        // 加载性格配置
        if (data.petName !== undefined) petPersonalityCfg.petName = data.petName
        if (data.petSpecies !== undefined) petPersonalityCfg.petSpecies = data.petSpecies
        if (data.petPersonality !== undefined) petPersonalityCfg.petPersonality = data.petPersonality
        if (data.petSpeechTag !== undefined) petPersonalityCfg.petSpeechTag = data.petSpeechTag
        if (data.petOwnerTitle !== undefined) petPersonalityCfg.petOwnerTitle = data.petOwnerTitle
        if (data.customPersonality !== undefined) petPersonalityCfg.customPersonality = data.customPersonality
      }
    } catch (e) { /* ignore */ }
  }

  async function savePetData() {
    try {
      await api.petData.save({
        mood: petMood, xp: petXp,
        wanderEnabled: wanderEnabledCfg, autoChatEnabled: autoChatEnabledCfg,
        behaviorFreq: behaviorFreqCfg, lastInteraction,
      })
    } catch (e) { /* ignore */ }
  }

  async function loadApiConfig() {
    try {
      const cfg = await api.apiConfig.get()
      if (cfg) { apiConfig = cfg; apiConfigured = cfg.hasKey }
    } catch (e) { /* ignore */ }
  }

  // ============ 初始化 ============
  async function init() {
    await loadBallSize()
    await loadApiConfig()
    await loadPetData()
    await loadCurrentGif()

    updateMoodUI()
    updateXpUI()
    updateLevelBadge()
    updatePanelStatus()
    breathPhase = 0  // ★ 启动呼吸（JS 在 Canvas 内绘制）
    applyMoodDecay()

    const initialDelay = 10000 + Math.random() * 10000
    setTimeout(() => { scheduleIdleBehavior() }, initialDelay)
    setInterval(savePetData, 300000)
  }

  init()
})()
