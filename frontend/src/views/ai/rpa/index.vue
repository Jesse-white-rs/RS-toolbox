<template>
  <NewPage>
    <template #content>

      <!-- 刷新动画 -->
      <div v-if="loading" class="loading-container">
        <iosLoading />
      </div>
      <!-- 工具列表 -->
      <div v-else class="rpa-tools-list">
        <TransitionGroup name="tool-item" appear>
          <Item
            v-for="tool in tools"
            :key="tool._id"
            :title="tool.rpa_name"
            :btnName="'打开'"
            :handleClick="() => openToolModal(tool)"
          >
          </Item>
        </TransitionGroup>

        <Transition name="no-tools" appear>
          <div v-if="!tools.length" class="no-tools-message">
            暂无可用 RPA 工具（这个情况下请尝试多点击刷新按钮）
            <GlassBtn class="refresh-btn" :text="'刷新'" @click="fetchRpaTools" />
          </div>
        </Transition>
        <!-- 工具模态框 -->
        <Modal
          v-model:visible="toolModalVisible"
          :title="currentTool?.rpa_name || 'RPA 执行'"
          :confirm-text="'执行'"
          :show-footer="true"
          @confirm="executeCurrentTool"
          
        >
          <div class="modal-content" v-show="!tasking">
            <div v-if="currentTool">
              <div
                v-for="label in currentTool.file_path || []"
                :key="'file-' + label"
                class="file-item"
              >
                <div class="file-label">
                  <span class="label-text">{{ label }}：</span>
                  <span class="file-path">{{
                    modalSelectedFiles[label] || "未选择"
                  }}</span>
                </div>
                <GlassBtn
                  :text="'选择文件'"
                  @click="() => triggerFileInput(label)"
                />
              </div>
              <div
                v-for="label in currentTool.folder_path || []"
                :key="'folder-' + label"
                class="folder-item"
              >
                <div class="folder-label">
                  <span class="label-text">{{ label }}：</span>
                  <span class="folder-path">{{
                    modalSelectedFolders[label] || "未选择"
                  }}</span>
                </div>
                <GlassBtn
                  :text="'选择文件夹'"
                  @click="() => triggerFolderInput(label)"
                />
              </div>
            </div>

            <el-form
              label-width="120px"
              label-position="left"
              class="input-form"
            >
              <el-form-item
                v-for="lbl in modalInputLabels"
                :key="lbl"
                :label="lbl"
              >
                <el-input
                  v-model="modalInputValues[lbl]"
                  placeholder="请输入"
                  @keyup.enter="executeCurrentTool"
                  clearable
                />
              </el-form-item>
            </el-form>

         
          </div>
          <div v-show="tasking" class="tasking-container">
            <catLoading />
          </div>
        </Modal>
        <!-- 结果模态框 -->
        <Modal v-model:visible="resultModalVisible" :title="resultModalTitle">
          <div class="result-message">
            {{ resultModalMessage }}
          </div>

          <div class="result-path">{{ resultModalContent }}</div>
          <div class="result-buttons">
            <GlassBtn :text="'打开'" @click="openFile()" />
            <GlassBtn :text="'保存'" @click="saveImage()" />
          </div>
        </Modal>
        <!-- 鼎恒p图模态框 -->
         <Modal v-model:visible="DHconfirmModalVisible" :title="resultModalTitle">
          <div v-if="DHeditedImageUrl" class="image-container">
            <div class="operation-buttons">
              
              <GlassBtn style="width: 100px; margin-left: 10px;" :text="'保存图片'" @click="DHopenImage()" />
              <GlassBtn style="width: 100px; margin-left: 10px;" :text="'重新P图'" @click="DHreEdit()" />
              <GlassBtn style="width: 100px; margin-left: 10px;" :text="'一键替换'" @click="ReplaceImg()" />

            </div>
            <img :src="DHeditedImageUrl" alt="p图后的图片" class="generated-image" />
           
          </div>
          <div v-else-if="DHpicTasking" class="loading-container">
            <catLoading />
         
          </div>
          <div v-else class="edit-controls">
            <div class="result-message">
              {{ resultModalMessage }}
            </div>

            <div class="result-path">{{ resultModalContent }}</div>
            <div class="result-path">
              经计算，发现净重相差0.5kg
            </div>
            <div class="result-path">
            我想p成这个数值（可选）:
            </div>

            <el-input v-model="DHconfirmModalInput"></el-input>
            <div class="confirm-buttons">
              <GlassBtn :text="'净重'" @click="DHpic(true)" />
              <GlassBtn :text="'皮重'" @click="DHpic(false)" />
            </div>
          </div>
          </Modal>
      </div>
      <!-- 底部固定切换栏 -->
      <Transition name="toggle-bar" appear>
        <div class="toggle-container">
          <ToggleBar v-model="companyName" :items="companyItems" @change="fetchRpaTools" />
        </div>
      </Transition>
    </template>
  </NewPage>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import axios from "axios";
