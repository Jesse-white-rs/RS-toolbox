<template>
  <TwoPage title="天气">
    <div class="weather-page" :style="{ background: gradient }">
      <!-- 顶部：搜索 + 操作 -->
      <div class="top-bar">
        <div class="search-box">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            v-model="query"
            class="search-input"
            placeholder="搜索城市，如 北京 / Shanghai"
            @input="onSearchInput"
            @focus="onSearchFocus"
          />
          <button v-if="query" class="clear-x" @click="clearSearch" title="清空">×</button>
        </div>
        <div class="actions">
          <button class="icon-btn" :class="{ on: isFav }" :disabled="!currentPlace" @click="toggleFav" title="收藏当前城市">
            {{ isFav ? "★" : "☆" }}
          </button>
          <div class="unit-toggle">
            <button :class="{ active: unit === 'C' }" @click="unit = 'C'">°C</button>
            <button :class="{ active: unit === 'F' }" @click="unit = 'F'">°F</button>
          </div>
          <button class="locate-btn" :class="{ loading: geoLoading }" :disabled="geoLoading" @click="locateMe">
            <span v-if="!geoLoading" class="locate-ico">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" />
              </svg>
            </span>
            <span v-else class="spinner-xs"></span>
            {{ geoLoading ? "定位中" : "定位" }}
          </button>
        </div>
      </div>

      <!-- 收藏城市切换 -->
      <div v-if="favorites.length" class="fav-bar">
        <div
          v-for="f in favorites"
          :key="f.latitude + ',' + f.longitude"
          class="fav-chip"
          :class="{ active: isCurrent(f) }"
          @click="viewPlace(f)"
        >
          <span class="fav-label">{{ f.label || f.name }}</span>
          <span class="fav-del" :title="'删除收藏'" @click.stop="removeFav(f)">×</span>
        </div>
      </div>

      <!-- 搜索建议 -->
      <Transition name="fade">
        <div v-if="suggestions.length" class="suggestions">
          <div v-for="s in suggestions" :key="s.id ?? (s.name + s.latitude)" class="sug-item" @click="selectCity(s)">
            <span class="sug-name">{{ s.name }}</span>
            <span class="sug-region">{{ [s.admin1, s.country].filter(Boolean).join(" · ") }}</span>
          </div>
        </div>
      </Transition>

      <!-- 状态 -->
      <div v-if="loading" class="state"><span class="spinner-sm"></span>天气加载中…</div>
      <div v-else-if="errorMsg" class="state err">{{ errorMsg }}</div>
      <div v-else-if="!weather" class="state">输入城市，或点击「定位」查看天气 ☁️</div>

      <!-- 内容 -->
      <template v-else>
        <!-- Hero -->
        <div class="hero">
          <div class="city">{{ currentCity }}</div>
          <div class="temp">{{ tc(current.temperature_2m) }}<span class="deg">°</span></div>
          <div class="cond">{{ condText }}</div>
          <div class="hl">最高 {{ tc(daily[0].tmax) }}°　最低 {{ tc(daily[0].tmin) }}°</div>
        </div>

        <!-- 逐小时 -->
        <div class="card hour-card">
          <div class="card-title">未来 24 小时</div>
          <div class="hour-scroll">
            <div v-for="(h, i) in hourly" :key="i" class="hour-item">
              <div class="h-time">{{ h.label }}</div>
              <div class="h-emoji">{{ h.emoji }}</div>
              <div class="h-temp">{{ tc(h.temp) }}°</div>
              <div class="h-pop" :class="{ active: h.pop > 0 }">{{ h.pop > 0 ? h.pop + "%" : "" }}</div>
            </div>
          </div>
        </div>

        <!-- 多天预报 -->
        <div class="card day-card">
          <div class="card-title-row">
            <span class="card-title">{{ dailyRange === 7 ? "未来 7 天" : "未来 15 天" }}</span>
            <div class="range-toggle">
              <button :class="{ active: dailyRange === 7 }" @click="dailyRange = 7">7 天</button>
              <button :class="{ active: dailyRange === 15 }" @click="dailyRange = 15">15 天</button>
            </div>
          </div>
          <div v-for="(d, i) in dailyView" :key="i" class="day-row">
            <div class="d-name">{{ d.label }}</div>
            <div class="d-emoji">{{ d.emoji }}</div>
            <div class="d-pop" :class="{ active: d.pop > 0 }">{{ d.pop > 0 ? d.pop + "%" : "" }}</div>
            <div class="d-min">{{ tc(d.tmin) }}°</div>
            <div class="d-bar"><div class="d-fill" :style="d.barStyle"></div></div>
            <div class="d-max">{{ tc(d.tmax) }}°</div>
          </div>
        </div>

        <!-- 详情 -->
        <div class="detail-grid">
          <div class="card detail">
            <div class="d-label">🌧️ 降雨</div>
            <div class="d-big">{{ rainSummary }}</div>
            <div class="d-sub">{{ nextHourRain }}</div>
          </div>
          <div class="card detail">
            <div class="d-label">🌡️ 体感</div>
            <div class="d-big">{{ tc(current.apparent_temperature) }}°</div>
            <div class="d-sub">实际 {{ tc(current.temperature_2m) }}°</div>
          </div>
          <div class="card detail">
            <div class="d-label">💧 湿度</div>
            <div class="d-big">{{ current.relative_humidity_2m }}%</div>
            <div class="d-sub">{{ humidityDesc }}</div>
          </div>
          <div class="card detail">
            <div class="d-label">💨 风</div>
            <div class="d-big">{{ Math.round(current.wind_speed_10m) }}<span class="unit">km/h</span></div>
            <div class="d-sub">{{ windDirText }}风</div>
          </div>
          <div class="card detail">
            <div class="d-label">🔵 气压</div>
            <div class="d-big">{{ Math.round(current.pressure_msl) }}<span class="unit">hPa</span></div>
            <div class="d-sub">{{ pressureDesc }}</div>
          </div>
          <div class="card detail">
            <div class="d-label">☀️ 紫外线</div>
            <div class="d-big">{{ uvValue }}</div>
            <div class="d-sub">{{ uvLevel }}</div>
          </div>
          <div class="card detail">
            <div class="d-label">🌅 日出</div>
            <div class="d-big sm">{{ sunriseTime }}</div>
            <div class="d-sub">清晨</div>
          </div>
          <div class="card detail">
            <div class="d-label">🌇 日落</div>
            <div class="d-big sm">{{ sunsetTime }}</div>
            <div class="d-sub">傍晚</div>
          </div>
        </div>

        <div class="data-source">数据来源：Open-Meteo · 自动定位依赖浏览器授权</div>
        <div style="height: 8px"></div>
      </template>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";

