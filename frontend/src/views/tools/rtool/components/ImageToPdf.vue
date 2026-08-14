<template>
  <TwoPage title="图片批量转PDF">
    <div class="pdf-tool">
      <!-- 左列：文件浏览器 + 已选图片 -->
      <div class="col-main">
        <!-- 文件浏览器 -->
        <div class="browser-card">
          <div class="addr-bar">
            <button class="nav-btn" @click="goUp" :disabled="!currentPath" title="返回上级">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
            </button>
            <button class="nav-btn" @click="goHome" title="回到磁盘列表">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
            </button>
            <div class="addr-input-wrap">
              <input v-model="inputPath" class="addr-input" placeholder="输入路径后回车..." @keydown.enter="navigateTo(inputPath)" spellcheck="false" />
            </div>
            <button class="nav-btn go-btn" @click="navigateTo(inputPath)" title="前往">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
            </button>
            <button class="nav-btn star-btn" :class="{ active: isBrowseFav }" :disabled="!currentPath" :title="isBrowseFav ? '当前目录已收藏' : '收藏当前目录'" @click="addBrowseFav">★</button>
          </div>

          <div class="browser-body">
            <div class="drive-panel">
              <div class="panel-title">磁盘</div>
              <div v-for="d in drives" :key="d.mount" class="drive-item" :class="{ active: currentPath === d.mount }" @click="navigateTo(d.mount)">
                <div class="drive-icon">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/></svg>
                </div>
                <div class="drive-info">
                  <span class="drive-letter">{{ d.mount }}</span>
                  <span class="drive-size">{{ d.used }}G / {{ d.total }}G</span>
                </div>
              </div>
              <div v-if="!drives.length" class="drive-empty">加载中...</div>
            </div>

            <div class="file-panel">
              <div v-if="loading" class="file-loading"><div class="spinner"></div><span>加载中...</span></div>
              <div v-else-if="!files.length" class="file-empty">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.12)" stroke-width="1.3"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
                <span>此文件夹为空（双击文件夹可进入）</span>
              </div>
              <div v-else class="file-grid" ref="fileGridRef">
                <div
                  v-for="f in files"
                  :key="f.path"
                  class="file-item"
                  :class="{ selected: selectedSet.has(f.path), 'is-image': f.isImage, 'is-dir': f.isDir }"
                  :data-path="f.path"
                  @click="toggleSelect(f)"
                  @dblclick="f.isDir && navigateTo(f.path)"
                >
                  <div v-if="f.isImage" class="file-thumb">
                    <img v-if="thumbnails[f.path]" :src="thumbnails[f.path]" :alt="f.name" />
                    <div v-else class="thumb-loading"><div class="thumb-spinner"></div></div>
                  </div>
                  <div v-if="!f.isImage" class="file-icon" :class="{ 'dir-icon': f.isDir }">
                    <svg v-if="f.isDir" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
                    <svg v-else width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
                  </div>
                  <div class="file-name" :title="f.name">{{ f.name }}</div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="browseFavDirs.length" class="browse-fav">
            <span class="bfav-title">收藏目录</span>
            <div class="bfav-list">
              <div
                v-for="d in browseFavDirs"
                :key="d"
                class="bfav-chip"
                :class="{ selected: currentPath === d }"
                :title="d"
                @click="gotoBrowseFav(d)"
              >
                <span class="bfav-path">{{ d }}</span>
                <span class="bfav-del" @click.stop="removeBrowseFav(d)" title="移除收藏">×</span>
              </div>
            </div>
          </div>

          <div class="browser-foot">
            <button class="tool-btn select-all-btn" @click="selectAllImages" v-if="files.length">全选图片</button>
            <button class="tool-btn" @click="sortByName" v-if="selectedImages.length">按名称排序</button>
            <button class="tool-btn deselect-btn" @click="clearSelected" v-if="selectedImages.length">清空</button>
            <span class="sel-count" v-if="selectedImages.length">已选 {{ selectedImages.length }} 张</span>
          </div>
        </div>

        <!-- 已选图片条 -->
        <div class="selected-card">
          <div class="selected-head">
            <span>已选图片（拖拽缩略图可调整顺序）</span>
            <span class="thumb-size-ctrl">
              <label>缩略图</label>
              <input type="range" min="40" max="180" step="4" v-model.number="thumbSize" />
              <span class="range-val">{{ thumbSize }}px</span>
            </span>
          </div>
          <div class="selected-strip">
            <div
              v-for="(s, i) in selectedImages"
              :key="s.path"
              class="sel-thumb"
              :style="{ width: thumbSize + 'px', height: thumbSize + 'px' }"
              draggable="true"
              @dragstart="onDragStart(i)"
              @dragover.prevent
              @drop="onDrop(i)"
            >
              <img v-if="selectedThumbs[s.path]" :src="selectedThumbs[s.path]" :alt="s.name" />
              <div class="sel-no">{{ i + 1 }}</div>
              <div class="sel-actions">
                <button class="sel-act" @click="openPreviewImage(s.path)" title="预览">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                </button>
                <button class="sel-act del" @click="removeByPath(s.path)" title="移除">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            </div>
            <div v-if="!selectedImages.length" class="sel-empty">尚未选择图片，请在上方文件夹中单击图片添加</div>
          </div>
        </div>
      </div>

      <!-- 右列：配置 -->
      <div class="col-config">
        <!-- 配置管理 -->
        <div class="config-card config-mgr">
          <div class="config-title">配置方案</div>
          <div class="cfg-row">
            <input v-model="configName" class="cfg-name-input" placeholder="方案名称（留空自动命名）" @keydown.enter="saveConfig" />
            <button class="tool-btn" @click="saveConfig">保存</button>
          </div>
          <div v-if="configMsg" class="cfg-msg">{{ configMsg }}</div>
          <div class="cfg-list" v-if="configList.length">
            <div v-for="c in configList" :key="c.name" class="cfg-item">
              <span class="cfg-item-name" :title="c.name">{{ c.name }}</span>
              <span class="cfg-item-time">{{ formatCfgTime(c.updatedAt) }}</span>
              <span class="cfg-item-acts">
                <button class="cfg-act" @click="loadConfigByName(c.name)" title="载入此方案">载入</button>
                <button class="cfg-act del" @click="deleteConfig(c.name)" title="删除此方案">×</button>
              </span>
            </div>
          </div>
          <div v-else class="hint-text">尚无保存的方案，填写名称后点「保存」即可创建</div>
        </div>
        <!-- 排版 -->
        <div class="config-card">
          <div class="config-title">页面排版</div>
          <div class="rc-row">
            <label>行数</label>
            <input type="number" min="1" v-model.number="rows" class="num-input" />
            <label>列数</label>
            <input type="number" min="1" v-model.number="cols" class="num-input" />
          </div>
          <div class="field">
            <label>图片间距(mm)</label>
            <input type="number" min="0" v-model.number="gap" class="num-input full" />
          </div>
          <div class="preview-page" ref="previewPageRef" :style="{ aspectRatio: String(pageAspect) }">
            <div class="preview-grid" :style="gridStyle">
              <div v-for="i in (rows * cols)" :key="i" class="preview-cell" :class="{ empty: i > selectedImages.length }">
                <img v-if="i <= selectedImages.length && selectedThumbs[selectedImages[i - 1].path]" :src="selectedThumbs[selectedImages[i - 1].path]" />
                <div v-if="nameLabel.enabled && i <= selectedImages.length" class="cell-label" :style="{ color: nameLabel.color, opacity: nameLabel.opacity, fontFamily: nameLabel.font }">{{ displayName(selectedImages[i - 1].name) }}</div>
              </div>
            </div>
            <!-- 水印叠加层 -->
            <div v-if="watermark.enabled" class="wm-layer">
              <div class="wm-text" :style="wmPreviewStyle" @mousedown.prevent="startWmDrag">{{ watermark.text || '水印' }}</div>
            </div>
          </div>
          <div class="preview-note">每页 {{ rows }} × {{ cols }} = {{ rows * cols }} 张（预览为首页排布）</div>
        </div>

        <!-- 文字水印 -->
        <div class="config-card" :class="{ 'z-top': wmFontOpen }">
          <div class="config-title">文字水印</div>
          <label class="switch-row">
            <input type="checkbox" v-model="watermark.enabled" />
            <span>启用文字水印</span>
          </label>
          <template v-if="watermark.enabled">
            <div class="field">
              <label>水印文字</label>
              <input v-model="watermark.text" class="num-input full" placeholder="如：机密 / 公司名称" />
            </div>
            <div class="rc-row">
              <label>字体</label>
              <div class="custom-select" ref="wmFontRef">
                <div class="select-trigger sm" :class="{ open: wmFontOpen }" @click="wmFontOpen = !wmFontOpen">
                  <span>{{ watermark.font }}</span>
                  <svg class="chevron" :class="{ open: wmFontOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none">
                    <path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </div>
                <Transition name="dropdown">
                  <div v-if="wmFontOpen" class="dropdown-panel">
                    <div
                      v-for="opt in fontOptions"
                      :key="opt.value"
                      class="dropdown-item"
                      :class="{ selected: watermark.font === opt.value }"
                      @click="watermark.font = opt.value; wmFontOpen = false"
                    >{{ opt.label }}</div>
                  </div>
                </Transition>
              </div>
            </div>
            <div class="rc-row">
              <label>字号(pt)</label>
              <input type="number" min="6" max="200" v-model.number="watermark.fontSize" class="num-input" />
              <label>旋转°</label>
              <input type="number" min="-180" max="180" v-model.number="watermark.rotation" class="num-input" />
            </div>
            <div class="rc-row">
              <label>粗细</label>
              <input type="range" min="0" max="10" step="1" v-model.number="watermark.weight" class="range-input" />
              <span class="range-val">{{ watermark.weight }}</span>
            </div>
            <div class="rc-row">
              <label>透明度</label>
              <input type="range" min="0" max="1" step="0.05" v-model.number="watermark.opacity" class="range-input" />
              <span class="range-val">{{ Math.round(watermark.opacity * 100) }}%</span>
            </div>
            <div class="rc-row">
              <label>颜色</label>
              <input type="color" v-model="watermark.color" class="color-input" />
              <span class="hint-text">在上方预览页拖拽水印调整位置</span>
            </div>
          </template>
        </div>

        <!-- 图片名称标注 -->
        <div class="config-card" :class="{ 'z-top': nlFontOpen }">
          <div class="config-title">图片名称标注</div>
          <label class="switch-row">
            <input type="checkbox" v-model="nameLabel.enabled" />
            <span>在每张图片底部标注文件名</span>
          </label>
          <template v-if="nameLabel.enabled">
            <div class="rc-row">
              <label>字体</label>
              <div class="custom-select" ref="nlFontRef">
                <div class="select-trigger sm" :class="{ open: nlFontOpen }" @click="nlFontOpen = !nlFontOpen">
                  <span>{{ nameLabel.font }}</span>
                  <svg class="chevron" :class="{ open: nlFontOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none">
                    <path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </div>
                <Transition name="dropdown">
                  <div v-if="nlFontOpen" class="dropdown-panel">
                    <div
                      v-for="opt in fontOptions"
                      :key="opt.value"
                      class="dropdown-item"
                      :class="{ selected: nameLabel.font === opt.value }"
                      @click="nameLabel.font = opt.value; nlFontOpen = false"
                    >{{ opt.label }}</div>
                  </div>
                </Transition>
              </div>
            </div>
            <div class="rc-row">
              <label>字号(pt)</label>
              <input type="number" min="6" max="200" v-model.number="nameLabel.fontSize" class="num-input" />
            </div>
            <div class="rc-row">
              <label>粗细</label>
              <input type="range" min="0" max="10" step="1" v-model.number="nameLabel.weight" class="range-input" />
              <span class="range-val">{{ nameLabel.weight }}</span>
            </div>
            <div class="rc-row">
              <label>透明度</label>
              <input type="range" min="0" max="1" step="0.05" v-model.number="nameLabel.opacity" class="range-input" />
              <span class="range-val">{{ Math.round(nameLabel.opacity * 100) }}%</span>
            </div>
            <div class="rc-row">
              <label>颜色</label>
              <input type="color" v-model="nameLabel.color" class="color-input" />
              <label class="switch-mini"><input type="checkbox" v-model="nameLabel.stripExt" /> 去扩展名</label>
            </div>
            <div class="field">
              <label>底部间距(mm)</label>
              <input type="number" min="-50" v-model.number="nameLabel.padding" class="num-input full" />
            </div>
            <div class="hint-text" style="margin-top:2px">将为每张图片在底部中央添加其文件名标注</div>
          </template>
        </div>

        <!-- 输出 -->
        <div class="config-card" :class="{ 'z-top': pageSizeOpen }">
          <div class="config-title">输出设置</div>
          <div class="mode-row">
            <label class="radio"><input type="radio" value="single" v-model="mode" /> 单个 PDF</label>
            <label class="radio"><input type="radio" value="multiple" v-model="mode" /> 多个 PDF</label>
          </div>
          <div class="field" v-if="mode === 'multiple'">
            <label>每组图片数</label>
            <input type="number" min="1" v-model.number="groupCount" class="num-input full" />
          </div>
          <div class="field">
            <label>输出目录</label>
            <div class="dir-row">
              <input v-model="outputDir" class="num-input" placeholder="默认：首图所在文件夹" />
              <button class="tool-btn" @click="openPicker">选择</button>
              <button class="tool-btn star-btn" :class="{ active: isFav }" :disabled="!canFav" :title="isFav ? '已在收藏夹' : '收藏此目录'" @click="addFavorite">{{ isFav ? '★' : '☆' }}</button>
            </div>
            <div v-if="favoriteDirs.length" class="fav-wrap">
              <div
                v-for="d in favoriteDirs"
                :key="d"
                class="fav-chip"
                :class="{ selected: outputDir === d }"
                :title="d"
                @click="outputDir = d"
              >
                <span class="fav-path">{{ d }}</span>
                <span class="fav-del" @click.stop="removeFavorite(d)" title="移除收藏">×</span>
              </div>
            </div>
          </div>
          <div class="field">
            <label>文件名</label>
            <input v-model="fileName" class="num-input full" placeholder="默认：图片合并_时间戳" />
          </div>
          <div class="field">
            <label>页面尺寸</label>
            <div class="custom-select" ref="pageSizeRef">
              <div class="select-trigger" :class="{ open: pageSizeOpen }" @click="pageSizeOpen = !pageSizeOpen">
                <span>{{ pageSizeLabel }}</span>
                <svg class="chevron" :class="{ open: pageSizeOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none">
                  <path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </div>
              <Transition name="dropdown">
                <div v-if="pageSizeOpen" class="dropdown-panel">
                  <div
                    v-for="opt in pageSizeOptions"
                    :key="opt.value"
                    class="dropdown-item"
                    :class="{ selected: pageMode === opt.value }"
                    @click="pageMode = opt.value; pageSizeOpen = false"
                  >{{ opt.label }}</div>
                </div>
              </Transition>
            </div>
          </div>
          <div class="rc-row" v-if="pageMode === 'custom'">
            <label>宽(mm)</label>
            <input type="number" min="1" v-model.number="customW" class="num-input" />
            <label>高(mm)</label>
            <input type="number" min="1" v-model.number="customH" class="num-input" />
          </div>
          <div class="field">
            <label>页边距(mm)</label>
            <input type="number" min="0" v-model.number="margin" class="num-input full" />
          </div>
          <div class="summary">{{ outputSummary }}</div>
          <button class="gen-btn" :disabled="!selectedImages.length || generating" @click="generatePdf">
            {{ generating ? '生成中...' : '生成 PDF' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 图片预览弹窗 -->
    <Modal v-model:visible="previewVisible" title="图片预览" :showFooter="false" customClass="pdf-preview-modal">
      <div class="preview-body">
        <div v-if="previewLoading" class="spinner-box"><div class="spinner"></div></div>
        <img v-else :src="previewImages[previewIndex]" class="preview-img" />
      </div>
    </Modal>

    <!-- 输出目录选择弹窗 -->
    <Modal v-model:visible="pickerVisible" title="选择输出目录" :showFooter="true" confirmText="选择此目录" cancelText="取消" @confirm="pickerSelectFolder" @cancel="pickerVisible = false">
      <div class="picker">
        <div class="addr-bar">
          <button class="nav-btn" @click="pickerGoUp" title="上级">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <div class="addr-input-wrap">
            <input v-model="pickerPath" class="addr-input" placeholder="输入路径后回车..." @keydown.enter="pickerNavigate(pickerPath)" spellcheck="false" />
          </div>
        </div>
        <div class="picker-body">
          <div class="drive-panel">
            <div class="panel-title">磁盘</div>
            <div v-for="d in pickerDrives" :key="d.mount" class="drive-item" @click="pickerNavigate(d.mount)">
              <span class="drive-letter">{{ d.mount }}</span>
            </div>
          </div>
          <div class="file-panel">
            <div v-if="pickerLoading" class="file-loading"><div class="spinner"></div><span>加载中...</span></div>
            <div v-else class="file-grid">
              <div v-for="f in pickerFiles" :key="f.path" class="file-item" :class="{ 'is-dir': f.isDir }" @click="f.isDir && pickerNavigate(f.path)" @dblclick="f.isDir && pickerNavigate(f.path)">
                <div class="file-icon" :class="{ 'dir-icon': f.isDir }">
                  <svg v-if="f.isDir" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
                  <svg v-else width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
                </div>
                <div class="file-name">{{ f.name }}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="picker-current">当前目录：{{ pickerPath || '（未选择，将回到磁盘列表）' }}</div>
      </div>
    </Modal>

    <!-- 生成结果弹窗 -->
    <Modal v-model:visible="showResult" title="生成完成" :showFooter="true" confirmText="完成" cancelText="打开首个文件" @confirm="showResult = false" @cancel="openFirstResult">
      <div class="result-body">
        <p class="result-ok">成功生成 {{ resultFiles.length }} 个 PDF 文件：</p>
        <div class="result-list">
          <div v-for="f in resultFiles" :key="f" class="result-item">
            <span class="result-path" :title="f">{{ f }}</span>
            <button class="tool-btn" @click="openPath(f)">打开</button>
          </div>
        </div>
        <p v-if="skipped.length" class="result-skip">已跳过 {{ skipped.length }} 张无法读取的图片</p>
      </div>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted, onUnmounted, nextTick } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";
import apiClient from "../../../../api/index";

const API_BASE = "http://127.0.0.1:1494";

interface Drive { mount: string; fstype: string; total: number; used: number; free: number; percent: number; }
interface FileItem { name: string; path: string; isDir: boolean; size: number; modified: number; ext: string; isImage: boolean; }

// ============ 主文件浏览器（选图） ============
const drives = ref<Drive[]>([]);
const files = ref<FileItem[]>([]);
const currentPath = ref("");
const inputPath = ref("");
const loading = ref(false);
const thumbnails = ref<Record<string, string>>({});
const fileGridRef = ref<HTMLElement | null>(null);
let thumbnailObserver: IntersectionObserver | null = null;

const selectedImages = reactive<{ path: string; name: string }[]>([]);
const selectedSet = reactive(new Set<string>());
const selectedThumbs = reactive<Record<string, string>>({});

// ============ 配置 ============
const rows = ref(2);
const cols = ref(2);
const mode = ref<"single" | "multiple">("single");
const groupCount = ref(4);
const pageMode = ref<string>("A4V");
const customW = ref(210);
const customH = ref(297);
const margin = ref(10);
const gap = ref(4);
const outputDir = ref("");
const fileName = ref("");

// 输出目录收藏夹（localStorage 持久化）
const FAV_KEY = "imgPdfFavDirs";
const favoriteDirs = ref<string[]>([]);
const canFav = computed(() => !!outputDir.value.trim());
const isFav = computed(() => !!outputDir.value && favoriteDirs.value.includes(outputDir.value));
function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) favoriteDirs.value = arr.filter((x) => typeof x === "string");
    }
  } catch {
    favoriteDirs.value = [];
  }
}
function saveFavorites() {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(favoriteDirs.value));
  } catch {
    /* 忽略写入失败 */
  }
}
function addFavorite() {
  const d = outputDir.value.trim();
  if (!d) return;
  if (!favoriteDirs.value.includes(d)) {
    favoriteDirs.value = [...favoriteDirs.value, d];
    saveFavorites();
  }
}
function removeFavorite(d: string) {
  favoriteDirs.value = favoriteDirs.value.filter((x) => x !== d);
  saveFavorites();
}