import NewPage from "../../../components/newPage/index.vue";
import Item from "../../../components/item/index.vue";
import Modal from "../../../components/Modal/index.vue";
import GlassBtn from "../../../components/glassBtn/index.vue";
import catLoading from "../../../components/catLoading/index.vue";
import iosLoading from "../../../components/loading/index.vue";
import glassMessage from "../../../components/GlassMessage/glassMessage";
import ToggleBar from "../../../components/toggleBar.vue";

type RpaTool = {
  rpa_name: string;
  rpa_en_name: string;
  need_inputs: string | string[];
  _id: string;
  file_path?: string[];
  folder_path?: string[];
};

const API_BASE = "http://localhost:1494";

const companyName = ref("优兆");
const companyItems = ref([
  { label: "优兆", value: "优兆", icon: "catalog" },
  { label: "鼎恒", value: "鼎恒", icon: "catalog" }
]);
const loading = ref(false);
const tools = ref<RpaTool[]>([]);
const toolModalVisible = ref(false);
const currentTool = ref<RpaTool | null>(null);
const modalInputLabels = ref<string[]>([]);
const modalInputValues = reactive<Record<string, string>>({});
const modalSelectedFiles = reactive<Record<string, string>>({});
const modalSelectedFolders = reactive<Record<string, string>>({});
const resultModalVisible = ref(false);
const resultModalTitle = ref("");
const resultModalMessage = ref("");
const resultModalContent = ref("");
const tasking = ref(false);
const DHconfirmModalVisible = ref(false);
const DHconfirmModalInput = ref("");
const DHpicTasking = ref(false);
const DHresponseData = ref<any>(null); // 存储执行RPA工具后的响应数据
const DHfolderPath = ref(""); // 存储传入的文件夹路径（文件夹）
const DHeditedImageUrl = ref<string>(""); // 存储p图后的图片URL
const DHcurrentEditType = ref<"net" | "skin">("net"); // 当前p图类型
const DHcurrentValue = ref<string>(""); // 当前p图数值
const DHimagePath = ref<string>(""); // 当前需要被替换的原始图片完整路径（包含 N.W.jpg / T.W.jpg）

function getInputLabels(tool: RpaTool): string[] {
  const raw = tool.need_inputs;
  if (Array.isArray(raw)) return raw.map((s) => String(s));
  if (typeof raw === "string")
    return raw
      .split(/[,，\s]/)
      .map((s) => s.trim())
      .filter(Boolean);
  return [];
}

function openToolModal(tool: RpaTool) {
  currentTool.value = tool;
  modalInputLabels.value = getInputLabels(tool);
  Object.keys(modalInputValues).forEach((k) => delete modalInputValues[k]);
  modalInputLabels.value.forEach((lbl) => (modalInputValues[lbl] = ""));
  (tool.file_path || []).forEach((k) => (modalSelectedFiles[k] = ""));
  (tool.folder_path || []).forEach((k) => (modalSelectedFolders[k] = ""));
  toolModalVisible.value = true;
}