interface Place {
  id?: number;
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country?: string;
  label?: string;
}

const query = ref("");
const suggestions = ref<Place[]>([]);
const weather = ref<any>(null);
const currentCity = ref("");
const loading = ref(false);
const geoLoading = ref(false);
const errorMsg = ref("");

// 温度单位
const unit = ref<"C" | "F">("C");

// 多天预报跨度：7 天 / 15 天
const dailyRange = ref<7 | 15>(7);
function tc(c: any) {
  if (c == null || isNaN(Number(c))) return "—";
  const v = unit.value === "F" ? (Number(c) * 9) / 5 + 32 : Number(c);
  return Math.round(v);
}

// 收藏城市（localStorage 持久化）
const favorites = ref<Place[]>(loadFav());
const currentPlace = ref<Place | null>(null);

function loadFav(): Place[] {
  try {
    return JSON.parse(localStorage.getItem("weather_favorites") || "[]");
  } catch {
    return [];
  }
}
function saveFav() {
  localStorage.setItem("weather_favorites", JSON.stringify(favorites.value));
}
const isFav = computed(() => {
  const p = currentPlace.value;
  if (!p) return false;
  return favorites.value.some((f) => f.latitude === p.latitude && f.longitude === p.longitude);
});
function isCurrent(f: Place) {
  const p = currentPlace.value;
  return !!p && p.latitude === f.latitude && p.longitude === f.longitude;
}
function toggleFav() {
  const p = currentPlace.value;
  if (!p) return;
  const i = favorites.value.findIndex((f) => f.latitude === p.latitude && f.longitude === p.longitude);
  if (i >= 0) favorites.value.splice(i, 1);
  else favorites.value.push({ ...p });
  saveFav();
}
function removeFav(f: Place) {
  const i = favorites.value.findIndex((x) => x.latitude === f.latitude && x.longitude === f.longitude);
  if (i >= 0) favorites.value.splice(i, 1);
  saveFav();
  // 若删除的是当前查看的城市，取消顶部收藏高亮
  if (currentPlace.value && currentPlace.value.latitude === f.latitude && currentPlace.value.longitude === f.longitude) {
    GlassMessage.info("已取消收藏：" + (f.label || f.name));
  }
}