// 已选图片排序持久化（按目录保存用户自定义顺序，localStorage）
const ORDER_KEY = "imgPdfOrder";
const orderMap = reactive<Record<string, string[]>>({});
function loadOrder() {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && typeof obj === "object") {
        for (const k in obj) {
          if (Array.isArray(obj[k])) orderMap[k] = obj[k].filter((x) => typeof x === "string");
        }
      }
    }
  } catch {
    /* 忽略解析失败 */
  }
}
// 将当前所选图片按目录分组后的顺序写入存储
function saveOrder() {
  try {
    const m: Record<string, string[]> = {};
    for (const s of selectedImages) {
      const d = dirOf(s.path);
      (m[d] || (m[d] = [])).push(s.path);
    }
    // 保留当前未展示目录已存的历史顺序
    for (const k in orderMap) if (!(k in m)) m[k] = orderMap[k];
    localStorage.setItem(ORDER_KEY, JSON.stringify(m));
    for (const k in m) orderMap[k] = m[k];
  } catch {
    /* 忽略写入失败 */
  }
}
// 按已保存顺序重新排列某目录下已选图片（其他目录顺序保持不变）
function reorderBySaved(dir: string) {
  const order = orderMap[dir];
  if (!order || !order.length) return;
  const pos = new Map(order.map((p, i) => [p, i] as [string, number]));
  const dirItems = selectedImages
    .filter((s) => dirOf(s.path) === dir)
    .sort((a, b) => (pos.get(a.path) ?? 1e9) - (pos.get(b.path) ?? 1e9));
  const others = selectedImages.filter((s) => dirOf(s.path) !== dir);
  selectedImages.splice(0, selectedImages.length, ...others, ...dirItems);
}