// 触发文件选择器
async function triggerFileInput(label: string) {
  const path = await window.electronAPI.selectFile({});
  if (path) modalSelectedFiles[label] = path;
}
// 触发文件夹选择器
async function triggerFolderInput(label: string) {
  const path = await window.electronAPI.selectFolder({});
  if (path) modalSelectedFolders[label] = path;
}
// 获取rpa工具列表
async function fetchRpaTools() {
  loading.value = true;
  try {
    const resp = await axios.post(
      `${API_BASE}/api/rpa/${encodeURIComponent(companyName.value)}`,
      {}
    );
    tools.value = (resp.data?.data || []).map((x: any, idx: number) => ({
      rpa_name: x.rpa_name,
      rpa_en_name: x.rpa_en_name,
      need_inputs: x.need_inputs,
      _id: `${x.rpa_name}-${idx}`,
      file_path: x.file_path || [],
      folder_path: x.folder_path || [],
    }));
  } catch (err) {
    console.error(err);
    tools.value = [];
  } finally {
    loading.value = false;
  }
}
// 执行rpa工具
async function executeCurrentTool() {
  try {
    if (!currentTool.value) return;
    const tool = currentTool.value;

    // 每次执行前重置两个模态框的状态，避免上一次的鼎恒状态影响本次结果
    resultModalVisible.value = false;
    DHconfirmModalVisible.value = false;
    DHeditedImageUrl.value = "";
    DHconfirmModalInput.value = "";

    // 收集输入
    // 收集第一个输入值并将其改为字符串格式
    let inputsObject: any = "";
    if (modalInputLabels.value.length > 0) {
      const firstLabel = modalInputLabels.value[0];
      inputsObject = modalInputValues[firstLabel] || "";
    }

    // ✅ 只取第一个 file_path / folder_path 值
    const payload = {
      rpa_en_name: tool.rpa_en_name,
      data: {
        file_path:
          tool.file_path && tool.file_path.length > 0
            ? modalSelectedFiles[tool.file_path[0]] || ""
            : "",
        folder_path:
          tool.folder_path && tool.folder_path.length > 0
            ? modalSelectedFolders[tool.folder_path[0]] || ""
            : "",
        inputs: inputsObject,
      },
    };
    tasking.value = true;
    const resp = await axios.post(`${API_BASE}/api/rpa/execute`, payload, {
      headers: { "Content-Type": "application/json" },
    });
    console.log(resp);
    if (resp.data?.code === 0) {
      tasking.value = false;
      toolModalVisible.value = false;
      resultModalVisible.value = true;
      resultModalTitle.value = "提示信息";
      resultModalMessage.value = "执行成功";
      resultModalContent.value = resp.data?.data || "无返回数据";
      // 额外情况
      if (resp.data?.data?.code === 20001 || resp.data?.data?.code === 20002) {
        resultModalTitle.value = "鼎恒RPA提示信息";
        resultModalVisible.value = false;
        DHconfirmModalVisible.value = true;
        
        // 保存响应数据和文件夹路径
        DHresponseData.value = resp.data?.data?.data;
        DHfolderPath.value = payload.data.folder_path; // 保存传入的文件夹路径
        
        if (resp.data?.data?.data?.flag) {
          resultModalContent.value =
            "计算总净重：" +
            resp.data?.data?.data?.GW_sum +
            "," +
            "电子秤显示净重：" +
            resp.data?.data?.data?.NW_lcd +
            "," +
            "电子秤显示毛重：" +
            resp.data?.data?.data?.GW_lcd +
            "," +
            "将要修改的皮重：" +
            resp.data?.data?.data?.should_TW +
            "," +
            "将要修改的净重：" +
            resp.data?.data?.data?.should_NW;
        }
        
        // 如果是20002，直接p净重
        if (resp.data?.data?.code === 20002) {
          DHpic(true);
        }
      }
    } else {
      tasking.value = false;
      glassMessage.error(resp.data?.message || "处理失败，请检查输入");
    }
  } catch (e) {
    tasking.value = false;
    glassMessage.error("后台处理异常");
  }
} 
// 鼎恒p图功能
const DHpic = async (isNetWeight: boolean) => {
  if (!DHresponseData.value || !DHfolderPath.value) {
    glassMessage.error("数据不完整，无法执行p图");
    return;
  }

  DHpicTasking.value = true;
  
  try {
    // 确定要p的数值和图片文件
    const valueToEdit = isNetWeight ? 
      (DHconfirmModalInput.value || DHresponseData.value.should_NW) : 
      (DHconfirmModalInput.value || DHresponseData.value.should_TW);
    
    const imageFileName = isNetWeight ? "N.W.jpg" : "T.W.jpg";
    const imagePath = `${DHfolderPath.value}\\${imageFileName}`;
    
    // 保存当前p图信息
    DHcurrentEditType.value = isNetWeight ? "net" : "skin";
    DHcurrentValue.value = valueToEdit;
    // 记录需要被替换的原始图片完整路径（带文件名），供后续 ReplaceImg 使用
    DHimagePath.value = imagePath;
    
    // 构建提示词
    const prompt =  `将秤上的${DHresponseData.value.NW_lcd}修改为${valueToEdit}` 
     
    // 准备FormData
    const formData = new FormData();
    formData.append('prompt', prompt);
    
    // 检查文件是否存在并读取为Blob
    let fileBuffer;
    try {
      fileBuffer = await window.electronAPI.readFileAsBlob(imagePath);
    } catch (error) {
      glassMessage.error(`图片文件不存在或无法读取: ${imagePath}`);
      return;
    }

    // 将ArrayBuffer转换为Blob
    const fileBlob = new Blob([fileBuffer], { type: 'image/jpeg' });
    const file = new File([fileBlob], imageFileName, { type: 'image/jpeg' });
    formData.append('imageFile', file);
    
    // 添加可选参数
    formData.append('n', '1');
    formData.append('size', '1024*1024'); // 输出分辨率1080*1920
    glassMessage.info(prompt)
    // 调用p图接口
    const response = await axios.post('http://192.168.24.77:8777/qwen/image/edit', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 300000, // 5分钟超时
    });

    if (response.data && response.data.data) {
      DHeditedImageUrl.value = response.data.data;
      glassMessage.success(`${isNetWeight ? "净重" : "皮重"}p图成功！`);
    } else {
      glassMessage.error("p图失败，请重试");
    }
    
  } catch (error: any) {
    console.error('p图错误:', error);
    if (error.response && error.response.data) {
      glassMessage.error(error.response.data.message || "p图失败，请稍后再试");
    } else {
      glassMessage.error("请求失败，请检查服务器连接");
    }
  } finally {
    DHpicTasking.value = false;
  }
};