let searchTimer: any = null;

const current = computed(() => weather.value?.current ?? {});
const isDay = computed(() => current.value.is_day === 1);

const condInfo = computed(() => wmo(current.value.weather_code, isDay.value));
const condText = computed(() => condInfo.value.text);

// 动态背景渐变
const gradient = computed(() => {
  if (!weather.value) return "linear-gradient(160deg, #2e7bd6 0%, #8fc7f0 100%)";
  return gradientFor(current.value.weather_code, isDay.value);
});

// ---------- 搜索 / 选择 ----------
function onSearchInput() {
  clearTimeout(searchTimer);
  const q = query.value.trim();
  if (!q) {
    suggestions.value = [];
    return;
  }
  searchTimer = setTimeout(() => searchCities(q), 280);
}
function onSearchFocus() {
  if (query.value.trim()) onSearchInput();
}
function clearSearch() {
  query.value = "";
  suggestions.value = [];
}

async function searchCities(q: string) {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=zh&format=json`;
    const res = await fetch(url);
    const j = await res.json();
    suggestions.value = j.results || [];
  } catch {
    suggestions.value = [];
  }
}

async function selectCity(s: Place) {
  suggestions.value = [];
  const p: Place = {
    name: s.name,
    latitude: s.latitude,
    longitude: s.longitude,
    admin1: s.admin1,
    country: s.country,
    label: [s.name, s.admin1, s.country].filter(Boolean).join(" · "),
  };
  await viewPlace(p);
}

// 统一查看某地天气（搜索 / 收藏 / 定位 共用）
async function viewPlace(p: Place) {
  currentPlace.value = p;
  currentCity.value = p.label || [p.name, p.admin1, p.country].filter(Boolean).join(" · ");
  query.value = p.name;
  suggestions.value = [];
  await fetchWeather(p.latitude, p.longitude);
}

// ---------- 自动定位 ----------
async function locateMe() {
  if (!navigator.geolocation) {
    GlassMessage.warning("当前环境不支持地理定位");
    return;
  }
  geoLoading.value = true;
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;
      let city = "我的位置";
      try {
        const r = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=zh`
        );
        const j = await r.json();
        const parts = [j.city || j.locality || j.principalSubdivision, j.countryName].filter(Boolean);
        if (parts.length) city = parts.join(" · ");
      } catch {
        /* 反查失败时仍用坐标查天气 */
      }
      const p: Place = { name: "我的位置", latitude, longitude, label: city };
      await viewPlace(p);
      query.value = city;
      geoLoading.value = false;
    },
    (err) => {
      geoLoading.value = false;
      GlassMessage.error("定位失败：" + (err?.message || "已拒绝授权"));
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
  );
}

