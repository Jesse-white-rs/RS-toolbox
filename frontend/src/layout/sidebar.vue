<template>
  <div class="sidebar">
    <div class="logo-container">
      <img
        height="40"
        @click="handleCheckUpdate"
        src="../assets/images/RS-toolbox-logo.png"
        alt="logo"
        title="检查更新"
      />
      <div>
        <el-row class="logo-text">RS Toolbox</el-row>
        <el-row class="version-text">v{{ currentVersion || '-' }}</el-row>
      </div>
    </div>
    <div class="menu-container">
      <template
        v-for="item in lightGui ? lightMenuItems : menuItems"
        :key="item.value"
      >
        <!-- 父菜单项 -->
        <div
          class="menu-item"
          :class="{
            active: isActive(item),
            expandable: item.children,
            expanded: isExpanded(item),
          }"
          @click="handleMenuClick(item)"
        >
          <SvgIcon :name="item.icon" class="menu-icon" />
          <span class="menu-text">{{ item.label }}</span>
          <SvgIcon
            v-if="item.children"
            class="expand-icon"
            :name="isExpanded(item) ? 'chevron-up' : 'chevron-down'"
          />
        </div>

        <!-- 子菜单项 -->
        <transition name="submenu-fade" appear>
          <div
            v-show="item.children && isExpanded(item)"
            class="submenu-container"
          >
            <div
              v-for="child in item.children"
              :key="child.value"
              class="submenu-item"
              :class="{ active: currentPath === child.value }"
              @click="handleMenuClick(child)"
            >
              <!-- <app-icon :name="currentPath === child.value
                ? child.icon + '-filled'
                : child.icon
                " class="menu-icon" /> -->
              <span class="menu-text">{{ child.label }}</span>
            </div>
          </div>
        </transition>
      </template>
    </div>
    <div v-show="false" class="user">
      <LoginBtn
        style="height: 100%; width: 100%; border-radius: 10px"
        :label="'Login'"
        @click="handleLoginBtn"
      />
      <Rmodal v-model:visible="userStore.loginModalVisible" title="登录">
        <Login />
      </Rmodal>
    </div>
    <div v-show="userStore.ifLogin" class="user" @click="handleUserMouseEnter">
      <div class="user-info">
        <div class="user-name">
          <el-row>{{ userStore.myData.emp.eName }}</el-row>
          <el-row>{{ userStore.myQywxData.alias }}</el-row>
        </div>
      </div>
    </div>
    <Rmodal v-model:visible="showUserPanel" title="个人信息">
      <img
        src="../assets/images/RS-toolbox-logo.png"
        alt="logo"
        style="width: 65px; height: 65px"
      />
      <el-row style="font-size: 18px; font-weight: bold; font-family: 黑体">
        RS Toolbox
      </el-row>
      <div style="margin-top: 20px; padding-right: 250px">
        <el-row style="color: grey; font-size: 14px">
          组织：{{ userStore.myData.qywxDepartment.name }}
        </el-row>
        <el-row style="color: grey; font-size: 14px">
          职位：{{ userStore.myQywxData.position }}
        </el-row>
      </div>
      <el-row style="margin-top: 10%">
        <div class="logout-button-container" @click="handleUnLoginBtn">
          <div class="logout-button">
            <SvgIcon name="logout" class="logout-icon" />
            <span class="logout-text">退出登录</span>
          </div>
        </div>
      </el-row>
    </Rmodal>
  </div>
</template>

<script lang="ts" setup>
import { useRouter, useRoute } from "vue-router";
import { ref, computed, onMounted, watch } from "vue";
import Rmodal from "../../../frontend/src/components/Modal/index.vue";
import Login from "../../../frontend/src/views/login/index.vue";
import LoginBtn from "./loginBtn.vue";
import SvgIcon from "../components/SvgIcon.vue";
import { useUserStore } from "../stores/user-store";
import { recordButtonClick } from "../api/services/dashboard-api";
import { useLocalPCInfo } from "../stores/local-pc-info";
import { lightGui } from "../stores/theme-store";
import glassMessage from "../components/GlassMessage/glassMessage";
import { checkUpdate, currentVersion, loadCurrentVersion } from "../stores/update-store";

