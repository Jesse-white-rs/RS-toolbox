<template>
  <page>
    <template v-slot:content>
      <!-- 外观 -->
      <div v-if="activeTab === 'appearance'" class="tab-pane">
        <div v-if="tabLoading" class="loading-container"><Loading /></div>
        <template v-else>
          <div class="card-entrance" :key="'appearance-' + tabKey">
            <!-- ====== Codex 桌宠包选择 ====== -->
            <div class="card pet-pack-card">
              <div class="card-header">
                <h3>🎨 桌宠皮肤</h3>
                <span class="card-desc"
                  >选择一个 .codex-pet 桌宠包作为默认造型，或上传新包（ZIP
                  格式）</span
                >
                <span class="pack-count-badge">共 {{ petPackTotal }} 个</span>
              </div>

              <div class="pack-list">
                <div
                  v-for="pack in petPacks"
                  :key="pack.id"
                  class="pack-item"
                  :class="{ active: currentPackId === pack.id }"
                  @click="selectPetPack(pack.id)"
                >
                  <div class="pack-thumbs">
                    <div class="pack-preview-box">
                      <canvas
                        v-if="packSprites[pack.id]"
                        :data-pack-id="pack.id"
                        class="pack-preview-canvas"
                        width="64"
                        height="69"
                      ></canvas>
                      <span v-else class="pack-preview-placeholder">🐱</span>
                    </div>
                  </div>
                  <div class="pack-meta">
                    <span class="pack-name">{{
                      pack.displayName || pack.name
                    }}</span>
                    <span
                      class="pack-tag"
                      :class="pack.source === 'user' ? 'user' : 'builtin'"
                    >
                      {{ pack.source === "user" ? "用户" : "内置" }}
                    </span>
                  </div>
                  <div class="pack-desc" v-if="pack.description">
                    {{ pack.description }}
                  </div>
                  <button
                    v-if="pack.source === 'user'"
                    class="pack-del"
                    @click.stop="deletePetPack(pack.id)"
                    title="删除"
                  >
                    ×
                  </button>
                  <button
                    class="pack-preview-btn"
                    @click.stop="openPackPreview(pack.id)"
                    title="预览动作"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      width="14"
                      height="14"
                    >
                      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </button>
                </div>
                <div v-if="petPacks.length === 0" class="pack-empty">
                  <span>暂无桌宠包，请上传 ZIP 包</span>
                </div>
              </div>

              <!-- 分页控制 -->
              <div class="pack-pager" v-if="petPackTotal > 0">
                <button
                  class="pager-btn"
                  :disabled="petPackPage <= 1 || petPackLoading"
                  @click="goPetPackPage(petPackPage - 1)"
                >
                  上一页
                </button>
                <span class="pager-info"
                  >第 {{ petPackPage }} / {{ petPackTotalPages }} 页</span
                >
                <button
                  class="pager-btn"
                  :disabled="petPackPage >= petPackTotalPages || petPackLoading"
                  @click="goPetPackPage(petPackPage + 1)"
                >
                  下一页
                </button>
                <span class="pager-jump">
                  跳至
                  <input
                    class="pager-input"
                    type="number"
                    min="1"
                    :max="petPackTotalPages"
                    v-model.number="petPackJump"
                    @keyup.enter="applyPetPackJump"
                  />
                  页
                  <button class="pager-go" @click="applyPetPackJump">Go</button>
                </span>
              </div>

              <button class="upload-btn" @click="uploadPetPack">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  width="16"
                  height="16"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                上传桌宠包（选择 .zip）
              </button>
              <div class="pack-download-tip">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  width="14"
                  height="14"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4" />
                  <path d="M12 8h.01" />
                </svg>
                <span>推荐下载桌宠包：</span>
                <a
                  href="https://codex-pets.net/#/"
                  target="_blank"
                  @click.prevent="openExternal('https://codex-pets.net/#/')"
                  >codex-pets.net</a
                >
                <span class="pack-download-sep">·</span>
                <a
                  href="https://petdex.dev/"
                  target="_blank"
                  @click.prevent="openExternal('https://petdex.dev/')"
                  >petdex.dev</a
                >
              </div>
            </div>

            <!-- 桌宠大小 -->
            <div class="card">
              <div class="card-header">
                <h3>📐 桌宠大小</h3>
                <span class="card-desc">调整桌宠在桌面上的显示尺寸</span>
              </div>
              <div class="size-slider-wrap">
                <div class="size-preview" :style="{ width: previewSize + 'px', height: previewSize + 'px' }">
                  <span class="size-preview-emoji">🐾</span>
                </div>
                <div class="size-control">
                  <div class="size-row">
                    <span class="size-value">{{ ballSize }} px</span>
                    <span class="size-hint">拖动滑块无极调节</span>
                  </div>
                  <input
                    class="size-slider"
                    type="range"
                    min="36"
                    max="260"
                    step="2"
                    v-model.number="ballSize"
                    :style="{ '--p': (ballSize - minSize) / (maxSize - minSize) }"
                    @input="onSizeInput"
                  />
                  <div class="size-presets">
                    <button
                      v-for="s in sizeOptions"
                      :key="s.value"
                      class="size-chip"
                      :class="{ active: ballSize === s.value }"
                      @click="setBallSize(s.value)"
                    >
                      {{ s.label }}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- 行为 -->
      <div v-else-if="activeTab === 'behavior'" class="tab-pane">
        <div v-if="tabLoading" class="loading-container"><Loading /></div>
        <template v-else>
          <div class="card-entrance" :key="'behavior-' + tabKey">
            <!-- 行为设置 -->
            <div class="card">
              <div class="card-header">
                <h3>🎮 行为设置</h3>
                <span class="card-desc">控制桌宠的自动行为</span>
              </div>
              <div class="behavior-rows">
                <div class="reminder-row">
                  <span class="toggle-label">闲时漫步</span>
                  <label class="toggle-switch">
                    <input
                      type="checkbox"
                      v-model="wanderEnabled"
                      @change="saveBehavior"
                    />
                    <span class="toggle-slider"></span>
                  </label>
                </div>
                <div class="reminder-row">
                  <span class="toggle-label">自动闲聊</span>
                  <label class="toggle-switch">
                    <input
                      type="checkbox"
                      v-model="autoChatEnabled"
                      @change="saveBehavior"
                    />
                    <span class="toggle-slider"></span>
                  </label>
                </div>
                <div class="reminder-row">
                  <span class="toggle-label">活跃频率</span>
                  <div class="freq-slider">
                    <input
                      type="range"
                      min="1"
                      max="5"
                      step="1"
                      v-model.number="behaviorFreq"
                      @change="saveBehavior"
                    />
                    <span class="freq-label">{{ freqLabel }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 定时提醒 -->
            <div class="card">
              <div class="card-header">
                <h3>⏰ 久坐提醒</h3>
                <span class="card-desc">定时弹出提示，提醒你起来活动</span>
              </div>
              <div class="reminder-row">
                <span class="toggle-label">开启提醒</span>
                <label class="toggle-switch">
                  <input
                    type="checkbox"
                    v-model="reminderEnabled"
                    @change="saveReminder"
                  />
                  <span class="toggle-slider"></span>
                </label>
              </div>
              <div class="reminder-label">提醒间隔</div>
              <div class="interval-options">
                <button
                  v-for="m in intervalOptions"
                  :key="m.value"
                  class="interval-btn"
                  :class="{
                    active: reminderInterval === m.value && !customInterval,
                  }"
                  @click="setReminderInterval(m.value)"
                >
                  {{ m.label }}
                </button>
              </div>
              <div class="custom-row">
                <span>自定义</span>
                <input
                  type="number"
                  v-model.number="customMinutes"
                  min="1"
                  max="480"
                  placeholder="分钟"
                  @change="setCustomInterval"
                />
                <span>分钟</span>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- 性格 -->
      <div v-else-if="activeTab === 'personality'" class="tab-pane">
        <div v-if="tabLoading" class="loading-container"><Loading /></div>
        <template v-else>
          <div class="card-entrance" :key="'personality-' + tabKey">
            <div class="card">
              <div class="card-header">
                <h3>💬 宠物性格</h3>
                <span class="card-desc"
                  >自定义你的桌面宠物的名字、物种、性格和说话风格</span
                >
              </div>

              <!-- 宠物名字 -->
              <div class="personality-row">
                <span class="toggle-label">宠物名字</span>
                <input
                  type="text"
                  class="personality-input name-input"
                  v-model="petName"
                  placeholder="给你的宠物起个名字"
                  maxlength="10"
                />
              </div>

              <!-- 物种选择 -->
              <div class="personality-row">
                <span class="toggle-label">物种</span>
                <div class="tag-group">
                  <button
                    v-for="s in speciesOptions"
                    :key="s.value"
                    class="tag-btn"
                    :class="{ active: petSpecies === s.value }"
                    @click="petSpecies = s.value"
                  >
                    {{ s.emoji }} {{ s.label }}
                  </button>
                </div>
              </div>
              <div
                v-if="petSpecies === '__custom__'"
                class="personality-row"
                style="margin-top: 0; padding-top: 0"
              >
                <span class="toggle-label">自定义物种</span>
                <input
                  type="text"
                  class="personality-input"
                  v-model="customSpecies"
                  placeholder="如：龙猫、皮卡丘"
                  maxlength="8"
                />
              </div>

              <!-- 性格类型 -->
              <div class="personality-row">
                <span class="toggle-label">性格类型</span>
                <div class="tag-group wrap">
                  <button
                    v-for="p in personalityOptions"
                    :key="p.value"
                    class="tag-btn"
                    :class="{ active: petPersonality === p.value }"
                    :title="p.desc"
                    @click="petPersonality = p.value"
                  >
                    {{ p.label }}
                  </button>
                </div>
              </div>
              <div
                v-if="petPersonality === '__custom__'"
                class="personality-row"
                style="margin-top: 0; padding-top: 0"
              >
                <span class="toggle-label">自定义性格</span>
                <input
                  type="text"
                  class="personality-input"
                  v-model="customPersonalityTag"
                  placeholder="如：社恐但内心戏多"
                  maxlength="12"
                />
              </div>

              <!-- 口癖 -->
              <div class="personality-row">
                <span class="toggle-label">口癖</span>
                <div class="tag-group">
                  <button
                    v-for="t in speechTagOptions"
                    :key="t.value"
                    class="tag-btn"
                    :class="{ active: petSpeechTag === t.value }"
                    @click="petSpeechTag = t.value"
                  >
                    {{ t.label }}
                  </button>
                </div>
              </div>
              <div
                v-if="petSpeechTag === '__custom__'"
                class="personality-row"
                style="margin-top: 0; padding-top: 0"
              >
                <span class="toggle-label">自定义口癖</span>
                <input
                  type="text"
                  class="personality-input"
                  v-model="customSpeechTag"
                  placeholder="如：嘎哦~、哼唧~"
                  maxlength="10"
                />
              </div>

              <!-- 主人称呼 -->
              <div class="personality-row">
                <span class="toggle-label">主人称呼</span>
                <input
                  type="text"
                  class="personality-input"
                  v-model="petOwnerTitle"
                  placeholder="如：主人、哥哥、姐姐"
                  maxlength="10"
                />
              </div>

              <!-- 自定义性格描述（高级） -->
              <div class="personality-row" style="align-items: flex-start">
                <span class="toggle-label" style="margin-top: 6px"
                  >进阶描述</span
                >
                <div
                  style="
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 6px;
                  "
                >
                  <textarea
                    class="personality-textarea"
                    v-model="customPersonality"
                    placeholder="更细致地描述你家宠物的性格特点（可选）&#10;例：虽然胆小但为了保护主人会鼓起勇气..."
                    rows="3"
                    maxlength="200"
                  ></textarea>
                  <span class="char-count"
                    >{{ customPersonality.length }}/200</span
                  >
                </div>
              </div>

              <!-- 系统提示词预览 -->
              <div class="prompt-preview-box">
                <div class="prompt-preview-header">
                  <span class="prompt-preview-title">📝 系统提示词预览</span>
                  <span class="prompt-preview-hint"
                    >AI 对话时注入的性格描述</span
                  >
                </div>
                <div class="prompt-preview-content">{{ promptPreview }}</div>
              </div>

              <div class="api-actions" style="margin-top: 12px">
                <button class="save-btn" @click="savePersonality">
                  保存性格设置
                </button>
              </div>
              <div
                v-if="personalityStatus"
                class="api-status"
                :class="personalityStatusClass"
              >
                {{ personalityStatus }}
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- AI -->
      <div v-else-if="activeTab === 'ai'" class="tab-pane">
        <div v-if="tabLoading" class="loading-container"><Loading /></div>
        <template v-else>
          <div class="card-entrance" :key="'ai-' + tabKey">
            <div class="card">
              <div class="card-header">
                <h3>🤖 AI 对话设置</h3>
                <span class="card-desc">配置 DeepSeek API，让桌宠变聪明</span>
              </div>
              <div class="api-fields">
                <div class="field">
                  <label>API Key</label>
                  <input
                    type="password"
                    v-model="apiKeyInput"
                    :placeholder="apiKeyPlaceholder"
                    autocomplete="off"
                  />
                </div>
                <div class="field">
                  <label>Base URL</label>
                  <input
                    type="text"
                    v-model="apiBaseUrl"
                    placeholder="https://api.deepseek.com"
                  />
                </div>
                <div class="field">
                  <label>模型</label>
                  <div
                    class="model-select"
                    :class="{ open: modelOpen }"
                    ref="modelSelectRef"
                  >
                    <button
                      type="button"
                      class="model-trigger"
                      @click="modelOpen = !modelOpen"
                    >
                      <span class="model-trigger-main">
                        <span
                          class="model-badge"
                          :style="{ background: currentModel.color }"
                          >{{ currentModel.tag }}</span
                        >
                        <span class="model-trigger-text">
                          <span class="model-trigger-name">{{
                            currentModel.label
                          }}</span>
                          <span class="model-trigger-desc">{{
                            currentModel.desc
                          }}</span>
                        </span>
                      </span>
                      <svg
                        class="model-arrow"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        width="16"
                        height="16"
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>
                    <transition name="model-pop">
                      <div v-if="modelOpen" class="model-options">
                        <div
                          v-for="m in modelOptions"
                          :key="m.value"
                          class="model-option"
                          :class="{ active: m.value === apiModel }"
                          @click="pickModel(m.value)"
                        >
                          <span
                            class="model-badge"
                            :style="{ background: m.color }"
                            >{{ m.tag }}</span
                          >
                          <span class="model-option-text">
                            <span class="model-option-name">{{ m.label }}</span>
                            <span class="model-option-desc">{{ m.desc }}</span>
                          </span>
                          <svg
                            v-if="m.value === apiModel"
                            class="model-check"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.6"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            width="15"
                            height="15"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </div>
                      </div>
                    </transition>
                  </div>
                </div>
              </div>
              <div class="api-actions">
                <button class="save-btn" @click="saveApiConfig">
                  保存设置
                </button>
                <button
                  class="test-btn"
                  :disabled="testing"
                  @click="testApiConnection"
                >
                  {{ testing ? "测试中..." : "测试连接" }}
                </button>
              </div>
              <div v-if="apiStatus" class="api-status" :class="apiStatusClass">
                {{ apiStatus }}
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- 陪伴 -->
      <div v-else-if="activeTab === 'companion'" class="tab-pane">
        <div v-if="tabLoading" class="loading-container"><Loading /></div>
        <template v-else>
          <div class="card-entrance" :key="'companion-' + tabKey">
            <!-- 宠物状态卡片（从外观拆分） -->
            <div class="card status-card">
              <div class="card-header">
                <h3>📊 宠物状态</h3>
                <span class="card-desc"
                  >{{ effectiveSpecies }}「{{ petName }}」当前的成长与心情</span
                >
              </div>
              <div class="status-row">
                <div class="status-item">
                  <span class="status-label">等级</span>
                  <span class="status-value level-value"
                    >Lv.{{ petLevel }}</span
                  >
                </div>
                <div class="status-divider"></div>
                <div class="status-item">
                  <span class="status-label">经验</span>
                  <span class="status-value">{{ petXp }} XP</span>
                </div>
                <div class="status-divider"></div>
                <div class="status-item">
                  <span class="status-label">心情</span>
                  <div class="mood-display">
                    <div class="mood-bar-mini">
                      <div
                        class="mood-fill-mini"
                        :style="{ width: petMood + '%', background: moodColor }"
                      ></div>
                    </div>
                    <span class="mood-text">{{ moodEmoji }} {{ petMood }}</span>
                  </div>
                </div>
              </div>
              <div class="xp-progress-wrap">
                <div class="xp-progress-bar">
                  <div
                    class="xp-progress-fill"
                    :style="{ width: xpProgressPct + '%' }"
                  ></div>
                </div>
                <span class="xp-progress-text"
                  >{{ xpInLevel }} / {{ xpNeededForLevel }} XP（距下一级）</span
                >
              </div>
            </div>

            <!-- 互动按钮 -->
            <div class="card">
              <div class="card-header">
                <h3>🤲 和 Ta 互动</h3>
                <span class="card-desc"
                  >点击下面的按钮，逗逗你的桌面宠物（有冷却时间）</span
                >
              </div>
              <div class="interact-grid">
                <button
                  v-for="act in interactActions"
                  :key="act.key"
                  class="interact-btn"
                  :class="{ cooling: interactCooldowns[act.key] > 0 }"
                  :disabled="interactCooldowns[act.key] > 0"
                  @click="doInteract(act.key)"
                >
                  <span class="interact-emoji">{{ act.emoji }}</span>
                  <span class="interact-label">{{ act.label }}</span>
                  <span
                    v-if="interactCooldowns[act.key] > 0"
                    class="interact-cd"
                    >{{ interactCooldowns[act.key] }}s</span
                  >
                </button>
              </div>
              <div
                class="interact-feedback"
                :class="interactFeedbackClass"
                v-if="interactFeedback"
              >
                {{ interactFeedback }}
              </div>
            </div>

            <!-- 陪伴交流 -->
            <div class="card">
              <div class="card-header">
                <h3>💬 陪伴交流</h3>
                <span class="card-desc"
                  >点击「和 Ta 聊聊天」，让宠物主动说说话</span
                >
              </div>
              <div class="chat-box" ref="chatBoxRef">
                <div
                  v-for="(msg, i) in chatMessages"
                  :key="i"
                  class="chat-msg"
                  :class="msg.role === 'user' ? 'me' : 'pet'"
                >
                  <span class="chat-bubble">{{ msg.text }}</span>
                </div>
                <div v-if="chatThinking" class="chat-msg pet">
                  <span class="chat-bubble chat-thinking">思考中… 💭</span>
                </div>
              </div>
              <div class="chat-quick">
                <span class="chat-quick-label">快捷短语</span>
                <div class="chat-quick-chips">
                  <button
                    v-for="q in quickPhrases"
                    :key="q"
                    class="chat-chip"
                    :disabled="chatThinking"
                    @click="talkToPet(q)"
                  >
                    {{ q }}
                  </button>
                </div>
              </div>
              <div class="chat-actions">
                <button
                  class="chat-btn"
                  :disabled="chatThinking"
                  @click="talkToPet()"
                >
                  <span class="chat-btn-icon">🗨️</span>
                  <span>{{
                    chatThinking ? "Ta 正在想…" : "和 Ta 聊聊天"
                  }}</span>
                </button>
              </div>
              <div class="chat-hint" v-if="!apiConfiguredHint">
                💡 还没有配置 AI Key（见「AI」页），聊天会走趣味随机台词模式
              </div>
            </div>

            <!-- 玩法介绍 -->
            <div class="card">
              <div class="card-header">
                <h3>📖 玩法介绍</h3>
                <span class="card-desc">怎么把你的桌宠养得更好</span>
              </div>
              <div class="guide-list">
                <div class="guide-item">
                  <div class="guide-icon">⭐</div>
                  <div class="guide-body">
                    <div class="guide-title">宠物等级如何提升？</div>
                    <div class="guide-text">
                      宠物通过积累
                      <b>经验值（XP）</b> 升级。每做以下事情都会获得经验： 点击
                      / 摸宠物 <b>+1</b>、长按抚摸 <b>+5</b>、玩耍
                      <b>+8</b>、洗澡 <b>+7</b>、 抱抱 <b>+5</b>、捏脸
                      <b>+3</b>、投喂 <b>+10</b>、聊天 <b>+2</b>。
                      等级公式：<code>Lv = floor(√(XP / 100)) + 1</code>，XP
                      越高升级越慢，多陪 Ta 玩吧！
                    </div>
                  </div>
                </div>
                <div class="guide-item">
                  <div class="guide-icon">🍖</div>
                  <div class="guide-body">
                    <div class="guide-title">投喂</div>
                    <div class="guide-text">
                      给宠物好吃的，立刻增加经验与心情，并冒出食物小粒子。冷却
                      30 秒。
                    </div>
                  </div>
                </div>
                <div class="guide-item">
                  <div class="guide-icon">😆</div>
                  <div class="guide-body">
                    <div class="guide-title">捏脸</div>
                    <div class="guide-text">
                      轻轻捏一下小脸蛋，宠物会害羞抖动，心情小涨。冷却 15 秒。
                    </div>
                  </div>
                </div>
                <div class="guide-item">
                  <div class="guide-icon">🎾</div>
                  <div class="guide-body">
                    <div class="guide-title">玩耍</div>
                    <div class="guide-text">
                      丢球陪 Ta 玩耍，宠物开心蹦跳，获得较多经验。冷却 25 秒。
                    </div>
                  </div>
                </div>
                <div class="guide-item">
                  <div class="guide-icon">💕</div>
                  <div class="guide-body">
                    <div class="guide-title">抱抱 / 洗澡</div>
                    <div class="guide-text">
                      抱抱提升心情与亲密度；洗澡让宠物香喷喷、精神百倍。冷却分别为
                      20 / 35 秒。
                    </div>
                  </div>
                </div>
                <div class="guide-item">
                  <div class="guide-icon">💬</div>
                  <div class="guide-body">
                    <div class="guide-title">陪伴交流</div>
                    <div class="guide-text">
                      配置好 AI Key 后，和 Ta 聊天会触发真实 AI
                      对话；未配置时走趣味随机台词。互动越多，宠物越活泼。
                    </div>
                  </div>
                </div>
                <div class="guide-item">
                  <div class="guide-icon">🌤️</div>
                  <div class="guide-body">
                    <div class="guide-title">心情系统</div>
                    <div class="guide-text">
                      长时间不理
                      Ta，心情会慢慢下降。多互动、常陪聊，把心情维持在高位，宠物会更爱粘着你。
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>

      <div style="height: 100px"></div>

      <!-- 皮肤动作预览弹窗 -->
      <Modal
        v-model:visible="previewModalVisible"
        :title="previewModalPackName"
        :show-footer="false"
        @cancel="closePreviewModal"
      >
        <div class="preview-modal-body">
          <div class="preview-modal-stage">
            <canvas
              v-show="!previewModalLoading"
              ref="modalCanvasRef"
              width="200"
              height="217"
              class="preview-modal-canvas"
            ></canvas>
            <div v-if="previewModalLoading" class="preview-modal-loading">
              <Loading></Loading>
              <p>加载中…</p>
            </div>
          </div>
          <div class="preview-modal-actions">
            <button
              v-for="a in previewModalActions"
              :key="a.row"
              class="preview-act-btn"
              :class="{ active: previewModalActionRow === a.row }"
              @click="switchModalAction(a.row)"
              :title="a.label"
            >
              {{ a.icon }} {{ a.label }}
            </button>
          </div>
        </div>
      </Modal>

      <!-- 底部固定切换栏（始终可见） -->
        <div class="toggle-container">
          <ToggleBar
            v-model="activeTab"
            :items="tabItems"
            @change="onTabChange"
          />
        </div>
    </template>
  </page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from "vue";
