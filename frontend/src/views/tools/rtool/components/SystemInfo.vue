<template>
  <TwoPage title="本机信息">
    <div class="config-page">
      <!-- CPU 信息 -->
      <div class="status-item card-entrance" style="animation-delay: 0.1s">
        <div class="item-header">
          <div class="item-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="4" y="4" width="16" height="16" rx="2" ry="2" />
              <rect x="9" y="9" width="6" height="6" />
              <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 15h3M1 9h3M1 15h3" />
            </svg>
          </div>
          <div>
            <div class="item-title">CPU 使用率</div>
            <div class="item-sub">{{ systemStatus.cpuModel || "未知型号" }}</div>
          </div>
        </div>
        <div class="item-value">{{ systemStatus.cpuUsage }}%</div>
        <div class="progress-bar">
          <div
            class="progress-fill"
            :style="{ width: systemStatus.cpuUsage + '%' }"
          ></div>
        </div>
      </div>

      <!-- 磁盘信息 -->
      <div class="status-item card-entrance" style="animation-delay: 0.2s">
        <div class="item-header">
          <div class="item-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10" />
              <path d="M12 2a15.3 15.3 0 0 0-4 10 15.3 15.3 0 0 0 4 10" />
            </svg>
          </div>
          <div>
            <div class="item-title">磁盘使用率</div>
            <div class="item-sub">{{ systemStatus.diskModel || "未知型号" }}</div>
          </div>
        </div>
        <div class="item-value">
          {{
            (
              (systemStatus.diskUsage.reduce((s, d) => s + d.used, 0) /
                systemStatus.diskUsage.reduce((s, d) => s + d.total, 0)) *
              100 || 0
            ).toFixed(1)
          }}%
        </div>
        <div
          v-for="(disk, index) in systemStatus.diskUsage"
          :key="index"
          class="disk-item"
        >
          <div class="disk-info">
            <span>{{ disk.mount }}</span>
            <span class="disk-percent">{{ disk.usage.toFixed(1) }}%</span>
          </div>
          <div class="progress-bar">
            <div
              class="progress-fill"
              :style="{ width: disk.usage + '%' }"
            ></div>
          </div>
        </div>
      </div>

      <!-- 内存信息 -->
      <div class="status-item card-entrance" style="animation-delay: 0.3s">
        <div class="item-header">
          <div class="item-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="3" y="6" width="18" height="12" rx="1" />
              <path d="M7 6v12M11 6v12M15 6v12" />
            </svg>
          </div>
          <div>
            <div class="item-title">内存使用率</div>
            <div class="item-sub" v-if="systemStatus.memoryList.length">
              <span
                v-for="(m, i) in systemStatus.memoryList"
                :key="i"
                class="mem-tag"
                >{{ m.manufacturer }} {{ m.model }}
                {{ m.capacityGb }}GB{{ m.speed ? " " + m.speed + "MHz" : "" }}</span
              >
            </div>
            <div class="item-sub" v-else>{{ systemStatus.memoryModel || "未知型号" }}</div>
          </div>
        </div>
        <div class="item-value">{{ systemStatus.memoryUsage }}%</div>
        <div class="progress-bar">
          <div
            class="progress-fill"
            :style="{ width: systemStatus.memoryUsage + '%' }"
          ></div>
        </div>
        <div class="item-detail">
          {{ systemStatus.memoryFree }} GB 可用 /
          {{ systemStatus.memoryTotal }} GB 总计
        </div>
      </div>

      <!-- 硬盘详情 -->
      <div
        v-if="systemStatus.diskList && systemStatus.diskList.length"
        class="status-item card-entrance"
        style="animation-delay: 0.4s"
      >
        <div class="item-header">
          <div class="item-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path
                d="M22 12H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"
              />
            </svg>
          </div>
          <div>
            <div class="item-title">硬盘清单</div>
            <div class="item-sub">已安装存储设备</div>
          </div>
        </div>
        <div class="detail-list">
          <div
            v-for="(hdd, index) in systemStatus.diskList"
            :key="index"
            class="detail-row"
          >
            <span class="detail-name">{{ hdd.model }}</span>
            <span class="detail-value"
              >{{ hdd.mediaType || hdd.interfaceType || "磁盘" }} ·
              {{ hdd.sizeGb }} GB</span
            >
          </div>
        </div>
      </div>

      <!-- 网络信息 -->
      <div class="status-item card-entrance" style="animation-delay: 0.5s">
        <div class="item-header">
          <div class="item-icon">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M5 12.55a11 11 0 0 1 14.08 0" />
              <path d="M1.42 9a16 16 0 0 1 21.16 0" />
              <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
              <line x1="12" y1="20" x2="12.01" y2="20" />
            </svg>
          </div>
          <div>
            <div class="item-title">网络信息</div>
            <div class="item-sub">IP 地址</div>
          </div>
        </div>
        <div class="detail-list">
          <div class="detail-row">
            <span class="detail-name">内网 IP</span>
            <span class="detail-value">{{ systemStatus.ip || "未知" }}</span>
          </div>
          <div class="detail-row">
            <span class="detail-name">公网 IP</span>
            <span class="detail-value">{{ systemStatus.publicIp || "未知" }}</span>
          </div>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import { useLocalPCInfo } from "../../../../stores/local-pc-info";

const { systemStatus, getSystemStatus } = useLocalPCInfo();

onMounted(() => {
  getSystemStatus();
});
</script>

<style scoped>
.config-page {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
  padding: 16px;
}

.status-item {
  background: #fff;
  border: 1px solid #ececec;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.status-item:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
}

.item-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.item-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: #e8f0fe;
  color: #1f6feb;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.item-icon svg {
  width: 22px;
  height: 22px;
}

.item-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}

.item-sub {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
  max-width: 200px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.mem-tag {
  display: inline-block;
  padding: 1px 6px;
  background: #f0f4ff;
  border: 1px solid #d6e4ff;
  border-radius: 4px;
  color: #4a6cf7;
  font-size: 11px;
  white-space: nowrap;
}

.item-value {
  font-size: 28px;
  font-weight: 700;
  color: #1f6feb;
  margin-bottom: 8px;
}

.progress-bar {
  height: 8px;
  background: #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #1f6feb, #4a9eff);
  border-radius: 4px;
  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.disk-item {
  margin-top: 10px;
}

.disk-info {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #666;
  margin-bottom: 4px;
}

.disk-percent {
  font-weight: 600;
  color: #333;
}

.item-detail {
  font-size: 13px;
  color: #666;
  margin-top: 10px;
}

.detail-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 4px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #f7f8fa;
  border-radius: 8px;
  font-size: 13px;
}

.detail-name {
  color: #666;
}

.detail-value {
  color: #333;
  font-weight: 500;
}

@keyframes statusItemIn {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.card-entrance {
  animation: statusItemIn 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
</style>
