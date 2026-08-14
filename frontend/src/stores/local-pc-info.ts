import { defineStore } from "pinia";
import { reactive } from "vue";
import GlassMessage from "../components/GlassMessage/glassMessage";
import { pcInfoApi } from "../api/services/pcInfo-api";
import { useUserStore } from "./user-store";

export const useLocalPCInfo = defineStore("localPCInfo", () => {
  const userStore = useUserStore();

  // 电脑状态数据
  const systemStatus = reactive({
    publicIp: "",
    ip: "",
    cpuUsage: 0,
    cpuModel: "",
    cpuCores: 0,
    memoryUsage: 0,
    memoryTotal: 0,
    memoryFree: 0,
    memoryModel: "",
    memoryClock: 0,
    diskModel: "",
    memoryList: [] as Array<{
      manufacturer: string;
      model: string;
      capacityGb: number;
      speed: string;
    }>,
    diskList: [] as Array<{
      model: string;
      sizeGb: number;
      mediaType: string;
      interfaceType: string;
    }>,
    diskUsage: [] as Array<{
      mount: string;
      usage: number;
      total: number;
      used: number;
    }>,
    cpuTemp: 0,
    gpuTemp: 0,
  });

  // 获取系统状态（优先走本地后端接口，失败时可再考虑回退到 electronAPI）
  const getSystemStatus = async () => {
    try {
      const res = await fetch("http://127.0.0.1:1494/api/pc-info");
      const data = await res.json();
      if (data && data.code === 0 && data.data) {
        Object.assign(systemStatus, data.data);
        return;
      }
    } catch (error) {
      console.error("通过本地后端获取系统状态失败:", error);
    }
  };
  // 发送本机信息至服务器，暂时禁用，企业可配置
  const sendMyInfo = async () => {
    GlassMessage.info("正在同步服务器数据");
    pcInfoApi
      .add({
        memoryTotal: systemStatus.memoryTotal,
        memoryUsage: systemStatus.memoryUsage,
        diskList: JSON.stringify(systemStatus.diskUsage),
        ip: systemStatus.ip,
        publicIp: systemStatus.publicIp,
        empName: userStore.myData.emp.eName,
      })
      .then((response: any) => {
        if (response.data.code == "1") {
          console.log("已发送本机状态");
        } else {
          console.log("发送本机状态失败");
        }
      });
  };

  return {
    systemStatus,
    getSystemStatus,
    sendMyInfo,
  };
});
