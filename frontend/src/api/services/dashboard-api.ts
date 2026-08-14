import apiClient from '../index';

// 记录按钮点击次数（离线/网络异常时静默忽略，不影响主流程）
export const recordButtonClick = async (key: string) => {
  try {
    return await apiClient.get('/dashboard/click', {
      params: { key },
    });
  } catch {
    // 断网或后端不可用时，仅打印日志，不向上抛出，确保调用方（如工具导航）仍可继续执行
    console.warn('[dashboard-api] recordButtonClick failed (offline?):', key);
    return null;
  }
};

// 获取按钮点击次数（离线/网络异常时返回 0）
export const getButtonClickCount = async (key: string) => {
  try {
    const res = await apiClient.get('/dashboard/click-count', {
      params: { key },
    });
    return res;
  } catch {
    console.warn('[dashboard-api] getButtonClickCount failed (offline?):', key);
    return { data: { count: 0 } };
  }
};