// ============ 配置方案（多方案） ============
const CONFIGS_KEY = "imgPdfConfigs";
const thumbSize = ref(64); // 已选缩略图尺寸(px)
const configMsg = ref("");
const configName = ref("");
const configList = ref<{ name: string; updatedAt: number; config: any }[]>([]);

interface Scheme {
  name: string;
  updatedAt: number;
  config: any;
}

function collectConfig() {
  return {
    layout: {
      rows: rows.value,
      cols: cols.value,
      gap: gap.value,
      margin: margin.value,
      pageMode: pageMode.value,
      customW: customW.value,
      customH: customH.value,
      mode: mode.value,
      groupCount: groupCount.value,
    },
    watermark: { ...watermark },
    nameLabel: { ...nameLabel },
    output: {
      outputDir: outputDir.value,
      fileName: fileName.value,
    },
    thumbSize: thumbSize.value,
  };
}

function applyConfig(cfg: any) {
  if (!cfg || typeof cfg !== "object") return;
  if (cfg.layout) {
    const l = cfg.layout;
    if (typeof l.rows === "number") rows.value = l.rows;
    if (typeof l.cols === "number") cols.value = l.cols;
    if (typeof l.gap === "number") gap.value = l.gap;
    if (typeof l.margin === "number") margin.value = l.margin;
    if (typeof l.pageMode === "string") pageMode.value = l.pageMode;
    if (typeof l.customW === "number") customW.value = l.customW;
    if (typeof l.customH === "number") customH.value = l.customH;
    if (l.mode === "single" || l.mode === "multiple") mode.value = l.mode;
    if (typeof l.groupCount === "number") groupCount.value = l.groupCount;
  }
  if (cfg.watermark && typeof cfg.watermark === "object") Object.assign(watermark, cfg.watermark);
  if (cfg.nameLabel && typeof cfg.nameLabel === "object") Object.assign(nameLabel, cfg.nameLabel);
  if (cfg.output && typeof cfg.output === "object") {
    if (typeof cfg.output.outputDir === "string") outputDir.value = cfg.output.outputDir;
    if (typeof cfg.output.fileName === "string") fileName.value = cfg.output.fileName;
  }
  if (typeof cfg.thumbSize === "number") thumbSize.value = cfg.thumbSize;
}