// ---------- 天气数据 ----------
async function fetchWeather(lat: number, lon: number) {
  loading.value = true;
  errorMsg.value = "";
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl` +
      `&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,is_day` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max` +
      `&timezone=auto&forecast_days=16`;
    const res = await fetch(url);
    const j = await res.json();
    if (j.error) throw new Error(j.reason || "接口返回错误");
    weather.value = j;
  } catch (e: any) {
    errorMsg.value = "获取天气失败：" + (e?.message || e);
  } finally {
    loading.value = false;
  }
}

// ---------- 逐小时 ----------
const hourly = computed(() => {
  const w = weather.value;
  if (!w?.hourly) return [];
  const h = w.hourly;
  const now = new Date();
  let start = h.time.findIndex((t: string) => new Date(t) >= now);
  if (start < 0) start = 0;
  const out = [];
  for (let i = start; i < Math.min(start + 24, h.time.length); i++) {
    const hour = new Date(h.time[i]).getHours();
    const info = wmo(h.weather_code[i], h.is_day?.[i] === 1);
    out.push({
      label: i === start ? "现在" : `${hour}时`,
      emoji: info.emoji,
      temp: h.temperature_2m[i],
      pop: h.precipitation_probability?.[i] ?? 0,
    });
  }
  return out;
});

// ---------- 7 天 ----------
const daily = computed(() => {
  const w = weather.value;
  if (!w?.daily) return [];
  const d = w.daily;
  const week = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  const temps = d.temperature_2m_max.concat(d.temperature_2m_min);
  const gMin = Math.min(...temps);
  const gMax = Math.max(...temps);
  const span = Math.max(1, gMax - gMin);
  const out = [];
  for (let i = 0; i < d.time.length; i++) {
    const dt = new Date(d.time[i] + "T00:00");
    const label = i === 0 ? "今天" : i === 1 ? "明天" : week[dt.getDay()];
    const info = wmo(d.weather_code[i], true);
    const tmin = d.temperature_2m_min[i];
    const tmax = d.temperature_2m_max[i];
    const left = ((tmin - gMin) / span) * 100;
    const width = ((tmax - tmin) / span) * 100;
    out.push({
      label,
      emoji: info.emoji,
      pop: d.precipitation_probability_max?.[i] ?? 0,
      tmin,
      tmax,
      barStyle: { left: left + "%", width: Math.max(width, 6) + "%" },
    });
  }
  return out;
});

// 按选择跨度切片（温度刻度仍基于全量 daily，保证 7/15 天一致）
const dailyView = computed(() => daily.value.slice(0, dailyRange.value));

// ---------- 详情派生 ----------
const rainSummary = computed(() => {
  const sum = weather.value?.daily?.precipitation_sum?.[0] ?? 0;
  return `${sum} mm`;
});
const nextHourRain = computed(() => {
  const p = hourly.value[0]?.pop ?? 0;
  const amt = weather.value?.hourly?.precipitation?.[0] ?? 0;
  if (amt <= 0 && p <= 0) return "未来 1 小时无降水";
  return `未来 1 小时降水约 ${amt} mm（概率 ${p}%）`;
});
const humidityDesc = computed(() => {
  const h = current.value.relative_humidity_2m ?? 0;
  if (h >= 80) return "潮湿";
  if (h <= 30) return "干燥";
  return "舒适";
});
const windDirText = computed(() => {
  const dirs = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
  const deg = current.value.wind_direction_10m ?? 0;
  return dirs[Math.round(deg / 45) % 8];
});
const pressureDesc = computed(() => {
  const p = current.value.pressure_msl ?? 1013;
  return p >= 1020 ? "高压" : p <= 1005 ? "低压" : "正常";
});
const uvValue = computed(() => weather.value?.daily?.uv_index_max?.[0]?.toFixed(1) ?? "—");
const uvLevel = computed(() => {
  const v = Number(uvValue.value);
  if (isNaN(v)) return "—";
  if (v < 3) return "低";
  if (v < 6) return "中等";
  if (v < 8) return "高";
  if (v < 11) return "很高";
  return "极高";
});
const sunriseTime = computed(() => fmtTime(weather.value?.daily?.sunrise?.[0]));
const sunsetTime = computed(() => fmtTime(weather.value?.daily?.sunset?.[0]));