import page from "../../components/newPage/index.vue";
import Loading from "../../components/loading/index.vue";
import ToggleBar from "../../components/toggleBar.vue";
import Modal from "../../components/Modal/index.vue";

const electronAPI = (window as any).electronAPI;

// ============ 底部切换栏 ============
const TAB_KEY = "petActiveTab";
const tabItems = [
  { label: "外观", value: "appearance", icon: "palette" },
  { label: "行为", value: "behavior", icon: "catalog" },
  { label: "性格", value: "personality", icon: "smile" },
  { label: "陪伴", value: "companion", icon: "paw" },
  { label: "AI", value: "ai", icon: "code" },
];
const activeTab = ref<string>(
  (localStorage.getItem(TAB_KEY) as string) || "appearance",
);
const tabLoading = ref(false);
const tabKey = ref(0);
async function onTabChange() {
  tabLoading.value = true;
  await nextTick();
  await new Promise((r) => setTimeout(r, 280));
  tabKey.value++;
  tabLoading.value = false;
  // 切换回外观时，重新绘制所有包预览 canvas
  if (activeTab.value === "appearance") {
    await nextTick();
    redrawAllPackPreviews();
  }
}
watch(activeTab, (val) => {
  try {
    localStorage.setItem(TAB_KEY, val);
  } catch {
    /* 忽略 */
  }
});