function loadConfigList() {
  try {
    const raw = localStorage.getItem(CONFIGS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) configList.value = arr;
    }
  } catch {
    configList.value = [];
  }
}

function persistConfigList() {
  try {
    localStorage.setItem(CONFIGS_KEY, JSON.stringify(configList.value));
  } catch {
    /* 忽略 */
  }
}

// 保存为命名方案（同名则覆盖，并按最近修改置顶）
function saveConfig() {
  const name = (configName.value || "").trim() || `方案 ${configList.value.length + 1}`;
  const entry: Scheme = { name, updatedAt: Date.now(), config: collectConfig() };
  const idx = configList.value.findIndex((c) => c.name === name);
  if (idx >= 0) configList.value[idx] = entry;
  else configList.value.push(entry);
  configList.value.sort((a, b) => b.updatedAt - a.updatedAt);
  persistConfigList();
  configName.value = "";
  configMsg.value = `已保存「${name}」`;
  setTimeout(() => (configMsg.value = ""), 2000);
}

// 按名称载入方案
function loadConfigByName(name: string) {
  const entry = configList.value.find((c) => c.name === name);
  if (!entry) return;
  applyConfig(entry.config);
  configMsg.value = `已载入「${name}」`;
  setTimeout(() => (configMsg.value = ""), 2000);
}

// 删除方案
function deleteConfig(name: string) {
  configList.value = configList.value.filter((c) => c.name !== name);
  persistConfigList();
}

// 格式化方案保存时间
function formatCfgTime(ts: number) {
  if (!ts) return "";
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 启动静默加载最近修改的方案
function loadConfigSilent() {
  loadConfigList();
  if (configList.value.length) applyConfig(configList.value[0].config);
}

// ============ 文件浏览器收藏目录 ============
const BFAV_KEY = "imgPdfBrowseFav";
const browseFavDirs = ref<string[]>([]);
const isBrowseFav = computed(() => !!currentPath.value && browseFavDirs.value.includes(currentPath.value));
function loadBrowseFav() {
  try {
    const raw = localStorage.getItem(BFAV_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) browseFavDirs.value = arr.filter((x) => typeof x === "string");
    }
  } catch {
    browseFavDirs.value = [];
  }
}
function saveBrowseFav() {
  try {
    localStorage.setItem(BFAV_KEY, JSON.stringify(browseFavDirs.value));
  } catch {
    /* 忽略 */
  }
}
function addBrowseFav() {
  const d = currentPath.value.trim();
  if (!d) return;
  if (!browseFavDirs.value.includes(d)) {
    browseFavDirs.value = [...browseFavDirs.value, d];
    saveBrowseFav();
  }
}
function removeBrowseFav(d: string) {
  browseFavDirs.value = browseFavDirs.value.filter((x) => x !== d);
  saveBrowseFav();
}
function gotoBrowseFav(d: string) {
  inputPath.value = d;
  navigateTo(d);
}

// 页面尺寸下拉框
const pageSizeOpen = ref(false);
const pageSizeRef = ref<HTMLElement | null>(null);
// 字体下拉框
const wmFontOpen = ref(false);
const wmFontRef = ref<HTMLElement | null>(null);
const nlFontOpen = ref(false);
const nlFontRef = ref<HTMLElement | null>(null);
const pageSizeOptions = [
  { value: "A4V", label: "A4 竖向（210×297mm）" },
  { value: "A4H", label: "A4 横向（297×210mm）" },
  { value: "A5", label: "A5（148×210mm）" },
  { value: "custom", label: "自定义尺寸" },
];
const pageSizeLabel = computed(() => pageSizeOptions.find((o) => o.value === pageMode.value)?.label || "");

// 可选字体（默认 Calibri）
const fontOptions = [
  { value: "Calibri", label: "Calibri" },
  { value: "Arial", label: "Arial" },
  { value: "微软雅黑", label: "微软雅黑" },
  { value: "黑体", label: "黑体" },
  { value: "宋体", label: "宋体" },
  { value: "Times New Roman", label: "Times New Roman" },
  { value: "等线", label: "等线" },
  { value: "楷体", label: "楷体" },
  { value: "仿宋", label: "仿宋" },
];

// 文字水印
const previewPageRef = ref<HTMLElement | null>(null);
const watermark = reactive({
  enabled: false,
  text: "",
  font: "Calibri", // 字体
  fontSize: 36, // pt
  weight: 0, // 0-10 描边粗细
  opacity: 0.3, // 0-1
  rotation: 0, // 度
  color: "#888888",
  x: 0.5, // 0-1 页面比例
  y: 0.5,
});