function fmtTime(s?: string) {
  if (!s) return "—";
  return s.split("T")[1]?.slice(0, 5) || "—";
}

// ---------- WMO 天气代码映射 ----------
function wmo(code: number, day = true): { text: string; emoji: string } {
  const m: Record<number, [string, string, string]> = {
    0: ["晴", "☀️", "🌙"],
    1: ["晴间多云", "🌤️", "🌤️"],
    2: ["局部多云", "⛅", "☁️"],
    3: ["阴", "☁️", "☁️"],
    45: ["有雾", "🌫️", "🌫️"],
    48: ["雾凇", "🌫️", "🌫️"],
    51: ["小毛毛雨", "🌦️", "🌦️"],
    53: ["毛毛雨", "🌦️", "🌦️"],
    55: ["大毛毛雨", "🌦️", "🌦️"],
    56: ["冻毛毛雨", "🌧️", "🌧️"],
    57: ["冻毛毛雨", "🌧️", "🌧️"],
    61: ["小雨", "🌧️", "🌧️"],
    63: ["中雨", "🌧️", "🌧️"],
    65: ["大雨", "🌧️", "🌧️"],
    66: ["冻雨", "🌧️", "🌧️"],
    67: ["冻雨", "🌧️", "🌧️"],
    71: ["小雪", "🌨️", "🌨️"],
    73: ["中雪", "🌨️", "🌨️"],
    75: ["大雪", "🌨️", "🌨️"],
    77: ["雪粒", "🌨️", "🌨️"],
    80: ["阵雨", "🌦️", "🌦️"],
    81: ["阵雨", "🌦️", "🌦️"],
    82: ["强阵雨", "⛈️", "⛈️"],
    85: ["阵雪", "🌨️", "🌨️"],
    86: ["强阵雪", "🌨️", "🌨️"],
    95: ["雷阵雨", "⛈️", "⛈️"],
    96: ["雷暴伴冰雹", "⛈️", "⛈️"],
    99: ["强雷暴冰雹", "⛈️", "⛈️"],
  };
  const v = m[code] || ["未知", "🌡️", "🌡️"];
  return day ? { text: v[0], emoji: v[1] } : { text: v[0], emoji: v[2] };
}

function gradientFor(code: number, day: boolean): string {
  if (!day) return "linear-gradient(165deg, #11203f 0%, #1f2f56 55%, #2d3a63 100%)";
  if (code === 0) return "linear-gradient(165deg, #1f6fd6 0%, #4aa3e0 55%, #8fc7f0 100%)";
  if (code === 1 || code === 2) return "linear-gradient(165deg, #2e7bd6 0%, #6fb0e0 100%)";
  if (code === 3) return "linear-gradient(165deg, #3a4756 0%, #6b7888 100%)";
  if (code === 45 || code === 48) return "linear-gradient(165deg, #454e59 0%, #7b8590 100%)";
  if (code >= 51 && code <= 67) return "linear-gradient(165deg, #3f5e7a 0%, #6c89a3 100%)";
  if (code >= 71 && code <= 77) return "linear-gradient(165deg, #52617a 0%, #8b97a8 100%)";
  if (code >= 80 && code <= 86) return "linear-gradient(165deg, #36567a 0%, #6485a3 100%)";
  if (code >= 95) return "linear-gradient(165deg, #2c2c4a 0%, #4a4a72 100%)";
  return "linear-gradient(165deg, #1f6fd6 0%, #8fc7f0 100%)";
}
</script>

<style scoped>
.weather-page {

  padding: 14px 14px 8px;
  min-height: calc(100% + 16px);
  border-radius: 18px;
  color: #fff;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.18);
  overflow: hidden;
  margin-bottom: 20px;
}