interface MenuItem {
  value: string;
  label: string;
  icon: string;
  children?: MenuItem[];
}
const userStore = useUserStore();
const localPCInfoStore = useLocalPCInfo();
const router = useRouter();
const route = useRoute();
const currentPath = computed(() => route.path.slice(1));
// 记录展开的菜单key
const expandedMenu = ref("");
const showUserPanel = ref(false);
const lightMenuItems = ref<MenuItem[]>([
  { value: "lightgui", label: "首页", icon: "home" },
]);
const menuItems = ref<MenuItem[]>([
  { value: "apps", label: "网址导航", icon: "earth" },
  { value: "rtool", label: "工具集", icon: "tools" },
  { value: "pet", label: "桌宠设置", icon: "paw" },
]);

const handleCheckUpdate = () => {
  checkUpdate();
};

const isActive = (item: MenuItem) => {
  if (item.children) {
    return (
      item.children.some((child) => child.value === currentPath.value) ||
      currentPath.value === item.value
    );
  }
  return currentPath.value === item.value;
};

// 判断是否展开
const isExpanded = (item: MenuItem) => {
  return expandedMenu.value === item.value;
};

const handleMenuClick = async (item: MenuItem) => {
  try {
    if (item.children) {
      // 有子菜单，切换展开状态
      if (expandedMenu.value === item.value) {
        expandedMenu.value = "";
      } else {
        expandedMenu.value = item.value;
      }
    } else {
      // 没有子菜单，跳转
      await router.push(`/${item.value}`).catch((err) => {
        if (err.name !== "NavigationDuplicated") {
          console.error("路由跳转失败:", err);
        }
      });
    }
  } catch (error) {
    console.error("菜单点击处理失败:", error);
  }
};

const handleUserMouseEnter = () => {
  showUserPanel.value = true;
};

const handleLoginBtn = async () => {
  await recordButtonClick("handleLoginBtn");
  userStore.loginModalVisible = true;
};
const handleUnLoginBtn = () => {
  userStore.logout();
  userStore.ifLogin = false;
  showUserPanel.value = false;
  glassMessage.info("已退出登录");
};
onMounted(async () => {
  // 加载版本号
  await loadCurrentVersion()
  // 初始路由跳转
  const defaultRoute = lightGui.value ? lightMenuItems.value[0]?.value : "apps";
  if (defaultRoute) {
    router.push(`/${defaultRoute}`).catch((err) => {
      if (err.name !== "NavigationDuplicated") {
        console.error("路由跳转失败:", err);
      }
    });
  }
  // 这里暂时注释掉自动登录，以及将系统状态上传到云端功能
  //localPCInfoStore.sendMyInfo()
  window.setInterval(async () => {
    await localPCInfoStore.getSystemStatus();
  }, 1800000);
});

// 监听 lightGui 状态变化，动态更新路由
watch(lightGui, (newValue) => {
  const targetRoute = newValue ? lightMenuItems.value[0]?.value : "apps";
  if (targetRoute && currentPath.value !== targetRoute) {
    router.push(`/${targetRoute}`).catch((err) => {
      if (err.name !== "NavigationDuplicated") {
        console.error("路由跳转失败:", err);
      }
    });
  }
});
</script>

<style scoped>
.sidebar {
  position: relative;
  cursor: pointer;
  border-top-left-radius: 12px;
  border-bottom-left-radius: 12px;
  height: 100%;
  display: flex;
  flex-direction: column;

  background: #ffffff;
  border-right: 1px solid #ececec;
}

/* ================= Logo ================= */
.logo-container {
  padding: 18px 16px;
  display: flex;
  align-items: center;
  gap: 10px;

  border-bottom: 1px solid #ececec;
}

.logo-text {
  font-size: 14px;
  font-weight: bold;
  color: #4a4a4a;
  font-family: 黑体;
}

.version-text {
  font-size: 11px;
  color: #9b9b9b;
  font-family: 'SF Pro Text', 'Helvetica Neue', sans-serif;
  margin-top: 2px;
}