// 图片名称标注（按每张图片文件名在底部加文字）
const nameLabel = reactive({
  enabled: false,
  font: "Calibri", // 字体
  fontSize: 10, // pt
  weight: 0, // 0-10 描边粗细
  opacity: 1, // 0-1
  color: "#333333",
  padding: 3, // 距底部 mm
  stripExt: true, // 是否去掉扩展名
});

function displayName(name: string): string {
  return nameLabel.stripExt ? name.replace(/\.[^.]+$/, "") : name;
}

// ============ 状态 ============
const generating = ref(false);
const showResult = ref(false);
const resultFiles = ref<string[]>([]);
const skipped = ref<string[]>([]);

// ============ 预览 ============
const previewVisible = ref(false);
const previewImages = ref<string[]>([]);
const previewIndex = ref(0);
const previewLoading = ref(false);

// ============ 目录选择弹窗 ============
const pickerVisible = ref(false);
const pickerDrives = ref<Drive[]>([]);
const pickerFiles = ref<FileItem[]>([]);
const pickerPath = ref("");
const pickerLoading = ref(false);

// ============ 计算属性 ============
const perPage = computed(() => Math.max(1, rows.value * cols.value));

const pageDims = computed(() => {
  if (pageMode.value === "custom") return { w: customW.value, h: customH.value };
  if (pageMode.value === "A5") return { w: 148, h: 210 };
  if (pageMode.value === "A4H") return { w: 297, h: 210 };
  return { w: 210, h: 297 };
});
const pageAspect = computed(() => pageDims.value.w / pageDims.value.h);

// 水印字号占页面宽度的比例（pt -> 页面宽度像素比例），用于预览以 cqw 单位渲染
const wmFontFrac = computed(() => (watermark.fontSize * 25.4) / (72 * pageDims.value.w));

const wmPreviewStyle = computed(() => ({
  left: `${(watermark.x * 100).toFixed(2)}%`,
  top: `${(watermark.y * 100).toFixed(2)}%`,
  transform: `translate(-50%, -50%) rotate(${watermark.rotation}deg)`,
  fontSize: `calc(${(wmFontFrac.value * 100).toFixed(4)} * 1cqw)`,
  color: watermark.color,
  opacity: watermark.opacity,
  // 用描边模拟粗细，em 相对字号，与后端 stroke 比例一致
  WebkitTextStrokeWidth: `${(watermark.weight * 0.05).toFixed(3)}em`,
  WebkitTextStrokeColor: watermark.color,
  fontFamily: watermark.font,
}));

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${cols.value}, 1fr)`,
  gridTemplateRows: `repeat(${rows.value}, 1fr)`,
  // 间距按页面宽度的百分比，使预览与后端 mm 间距比例一致
  gap: `${((gap.value / pageDims.value.w) * 100).toFixed(3)}%`,
}));

const outputSummary = computed(() => {
  const total = selectedImages.length;
  if (!total) return "请先选择图片";
  if (mode.value === "multiple" && groupCount.value >= 1) {
    const cnt = Math.ceil(total / groupCount.value);
    return `将生成 ${cnt} 个 PDF（每组 ${groupCount.value} 张）`;
  }
  const pages = Math.ceil(total / perPage.value);
  return `将生成 1 个 PDF（共 ${pages} 页）`;
});

// ============ 工具函数 ============
function dirOf(p: string): string {
  const i = Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"));
  return i < 0 ? "" : p.slice(0, i);
}
function tsName(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `图片合并_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

// ============ 主浏览器方法 ============
async function loadDrives() {
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/drives`);
    if (resp.data.success) drives.value = resp.data.data;
  } catch (e) {
    console.error("加载磁盘失败:", e);
  }
}

async function navigateTo(path: string) {
  if (!path) {
    goHome();
    return;
  }
  loading.value = true;
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/list`, { params: { path } });
    if (resp.data.success) {
      files.value = resp.data.data;
      currentPath.value = resp.data.path || path;
      inputPath.value = currentPath.value;
      setupThumbnailObserver();
    } else {
      files.value = [];
    }
  } catch (e) {
    console.error("加载目录失败:", e);
    files.value = [];
  } finally {
    loading.value = false;
  }
}

function goUp() {
  if (!currentPath.value) return;
  const parent = currentPath.value.replace(/[\\/][^\\/]+$/, "");
  if (parent && parent !== currentPath.value) navigateTo(parent);
  else goHome();
}

function goHome() {
  currentPath.value = "";
  inputPath.value = "";
  files.value = [];
  loadDrives();
}

async function loadThumbnail(path: string) {
  if (thumbnails.value[path]) return;
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/thumbnail`, { params: { path } });
    if (resp.data.success) thumbnails.value[path] = resp.data.data;
  } catch {
    /* skip */
  }
}

function setupThumbnailObserver() {
  thumbnailObserver?.disconnect();
  thumbnailObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const el = entry.target as HTMLElement;
          const path = el.dataset.path;
          if (path) loadThumbnail(path);
          thumbnailObserver?.unobserve(el);
        }
      }
    },
    { root: null, rootMargin: "200px", threshold: 0 }
  );
  nextTick(() => {
    if (!fileGridRef.value) return;
    const items = fileGridRef.value.querySelectorAll<HTMLElement>(".file-item.is-image");
    items.forEach((el) => thumbnailObserver?.observe(el));
  });
}

function toggleSelect(f: FileItem) {
  if (f.isDir || !f.isImage) return;
  if (selectedSet.has(f.path)) {
    removeByPath(f.path);
    saveOrder();
  } else {
    selectedImages.push({ path: f.path, name: f.name });
    selectedSet.add(f.path);
    loadSelectedThumb(f.path);
    reorderBySaved(currentPath.value);
    saveOrder();
  }
}

function selectAllImages() {
  files.value
    .filter((f) => f.isImage)
    .forEach((f) => {
      if (!selectedSet.has(f.path)) {
        selectedImages.push({ path: f.path, name: f.name });
        selectedSet.add(f.path);
        loadSelectedThumb(f.path);
      }
    });
  reorderBySaved(currentPath.value);
  saveOrder();
}

function sortByName() {
  selectedImages.sort((a, b) => a.name.localeCompare(b.name, "zh"));
  saveOrder();
}

function clearSelected() {
  selectedImages.splice(0, selectedImages.length);
  selectedSet.clear();
}

function removeByPath(p: string) {
  const i = selectedImages.findIndex((s) => s.path === p);
  if (i >= 0) selectedImages.splice(i, 1);
  selectedSet.delete(p);
  saveOrder();
}

async function loadSelectedThumb(path: string) {
  if (selectedThumbs[path]) return;
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/thumbnail`, { params: { path } });
    if (resp.data.success) selectedThumbs[path] = resp.data.data;
  } catch {
    /* skip */
  }
}

// 拖拽排序
let dragIndex = -1;
function onDragStart(i: number) {
  dragIndex = i;
}
function onDrop(i: number) {
  if (dragIndex < 0 || dragIndex === i) return;
  const [m] = selectedImages.splice(dragIndex, 1);
  selectedImages.splice(i, 0, m);
  dragIndex = -1;
  saveOrder();
}

