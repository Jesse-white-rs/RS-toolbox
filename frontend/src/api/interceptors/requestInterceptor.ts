import { useUserStore } from "../../stores/user-store";


// 请求拦截器
export const requestInterceptor = async (config: any) => {
  // 获取用户信息
  const userStore = useUserStore();
  const token = userStore.token;
  // 只在已登录时添加 token，避免发送空的 Authorization 头
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
};