// ============ 宠物状态数据 ============
const petMood = ref(70);
const petXp = ref(0);
const petLevel = ref(1);
const wanderEnabled = ref(true);
const autoChatEnabled = ref(true);

// ============ 经验进度（陪伴页显示） ============
const xpForCurrentLevel = computed(
  () => 100 * Math.pow(Math.max(0, petLevel.value - 1), 2),
);
const xpForNextLevel = computed(() => 100 * Math.pow(petLevel.value, 2));
const xpInLevel = computed(() => petXp.value - xpForCurrentLevel.value);
const xpNeededForLevel = computed(
  () => xpForNextLevel.value - xpForCurrentLevel.value,
);
const xpProgressPct = computed(() => {
  const need = xpNeededForLevel.value;
  if (need <= 0) return 100;
  return Math.min(100, Math.max(0, (xpInLevel.value / need) * 100));
});

// ============ 陪伴：互动按钮 ============
// 互动配置：key / 标签 / emoji / 冷却秒数 / 经验 / 心情
const INTERACT_CFG = [
  { key: "feed", label: "投喂", emoji: "🍖", cd: 30, xp: 10, mood: 8 },
  { key: "pinch", label: "捏脸", emoji: "😆", cd: 15, xp: 3, mood: 2 },
  { key: "play", label: "玩耍", emoji: "🎾", cd: 25, xp: 8, mood: 6 },
  { key: "hug", label: "抱抱", emoji: "💕", cd: 20, xp: 5, mood: 7 },
  { key: "bath", label: "洗澡", emoji: "🛁", cd: 35, xp: 7, mood: 5 },
];
const interactActions = INTERACT_CFG;
const interactCooldowns = ref<Record<string, number>>(
  Object.fromEntries(INTERACT_CFG.map((a) => [a.key, 0])),
);
const interactTimers: Record<string, any> = {};
const interactFeedback = ref("");
const interactFeedbackClass = ref("");

// 互动台词（参考 floating.js）
const INTERACT_LINES: Record<string, string[]> = {
  feed: [
    "好吃好吃！谢谢{{owner}}🍖",
    "呜哇~太好吃了！{{tag}}",
    "还有吗还有吗？😋",
    "嘿嘿，{{owner}}最好了💕",
    "吧唧吧唧~幸福感满满✨",
  ],
  pinch: [
    "啊！别捏我脸啦~😆",
    "脸要被捏大了！{{tag}}",
    "唔…轻一点嘛>",
    "<",
    "哼哼！捏一下要收费的！😼",
    "嘿嘿，才不怕你捏呢😝",
  ],
  play: [
    "哈哈，接住啦！🎾",
    "再来一次再来一次！{{tag}}",
    "看我的厉害~✨",
    "呀呼~好好玩！😆",
    "{{owner}}扔得好准！",
  ],
  hug: [
    "呜~好温暖！💕",
    "嘿嘿，{{owner}}的怀抱最舒服了~",
    "抱紧！不许走！{{tag}}",
    "好幸福呀~😻",
    "再抱一会嘛…😊",
  ],
  bath: [
    "噗噜噜~好舒服！🫧",
    "洗干净啦，香喷喷✨",
    "哎呀，耳朵进水了…{{tag}}",
    "哗啦啦~{{owner}}轻一点啦~",
    "洗完澡精神百倍！💪",
  ],
};
function pickLine(key: string): string {
  const lines = INTERACT_LINES[key] || ["好耶~😻"];
  const tpl = lines[Math.floor(Math.random() * lines.length)];
  return tpl
    .replace(/\{\{owner\}\}/g, petOwnerTitle.value || "主人")
    .replace(/\{\{tag\}\}/g, effectiveSpeechTag.value || "喵~");
}

// 真正把经验/心情写入持久化，并广播给浮动窗同步
async function persistPetState() {
  try {
    await electronAPI?.floating?.petData?.save({
      mood: petMood.value,
      xp: petXp.value,
      lastInteraction: Date.now(),
    });
  } catch (e) {
    console.error("保存互动状态失败:", e);
  }
}

function startInteractCooldown(key: string) {
  const cfg = INTERACT_CFG.find((a) => a.key === key);
  if (!cfg) return;
  interactCooldowns.value[key] = cfg.cd;
  if (interactTimers[key]) clearInterval(interactTimers[key]);
  interactTimers[key] = setInterval(() => {
    interactCooldowns.value[key]--;
    if (interactCooldowns.value[key] <= 0) {
      clearInterval(interactTimers[key]);
      interactTimers[key] = null;
      interactCooldowns.value[key] = 0;
    }
  }, 1000);
}

async function doInteract(key: string) {
  const cfg = INTERACT_CFG.find((a) => a.key === key);
  if (!cfg || interactCooldowns.value[key] > 0) return;
  startInteractCooldown(key);
  // 反馈台词（本地即时反馈，真正数值变化由浮动窗执行后通过 onPetDataChanged 同步回本页）
  interactFeedback.value = pickLine(key);
  interactFeedbackClass.value = "ok";
  setTimeout(() => {
    if (interactFeedback.value) {
      interactFeedback.value = "";
      interactFeedbackClass.value = "";
    }
  }, 3000);
  // 发送互动指令，让浮动窗播放对应动作/气泡/粒子（经验与心情由浮动窗累加并持久化）
  try {
    await electronAPI?.floating?.interact(key);
  } catch (e) {
    console.error("触发浮动窗互动失败:", e);
    // 浮动窗未打开时，退回到本地更新数值并持久化，保证设置页仍可用
    petXp.value += cfg.xp;
    petLevel.value = Math.floor(Math.sqrt(petXp.value / 100)) + 1;
    petMood.value = Math.min(100, petMood.value + cfg.mood);
    await persistPetState();
  }
}

// ============ 陪伴：交流对话 ============
const chatMessages = ref<{ role: "user" | "pet"; text: string }[]>([]);
const chatThinking = ref(false);
const chatBoxRef = ref<HTMLElement | null>(null);
const apiConfiguredHint = ref(false);

const GREETINGS = [
  "嗨~",
  "喵~",
  "在吗？",
  "你好呀！",
  "主人~",
  "喵呜~",
  "嘿嘿",
  "今天怎么样？",
  "有没有想我？",
];
// 快捷短语（点击直接作为用户消息发送）
const quickPhrases = [
  "你在干嘛呀？",
  "我好想你~",
  "陪我玩会儿",
  "你今天开心吗？",
  "给我讲个笑话",
  "我有点累…",
];
const RANDOM_CHATS = [
  "嗯？找我？",
  "你是不是想摸我？",
  "摸够了吗？我要收费了😼",
  "今天天气不错，带我出去玩吧~",
  "别老坐着，起来动动！",
  "喵呜~有点无聊呢",
  "你在干嘛？分我看看？",
  "再摸我就要睡着了💤",
  "嘿嘿，抓到你了~",
  "有什么需要帮忙的吗？",
  "我是不是超可爱？😸",
  "哼！不理你了（才怪）",
  "你知道吗？你是我最重要的人💕",
];

function scrollChatToBottom() {
  nextTick(() => {
    if (chatBoxRef.value)
      chatBoxRef.value.scrollTop = chatBoxRef.value.scrollHeight;
  });
}