/* 顶部搜索 */
.top-bar {
  display: flex;
  gap: 8px;
  align-items: center;
  position: relative;
  z-index: 3;
}
.search-box {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  background: rgba(255, 255, 255, 0.18);
  border: 0.5px solid rgba(255, 255, 255, 0.28);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-radius: 12px;
  padding: 8px 10px;
  color: #fff;
}
.search-box svg { opacity: 0.85; flex-shrink: 0; }
.search-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  color: #fff;
  font-size: 14px;
}
.search-input::placeholder { color: rgba(255, 255, 255, 0.6); }
.clear-x {
  border: none;
  background: rgba(255, 255, 255, 0.2);
  color: #fff;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  cursor: pointer;
  font-size: 15px;
  line-height: 1;
  flex-shrink: 0;
}
.locate-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0.5px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  padding: 8px 12px;
  border-radius: 12px;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.2s;
}
.locate-btn:active:not(:disabled) { transform: scale(0.95); }
.locate-btn:disabled { opacity: 0.7; cursor: default; }
.locate-ico { display: inline-flex; }

/* 操作组 */
.actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.icon-btn {
  width: 34px; height: 34px;
  border-radius: 10px;
  border: 0.5px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #fff; font-size: 17px; line-height: 1;
  cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  transition: all 0.2s;
}
.icon-btn.on { color: #ffd60a; }
.icon-btn:disabled { opacity: 0.4; cursor: default; }
.unit-toggle {
  display: flex;
  border-radius: 10px;
  overflow: hidden;
  border: 0.5px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}
.unit-toggle button {
  border: none; background: transparent;
  color: rgba(255, 255, 255, 0.8);
  font-size: 12.5px; font-weight: 500;
  padding: 0 10px; height: 34px; cursor: pointer;
  transition: all 0.18s;
}
.unit-toggle button.active {
  background: rgba(255, 255, 255, 0.9);
  color: #1d1d1f; font-weight: 600;
}

/* 收藏栏 */
.fav-bar {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  margin-top: 10px;
  padding-bottom: 4px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.4) transparent;
}
.fav-bar::-webkit-scrollbar { height: 5px; }
.fav-bar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.35); border-radius: 999px; }
.fav-chip {
  flex: 0 0 auto;
  border: 0.5px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #fff; font-size: 13px;
  padding: 6px 14px; border-radius: 999px;
  cursor: pointer; white-space: nowrap;
  transition: all 0.18s;
}
.fav-chip:hover { background: rgba(255, 255, 255, 0.26); }
.fav-chip.active {
  background: rgba(255, 255, 255, 0.92);
  color: #1d1d1f; font-weight: 600;
}
.fav-label { pointer-events: none; }
.fav-del {
  margin-left: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px; height: 16px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.18);
  font-size: 14px; line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s;
}
.fav-chip.active .fav-del { background: rgba(0, 0, 0, 0.12); }
.fav-del:hover { background: rgba(0, 0, 0, 0.38); }

/* 建议 */
.suggestions {
  position: absolute;
  left: 14px;
  right: 14px;
  top: 52px;
  z-index: 10;
  background: rgba(30, 40, 60, 0.82);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 0.5px solid rgba(255, 255, 255, 0.18);
  border-radius: 14px;
  padding: 6px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.3);
  max-height: 280px;
  overflow: auto;
}
.sug-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.15s;
}
.sug-item:hover { background: rgba(255, 255, 255, 0.12); }
.sug-name { font-size: 14px; font-weight: 600; }
.sug-region { font-size: 12px; color: rgba(255, 255, 255, 0.6); }

