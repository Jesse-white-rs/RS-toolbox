<template>
    <TwoPage title="世界时钟">
        <template #header-action>
            <button class="refresh-btn" @click="refreshTime">
                <svg-icon name="refresh-cw" />
                <span>刷新</span>
            </button>
        </template>

        <div class="global-time-content">
            <!-- 世界时钟网格 -->
            <div class="world-clocks">
                <div class="clock-grid">
                    <div v-for="city in cities" :key="city.name" class="city-clock-card">
                        <WorldClock :city="city.name" :offset="city.offset" />
                    </div>
                </div>
            </div>
        </div>
    </TwoPage>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import TwoPage from '../../components/twoPage/index.vue';
import WorldClock from './clock.vue';

// 当前时间
const currentTime = ref('');
const currentDate = ref('');

// 城市列表（时区偏移量，单位：小时）
const cities = ref([
    { name: '北京', offset: 8 },
    { name: '东京', offset: 9 },
    { name: '纽约', offset: -5 },
    { name: '伦敦', offset: 0 },
    { name: '巴黎', offset: 1 },
    { name: '悉尼', offset: 10 },
    { name: '洛杉矶', offset: -8 },
    { name: '新加坡', offset: 8 },
    { name: '迪拜', offset: 4 },
    { name: '莫斯科', offset: 3 },
    { name: '孟买', offset: 5.5 },
    { name: '巴西利亚', offset: -3 }
]);

let timer: NodeJS.Timeout;

// 格式化时间
const formatTime = (date: Date) => {
    return date.toLocaleTimeString('zh-CN', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
};

// 格式化日期
const formatDate = (date: Date) => {
    return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long'
    });
};



// 更新时间
const updateTime = () => {
    const now = new Date();
    currentTime.value = formatTime(now);
    currentDate.value = formatDate(now);
};

// 刷新时间
const refreshTime = () => {
    updateTime();
};

onMounted(() => {
    updateTime();
    timer = setInterval(updateTime, 1000);
});

onUnmounted(() => {
    if (timer) {
        clearInterval(timer);
    }
});
</script>

<style scoped>
.global-time-content {
    height: 100%;
    display: flex;
    flex-direction: column;
}



.clock-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 20px;
    padding: 10px;
}

.city-clock {
    position: relative;
    border-radius: 20px;
    padding: 22px;
    text-align: center;

    background: linear-gradient(to bottom,
            rgba(255, 255, 255, 0.6),
            rgba(255, 255, 255, 0.25));

    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);

    color: #2a2a2a;

    box-shadow:
        0 10px 25px rgba(0, 0, 0, 0.12),
        inset 0 1px 0 rgba(255, 255, 255, 0.75);

    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.city-clock::before {
    content: "";
    position: absolute;
    top: 0;
    left: 14px;
    right: 14px;
    height: 1px;

    background: linear-gradient(to right,
            transparent,
            rgba(255, 255, 255, 0.9),
            transparent);
}


.city-clock:hover {
    transform: translateY(-3px);
    box-shadow:
        0 16px 36px rgba(0, 0, 0, 0.18),
        inset 0 1px 0 rgba(255, 255, 255, 0.9);
}


.city-name {
    font-size: 1.2rem;
    font-weight: 600;
    margin-bottom: 10px;
}

.city-time,
.time-display {
    font-family: -apple-system, BlinkMacSystemFont, "SF Mono", monospace;
    letter-spacing: 0.5px;
}


.city-date {
    font-size: 0.9rem;
    opacity: 0.8;
}

.refresh-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;

    padding: 6px 14px;
    border-radius: 999px;
    border: none;
    cursor: pointer;

    background: rgba(255, 255, 255, 0.65);
    backdrop-filter: blur(10px);

    color: #555;
    font-size: 14px;
    font-weight: 500;

    box-shadow:
        0 4px 10px rgba(0, 0, 0, 0.08),
        inset 0 1px 0 rgba(255, 255, 255, 0.8);

    transition: all 0.2s ease;
}

.refresh-btn:hover {
    background: rgba(255, 255, 255, 0.85);
}

.refresh-btn:active {
    transform: scale(0.96);
}
</style>