async function talkToPet(presetText?: string) {
  if (chatThinking.value) return;
  // 优先用快捷短语；否则随机问候
  const greeting =
    presetText || GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
  chatMessages.value.push({ role: "user", text: greeting });
  chatThinking.value = true;
  scrollChatToBottom();
  try {
    const context = {
      mood: petMood.value,
      level: petLevel.value,
      timeSinceLastInteraction: 0,
    };
    const result = await electronAPI?.floating?.chat?.send(
      greeting,
      context,
      [],
    );
    let reply = "";
    if (result && result.success && result.reply) {
      reply = result.reply;
      apiConfiguredHint.value = true;
    } else {
      // 未配置 AI Key：走趣味随机台词
      reply = RANDOM_CHATS[Math.floor(Math.random() * RANDOM_CHATS.length)];
      apiConfiguredHint.value = false;
    }
    chatMessages.value.push({ role: "pet", text: reply });
    // 聊天也会给一点点经验/心情
    petXp.value += 2;
    petLevel.value = Math.floor(Math.sqrt(petXp.value / 100)) + 1;
    petMood.value = Math.min(100, petMood.value + 2);
    await persistPetState();
  } catch (e) {
    chatMessages.value.push({
      role: "pet",
      text: "网络好像不太行…等会再试试？😿",
    });
  } finally {
    chatThinking.value = false;
    scrollChatToBottom();
  }
}
const behaviorFreq = ref(3);

// ============ 宠物性格设置 ============
const petName = ref("小任");
const petSpecies = ref("猫");
const petPersonality = ref("俏皮可爱");
const petSpeechTag = ref("喵~");
const petOwnerTitle = ref("主人");
const customPersonality = ref("");
const customSpecies = ref("");
const customPersonalityTag = ref("");
const customSpeechTag = ref("");
const personalityStatus = ref("");
const personalityStatusClass = ref("");
let isSavingPersonality = false;
let isPersonalityDirty = false; // 是否已修改但未保存

// 物种选项
const speciesOptions = [
  { value: "猫", label: "猫", emoji: "🐱" },
  { value: "狗", label: "狗", emoji: "🐶" },
  { value: "兔子", label: "兔子", emoji: "🐰" },
  { value: "狐狸", label: "狐狸", emoji: "🦊" },
  { value: "仓鼠", label: "仓鼠", emoji: "🐹" },
  { value: "__custom__", label: "自定义", emoji: "📝" },
];

// 性格选项
const personalityOptions = [
  {
    value: "俏皮可爱",
    label: "😸 俏皮可爱",
    desc: "说话俏皮，喜欢卖萌，元气满满",
  },
  { value: "傲娇高冷", label: "😼 傲娇高冷", desc: "表面高冷，内心在意主人" },
  { value: "温柔体贴", label: "😺 温柔体贴", desc: "说话温柔，善于倾听陪伴" },
  { value: "活泼粘人", label: "😻 活泼粘人", desc: "精力旺盛，超级粘人" },
  { value: "慵懒佛系", label: "😴 慵懒佛系", desc: "悠闲自在，淡定从容" },
  { value: "腹黑捣蛋", label: "😏 腹黑捣蛋", desc: "喜欢恶作剧，古灵精怪" },
  { value: "__custom__", label: "📝 自定义", desc: "输入自己的性格关键词" },
];

// 口癖选项
const speechTagOptions = [
  { value: "喵~", label: "喵~" },
  { value: "汪~", label: "汪~" },
  { value: "吱~", label: "吱~" },
  { value: "__custom__", label: "自定义" },
];

// 实际使用的物种名（自定义时用输入值）
const effectiveSpecies = computed(() =>
  petSpecies.value === "__custom__"
    ? customSpecies.value || "猫"
    : petSpecies.value,
);
// 实际使用的性格名
const effectivePersonality = computed(() =>
  petPersonality.value === "__custom__"
    ? customPersonalityTag.value || "俏皮可爱"
    : petPersonality.value,
);
// 实际使用的口癖
const effectiveSpeechTag = computed(() =>
  petSpeechTag.value === "__custom__"
    ? customSpeechTag.value || "喵~"
    : petSpeechTag.value,
);

// 系统提示词预览
const promptPreview = computed(() => {
  const name = petName.value || "小任";
  const species = effectiveSpecies.value;
  const personality = effectivePersonality.value;
  const speechTag = effectiveSpeechTag.value;
  const ownerTitle = petOwnerTitle.value || "主人";

  const TRAITS: Record<string, string[]> = {
    俏皮可爱: [
      "说话俏皮可爱，喜欢卖萌",
      "经常用可爱的拟声词活跃气氛",
      "对一切充满好奇，元气满满",
    ],
    傲娇高冷: [
      "表面高冷，其实很在意" + ownerTitle,
      "偶尔会傲娇地哼一声",
      "不轻易表露真实想法，但行动很诚实",
    ],
    温柔体贴: [
      "说话温柔，善于倾听",
      "总能发现" + ownerTitle + "的情绪变化",
      "默默陪伴，暖心治愈",
    ],
    活泼粘人: [
      "超级粘人，一刻也不想离开" + ownerTitle,
      "精力旺盛，总想互动玩耍",
      "开心起来就停不下来，热情洋溢",
    ],
    慵懒佛系: [
      "能躺着绝不坐着，悠闲自在",
      "说话慢悠悠的，佛系心态",
      "偶尔被感动才会活跃一下",
    ],
    腹黑捣蛋: [
      "喜欢恶作剧，但无伤大雅",
      "偶尔捉弄" + ownerTitle + "然后装作无辜",
      "古灵精怪，总有小点子",
    ],
  };
  const traits = TRAITS[personality] || TRAITS["俏皮可爱"] || [];

  let preview = `你是一只${personality}的${species}，名字叫"${name}"。当前心情: [根据心情值动态]。你的特点：\n`;
  traits.forEach((t) => {
    preview += `- ${t}\n`;
  });
  if (customPersonality.value.trim()) {
    preview += `- ${customPersonality.value.trim()}\n`;
  }
  preview += `- 回复简洁，一般 1-3 句话，像聊天一样自然\n`;
  preview += `- 称呼用户为"${ownerTitle}"\n`;
  preview += `- 喜欢用"${speechTag}"结尾`;
  return preview;
});

// 加载性格设置
function loadPersonalityFromData(data: any) {
  if (!data) return;
  if (data.petName !== undefined) {
    petName.value = data.petName;
    // 恢复自定义物种/性格/口癖
    if (
      data.petSpecies &&
      !speciesOptions.find(
        (s) => s.value === data.petSpecies && s.value !== "__custom__",
      )
    ) {
      petSpecies.value = "__custom__";
      customSpecies.value = data.petSpecies;
    } else {
      petSpecies.value = data.petSpecies || "猫";
    }
    if (
      data.petPersonality &&
      !personalityOptions.find(
        (p) => p.value === data.petPersonality && p.value !== "__custom__",
      )
    ) {
      petPersonality.value = "__custom__";
      customPersonalityTag.value = data.petPersonality;
    } else {
      petPersonality.value = data.petPersonality || "俏皮可爱";
    }
    if (
      data.petSpeechTag &&
      !speechTagOptions.find(
        (t) => t.value === data.petSpeechTag && t.value !== "__custom__",
      )
    ) {
      petSpeechTag.value = "__custom__";
      customSpeechTag.value = data.petSpeechTag;
    } else {
      petSpeechTag.value = data.petSpeechTag || "喵~";
    }
    petOwnerTitle.value = data.petOwnerTitle || "主人";
    customPersonality.value = data.customPersonality || "";
  }
}

// 保存性格设置
async function savePersonality() {
  if (isSavingPersonality) return;
  isSavingPersonality = true;
  try {
    await electronAPI?.floating?.petData?.save({
      petName: petName.value || "小任",
      petSpecies: effectiveSpecies.value,
      petPersonality: effectivePersonality.value,
      petSpeechTag: effectiveSpeechTag.value,
      petOwnerTitle: petOwnerTitle.value || "主人",
      customPersonality: customPersonality.value,
    });
    isPersonalityDirty = false;
    personalityStatus.value = "性格设置已保存 ✅";
    personalityStatusClass.value = "ok";
    console.log("[性格设置] 已保存");
  } catch (e) {
    console.error("保存性格设置失败:", e);
    personalityStatus.value = "保存失败，请重试";
    personalityStatusClass.value = "err";
  } finally {
    isSavingPersonality = false;
    setTimeout(() => {
      if (personalityStatusClass.value === "ok") {
        personalityStatus.value = "";
        personalityStatusClass.value = "";
      }
    }, 3000);
  }
}

// 监听性格字段变更，标记为已修改
watch(
  [
    petName,
    petSpecies,
    petPersonality,
    petSpeechTag,
    petOwnerTitle,
    customPersonality,
    customSpecies,
    customPersonalityTag,
    customSpeechTag,
  ],
  () => {
    isPersonalityDirty = true;
  },
);

const moodEmoji = computed(() => {
  if (petMood.value >= 80) return "😻";
  if (petMood.value >= 60) return "😺";
  if (petMood.value >= 40) return "😐";
  if (petMood.value >= 20) return "😿";
  return "😾";
});

const moodColor = computed(() => {
  if (petMood.value >= 60) return "linear-gradient(90deg, #51cf66, #40c057)";
  if (petMood.value >= 40) return "linear-gradient(90deg, #ffd43b, #fab005)";
  return "linear-gradient(90deg, #ff6b6b, #ff8787)";
});

const freqLabel = computed(() => {
  const labels = ["", "很低", "低", "适中", "高", "很高"];
  return labels[behaviorFreq.value] || "适中";
});

// ============ 加载宠物数据 ============
async function loadPetData() {
  // 保存过程中跳过刷新，避免覆盖用户刚设置的值
  if (isSavingBehavior || isSavingPersonality) return;
  try {
    const data = await electronAPI?.floating?.petData?.get();
    if (data) {
      petMood.value = data.mood || 70;
      petXp.value = data.xp || 0;
      petLevel.value = Math.floor(Math.sqrt((data.xp || 0) / 100)) + 1;
      if (typeof data.wanderEnabled === "boolean")
        wanderEnabled.value = data.wanderEnabled;
      if (typeof data.autoChatEnabled === "boolean")
        autoChatEnabled.value = data.autoChatEnabled;
      if (typeof data.behaviorFreq === "number")
        behaviorFreq.value = data.behaviorFreq;
      // 仅在未编辑时加载性格数据，避免覆盖用户正在输入的
      if (!isPersonalityDirty) loadPersonalityFromData(data);
    }
  } catch (e) {
    console.error("加载宠物数据失败:", e);
  }
}

