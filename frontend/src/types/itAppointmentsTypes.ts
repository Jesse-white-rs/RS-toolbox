export interface ItAppointmentData {
  id?: number;
  name?: string; //选择的it员工姓名
  problem?: string; //问题描述
  status?: number; //状态 0：待处理，1：处理中，2：已完成
  createat?: string; //创建时间
  createby?: string; //创建人（发起预约单的员工）
  evaluation?: string; //评价
  level?: number; //等级：0：未评价，1：好评，2：一般般，3：差评
}

export const appointmentStatusOptions = [
  { label: '待处理', value: '0' },
  { label: '处理中', value: '1' },
  { label: '已完成', value: '2' },
];