/* ================= 菜单容器 ================= */
.menu-container {
  flex: 1;
  padding: 10px;
  padding-bottom: 120px;
  overflow-y: auto;
}

.menu-container::-webkit-scrollbar {
  display: none;
}

/* ================= 主菜单按钮 ================= */
.menu-item {
  position: relative;
  display: flex;
  align-items: center;

  padding: 10px 16px;
  margin: 4px 0;
  border-radius: 8px;

  font-family: 黑体;
  font-size: 14px;
  color: #5a5a5a;

  background: transparent;
  border: 1px solid transparent;

  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.menu-item:hover {
  background: #f2f3f5;
  color: #2c2c2c;
}

.menu-item.active {
  color: #1f6feb;
  background: #e8f0fe;
  border-color: #d3e3fd;
}

.menu-icon {
  font-size: 20px;
  margin-right: 12px;
  opacity: 0.85;
}

/* ================= 子菜单 ================= */
.submenu-container {
  padding: 4px 0;
  transform-origin: top;
  will-change: max-height, opacity, transform;
  transition-property: max-height, opacity, transform;
}
.submenu-item {
  height: 34px;
  margin: 2px 0;

  display: flex;
  align-items: center;
  justify-content: center;

  border-radius: 8px;
  font-size: 13px;
  color: #6a6a6a;
  font-family: 黑体;

  background: transparent;
  border: 1px solid transparent;

  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.submenu-item:hover {
  background: #f2f3f5;
  color: #2c2c2c;
}

.submenu-item.active {
  color: #1f6feb;
  background: #e8f0fe;
}

/* ================= 子菜单动画 ================= */
.submenu-fade-enter-active {
  transition:
    max-height 0.75s cubic-bezier(0.22, 1.08, 0.36, 1),
    opacity 0.45s ease-out,
    transform 0.75s cubic-bezier(0.22, 1.08, 0.36, 1);
}

.submenu-fade-leave-active {
  transition:
    max-height 0.5s cubic-bezier(0.4, 0, 0.6, 1),
    opacity 0.28s ease-in,
    transform 0.5s cubic-bezier(0.4, 0, 0.6, 1);
}

.submenu-fade-enter-from {
  max-height: 0;
  opacity: 0;
  transform: scaleY(0.95);
}

.submenu-fade-enter-to {
  max-height: 500px;
  opacity: 1;
  transform: scaleY(1);
}

.submenu-fade-leave-from {
  max-height: 500px;
  opacity: 1;
  transform: scaleY(1);
}

.submenu-fade-leave-to {
  max-height: 0;
  opacity: 0;
  transform: scaleY(0.97);
}

.submenu-container {
  transform-origin: top;
  will-change: max-height, opacity, transform;
}

/* ================= 用户卡片 ================= */
.user {
  position: absolute;
  bottom: 16px;
  left: 12px;
  right: 12px;
  height: 88px;

  z-index: 20; /* 🔥 浮在菜单之上 */

  border-radius: 10px;

  background: #f7f8fa;
  border: 1px solid #ececec;

  display: flex;
  align-items: center;
  justify-content: center;

  transition:
    background 0.2s ease;
}
.user:hover {
  background: #eef0f3;
}

.user-info {
  position: relative;
  z-index: 2;

  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
}

.user-name {
  font-family: 黑体;
  font-size: 15px;
  color: #3c3c3c;
  text-align: center;
}

/* ================= 退出登录按钮 ================= */
.logout-button-container {
  width: 100%;
  cursor: pointer;
}

.logout-button {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;

  height: 44px;
  padding: 0 24px;
  border-radius: 8px;

  font-family: 黑体;
  font-size: 14px;
  font-weight: 500;
  color: #fff;

  background: #dc3545;
  border: 1px solid #c82333;

  transition:
    background 0.2s ease;
}

.logout-button:hover {
  background: #c82333;
}

.logout-button:active {
  background: #bd2130;
}

.logout-icon {
  font-size: 16px;
  opacity: 0.9;
}

.logout-text {
  position: relative;
  z-index: 1;
}
</style>