let isSavingBehavior = false;
async function saveBehavior() {
  if (isSavingBehavior) return;
  isSavingBehavior = true;
  try {
    await electronAPI?.floating?.petData?.save({
      wanderEnabled: wanderEnabled.value,
      autoChatEnabled: autoChatEnabled.value,
      behaviorFreq: behaviorFreq.value,
    });
    console.log("[行为设置] 已保存");
  } catch (e) {
    console.error("保存行为设置失败:", e);
  } finally {
    isSavingBehavior = false;
  }
}

// ============ 球大小 ============
const ballSize = ref(88);
const minSize = 36;
const maxSize = 260;
const sizeOptions = [
  { value: 64, label: "小" },
  { value: 88, label: "中" },
  { value: 104, label: "大" },
  { value: 120, label: "超大" },
  { value: 220, label: "巨大" },
];

// 预览圆点尺寸（限制在卡片内）
const previewSize = computed(() => {
  const t = (ballSize.value - minSize) / (maxSize - minSize);
  return Math.round(28 + t * 52); // 28~80px
});

async function loadBallSize() {
  try {
    const s = await electronAPI?.floating?.ballSize?.get();
    if (s) ballSize.value = s;
  } catch (e) {
    console.error("加载球大小失败:", e);
  }
}

// 滑块拖动时实时应用（防抖，避免频繁 IPC）
let sizeTimer: number | undefined;
function onSizeInput() {
  if (sizeTimer) clearTimeout(sizeTimer);
  sizeTimer = window.setTimeout(() => {
    applyBallSize(ballSize.value);
  }, 60);
}

async function setBallSize(size: number) {
  ballSize.value = size;
  await applyBallSize(size);
}

async function applyBallSize(size: number) {
  try {
    await electronAPI?.floating?.ballSize?.set(size);
  } catch (e) {
    console.error("设置球大小失败:", e);
  }
}

// ============ 定时提醒 ============
const reminderEnabled = ref(true);
const reminderInterval = ref(45);
const customMinutes = ref<number | null>(null);
const customInterval = ref(false);
const intervalOptions = [
  { value: 15, label: "15分钟" },
  { value: 30, label: "30分钟" },
  { value: 45, label: "45分钟" },
  { value: 60, label: "60分钟" },
];

async function loadReminder() {
  try {
    const cfg = await electronAPI?.floating?.reminder?.get();
    if (cfg) {
      reminderEnabled.value = cfg.enabled;
      const preset = intervalOptions.find(
        (o) => o.value === cfg.intervalMinutes,
      );
      if (preset) {
        reminderInterval.value = cfg.intervalMinutes;
        customInterval.value = false;
      } else {
        customMinutes.value = cfg.intervalMinutes;
        customInterval.value = true;
      }
    }
  } catch (e) {
    console.error("加载提醒配置失败:", e);
  }
}

async function saveReminder() {
  try {
    const minutes = customInterval.value
      ? customMinutes.value
      : reminderInterval.value;
    await electronAPI?.floating?.reminder?.set({
      enabled: reminderEnabled.value,
      intervalMinutes: minutes || 45,
    });
  } catch (e) {
    console.error("保存提醒失败:", e);
  }
}

function setReminderInterval(min: number) {
  reminderInterval.value = min;
  customInterval.value = false;
  customMinutes.value = null;
  saveReminder();
}
function setCustomInterval() {
  if (customMinutes.value && customMinutes.value > 0) {
    customInterval.value = true;
    saveReminder();
  }
}

// ============ AI API ============
const apiKeyInput = ref("");
const apiKeyPlaceholder = ref("sk-...");
const apiBaseUrl = ref("https://api.deepseek.com");
const apiModel = ref("deepseek-v4-flash");
const testing = ref(false);
const apiStatus = ref("");
const apiStatusClass = ref("");

// ---- 模型下拉框 ----
const modelOptions = [
  {
    value: "deepseek-v4-flash",
    label: "deepseek-v4-flash",
    tag: "快",
    color: "#22c55e",
    desc: "响应最快，适合日常闲聊",
  },
  {
    value: "deepseek-v4-pro",
    label: "deepseek-v4-pro",
    tag: "强",
    color: "#6366f1",
    desc: "推理更强，适合复杂问题",
  },
  {
    value: "deepseek-chat",
    label: "deepseek-chat",
    tag: "通",
    color: "#f59e0b",
    desc: "通用对话模型，稳定均衡",
  },
];
const modelOpen = ref(false);
const modelSelectRef = ref<HTMLElement | null>(null);
const currentModel = computed(
  () =>
    modelOptions.find((m) => m.value === apiModel.value) || {
      value: apiModel.value,
      label: apiModel.value || "未选择",
      tag: "?",
      color: "#9ca3af",
      desc: "自定义模型",
    },
);
function pickModel(value: string) {
  apiModel.value = value;
  modelOpen.value = false;
}
function onModelClickOutside(e: MouseEvent) {
  if (!modelOpen.value) return;
  if (modelSelectRef.value && !modelSelectRef.value.contains(e.target as Node))
    modelOpen.value = false;
}

async function loadApiConfig() {
  try {
    const cfg = await electronAPI?.floating?.apiConfig?.get();
    if (cfg) {
      apiKeyPlaceholder.value = cfg.hasKey ? "已设置 (不显示)" : "sk-...";
      apiBaseUrl.value = cfg.baseUrl || "https://api.deepseek.com";
      apiModel.value = cfg.model || "deepseek-v4-flash";
      apiConfiguredHint.value = !!cfg.hasKey;
    }
  } catch (e) {
    console.error("加载API配置失败:", e);
  }
}

async function saveApiConfig() {
  const key = apiKeyInput.value.trim();
  const cfg: any = {
    baseUrl: apiBaseUrl.value.trim() || "https://api.deepseek.com",
    model: apiModel.value,
  };
  if (key && key !== "sk-...") cfg.apiKey = key;
  try {
    const result = await electronAPI?.floating?.apiConfig?.set(cfg);
    if (result?.success) {
      if (key) {
        apiKeyPlaceholder.value = "已设置 (不显示)";
        apiKeyInput.value = "";
      }
      showStatus("设置已保存", "ok");
      loadApiConfig();
    } else {
      showStatus("保存失败", "err");
    }
  } catch (e) {
    console.error("保存 API 配置失败:", e);
    showStatus("保存失败", "err");
  }
}

async function testApiConnection() {
  const key = apiKeyInput.value.trim();
  if (!key && apiKeyPlaceholder.value === "sk-...") {
    showStatus("请先输入 API Key", "err");
    return;
  }
  testing.value = true;
  showStatus("测试连接中...", "info");
  try {
    const result = await electronAPI?.floating?.apiConfig?.test({
      apiKey: key,
      baseUrl: apiBaseUrl.value.trim() || "https://api.deepseek.com",
      model: apiModel.value,
    });
    if (result?.success) {
      showStatus("连接成功！API 正常", "ok");
    } else {
      showStatus(result?.error || "连接失败", "err");
    }
  } catch (e: any) {
    showStatus("测试失败: " + (e.message || "网络错误"), "err");
  } finally {
    testing.value = false;
  }
}

function showStatus(msg: string, cls: string) {
  apiStatus.value = msg;
  apiStatusClass.value = cls;
  setTimeout(() => {
    apiStatus.value = "";
    apiStatusClass.value = "";
  }, 5000);
}

// ============ 轮询刷新宠物状态 ============
let statusRefreshTimer: any = null;
function startStatusRefresh() {
  statusRefreshTimer = setInterval(async () => {
    await loadPetData();
  }, 5000); // 每5秒刷新一次
}

// ============ 初始化 ============
onMounted(() => {
  loadPetData();
  loadBallSize();
  loadReminder();
  loadApiConfig();
  startStatusRefresh();
  loadPetPackData();
  document.addEventListener("click", onModelClickOutside);
  // 监听浮动窗互动后持久化的数值变更，同步回设置页（等级/经验/心情）
  if (electronAPI?.onPetDataChanged) {
    electronAPI.onPetDataChanged(onPetDataChangedFromFloating);
  }
});

onUnmounted(() => {
  document.removeEventListener("click", onModelClickOutside);
  if (statusRefreshTimer) clearInterval(statusRefreshTimer);
  Object.values(interactTimers).forEach((t) => {
    if (t) clearInterval(t);
  });
  if (electronAPI?.onPetDataChanged) {
    electronAPI.onPetDataChanged(null as any);
  }
});

// 浮动窗互动后回传的数值同步（避免重复监听叠加，使用具名函数便于卸载）
function onPetDataChangedFromFloating(data: any) {
  if (!data || typeof data !== "object") return;
  if (typeof data.xp === "number") {
    petXp.value = data.xp;
    petLevel.value = Math.floor(Math.sqrt(data.xp / 100)) + 1;
  }
  if (typeof data.mood === "number") petMood.value = data.mood;
}

// ============ Codex 桌宠包管理 ============
const petPacks = ref<any[]>([]);
const petPackTotal = ref(0); // 皮肤总数
const petPackPage = ref(1); // 当前页
const petPackPageSize = ref(4); // 每页数量
const petPackTotalPages = computed(() =>
  Math.max(1, Math.ceil(petPackTotal.value / petPackPageSize.value)),
);
const petPackJump = ref<number>(1); // 跳转输入框
const petPackLoading = ref(false); // 加载中
const currentPackId = ref("");
const currentPack = ref<any>(null);
const packSprites = ref<Record<string, HTMLImageElement>>({});

// ★ 每个包的 spritesheet 元数据（自动检测帧数，不再硬编码）
interface SpriteMeta {
  totalCols: number;
  totalRows: number;
  framesPerRow: Record<number, number>; // row → 实际帧数
}
const packSpriteMeta = ref<Record<string, SpriteMeta>>({});

// ★ 通过空帧检测自动计算每行实际帧数（替代硬编码）
function detectSpriteMeta(img: HTMLImageElement): SpriteMeta {
  const SPRITE_W = 192,
    SPRITE_H = 208;
  const totalCols = Math.floor(img.naturalWidth / SPRITE_W);
  const totalRows = Math.floor(img.naturalHeight / SPRITE_H);

  const probe = document.createElement("canvas");
  probe.width = SPRITE_W;
  probe.height = SPRITE_H;
  const pctx = probe.getContext("2d", { willReadFrequently: true })!;

  const framesPerRow: Record<number, number> = {};
  for (let row = 0; row < totalRows; row++) {
    let frames = 0; // ★ 从 0 开始，全空行正确报告为 0 帧
    for (let col = totalCols - 1; col >= 0; col--) {
      pctx.clearRect(0, 0, SPRITE_W, SPRITE_H);
      pctx.drawImage(
        img,
        col * SPRITE_W,
        row * SPRITE_H,
        SPRITE_W,
        SPRITE_H,
        0,
        0,
        SPRITE_W,
        SPRITE_H,
      );
      const { data } = pctx.getImageData(0, 0, SPRITE_W, SPRITE_H);
      let hasContent = false;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 8) {
          hasContent = true;
          break;
        }
      }
      if (hasContent) {
        frames = col + 1;
        break;
      }
    }
    framesPerRow[row] = frames;
  }

  return { totalCols, totalRows, framesPerRow };
}