/* 状态 */
.state {
  text-align: center;
  padding: 70px 20px;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.85);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.state.err { color: #ffd2cc; }

/* Hero */
.hero {
  text-align: center;
  padding: 46px 0 26px;
}
.city { font-size: 22px; font-weight: 600; letter-spacing: 0.5px; }
.temp {
  font-size: 92px;
  font-weight: 200;
  line-height: 1;
  margin: 6px 0 2px;
  letter-spacing: -3px;
}
.temp .deg { font-weight: 200; }
.cond { font-size: 18px; font-weight: 500; }
.hl { font-size: 14px; opacity: 0.9; margin-top: 6px; }

/* 卡片 */
.card {
  background: rgba(255, 255, 255, 0.16);
  border: 0.5px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-radius: 16px;
  padding: 12px 14px;
  margin-top: 12px;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.12);
}
.card-title {
  font-size: 12.5px;
  font-weight: 600;
  opacity: 0.85;
  margin-bottom: 10px;
  text-transform: none;
  letter-spacing: 0.3px;
}
.card-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.card-title-row .card-title { margin-bottom: 0; }
.range-toggle {
  display: flex;
  border-radius: 8px;
  overflow: hidden;
  border: 0.5px solid rgba(255, 255, 255, 0.3);
  background: rgba(255, 255, 255, 0.1);
}
.range-toggle button {
  border: none;
  background: transparent;
  color: rgba(255, 255, 255, 0.8);
  font-size: 11.5px;
  font-weight: 500;
  padding: 4px 10px;
  cursor: pointer;
  transition: all 0.18s;
}
.range-toggle button.active {
  background: rgba(255, 255, 255, 0.9);
  color: #1d1d1f;
  font-weight: 600;
}

/* 逐小时 */
.hour-scroll {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.4) transparent;
}
.hour-scroll::-webkit-scrollbar { height: 5px; }
.hour-scroll::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.35); border-radius: 999px; }
.hour-item {
  flex: 0 0 auto;
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
}
.h-time { font-size: 12px; opacity: 0.85; }
.h-emoji { font-size: 20px; line-height: 1; }
.h-temp { font-size: 15px; font-weight: 600; }
.h-pop { font-size: 11px; height: 14px; color: #7ecbff; font-weight: 600; }
.h-pop.active { opacity: 1; }
.h-pop:not(.active) { opacity: 0; }

/* 7 天 */
.day-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-top: 0.5px solid rgba(255, 255, 255, 0.12);
}
.day-row:first-of-type { border-top: none; }
.d-name { width: 42px; font-size: 14px; font-weight: 500; flex-shrink: 0; }
.d-emoji { font-size: 18px; width: 24px; text-align: center; flex-shrink: 0; }
.d-pop { width: 34px; font-size: 11px; color: #7ecbff; font-weight: 600; text-align: right; flex-shrink: 0; }
.d-pop:not(.active) { opacity: 0; }
.d-min { width: 30px; font-size: 14px; text-align: right; opacity: 0.85; flex-shrink: 0; }
.d-bar {
  flex: 1;
  position: relative;
  height: 5px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 999px;
}
.d-fill {
  position: absolute;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #6ec6ff 0%, #ffd166 100%);
}
.d-max { width: 30px; font-size: 14px; text-align: left; flex-shrink: 0; }

/* 详情网格 */
.detail-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 12px;
}
.detail {
  margin-top: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
}
.d-label { font-size: 12.5px; opacity: 0.85; font-weight: 600; }
.d-big { font-size: 26px; font-weight: 600; line-height: 1.1; }
.d-big.sm { font-size: 22px; }
.d-big .unit { font-size: 13px; font-weight: 500; opacity: 0.8; margin-left: 2px; }
.d-sub { font-size: 11.5px; opacity: 0.75; }

.data-source {
  text-align: center;
  font-size: 11px;
  opacity: 0.55;
  margin-top: 16px;
}

/* spinner */
.spinner-sm {
  width: 16px; height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
.spinner-xs {
  width: 12px; height: 12px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* 过渡 */
.fade-enter-active, .fade-leave-active { transition: opacity 0.18s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
</style>