// 鼎恒重新p图功能
const DHreEdit = () => {
  DHeditedImageUrl.value = "";
  DHconfirmModalInput.value = "";
};

// 鼎恒打开图片功能
const DHopenImage = () => {
  if (!DHeditedImageUrl.value) {
    glassMessage.error("没有可打开的图片");
    return;
  }
  
  // 调用openFile方法打开图片
  window.electronAPI.openFile(DHeditedImageUrl.value);
};

// 检查路径是否是图片
function isImage(filePath: string) {
  const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".bmp", ".svg"]; // 常见的图片扩展名
  const fileExtension = filePath.split(".").pop()?.toLowerCase() || ""; // 获取文件扩展名并转小写
  return imageExtensions.includes(`.${fileExtension}`);
}

// 保存图片的方法
async function saveImage() {
  if (resultModalContent.value && isImage(resultModalContent.value)) {
    try {
      const folderPath = await window.electronAPI.selectFolder({});
      if (folderPath) {
        const fileName = resultModalContent.value.split("\\").pop(); // 获取文件名
        const newPath = `${folderPath}\\${fileName}`;
        await window.electronAPI.saveFile(resultModalContent.value, newPath);
        glassMessage.success("图片保存成功！");
      } else {
        glassMessage.warning("未选择文件夹！");
      }
    } catch (error) {
      console.error(error);
      glassMessage.error("保存出错！");
    }
  } else {
    glassMessage.error("无效的路径！");
  }
}
// 打开文件的方法
async function openFile() {
  if (resultModalContent.value) {
    await window.electronAPI.openFile(resultModalContent.value);
  }
}
// 替换图片方法
const ReplaceImg = async () => {
  if (!DHeditedImageUrl.value) {
    glassMessage.error("没有可替换的图片，请先完成 p 图操作");
    return;
  }

  if (!DHimagePath.value) {
    glassMessage.error("原始图片路径缺失，无法执行替换");
    return;
  }

  try {
    const payload = {
      pic_url: DHeditedImageUrl.value,
      replace_file_path: DHimagePath.value,
    };

    const resp = await axios.post(`${API_BASE}/api/rpa/change-file`, payload, {
      headers: { "Content-Type": "application/json" },
    });

    if (resp.data?.code === 0) {
      glassMessage.success(resp.data?.message || "文件替换成功");
      // 替换成功后可以根据需要关闭弹窗或刷新数据
      // 这里选择仅提示成功
    } else {
      glassMessage.error(resp.data?.message || "文件替换失败");
    }
  } catch (error) {
    console.error("文件替换错误:", error);
    glassMessage.error("文件替换异常，请稍后再试");
  }
};
onMounted(() => {
  fetchRpaTools();
});
</script>