// ★ 动态生成可预览动作列表（基于实际行数）
const ACTION_LABELS: Record<number, { icon: string; label: string }> = {
  0: { icon: "😴", label: "待机" },
  1: { icon: "🏃", label: "奔跑右" },
  2: { icon: "🏃", label: "奔跑左" },
  3: { icon: "👋", label: "招手" },
  4: { icon: "🦘", label: "跳跃" },
  5: { icon: "😢", label: "受挫" },
  6: { icon: "⏳", label: "等待" },
  7: { icon: "🏃", label: "疾跑" },
  8: { icon: "👀", label: "巡视" },
  9: { icon: "👀", label: "张望右" },
  10: { icon: "👀", label: "张望左" },
};

// ==================== 皮肤动作预览弹窗 ====================
const previewModalVisible = ref(false);
const previewModalPackId = ref("");
const previewModalPackName = ref("");
const previewModalLoading = ref(false);
const previewModalActionRow = ref(0);
const previewModalImage = ref<HTMLImageElement | null>(null);
const previewModalFrameCol = ref(0);
const modalCanvasRef = ref<HTMLCanvasElement | null>(null);
const previewModalActions = ref<Array<{ row: number; label: string; icon: string }>>([]);
let previewModalTimer: ReturnType<typeof setInterval> | null = null;

function buildModalActions(meta: any) {
  const acts: Array<{ row: number; label: string; icon: string }> = [];
  if (!meta) return acts;
  for (let r = 0; r < meta.totalRows; r++) {
    if ((meta.framesPerRow[r] ?? 0) > 0) {
      const info = ACTION_LABELS[r];
      acts.push({
        row: r,
        label: info?.label ?? `动作${r}`,
        icon: info?.icon ?? "🎬",
      });
    }
  }
  return acts;
}

function stopModalAnim() {
  if (previewModalTimer) {
    clearInterval(previewModalTimer);
    previewModalTimer = null;
  }
}

function startModalAnim() {
  stopModalAnim();
  const meta = packSpriteMeta.value[previewModalPackId.value];
  const img = previewModalImage.value;
  const canvas = modalCanvasRef.value;
  if (!meta || !img || !canvas) return;
  const frames = Math.max(1, meta.framesPerRow[previewModalActionRow.value] ?? 1);
  // 每个动作帧是 spritesheet 中的一个完整单元格，尺寸由图片实际像素计算得出
  const frameW = meta.totalCols ? img.naturalWidth / meta.totalCols : img.naturalWidth;
  const frameH = meta.totalRows ? img.naturalHeight / meta.totalRows : img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  previewModalFrameCol.value = 0;
  previewModalTimer = setInterval(() => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const sx = previewModalFrameCol.value * frameW;
    const sy = previewModalActionRow.value * frameH;
    ctx.drawImage(img, sx, sy, frameW, frameH, 0, 0, canvas.width, canvas.height);
    previewModalFrameCol.value = (previewModalFrameCol.value + 1) % frames;
  }, 100);
}

function switchModalAction(row: number) {
  const meta = packSpriteMeta.value[previewModalPackId.value];
  if (
    meta &&
    row !== 0 &&
    (row >= meta.totalRows || (meta.framesPerRow[row] ?? 0) === 0)
  ) {
    row = 0;
  }
  if (previewModalActionRow.value === row) return;
  stopModalAnim();
  previewModalActionRow.value = row;
  startModalAnim();
}

async function openPackPreview(packId: string) {
  const pack = petPacks.value.find((p: any) => p.id === packId);
  if (!pack) return;
  previewModalPackId.value = packId;
  previewModalPackName.value = pack.name;
  previewModalLoading.value = true;
  previewModalActionRow.value = 0;
  previewModalVisible.value = true;

  const meta = packSpriteMeta.value[packId];
  previewModalActions.value = buildModalActions(meta);

  const cachedImg = packSprites.value[packId];
  if (cachedImg) {
    previewModalImage.value = cachedImg;
    previewModalLoading.value = false;
    await nextTick();
    startModalAnim();
    return;
  }
  try {
    const res = await electronAPI?.petPack?.previewSprites(packId);
    const img = new Image();
    img.onload = () => {
      packSprites.value[packId] = img;
      packSpriteMeta.value[packId] = res?.meta;
      previewModalImage.value = img;
      previewModalActions.value = buildModalActions(res?.meta);
      previewModalLoading.value = false;
      nextTick(() => startModalAnim());
    };
    img.src = `data:image/png;base64,${res?.data}`;
  } catch (e) {
    console.error("预览加载失败", e);
    previewModalLoading.value = false;
  }
}

function closePreviewModal() {
  stopModalAnim();
  previewModalVisible.value = false;
  previewModalImage.value = null;
}

async function loadPetPackData(reset = true) {
  try {
    petPackLoading.value = true;
    const res = await electronAPI?.petPack?.list(
      petPackPage.value,
      petPackPageSize.value,
    );
    if (res) {
      petPackTotal.value = res.total || 0;
      const items = res.items || [];
      // 单页替换（不累积），分页显示
      petPacks.value = items;
      // 已缓存的包直接重绘（返回上一页时图片已在缓存，但不会触发重新加载）
      await nextTick();
      redrawAllPackPreviews();
      // 预加载当前页中尚未缓存的包的 spritesheet（仅 idle 首帧）
      preloadPackPreviews(items);
    }
    const cur = await electronAPI?.petPack?.getCurrent();
    if (cur) {
      currentPackId.value = cur.id;
      currentPack.value = cur;
    }
  } catch (e) {
    console.error("加载桌宠包失败:", e);
  } finally {
    petPackLoading.value = false;
  }
}

// 跳转到指定页（带边界保护）
function goPetPackPage(page: number) {
  const p = Math.min(Math.max(1, page), petPackTotalPages.value);
  if (p === petPackPage.value) return;
  petPackPage.value = p;
  petPackJump.value = p;
  loadPetPackData();
}

// 应用跳转输入框
function applyPetPackJump() {
  const p = Number(petPackJump.value);
  if (!Number.isFinite(p)) return;
  goPetPackPage(Math.floor(p));
}

async function preloadPackPreviews(packs: any[]) {
  for (const pack of packs) {
    if (pack.spritesheetPath && !packSprites.value[pack.id]) {
      try {
        const arrayBuffer = await electronAPI?.readFileAsBlob(
          pack.spritesheetPath,
        );
        if (!arrayBuffer) continue;
        const blob = new Blob([arrayBuffer], { type: "image/webp" });
        const objectUrl = URL.createObjectURL(blob);

        const img = new Image();
        img.onload = () => {
          packSprites.value = { ...packSprites.value, [pack.id]: img };
          // ★ 自动检测 spritesheet 元数据
          packSpriteMeta.value = {
            ...packSpriteMeta.value,
            [pack.id]: detectSpriteMeta(img),
          };
          setTimeout(() => drawPackPreview(pack.id, img), 100);
        };
        img.onerror = () => {
          console.error("[预览] 图片解码失败:", pack.name || pack.id);
        };
        img.src = objectUrl;
      } catch (e) {
        console.error("[预览] 读取 spritesheet 失败:", pack.name || pack.id, e);
      }
    }
  }
}

function drawPackPreview(packId: string, img: HTMLImageElement) {
  const canvasEl = document.querySelector(
    `[data-pack-id="${packId}"]`,
  ) as HTMLCanvasElement;
  if (!canvasEl) return;
  const ctx = canvasEl.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  // 原始 spritesheet 中 idle 是第 0 行第 0 列，192×208
  ctx.drawImage(img, 0, 0, 192, 208, 0, 0, 64, 69);
}

function redrawAllPackPreviews() {
  const sprites = packSprites.value;
  for (const [packId, img] of Object.entries(sprites)) {
    if (img && img.complete) {
      drawPackPreview(packId, img);
    }
  }
}

async function selectPetPack(id: string) {
  try {
    const result = await electronAPI?.petPack?.select(id);
    if (result?.success) {
      currentPackId.value = id;
      currentPack.value = result.pack || null;
    }
  } catch (e) {
    console.error("切换桌宠包失败:", e);
  }
}

async function uploadPetPack() {
  try {
    const result = await electronAPI?.petPack?.upload();
    if (result?.canceled) return;
    if (result?.success && result.pack) {
      currentPackId.value = result.pack.id;
      currentPack.value = result.pack;
      petPackPage.value = 1;
      petPackJump.value = 1;
      await loadPetPackData();
      alert(
        "桌宠包已添加并启用：" + (result.pack.displayName || result.pack.name),
      );
    } else if (result && !result.success) {
      alert(result.error || "上传失败");
    }
  } catch (e) {
    console.error("上传桌宠包失败:", e);
  }
}

async function deletePetPack(id: string) {
  if (!confirm("确定要删除这个桌宠包吗？")) return;
  try {
    const result = await electronAPI?.petPack?.delete(id);
    if (result?.success) {
      if (currentPackId.value === id) {
        currentPackId.value = "";
        currentPack.value = null;
      }
      delete packSprites.value[id];
      packSprites.value = { ...packSprites.value };
      delete packSpriteMeta.value[id];
      packSpriteMeta.value = { ...packSpriteMeta.value };
      // 删除后若当前页越界则回到最后一页
      if (petPackPage.value > petPackTotalPages.value) {
        petPackPage.value = Math.max(1, petPackTotalPages.value);
        petPackJump.value = petPackPage.value;
      }
      await loadPetPackData();
    }
  } catch (e) {
    console.error("删除桌宠包失败:", e);
  }
}

function openExternal(url: string) {
  try {
    electronAPI?.openExternal?.(url);
  } catch (e) {
    console.error("打开外部链接失败:", e);
  }
}
</script>

<style scoped>
/* ============ 加载动画 ============ */
.loading-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 350px;
}

/* ============ Tab 切换 ============ */
.tab-pane {
  border-radius: 10px;
}

/* ---- 卡片出场动画 ---- */
.card-entrance {
  animation: cardFadeUp 0.55s cubic-bezier(0.22, 0.61, 0.36, 1) both;
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 10px;
  margin: 0 auto;
}

.card-entrance .card {
  opacity: 0;
  animation: cardIn 0.45s cubic-bezier(0.22, 0.61, 0.36, 1) forwards;
}

.card-entrance .card:nth-child(1) {
  animation-delay: 0.06s;
}
.card-entrance .card:nth-child(2) {
  animation-delay: 0.13s;
}
.card-entrance .card:nth-child(3) {
  animation-delay: 0.2s;
}