// 在预览页上拖拽水印位置
function startWmDrag() {
  const pageEl = previewPageRef.value;
  if (!pageEl) return;
  const rect = pageEl.getBoundingClientRect();
  const move = (ev: MouseEvent) => {
    let x = (ev.clientX - rect.left) / rect.width;
    let y = (ev.clientY - rect.top) / rect.height;
    x = Math.min(1, Math.max(0, x));
    y = Math.min(1, Math.max(0, y));
    watermark.x = x;
    watermark.y = y;
  };
  const up = () => {
    window.removeEventListener("mousemove", move);
    window.removeEventListener("mouseup", up);
  };
  window.addEventListener("mousemove", move);
  window.addEventListener("mouseup", up);
}

// 预览已选图片（大图）
async function openPreviewImage(path: string) {
  previewVisible.value = true;
  previewLoading.value = true;
  previewIndex.value = 0;
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/preview`, { params: { path } });
    previewImages.value = [resp.data.data];
  } catch (e) {
    console.error("加载预览失败:", e);
    previewImages.value = [];
  } finally {
    previewLoading.value = false;
  }
}

// ============ 目录选择弹窗 ============
async function openPicker() {
  pickerVisible.value = true;
  await loadPickerDrives();
}
async function loadPickerDrives() {
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/drives`);
    if (resp.data.success) pickerDrives.value = resp.data.data;
  } catch {
    /* skip */
  }
}
async function pickerNavigate(path: string) {
  pickerLoading.value = true;
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/list`, { params: { path } });
    if (resp.data.success) {
      pickerFiles.value = resp.data.data;
      pickerPath.value = resp.data.path || path;
    }
  } catch {
    /* skip */
  } finally {
    pickerLoading.value = false;
  }
}
function pickerGoUp() {
  if (!pickerPath.value) {
    pickerFiles.value = [];
    return;
  }
  const parent = pickerPath.value.replace(/[\\/][^\\/]+$/, "");
  if (parent && parent !== pickerPath.value) pickerNavigate(parent);
  else {
    pickerPath.value = "";
    pickerFiles.value = [];
    loadPickerDrives();
  }
}
function pickerSelectFolder() {
  if (pickerPath.value) outputDir.value = pickerPath.value;
  pickerVisible.value = false;
}

// ============ 生成 ============
async function generatePdf() {
  if (!selectedImages.length) return;
  generating.value = true;
  try {
    const dir = outputDir.value || (selectedImages.length ? dirOf(selectedImages[0].path) : "");
    const name = fileName.value || tsName();
    const payload = {
      image_paths: selectedImages.map((s) => s.path),
      image_names: selectedImages.map((s) => s.name),
      output_dir: dir,
      output_name: name,
      page_size: pageMode.value,
      page_width_mm: customW.value,
      page_height_mm: customH.value,
      margin_mm: margin.value,
      gap_mm: gap.value,
      rows: rows.value,
      cols: cols.value,
      mode: mode.value,
      group_count: groupCount.value,
      watermark: watermark.enabled
        ? {
            text: watermark.text,
            x: watermark.x,
            y: watermark.y,
            font: watermark.font,
            font_size_pt: watermark.fontSize,
            weight: watermark.weight,
            opacity: watermark.opacity,
            rotation: watermark.rotation,
            color: watermark.color,
          }
        : null,
      name_label: nameLabel.enabled
        ? {
            font: nameLabel.font,
            font_size_pt: nameLabel.fontSize,
            weight: nameLabel.weight,
            opacity: nameLabel.opacity,
            color: nameLabel.color,
            padding_mm: nameLabel.padding,
            strip_ext: nameLabel.stripExt,
          }
        : null,
    };
    const resp = await apiClient.post(`${API_BASE}/api/file-browser/images-to-pdf`, payload);
    if (resp.data.success) {
      resultFiles.value = resp.data.data.files || [];
      skipped.value = resp.data.data.skipped || [];
      showResult.value = true;
    } else {
      alert(resp.data.message || "生成失败");
    }
  } catch (e: any) {
    console.error(e);
    alert("生成失败：" + (e?.message || e));
  } finally {
    generating.value = false;
  }
}

function openPath(p: string) {
  apiClient.get(`${API_BASE}/api/file-browser/open`, { params: { path: p } });
}
function openFirstResult() {
  if (resultFiles.value.length) openPath(resultFiles.value[0]);
  showResult.value = false;
}

function onDocClick(e: MouseEvent) {
  const t = e.target as Node;
  if (pageSizeRef.value && !pageSizeRef.value.contains(t)) pageSizeOpen.value = false;
  if (wmFontRef.value && !wmFontRef.value.contains(t)) wmFontOpen.value = false;
  if (nlFontRef.value && !nlFontRef.value.contains(t)) nlFontOpen.value = false;
}

onMounted(() => {
  loadDrives();
  loadFavorites();
  loadOrder();
  loadBrowseFav();
  loadConfigSilent();
  document.addEventListener("click", onDocClick);
});

onUnmounted(() => {
  thumbnailObserver?.disconnect();
  thumbnailObserver = null;
  document.removeEventListener("click", onDocClick);
});
</script>

<style scoped>
.pdf-tool {
  display: flex;
  gap: 8px;
  min-height: calc(83vh - 20px);
  margin-top: 20px;
  margin-bottom: 40px;
}
.col-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.col-config {
  flex: 0 0 340px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 卡片通用 */
.browser-card,
.selected-card,
.config-card {
  position: relative;
  z-index: 0;
  background: rgba(255, 255, 255, 0.55);

  border-radius: 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 10px;
}
/* 下拉展开时提升所在卡片层级，避免被后续卡片遮挡 */
.config-card.z-top { z-index: 20; }

/* 地址栏 */
.addr-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.55);
  border-radius: 12px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  margin-bottom: 8px;
}
.nav-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #666;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
  flex-shrink: 0;
}
.nav-btn:hover:not(:disabled) { background: rgba(0, 0, 0, 0.06); color: #333; }
.nav-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.go-btn { background: rgba(0, 122, 255, 0.08); color: #007aff; }
.go-btn:hover { background: rgba(0, 122, 255, 0.15) !important; }
.addr-input-wrap { flex: 1; }
.addr-input {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #1d1d1f;
  padding: 6px 0px;
}
.addr-input::placeholder { color: rgba(60, 60, 67, 0.25); }

/* 浏览器主体 */
.browser-body {
  flex: 1;
  display: flex;
  gap: 8px;
  min-height: 0;
  height: 320px;
}
.drive-panel {

  flex-shrink: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  scrollbar-width: thin;
  scrollbar-color: rgba(180, 180, 180, 0.35) transparent;
}
.drive-panel::-webkit-scrollbar { width: 8px; }
.drive-panel::-webkit-scrollbar-thumb { background: rgba(180, 180, 180, 0.35); border-radius: 4px; }
.panel-title { font-size: 11px; font-weight: 650; color: rgba(60, 60, 67, 0.3); text-transform: uppercase; letter-spacing: 0.4px; padding: 0 4px 4px; }
.drive-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
}
.drive-item:hover { background: rgba(0, 122, 255, 0.06); }
.drive-item.active { background: rgba(0, 122, 255, 0.1); }
.drive-icon { color: #6c5ce7; flex-shrink: 0; }
.drive-info { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 0; }
.drive-letter { font-size: 13px; font-weight: 600; color: #1d1d1f; }
.drive-size { font-size: 10px; color: #999; }
.drive-empty { font-size: 12px; color: #bbb; text-align: center; padding: 20px 0; }

.file-panel {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(180, 180, 180, 0.35) transparent;
}
.file-panel::-webkit-scrollbar { width: 10px; }
.file-panel::-webkit-scrollbar-thumb { background: rgba(180, 180, 180, 0.35); border-radius: 4px; }
.file-loading, .file-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 100%;
  color: #bbb;
  font-size: 13px;
  text-align: center;
}
.spinner {
  width: 22px; height: 22px;
  border: 2.5px solid rgba(0, 122, 255, 0.15);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
  gap: 8px;
}
.file-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 6px 8px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1.5px solid transparent;
}
.file-item:hover { background: rgba(0, 122, 255, 0.04); }
.file-item.selected { background: rgba(0, 122, 255, 0.1); border-color: rgba(0, 122, 255, 0.3); }
.file-icon { color: #8e8e93; }
.dir-icon { color: #007aff; }
.file-thumb {
  width: 44px; height: 44px;
  border-radius: 8px;
  overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  background: rgba(0, 0, 0, 0.03);
}
.file-thumb img { width: 100%; height: 100%; object-fit: cover; }
.thumb-loading { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
.thumb-spinner {
  width: 16px; height: 16px;
  border: 2px solid rgba(0, 122, 255, 0.15);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
.file-name { font-size: 12px; color: #1d1d1f; text-align: center; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.3; }

/* 浏览器底部 */
.browser-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.sel-count { font-size: 12px; color: #666; font-weight: 500; }

/* 已选图片条 */
.selected-card { flex: 1; min-height: 120px; display: flex; flex-direction: column; }
.selected-head { font-size: 12px; color: #888; margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.thumb-size-ctrl { display: inline-flex; align-items: center; gap: 6px; }
.thumb-size-ctrl label { font-size: 11px; color: #999; }
.thumb-size-ctrl .range-val { font-size: 11px; color: #007aff; min-width: 36px; text-align: right; }
.thumb-size-ctrl input[type="range"] { width: 100px; }
.selected-strip {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-content: flex-start;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(180, 180, 180, 0.35) transparent;
}
.selected-strip::-webkit-scrollbar { width: 8px; }
.selected-strip::-webkit-scrollbar-thumb { background: rgba(180, 180, 180, 0.35); border-radius: 4px; }
.sel-thumb {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.04);
  cursor: grab;
  border: 1.5px solid rgba(0, 122, 255, 0.15);
  flex: 0 0 auto;
}
.sel-thumb:active { cursor: grabbing; }
.sel-thumb img { width: 100%; height: 100%; object-fit: cover; }
.sel-no {
  position: absolute;
  left: 3px; top: 3px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  padding: 0 5px;
  border-radius: 8px;
}
.sel-actions {
  position: absolute;
  right: 3px; top: 3px;
  display: flex;
  gap: 3px;
  opacity: 0;
  transition: opacity 0.15s;
}
.sel-thumb:hover .sel-actions { opacity: 1; }
.sel-act {
  width: 18px; height: 18px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.9);
  color: #555;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer;
}
.sel-act.del { color: #ff3b30; }
.sel-act:hover { background: #fff; }
.sel-empty { font-size: 12px; color: #bbb; padding: 20px 4px; }

/* 配置卡片 */
.config-title { font-size: 13px; font-weight: 650; color: #444; margin-bottom: 10px; }
.rc-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
.rc-row:last-child { margin-bottom: 0; }
.rc-row label { font-size: 12px; color: #888; min-width: 38px; }
.num-input {
  width: 64px;
  padding: 6px 8px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  font-size: 13px;
  outline: none;
  background: rgba(255, 255, 255, 0.7);
  box-sizing: border-box;
}
.num-input:focus { border-color: rgba(0, 122, 255, 0.3); box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.08); }
.num-input.full { width: 100%; }

/* 版式预览 */
.preview-page {
  width: 100%;
  max-height: 320px;
  margin: 10px 0;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.1);
  border-radius: 6px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  display: flex;
  position: relative;
  container-type: inline-size;
}
.preview-grid {
  flex: 1;
  display: grid;
  gap: 2px;
  padding: 2px;
  background: #f0f0f0;
}
.preview-cell {
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  min-height: 0;
}
.preview-cell.empty { background: #fafafa; }
.preview-cell { position: relative; }
.preview-cell img { width: 100%; height: 100%; object-fit: contain; }
.cell-label {
  position: absolute;
  left: 0; right: 0; bottom: 2px;
  text-align: center;
  font-size: 10px;
  line-height: 1.2;
  font-weight: 600;
  padding: 0 2px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  pointer-events: none;
}

/* 水印叠加层 */
.wm-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.wm-text {
  position: absolute;
  pointer-events: auto;
  cursor: grab;
  user-select: none;
  white-space: nowrap;
  font-weight: 600;
  line-height: 1;
  text-shadow: 0 1px 2px rgba(255, 255, 255, 0.6);
  padding: 2px 4px;
}
.wm-text:active { cursor: grabbing; }

.preview-note { font-size: 11px; color: #999; text-align: center; }

/* 水印表单控件 */
.switch-row { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #444; cursor: pointer; margin-bottom: 10px; }
.switch-row input { width: 15px; height: 15px; accent-color: #007aff; }
.range-input { flex: 1; accent-color: #007aff; }
.range-val { font-size: 12px; color: #666; min-width: 34px; text-align: right; }
.color-input { width: 36px; height: 26px; padding: 0; border: 1px solid rgba(0, 0, 0, 0.1); border-radius: 6px; background: none; cursor: pointer; }
.hint-text { font-size: 11px; color: #999; flex: 1; }
.switch-mini { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: #666; cursor: pointer; }
.switch-mini input { width: 14px; height: 14px; accent-color: #007aff; }

/* 美化下拉框（参考 SpeedTest，主色改为蓝） */
.custom-select { position: relative; }
.select-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 9px 14px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.85), rgba(245, 245, 247, 0.95));
  font-size: 13px;
  font-weight: 550;
  color: #1d1d1f;
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.34, 1.4, 0.64, 1);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 2px 8px rgba(0, 0, 0, 0.06);
  user-select: none;
}
.select-trigger:hover {
  border-color: rgba(0, 122, 255, 0.3);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset, 0 4px 14px rgba(0, 122, 255, 0.14);
}
.select-trigger.open {
  border-color: rgba(0, 122, 255, 0.45);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.15), 0 1px 0 rgba(255, 255, 255, 1) inset, 0 6px 20px rgba(0, 122, 255, 0.12);
}
.select-trigger.sm { padding: 6px 12px; font-size: 12px; min-width: 150px; }
.rc-row .custom-select { flex: 0 0 auto; }
.chevron { color: #007aff; transition: transform 0.25s cubic-bezier(0.34, 1.4, 0.64, 1); flex-shrink: 0; }
.chevron.open { transform: rotate(180deg); }
.dropdown-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 100;
  max-height: 140px;
  overflow-y: auto;
  padding: 4px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 0.5px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.04);
}
.dropdown-item {
  padding: 9px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 550;
  color: #2d3436;
  cursor: pointer;
  transition: all 0.15s;
}
.dropdown-panel::-webkit-scrollbar { width: 6px; }
.dropdown-panel::-webkit-scrollbar-thumb { background: rgba(0, 122, 255, 0.3); border-radius: 3px; }
.dropdown-panel::-webkit-scrollbar-thumb:hover { background: rgba(0, 122, 255, 0.5); }
.dropdown-item:hover { background: rgba(0, 122, 255, 0.08); color: #007aff; }
.dropdown-item.selected { background: rgba(0, 122, 255, 0.12); color: #007aff; font-weight: 650; }
.dropdown-enter-active { transition: all 0.22s cubic-bezier(0.34, 1.4, 0.64, 1); }
.dropdown-leave-active { transition: all 0.16s ease-in; }
.dropdown-enter-from,
.dropdown-leave-to { opacity: 0; transform: translateY(-6px) scale(0.96); }

/* 输出设置 */
.mode-row { display: flex; gap: 16px; margin-bottom: 10px; }
.radio { font-size: 13px; color: #444; display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.field { margin-bottom: 10px; }
.field label { display: block; font-size: 11px; color: #999; margin-bottom: 4px; }
.dir-row { display: flex; gap: 6px; align-items: center; }
.dir-row .num-input { flex: 1; }
.star-btn { padding: 6px 10px; font-size: 15px; line-height: 1; }
.star-btn.active { color: #ffb400; border-color: rgba(255, 180, 0, 0.5); background: rgba(255, 180, 0, 0.1); }
.star-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.fav-wrap { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; }
.fav-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 4px 8px;
  border-radius: 8px;
  background: rgba(0, 122, 255, 0.08);
  border: 1px solid transparent;
  font-size: 11px;
  color: #444;
  cursor: pointer;
  transition: all 0.15s;
}
.fav-chip:hover { background: rgba(0, 122, 255, 0.14); }
.fav-chip.selected { border-color: #007aff; background: rgba(0, 122, 255, 0.16); color: #007aff; }
.fav-path { max-width: 230px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fav-del { color: #c0392b; font-weight: 700; padding: 0 2px; border-radius: 4px; }
.fav-del:hover { background: rgba(192, 57, 43, 0.15); }
.summary { font-size: 12px; color: #007aff; background: rgba(0, 122, 255, 0.06); padding: 8px 10px; border-radius: 8px; margin: 6px 0 10px; }
.gen-btn {
  width: 100%;
  padding: 11px;
  border-radius: 12px;
  border: none;
  background: #007aff;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.gen-btn:hover:not(:disabled) { background: #0066d6; }
.gen-btn:active:not(:disabled) { transform: scale(0.98); }
.gen-btn:disabled { opacity: 0.4; cursor: not-allowed; }

/* 按钮 */
.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 10px;
  border: none;
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
  font-size: 12px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.15s;
}
.tool-btn:hover:not(:disabled) { background: rgba(0, 122, 255, 0.15); }
.tool-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.select-all-btn { background: rgba(52, 199, 89, 0.06); color: #34c759; }
.select-all-btn:hover { background: rgba(52, 199, 89, 0.12) !important; }
.deselect-btn { background: rgba(255, 59, 48, 0.06); color: #ff3b30; }
.deselect-btn:hover { background: rgba(255, 59, 48, 0.12) !important; }

/* 预览弹窗 */
.preview-body { position: relative; display: flex; align-items: center; justify-content: center; min-height: 200px; }
.spinner-box { display: flex; align-items: center; justify-content: center; min-height: 200px; }
.preview-img { max-width: 80vw; max-height: 65vh; object-fit: contain; border-radius: 8px; display: block; }

/* 目录选择弹窗 */
.picker { display: flex; flex-direction: column; gap: 8px; }
.picker-body { display: flex; gap: 8px; height: 320px; }
.picker-current { font-size: 11px; color: #999; word-break: break-all; }

/* 结果弹窗 */
.result-body { padding: 4px 0; }
.result-ok { font-size: 14px; color: #34c759; font-weight: 600; margin: 0 0 10px; }
.result-list { display: flex; flex-direction: column; gap: 6px; max-height: 260px; overflow-y: auto; }
.result-item { display: flex; align-items: center; gap: 8px; font-size: 12px; padding: 6px 8px; background: rgba(0, 0, 0, 0.02); border-radius: 8px; }
.result-path { flex: 1; color: #555; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.result-skip { font-size: 12px; color: #ff9500; margin-top: 10px; }

/* 地址栏收藏按钮 */
.nav-btn.star-btn {
  font-size: 16px;
  line-height: 1;
  color: #c9c9ce;
  background: rgba(0, 0, 0, 0.03);
  border: 1px solid rgba(0, 0, 0, 0.08);
}
.nav-btn.star-btn.active {
  color: #ffb400;
  background: rgba(255, 180, 0, 0.12);
  border-color: rgba(255, 180, 0, 0.4);
}
.nav-btn.star-btn:disabled { opacity: 0.4; cursor: not-allowed; }

/* 文件浏览器收藏目录（卡片底部） */
.browse-fav {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(0, 0, 0, 0.06);
  flex-wrap: wrap;
}
.bfav-title { font-size: 11px; color: #999; white-space: nowrap; }
.bfav-list { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.bfav-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 240px;
  padding: 3px 6px 3px 9px;
  background: rgba(0, 122, 255, 0.08);
  border: 1px solid rgba(0, 122, 255, 0.2);
  border-radius: 14px;
  cursor: pointer;
  font-size: 11px;
  color: #007aff;
  transition: background 0.15s, border-color 0.15s;
}
.bfav-chip:hover { background: rgba(0, 122, 255, 0.14); }
.bfav-chip.selected { background: rgba(0, 122, 255, 0.22); border-color: rgba(0, 122, 255, 0.45); }
.bfav-path { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 190px; }
.bfav-del { color: #ff3b30; font-weight: 700; padding: 0 2px; line-height: 1; }
.bfav-del:hover { color: #d70015; }

/* 配置管理 */
.config-mgr {
  background: linear-gradient(135deg, rgba(0, 122, 255, 0.06), rgba(0, 122, 255, 0.02));
}
.cfg-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 6px; }
.cfg-name-input {
  flex: 1;
  min-width: 0;
  border: 0.5px solid rgba(0, 0, 0, 0.12);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.7);
  padding: 5px 8px;
  font-size: 12px;
  color: #1d1d1f;
  outline: none;
}
.cfg-name-input:focus { border-color: rgba(0, 122, 255, 0.5); }
.cfg-msg { font-size: 12px; color: #007aff; font-weight: 500; margin-bottom: 6px; }
.cfg-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 200px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(180, 180, 180, 0.35) transparent;
}
.cfg-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.6);
  border: 0.5px solid rgba(0, 0, 0, 0.06);
  border-radius: 9px;
}
.cfg-item-name {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: #1d1d1f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cfg-item-time { font-size: 10px; color: #999; white-space: nowrap; }
.cfg-item-acts { display: inline-flex; gap: 4px; flex-shrink: 0; }
.cfg-act {
  border: none;
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 7px;
  cursor: pointer;
  transition: background 0.15s;
}
.cfg-act:hover { background: rgba(0, 122, 255, 0.2); }
.cfg-act.del { background: rgba(255, 59, 48, 0.1); color: #ff3b30; padding: 3px 8px; font-weight: 700; }
.cfg-act.del:hover { background: rgba(255, 59, 48, 0.2); }
</style>

<style>
.pdf-preview-modal .modal-content { max-height: 75vh; padding: 0; }
</style>
