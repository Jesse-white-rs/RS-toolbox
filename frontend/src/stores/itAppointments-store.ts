import { computed } from 'vue';
import { itAppointmentsApi } from '../api/services/itAppointments-api';
import { createCRUDStore } from './utils/createCRUDStore';

export const useItAppointmentsStore = createCRUDStore('itAppointments', itAppointmentsApi);

export const appointmentListGroupByStaff = computed(() => {
  const list = useItAppointmentsStore().data as any[];
  const map = new Map<string, any[]>();
  for (const item of list) {
    const key = item.name || '未分配';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(item);
  }
  return Array.from(map.entries()).map(([name, items]) => ({
    name,
    items: items.sort(
      (a: any, b: any) =>
        new Date(b.createat || 0).getTime() - new Date(a.createat || 0).getTime()
    ),
  }));
});