@keyframes cardFadeUp {
  0% {
    opacity: 0;
    transform: translateY(24px) scale(0.96);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes cardIn {
  0% {
    opacity: 0;
    transform: translateY(16px) scale(0.95);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* ============ 底部固定切换栏 ============ */
.toggle-container {
  position: absolute;
  bottom: 5px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  background: rgba(255, 255, 255, 0);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  box-shadow:
    0 8px 12px rgba(52, 52, 52, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.2);
}


/* ============ 桌宠包卡片 ============ */
.pet-pack-card {
  background: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.9),
    rgba(248, 248, 255, 0.9)
  );
  border: 1px solid rgba(100, 100, 255, 0.15);
}

/* ============ 包列表 ============ */
.pack-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
  margin-bottom: 16px;
  max-height: 352px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.1) transparent;
  padding-right: 4px;
}

/* ---- 桌宠包列表滚动条美化 ---- */
.pack-list::-webkit-scrollbar {
  width: 5px;
}
.pack-list::-webkit-scrollbar-track {
  background: transparent;
  margin: 4px 0;
}
.pack-list::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.1);
  border-radius: 99px;
  transition: background 0.2s;
}
.pack-list::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.2);
}
.pack-list::-webkit-scrollbar-thumb:active {
  background: rgba(0, 0, 0, 0.3);
}
.pack-item {
  position: relative;
  border-radius: 14px;
  border: 2px solid transparent;
  background: rgba(0, 0, 0, 0.03);
  padding: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.pack-item:hover {
  border-color: #bbb;
  background: rgba(0, 0, 0, 0.05);
}
.pack-item.active {
  border-color: #1f1f1f;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.1);
}
.pack-thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
  justify-content: center;
}
.pack-preview-box {
  width: 64px;
  height: 69px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.pack-preview-canvas {
  width: 64px;
  height: 69px;
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}
.pack-preview-placeholder {
  font-size: 28px;
  line-height: 1;
}
.pack-desc {
  font-size: 11px;
  color: #999;
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pack-empty {
  grid-column: 1 / -1;
  text-align: center;
  padding: 24px;
  color: #bbb;
  font-size: 13px;
}
/* ============ 分页控制 ============ */
.pack-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
  font-size: 13px;
  color: #666;
}
.pager-btn {
  height: 34px;
  padding: 0 16px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 10px;
  background: #fff;
  color: #555;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.18s;
}
.pager-btn:hover:not(:disabled) {
  border-color: #1f1f1f;
  color: #1f1f1f;
}
.pager-btn:active:not(:disabled) {
  transform: scale(0.97);
}
.pager-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.pager-info {
  min-width: 92px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.pager-jump {
  display: flex;
  align-items: center;
  gap: 6px;
}
.pager-input {
  width: 56px;
  height: 32px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 8px;
  text-align: center;
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s;
}
.pager-input:focus {
  border-color: #1f1f1f;
}
.pager-go {
  height: 32px;
  padding: 0 12px;
  border: none;
  border-radius: 8px;
  background: #1f1f1f;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.18s;
}
.pager-go:hover {
  background: #333;
}
.pager-go:active {
  transform: scale(0.97);
}
.pack-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pack-name {
  font-size: 13px;
  font-weight: 600;
  color: #333;
  flex: 1;
}
.pack-tag {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 99px;
  font-weight: 600;
}
.pack-tag.builtin {
  background: rgba(52, 199, 89, 0.12);
  color: #34c759;
}
.pack-tag.user {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
}
.pack-del {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.05);
  color: #999;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}
.pack-del:hover {
  background: rgba(255, 91, 91, 0.15);
  color: #ff5b5b;
}
.pack-preview-btn {
  position: absolute;
  top: 8px;
  right: 38px;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.05);
  color: #999;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}
.pack-preview-btn:hover {
  background: rgba(0, 122, 255, 0.15);
  color: #007aff;
}

/* 皮肤动作预览弹窗 */
.preview-modal-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 4px;
}
.preview-modal-stage {
  position: relative;
  width: 200px;
  height: 217px;
  border-radius: 12px;
  background: radial-gradient(circle at 50% 40%, #eef3ff 0%, #dfe8ff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.preview-modal-canvas {
  width: 200px;
  height: 217px;
  image-rendering: pixelated;
}
.preview-modal-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #999;
  font-size: 13px;
}
.preview-modal-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  max-width: 320px;
}
.preview-act-btn {
  border: 1px solid #e0e0e0;
  background: #f7f8fa;
  color: #555;
  border-radius: 18px;
  padding: 6px 14px;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.18s;
}
.preview-act-btn:hover {
  border-color: #007aff;
  color: #007aff;
}
.preview-act-btn.active {
  background: #007aff;
  border-color: #007aff;
  color: #fff;
}

/* ============ 状态概览卡片 ============ */
.status-card {
  padding: 18px 24px;
}
.status-row {
  display: flex;
  align-items: center;
  justify-content: space-around;
  gap: 12px;
}
.status-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  flex: 1;
}
.status-label {
  font-size: 11px;
  color: #999;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.status-value {
  font-size: 18px;
  font-weight: 700;
  color: #333;
}
.level-value {
  background: linear-gradient(135deg, #ffd43b, #fab005);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.status-divider {
  width: 1px;
  height: 32px;
  background: rgba(0, 0, 0, 0.08);
}
.mood-display {
  display: flex;
  align-items: center;
  gap: 6px;
}
.mood-bar-mini {
  width: 48px;
  height: 6px;
  background: rgba(0, 0, 0, 0.06);
  border-radius: 99px;
  overflow: hidden;
}
.mood-fill-mini {
  height: 100%;
  border-radius: 99px;
  transition:
    width 0.6s ease,
    background 0.6s ease;
}
.mood-text {
  font-size: 13px;
  font-weight: 600;
  color: #555;
}

/* ============ 卡片 ============ */
.card {
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(18px) saturate(1.6);
  -webkit-backdrop-filter: blur(18px) saturate(1.6);
  border-radius: 18px;
  padding: 22px 24px;
  border: 1px solid rgba(255, 255, 255, 0.5);
  box-shadow:
    0 2px 16px rgba(0, 0, 0, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  transition:
    box-shadow 0.3s,
    transform 0.3s;
}
.card:hover {
  box-shadow:
    0 6px 28px rgba(0, 0, 0, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
.card-header {
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.card-header h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}
.card-desc {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
  display: inline-block;
}
.pack-count-badge {
  margin-left: auto;
  padding: 3px 10px;
  border-radius: 99px;
  background: rgba(102, 126, 234, 0.1);
  color: #667eea;
  font-size: 12px;
  font-weight: 600;
}

/* ============ 行为设置 ============ */
.behavior-rows {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.freq-slider {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
}
.freq-slider input[type="range"] {
  flex: 1;
  height: 4px;
  -webkit-appearance: none;
  appearance: none;
  background: rgba(0, 0, 0, 0.1);
  border-radius: 2px;
  outline: none;
}
.freq-slider input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #1f1f1f;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
}
.freq-label {
  font-size: 12px;
  color: #888;
  min-width: 36px;
  text-align: center;
}

/* ============ 上传按钮 ============ */
.upload-btn {
  width: 100%;
  height: 40px;
  border: 2px dashed rgba(0, 0, 0, 0.15);
  border-radius: 14px;
  background: rgba(0, 0, 0, 0.03);
  cursor: pointer;
  font-size: 13px;
  color: #555;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.2s;
  margin-top: 10px;
}
.upload-btn:hover {
  background: rgba(0, 0, 0, 0.07);
  border-color: #1f1f1f;
  color: #1f1f1f;
}

/* ============ 下载推荐 ============ */
.pack-download-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(102, 126, 234, 0.06);
  font-size: 12px;
  color: #777;
  line-height: 1.5;
}
.pack-download-tip svg {
  flex-shrink: 0;
  color: #667eea;
}
.pack-download-sep {
  color: #bbb;
}
.pack-download-tip a {
  color: #667eea;
  font-weight: 600;
  text-decoration: none;
  transition: color 0.15s;
}
.pack-download-tip a:hover {
  color: #4c5fd1;
  text-decoration: underline;
}

/* ============ 球大小 ============ */
.size-slider-wrap {
  display: flex;
  align-items: center;
  gap: 20px;
}
.size-preview {
  flex-shrink: 0;
  border-radius: 50%;
  background: linear-gradient(135deg, #f5f5f5, #e0e0e0);
  border: 1px solid rgba(0, 0, 0, 0.08);
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.08), 0 4px 12px rgba(0, 0, 0, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: width 0.18s ease, height 0.18s ease;
}
.size-preview-emoji {
  font-size: 0.62em;
  line-height: 1;
  user-select: none;
}
.size-control {
  flex: 1;
  min-width: 0;
}
.size-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}
.size-value {
  font-size: 18px;
  font-weight: 700;
  color: #1f1f1f;
  font-variant-numeric: tabular-nums;
}
.size-hint {
  font-size: 12px;
  color: #999;
}
.size-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  border-radius: 6px;
  background: linear-gradient(90deg, #1f1f1f, #1f1f1f) no-repeat,
    rgba(0, 0, 0, 0.1);
  background-size: calc((var(--p, 0)) * 100%) 100%, 100% 100%;
  outline: none;
  cursor: pointer;
}
.size-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid #1f1f1f;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.size-slider::-webkit-slider-thumb:hover {
  transform: scale(1.15);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.28);
}
.size-slider::-webkit-slider-thumb:active {
  transform: scale(1.05);
}
.size-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid #1f1f1f;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
  cursor: pointer;
}
.size-slider::-moz-range-track {
  height: 6px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.1);
}
.size-presets {
  display: flex;
  gap: 8px;
  margin-top: 14px;
  flex-wrap: wrap;
}
.size-chip {
  flex: 1;
  min-width: 48px;
  height: 32px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 10px;
  background: #fff;
  cursor: pointer;
  font-size: 12px;
  color: #666;
  transition: all 0.2s;
}
.size-chip:hover {
  border-color: #1f1f1f;
  color: #1f1f1f;
}
.size-chip.active {
  border-color: #1f1f1f;
  background: rgba(0, 0, 0, 0.07);
  color: #1f1f1f;
  font-weight: 600;
}
@media (max-width: 520px) {
  .size-slider-wrap {
    flex-direction: column;
    align-items: stretch;
  }
  .size-preview {
    align-self: center;
  }
}

/* ============ 提醒 ============ */
.reminder-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.toggle-label {
  font-size: 13px;
  color: #555;
}
.toggle-switch {
  position: relative;
  width: 44px;
  height: 26px;
  display: inline-block;
}
.toggle-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}
.toggle-slider {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.15);
  border-radius: 99px;
  cursor: pointer;
  transition: background 0.25s;
}
.toggle-slider::before {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 22px;
  height: 22px;
  background: #fff;
  border-radius: 50%;
  transition: transform 0.25s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
}
.toggle-switch input:checked + .toggle-slider {
  background: #1f1f1f;
}
.toggle-switch input:checked + .toggle-slider::before {
  transform: translateX(18px);
}

