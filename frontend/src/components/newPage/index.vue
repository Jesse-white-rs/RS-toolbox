<template>
    <div>
        <!-- 全屏加载 -->
        <div v-show="loading" class="loading-fullscreen">
            <Rloading />
        </div>
        <!-- 页面内容 -->
        <div v-show="!loading" class="page-container">

            <el-scrollbar height="calc(100vh - 75px)" class="custom-scrollbar">
              
                <!-- 内容插槽 -->
                <slot name="content" />
            </el-scrollbar>
            <div class="copyright">
                <div class="quote" @click="openAbout" :title="'点击查看关于'">
                    <span class="quote-text">“{{ quote.text }}”</span>
                    <span v-if="quote.author" class="quote-author">—— {{ quote.author }}</span>
                </div>
                <button class="quote-refresh" @click.stop="refreshQuote" title="换一句名言">⟳</button>
            </div>

        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import Rloading from "../loading/index.vue";

const router = useRouter();

const openAbout = () => {
    router.push("/about");
};

defineProps<{
    header?: boolean;
    footer?: boolean;
}>();

// 控制loading显示
const loading = ref(false);

// 离线兜底名言（仅在网络接口不可用时使用，主数据来自网络接口）
const quotes = [
    { text: "生活就像一盒巧克力，你永远不知道下一颗是什么味道。", author: "《阿甘正传》" },
    { text: "种一棵树最好的时间是十年前，其次是现在。", author: "谚语" },
    { text: "保持饥饿，保持愚蠢。", author: "史蒂夫·乔布斯" },
    { text: "万物皆有裂痕，那是光照进来的地方。", author: "莱昂纳德·科恩" },
    { text: "世界上只有一种真正的英雄主义，那就是在认清生活真相之后依然热爱生活。", author: "罗曼·罗兰" },
    { text: "不要因为走得太远，而忘记为什么出发。", author: "纪伯伦" },
    { text: "今天不想跑，所以才去跑，这才是长距离跑者的思维方式。", author: "村上春树" },
    { text: "把每一个平凡的日子，过成限量版。", author: "佚名" },
    { text: "与其担心未来，不如努力现在。", author: "佚名" },
    { text: "再长的路，一步步也能走完；再短的路，不迈开双脚也无法到达。", author: "佚名" },
    { text: "愿你出走半生，归来仍是少年。", author: "佚名" },
    { text: "今天也要元气满满鸭！", author: "佚名" },
    { text: "路漫漫其修远兮，吾将上下而求索。", author: "屈原" },
    { text: "笑一笑，十年少；愁一愁，白了头。", author: "谚语" },
    { text: "你只管努力，剩下的交给时间。", author: "佚名" },
    { text: "Ctrl+S 是打工人最后的倔强。", author: "佚名" },
    { text: "代码写得好不好，编译器最诚实。", author: "佚名" },
    { text: "你以为的极限，只是别人的起点。", author: "佚名" },
];

// 名言主数据来自网络接口（一言 API）
const quote = ref<{ text: string; author?: string }>({ ...quotes[0] });

// 从网络接口获取一条随机名言
async function fetchQuote() {
    try {
        const resp = await fetch("https://v1.hitokoto.cn/", { cache: "no-store" });
        if (!resp.ok) throw new Error("http " + resp.status);
        const data = await resp.json();
        const text = (data.hitokoto || "").trim();
        if (!text) throw new Error("empty");
        const author = [data.from_who, data.from].filter(Boolean).join(" / ");
        quote.value = { text, author: author || undefined };
    } catch {
        // 网络不可用时回退到本地随机一条，保证始终有内容
        const q = quotes[Math.floor(Math.random() * quotes.length)];
        quote.value = { ...q };
    }
}

// 点击刷新按钮：重新从网络获取
function refreshQuote() {
    fetchQuote();
}

onMounted(() => {
    fetchQuote();
    setTimeout(() => {
        loading.value = false;
    }, 500);
});
</script>

<style scoped>
.page-container {
    padding: 0px;
    
}


.loading-fullscreen {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 83vh;
}
.custom-scrollbar{
    margin-top: 10px;
}
/* 垂直滚动条容器 */
.custom-scrollbar :deep(.el-scrollbar__bar.is-vertical) {
    width: 20px;
    background: transparent;
    border-radius: 10px;
  
}

/* 横向滚动条 */
.custom-scrollbar :deep(.el-scrollbar__bar.is-horizontal) {
    height: 10px;
    bottom: 2px;
    background: transparent;
}

.custom-scrollbar :deep(.el-scrollbar__thumb) {
    border-radius: 10px;
    background: linear-gradient(135deg, 
        rgba(255, 255, 255, 0.95) 0%, 
        rgba(255, 255, 255, 0.98) 50%, 
        rgba(255, 255, 255, 0.95) 100%);
    backdrop-filter: blur(4px);
    position: relative;
    transition: all 0.1s cubic-bezier(0.25, 0.46, 0.45, 0.94);
    box-shadow: 
        inset 0 1px 0 rgba(255, 255, 255, 0.8),
        inset 0 -1px 0 rgba(0, 0, 0, 0.1),
        0 2px 6px rgba(0, 0, 0, 0.15);
    border: 1px solid rgba(255, 255, 255, 0.5);
}

