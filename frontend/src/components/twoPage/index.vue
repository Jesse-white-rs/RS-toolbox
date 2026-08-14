<template>
    <div class="two-page-container">
        <!-- 头部导航栏 -->
        <div class="page-header">
            <div class="header-left">
                <button class="ios-back-btn" @click="handleBack">
                    <span class="back-chevron" aria-hidden="true"></span>
                    <span>返回</span>
                </button>
            </div>
            <div class="header-title">
                {{ props.title }}
            </div>
            <div class="header-right">
                <slot name="header-action"></slot>
            </div>
        </div>

        <!-- 内容区域 -->
        <el-scrollbar height="83vh" class="custom-scrollbar">
            <div class="page-content">
                <slot></slot>
                <div class="two-col-layout">
                    <div class="col-left">
                        <slot name="left"></slot>
                    </div>
                    <div class="col-right">
                        <slot name="right"></slot>
                    </div>
                </div>
            </div>
        </el-scrollbar>
    </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';

interface Props {
    title?: string;
}

const props = withDefaults(defineProps<Props>(), {
    title: '二级页面'
});

const router = useRouter();

const handleBack = () => {
    router.back();
};
</script>

<style scoped>
.two-page-container {
    height: 90vh;
    display: flex;
    flex-direction: column;
}

.page-header {
    margin-top: 8px;
    height: 60px;
    background: rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(10px);

    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 10px;
    position: relative;

}

.page-header::after {
    content: "";
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: 0;
    height: 1px;

    background: linear-gradient(to right,
            transparent,
            rgba(255, 255, 255, 0.85),
            rgba(255, 255, 255, 0.85),
            transparent);

    pointer-events: none;
}

.header-left {
    flex: 1;
    display: flex;
    justify-content: flex-start;
}

.header-title {
    flex: 2;
    text-align: center;
    font-size: 18px;
    font-weight: bold;
    font-family: 黑体;
    color: rgb(102, 102, 102);
}

.header-right {
    flex: 1;
    display: flex;
    justify-content: flex-end;
}

.ios-back-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;

    padding: 6px 14px;
    border-radius: 999px;
    border: none;
    cursor: pointer;

    background: rgba(255, 255, 255, 0.75);
    backdrop-filter: blur(10px);

    color: #555;
    font-size: 14px;
    font-weight: 500;

    box-shadow:
        0 4px 10px rgba(0, 0, 0, 0.08),
        inset 0 1px 0 rgba(255, 255, 255, 0.8);

    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.ios-back-btn:hover {
    background: rgba(255, 255, 255, 0.9);
}

.ios-back-btn:active {
    transform: scale(0.96);
}

/* 返回箭头（纯 CSS，零依赖，任何构建下都必定渲染） */
.back-chevron {
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 2px;
    border-left: 2px solid currentColor;
    border-bottom: 2px solid currentColor;
    transform: rotate(45deg); /* 指向左 (‹) */
}

.page-content {
    flex: 1;
    padding: 0 8px 8px 8px;
    border-bottom: solid 1px rgba(255, 255, 255, 0.501);
}

.two-col-layout {
    display: flex;
    gap: 8px;
    height: 100%;
}

.col-left {
    flex: 1;
    min-width: 0;
    overflow: hidden;
}

.col-right {
    flex: 1;
    min-width: 0;
    overflow: hidden;
}

/* ================= Element Plus 滚动条样式 ================= */

/* 垂直滚动条容器 */
.custom-scrollbar :deep(.el-scrollbar__bar.is-vertical) {
    width: 20px;
    background: transparent;
    border-radius: 10px;
    margin: 4px 2px;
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

</style>