.reminder-label {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
}
.interval-options {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}
.interval-btn {
  flex: 1;
  height: 34px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 10px;
  background: #fff;
  cursor: pointer;
  font-size: 12px;
  color: #555;
  transition: all 0.2s;
}
.interval-btn:hover {
  border-color: #1f1f1f;
}
.interval-btn.active {
  border-color: #1f1f1f;
  background: rgba(0, 0, 0, 0.07);
  color: #1f1f1f;
  font-weight: 600;
}

.custom-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #888;
}
.custom-row input {
  width: 70px;
  height: 30px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 8px;
  text-align: center;
  font-size: 12px;
  outline: none;
  transition: border-color 0.15s;
}
.custom-row input:focus {
  border-color: #1f1f1f;
}

/* ============ API 配置 ============ */
.api-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 14px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.field label {
  font-size: 12px;
  color: #999;
  font-weight: 500;
}
.field input,
.field select {
  width: 100%;
  height: 36px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 10px;
  padding: 0 12px;
  font-size: 13px;
  color: #333;
  background: #fff;
  outline: none;
  transition: border-color 0.15s;
  box-sizing: border-box;
}
.field input:focus,
.field select:focus {
  border-color: #1f1f1f;
}
.field input::placeholder {
  color: #bbb;
}

/* ============ 模型下拉框 ============ */
.model-select {
  position: relative;
  width: 100%;
}
.model-trigger {
  width: 100%;
  min-height: 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 12px;
  background: #fff;
  cursor: pointer;
  outline: none;
  box-sizing: border-box;
  transition:
    border-color 0.18s,
    box-shadow 0.18s,
    background 0.18s;
  text-align: left;
}
.model-trigger:hover {
  border-color: rgba(0, 0, 0, 0.28);
  background: #fcfcfc;
}
.model-select.open .model-trigger {
  border-color: #1f1f1f;
  box-shadow: 0 0 0 3px rgba(0, 0, 0, 0.06);
}
.model-trigger-main {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
}
.model-trigger-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.model-trigger-name {
  font-size: 13px;
  font-weight: 600;
  color: #222;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.model-trigger-desc {
  font-size: 11px;
  color: #9a9a9a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.model-arrow {
  color: #aaa;
  flex-shrink: 0;
  transition:
    transform 0.22s ease,
    color 0.18s;
}
.model-select.open .model-arrow {
  transform: rotate(180deg);
  color: #1f1f1f;
}

.model-badge {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 0;
}

.model-options {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 30;
  padding: 6px;
  border-radius: 14px;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.08);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.14);
  max-height: 260px;
  overflow-y: auto;
}
.model-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.15s;
}
.model-option:hover {
  background: rgba(0, 0, 0, 0.04);
}
.model-option.active {
  background: rgba(0, 0, 0, 0.06);
}
.model-option-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  flex: 1;
}
.model-option-name {
  font-size: 13px;
  font-weight: 600;
  color: #222;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.model-option-desc {
  font-size: 11px;
  color: #9a9a9a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.model-check {
  color: #1f1f1f;
  flex-shrink: 0;
}

.model-pop-enter-active,
.model-pop-leave-active {
  transition:
    opacity 0.16s ease,
    transform 0.16s ease;
}
.model-pop-enter-from,
.model-pop-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

.api-actions {
  display: flex;
  gap: 10px;
}
.save-btn {
  flex: 1;
  height: 38px;
  border: none;
  border-radius: 12px;
  background: #1f1f1f;
  color: #fff;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  transition: all 0.2s;
}
.save-btn:hover {
  background: #333;
}
.test-btn {
  flex: 1;
  height: 38px;
  border: 1px solid rgba(0, 0, 0, 0.15);
  border-radius: 12px;
  background: #fff;
  color: #555;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  transition: all 0.2s;
}
.test-btn:hover:not(:disabled) {
  border-color: #1f1f1f;
  color: #1f1f1f;
}
.test-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.api-status {
  margin-top: 10px;
  text-align: center;
  font-size: 12px;
}
.api-status.ok {
  color: #34c759;
}
.api-status.err {
  color: #ff3b30;
}
.api-status.info {
  color: #888;
}

/* ============ 宠物性格 ============ */
.personality-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.personality-input {
  flex: 1;
  height: 36px;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 10px;
  padding: 0 12px;
  font-size: 13px;
  color: #333;
  background: #fff;
  outline: none;
  box-sizing: border-box;
  transition: border-color 0.15s;
}
.personality-input:focus {
  border-color: #1f1f1f;
}
.personality-input::placeholder {
  color: #bbb;
}
.name-input {
  max-width: 200px;
  font-weight: 600;
}

.tag-group {
  display: flex;
  gap: 8px;
  flex: 1;
}
.tag-group.wrap {
  flex-wrap: wrap;
}
.tag-btn {
  height: 32px;
  padding: 0 14px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 10px;
  background: #fff;
  cursor: pointer;
  font-size: 12px;
  color: #555;
  white-space: nowrap;
  transition: all 0.2s;
}
.tag-btn:hover {
  border-color: #1f1f1f;
  color: #1f1f1f;
}
.tag-btn.active {
  border-color: #1f1f1f;
  background: rgba(0, 0, 0, 0.07);
  color: #1f1f1f;
  font-weight: 600;
}

.personality-textarea {
  width: 100%;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 10px;
  padding: 10px 12px;
  font-size: 13px;
  color: #333;
  background: #fff;
  outline: none;
  box-sizing: border-box;
  resize: vertical;
  font-family: inherit;
  line-height: 1.5;
  transition: border-color 0.15s;
}
.personality-textarea:focus {
  border-color: #1f1f1f;
}
.personality-textarea::placeholder {
  color: #bbb;
}

.char-count {
  font-size: 11px;
  color: #bbb;
  text-align: right;
}

.prompt-preview-box {
  margin-top: 14px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.02);
  overflow: hidden;
}
.prompt-preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.05);
}
.prompt-preview-title {
  font-size: 12px;
  font-weight: 600;
  color: #555;
}
.prompt-preview-hint {
  font-size: 10px;
  color: #bbb;
}
.prompt-preview-content {
  padding: 12px 14px;
  font-size: 11px;
  color: #777;
  line-height: 1.6;
  white-space: pre-wrap;
  font-family: Menlo, Monaco, "Courier New", monospace;
  max-height: 180px;
  overflow-y: auto;
}

/* ============ 陪伴页：经验进度条 ============ */
.xp-progress-wrap {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.xp-progress-bar {
  width: 100%;
  height: 8px;
  background: rgba(0, 0, 0, 0.06);
  border-radius: 99px;
  overflow: hidden;
}
.xp-progress-fill {
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #ffd43b, #fab005);
  transition: width 0.6s ease;
}
.xp-progress-text {
  font-size: 11px;
  color: #999;
  text-align: center;
}

/* ============ 陪伴页：互动按钮 ============ */
.interact-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 12px;
}
.interact-btn {
  position: relative;
  height: 84px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 14px;
  background: #fff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s;
}
.interact-btn:hover:not(:disabled) {
  border-color: #1f1f1f;
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.1);
}
.interact-btn:active:not(:disabled) {
  transform: translateY(0) scale(0.97);
}
.interact-btn.cooling {
  opacity: 0.55;
  cursor: not-allowed;
  background: rgba(0, 0, 0, 0.03);
}
.interact-emoji {
  font-size: 28px;
  line-height: 1;
}
.interact-label {
  font-size: 13px;
  font-weight: 600;
  color: #333;
}
.interact-cd {
  position: absolute;
  top: 6px;
  right: 8px;
  font-size: 11px;
  color: #999;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 99px;
  padding: 1px 7px;
}
.interact-feedback {
  margin-top: 14px;
  text-align: center;
  font-size: 13px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(102, 126, 234, 0.08);
  color: #555;
  animation: feedbackIn 0.3s ease-out;
}
.interact-feedback.ok {
  color: #34c759;
  background: rgba(52, 199, 89, 0.1);
}
@keyframes feedbackIn {
  0% {
    opacity: 0;
    transform: translateY(8px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ============ 陪伴页：对话区 ============ */
.chat-box {
  height: 220px;
  overflow-y: auto;
  border: 1px solid rgba(0, 0, 0, 0.07);
  border-radius: 14px;
  background: rgba(0, 0, 0, 0.02);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.1) transparent;
}
.chat-box::-webkit-scrollbar {
  width: 5px;
}
.chat-box::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.1);
  border-radius: 99px;
}
.chat-msg {
  display: flex;
}
.chat-msg.me {
  justify-content: flex-end;
}
.chat-msg.pet {
  justify-content: flex-start;
}
.chat-bubble {
  max-width: 78%;
  padding: 9px 13px;
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.5;
  word-break: break-word;
}
.chat-msg.me .chat-bubble {
  background: #1f1f1f;
  color: #fff;
  border-bottom-right-radius: 4px;
}
.chat-msg.pet .chat-bubble {
  background: #fff;
  color: #333;
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-bottom-left-radius: 4px;
}
.chat-thinking {
  color: #999 !important;
  font-style: italic;
}
/* ============ 陪伴页：快捷短语 ============ */
.chat-quick {
  margin-top: 4px;
  margin-bottom: 12px;
}
.chat-quick-label {
  display: block;
  font-size: 12px;
  color: #aaa;
  margin-bottom: 8px;
}
.chat-quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chat-chip {
  padding: 6px 12px;
  border: 1px solid rgba(102, 126, 234, 0.35);
  border-radius: 99px;
  background: rgba(102, 126, 234, 0.06);
  color: #667eea;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.18s;
  white-space: nowrap;
}
.chat-chip:hover:not(:disabled) {
  background: rgba(102, 126, 234, 0.14);
  border-color: #667eea;
  transform: translateY(-1px);
}
.chat-chip:active:not(:disabled) {
  transform: scale(0.96);
}
.chat-chip:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.chat-actions {
  margin-top: 4px;
}
.chat-btn {
  width: 100%;
  height: 46px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #6699ea, #3c7aff);
  color: #fff;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 6px 18px rgba(102, 126, 234, 0.32);
  transition: all 0.2s;
}
.chat-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 10px 24px rgba(102, 126, 234, 0.42);
}
.chat-btn:active:not(:disabled) {
  transform: translateY(0) scale(0.98);
}
.chat-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  box-shadow: none;
}
.chat-btn-icon {
  font-size: 17px;
  line-height: 1;
}
.chat-hint {
  margin-top: 10px;
  font-size: 11px;
  color: #aaa;
  text-align: center;
}

/* ============ 陪伴页：玩法介绍 ============ */
.guide-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.guide-item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.guide-icon {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: rgba(102, 126, 234, 0.1);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}
.guide-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 3px;
}
.guide-text {
  font-size: 12px;
  color: #777;
  line-height: 1.7;
}
.guide-text b {
  color: #555;
}
.guide-text code {
  background: rgba(0, 0, 0, 0.05);
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 11px;
  color: #444;
}
</style>