<style scoped>
.rpa-tools-header {
  padding: 5px;
  background-color: rgba(255, 255, 255, 0.218);
  border-radius: 20px;
  padding: 8px 20px;
  margin: 10px 10px;
  box-shadow: 1px 1px 10px rgba(211, 211, 211, 0.524);
}

.company-select-col {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 刷新按钮头部 */
.refresh-header {
  position: absolute;
  top: 15px;
  right: 20px;
  z-index: 1000;
}

.refresh-btn {
  margin: 0;
}

.loading-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 350px;
}

.rpa-tools-list {
  transition-duration: 0.5s;
}

.no-tools-message {
  color: #999;
  padding: 15px 20px;
  font-size: small;
}

.modal-content {
  min-width: 520px;
}

.file-item,
.folder-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.file-label,
.folder-label {
  flex: 1;
  min-width: 0;
  font-size: small;
  font-family: Arial, Helvetica, sans-serif;
}

.label-text {
  color: #666;
}

.file-path,
.folder-path {
  color: #333;
}

.input-form {
  margin-top: 8px;
}


.tasking-container {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
}

.result-message {
  color: rgb(0, 128, 255);
  font-weight: bolder;
  font-size: 18px;
}

.result-path {
  font-size: small;
  margin-top: 10px;
  width: 100%;
  font-family: Arial, Helvetica, sans-serif;
}

.result-buttons {
  display: flex;
  align-items: center;
  justify-content: left;
  margin-top: 5%;
}

/* 工具项列表动画 */
.tool-item-enter-active,
.tool-item-leave-active {
  transition: all 0.6s ease;
}

.tool-item-enter-from {
  opacity: 0;
  transform: translateY(30px);
}

.tool-item-enter-to {
  opacity: 1;
  transform: translateY(0);
}

.tool-item-move {
  transition: transform 0.6s ease;
}

/* 无工具提示动画 */
.no-tools-enter-active,
.no-tools-leave-active {
  transition: all 0.4s ease;
}

.no-tools-enter-from {
  opacity: 0;
  transform: scale(0.8);
}

.no-tools-enter-to {
  opacity: 1;
  transform: scale(1);
}

/* 鼎恒p图相关样式 */
.image-container {
  text-align: center;
  margin-bottom: 20px;
  overflow-y: scroll;
  height: 400px;
  /* 自定义滚动条样式 */
}

.image-container::-webkit-scrollbar {
  width: 20px;
}

.image-container::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 10px;
}

.image-container::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.161);
  border-radius: 10px;

  transition: background 0.3s ease;
}


.image-container::-webkit-scrollbar-corner {
  background: transparent;
}

.generated-image {
  max-width: 90%;
  height: auto;
  border-radius: 10px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.1);
  margin-bottom: 20px;
}

.operation-buttons {
  display: flex;
  justify-content: left;
  margin-bottom: 10px;
}

.edit-controls {
  padding: 10px;
}

.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}

/* 底部固定切换栏样式 */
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

  box-shadow: 0 8px 12px rgba(52, 52, 52, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

/* 切换栏动画 */
/* ================= Toggle Bar · Vision Pro 弹性动画 ================= */

.toggle-bar-enter-active {
  animation: toggleBarIn 1s forwards;
  will-change: transform, opacity;
}

/* 初始状态 */
.toggle-bar-enter-from {
  opacity: 0;
  transform: translateY(40px) translateX(-50%) scale(0.96);
}

.toggle-bar-enter-to {
  opacity: 1;
  transform: translateY(0) translateX(-50%) scale(1);
}

/* 🎯 核心弹性动画 */
@keyframes toggleBarIn {
  0% {
    opacity: 0;
    transform: translateY(40px) translateX(-50%) scale(0.26);
  }

  55% {
    opacity: 1;
    transform: translateY(-2px) translateX(-50%) scale(1.02);
  }

  75% {
    transform: translateY(2px) translateX(-50%) scale(0.995);
  }

  100% {
    transform: translateY(0) translateX(-50%) scale(1);
  }
}

</style>