.custom-scrollbar :deep(.el-scrollbar__thumb:hover) {
    background: linear-gradient(135deg, 
        rgba(255, 255, 255, 0.98) 0%, 
        rgba(255, 255, 255, 1) 50%, 
        rgba(255, 255, 255, 0.98) 100%);
    transform: scaleX(1.05);
    box-shadow: 
        inset 0 1px 0 rgba(255, 255, 255, 0.9),
        inset 0 -1px 0 rgba(0, 0, 0, 0.15),
        0 3px 8px rgba(0, 0, 0, 0.2);
}

/* 按下滚动条时的效果 */
.custom-scrollbar :deep(.el-scrollbar__thumb:active) {
    background: linear-gradient(135deg, 
        rgba(255, 255, 255, 0.99) 0%, 
        rgba(255, 255, 255, 1) 50%, 
        rgba(255, 255, 255, 0.99) 100%);
    backdrop-filter: none;
    box-shadow: 
        inset 0 1px 0 rgba(255, 255, 255, 0.95),
        inset 0 -1px 0 rgba(0, 0, 0, 0.2),
        0 2px 4px rgba(0, 0, 0, 0.25);
    border: 1px solid rgba(255, 255, 255, 0.6);
}

.custom-scrollbar :deep(.el-scrollbar__thumb:active)::after {
    background: 
        linear-gradient(to bottom, 
            transparent 0%, 
            transparent 16.66%,
            rgba(80, 80, 80, 0.8) 16.66%,
            rgba(80, 80, 80, 0.8) 27.77%,
            transparent 27.77%,
            transparent 38.88%,
            rgba(80, 80, 80, 0.8) 38.88%,
            rgba(80, 80, 80, 0.8) 50%,
            transparent 50%,
            transparent 61.11%,
            rgba(80, 80, 80, 0.8) 61.11%,
            rgba(80, 80, 80, 0.8) 72.22%,
            transparent 72.22%,
            transparent 83.33%,
            rgba(80, 80, 80, 0.8) 83.33%,
            rgba(80, 80, 80, 0.8) 94.44%,
            transparent 94.44%
        );
}

/* 三条横向杠样式 */
.custom-scrollbar :deep(.el-scrollbar__thumb)::after {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 12px;
    height: 18px;
    background: 
        linear-gradient(to bottom, 
            transparent 0%, 
            transparent 16.66%,
            rgba(100, 100, 100, 0.6) 16.66%,
            rgba(100, 100, 100, 0.6) 27.77%,
            transparent 27.77%,
            transparent 38.88%,
            rgba(100, 100, 100, 0.6) 38.88%,
            rgba(100, 100, 100, 0.6) 50%,
            transparent 50%,
            transparent 61.11%,
            rgba(100, 100, 100, 0.6) 61.11%,
            rgba(100, 100, 100, 0.6) 72.22%,
            transparent 72.22%,
            transparent 83.33%,
            rgba(100, 100, 100, 0.6) 83.33%,
            rgba(100, 100, 100, 0.6) 94.44%,
            transparent 94.44%
        );
    border-radius: 1px;
}

.copyright {
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;

    font-size: 10px;
    color: #9999999a;
    padding-top: 3px;
}

.quote {
    cursor: pointer;
    display: inline-flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: center;
    gap: 4px;
    max-width: 82%;
    line-height: 1.4;
    text-align: center;
}

.quote-text {
    font-style: italic;
}

.quote-author {
    opacity: 0.85;
}

.quote-refresh {
    margin-left: 6px;
    border: none;
    background: transparent;
    color: #9999999a;
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    padding: 0 2px;
    transition: transform 0.4s ease, color 0.2s ease;
}

.quote-refresh:hover {
    color: #007aff;
    transform: rotate(180deg);
}

/* iOS 风格光感分隔线 */
.copyright::before {
    content: "";
    position: absolute;
    top: 0;
    left: 12px;
    right: 12px;
    height: 1px;

    /* iOS 高光渐变 - 调整为亮色 */
    background: linear-gradient(
        90deg,
        rgba(255, 255, 255, 0) 0%,
        rgba(255, 255, 255, 0.3) 50%,
        rgba(255, 255, 255, 0) 100%
    );
}

/* 轻微光晕（灵魂） */
.copyright::after {
    content: "";
    position: absolute;
    top: -1px;
    left: 12px;
    right: 12px;
    height: 2px;

    background: linear-gradient(
        90deg,
        rgba(255, 255, 255, 0) 0%,
        rgba(255, 255, 255, 0.8) 50%,
        rgba(255, 255, 255, 0) 100%
    );

    filter: blur(1px);
    pointer-events: none;
}

</style>