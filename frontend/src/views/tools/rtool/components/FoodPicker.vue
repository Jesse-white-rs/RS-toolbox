<template>
  <TwoPage title="今天吃什么">
    <div class="food-container">
      <!-- 模式切换 -->
      <div class="mode-bar ios-glass">
        <button :class="{ active: mode === 'home' }" @click="mode = 'home'">🏠 自己做</button>
        <button :class="{ active: mode === 'out' }" @click="mode = 'out'">🍽️ 外面吃</button>
      </div>

      <!-- ========== 自己做 ========== -->
      <div v-if="mode === 'home'" class="home-mode">
        <div class="settings-card ios-glass">
          <div class="setting-row">
            <span class="setting-label">几道菜</span>
            <div class="stepper">
              <button @click="dishCount > 2 && dishCount--">−</button>
              <span class="stepper-val">{{ dishCount }}</span>
              <button @click="dishCount < 5 && dishCount++">+</button>
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-label">荤菜数量</span>
            <div class="stepper">
              <button @click="meatCount > 0 && meatCount--">−</button>
              <span class="stepper-val">{{ meatCount }}</span>
              <button @click="meatCount < dishCount && meatCount++">+</button>
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-label">素菜数量</span>
            <span class="setting-val-auto">{{ vegCount }} 道（自动）</span>
          </div>
          <div class="setting-row">
            <label class="checkbox-label">
              <input type="checkbox" v-model="includeSoup" />
              <span class="check-box"></span>
              <span>包含一道汤</span>
            </label>
          </div>
          <div class="btn-row">
            <button class="btn-manage" @click="showManageHome = true">📝 管理菜谱</button>
            <button class="action-btn" @click="generateHome">🎲 随机搭配</button>
          </div>
        </div>

        <Transition name="result-pop" mode="out-in">
          <div v-if="result.home.length" :key="'home-result'" class="result-card ios-glass">
            <div class="result-title">🍳 今晚菜单</div>
            <div v-if="result.soup" class="dish-item soup">
              <span class="dish-type">🥣 汤</span>
              <span class="dish-name">{{ result.soup }}</span>
            </div>
            <div v-for="(d, i) in result.home" :key="i" class="dish-item" :class="d.type">
              <span class="dish-type">{{ d.type === 'meat' ? '🥩 荤' : '🥬 素' }}</span>
              <span class="dish-name">{{ d.name }}</span>
            </div>
            <div class="result-actions">
              <button class="btn-secondary" @click="generateHome">换一换</button>
            </div>
          </div>
        </Transition>
      </div>

      <!-- ========== 外面吃 ========== -->
      <div v-if="mode === 'out'" class="out-mode">
        <div class="settings-card ios-glass">
          <div class="setting-row tastes-row">
            <span class="setting-label">口味偏好</span>
            <div class="tag-row">
              <button v-for="t in tasteTags" :key="t" :class="{ active: tastes.includes(t) }" @click="toggleTaste(t)" class="tag-btn">{{ t }}</button>
            </div>
          </div>
          <div class="btn-row">
            <button class="btn-manage" @click="showManageOut = true">📝 管理餐厅</button>
            <button class="action-btn" @click="generateOut">🎲 随机推荐</button>
          </div>
        </div>

        <Transition name="result-pop" mode="out-in">
          <div v-if="result.out.name" :key="'out-result'" class="result-card ios-glass">
            <div class="result-title">🍽️ 推荐餐厅</div>
            <div class="restaurant-card">
              <div class="restaurant-header">
                <span class="restaurant-cuisine">{{ result.out.cuisine }}</span>
                <span class="restaurant-name">{{ result.out.name }}</span>
              </div>
              <div class="restaurant-dishes" v-if="result.out.dishes.length">
                <span class="dishes-label">推荐菜品：</span>
                <span class="dish-tag" v-for="d in result.out.dishes" :key="d">{{ d }}</span>
              </div>
              <div class="restaurant-note">{{ result.out.note }}</div>
            </div>
            <div class="result-actions">
              <button class="btn-secondary" @click="generateOut">换一家</button>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <!-- ========== 管理弹窗 ========== -->
    <Modal v-model:visible="showManageHome" title="管理菜谱" :showFooter="false" customClass="food-manage-modal">
      <div class="manage-panel">
        <div class="manage-tabs">
          <button :class="{ active: homeTab === 'meat' }" @click="homeTab = 'meat'">🥩 荤菜 ({{ homeMeatList.length }})</button>
          <button :class="{ active: homeTab === 'veg' }" @click="homeTab = 'veg'">🥬 素菜 ({{ homeVegList.length }})</button>
          <button :class="{ active: homeTab === 'soup' }" @click="homeTab = 'soup'">🥣 汤 ({{ homeSoupList.length }})</button>
        </div>
        <div class="manage-add-row">
          <input v-model="newHomeDish" class="manage-input" :placeholder="homeTab === 'meat' ? '添加荤菜名称...' : homeTab === 'veg' ? '添加素菜名称...' : '添加汤名称...'" @keydown.enter="addHomeDish" />
          <button class="manage-add-btn" @click="addHomeDish">添加</button>
        </div>
        <div class="manage-list">
          <TransitionGroup name="list">
            <div v-for="item in currentHomeList" :key="item.id" class="manage-item">
              <span class="manage-item-name">{{ item.name }}</span>
              <div class="manage-item-actions">
                <button class="manage-edit-btn" @click="startEditHome(item)">编辑</button>
                <button class="manage-del-btn" @click="deleteHomeDish(item.id!)">删除</button>
              </div>
            </div>
          </TransitionGroup>
          <div v-if="!currentHomeList.length" class="manage-empty">暂无数据</div>
        </div>
      </div>
    </Modal>

    <Modal v-model:visible="showManageOut" title="管理餐厅" :showFooter="false" customClass="food-manage-modal">
      <div class="manage-panel">
        <div class="manage-add-row">
          <input v-model="newOutName" class="manage-input" placeholder="餐厅名称" @keydown.enter="addOutRestaurant" />
          <input v-model="newOutCuisine" class="manage-input small" placeholder="菜系" />
          <button class="manage-add-btn" @click="addOutRestaurant">添加</button>
        </div>
        <div class="manage-list">
          <TransitionGroup name="list">
            <div v-for="item in outRestaurantList" :key="item.id" class="manage-item manage-item-out">
              <div class="manage-item-info">
                <span class="manage-item-name">{{ item.name }}</span>
                <span class="manage-item-cuisine">{{ item.cuisine }}</span>
              </div>
              <div class="manage-item-actions">
                <button class="manage-edit-btn" @click="startEditOut(item)">编辑</button>
                <button class="manage-del-btn" @click="deleteOutRestaurant(item.id!)">删除</button>
              </div>
            </div>
          </TransitionGroup>
          <div v-if="!outRestaurantList.length" class="manage-empty">暂无数据</div>
        </div>
      </div>
    </Modal>

    <Modal v-model:visible="showEditHome" title="编辑菜品" :showFooter="true" confirmText="保存" cancelText="取消" @confirm="saveEditHome" @cancel="showEditHome = false">
      <div class="edit-form"><div class="edit-field"><label>菜品名称</label><input v-model="editHomeName" class="edit-input" /></div></div>
    </Modal>

    <Modal v-model:visible="showEditOut" title="编辑餐厅" :showFooter="true" confirmText="保存" cancelText="取消" @confirm="saveEditOut" @cancel="showEditOut = false">
      <div class="edit-form">
        <div class="edit-field"><label>餐厅名称</label><input v-model="editOutName" class="edit-input" /></div>
        <div class="edit-field"><label>菜系</label><input v-model="editOutCuisine" class="edit-input" /></div>
        <div class="edit-field"><label>推荐菜品（逗号分隔）</label><input v-model="editOutDishes" class="edit-input" placeholder="毛肚, 虾滑, 酥肉" /></div>
        <div class="edit-field"><label>备注</label><input v-model="editOutNote" class="edit-input" /></div>
        <div class="edit-field"><label>口味标签（逗号分隔）</label><input v-model="editOutTastes" class="edit-input" placeholder="🌶️辣, 🥘火锅" /></div>
      </div>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'
import Modal from '../../../../components/Modal/index.vue'
import Dexie, { type Table } from 'dexie'

interface HomeDish { id?: number; name: string; type: 'meat' | 'veg' | 'soup' }
interface OutRestaurant { id?: number; name: string; cuisine: string; dishes: string[]; note: string; tastes: string[] }

class FoodDB extends Dexie {
  homeDishes!: Table<HomeDish, number>
  outRestaurants!: Table<OutRestaurant, number>
  constructor() {
    super('SellerPCHelperFoodDB')
    this.version(1).stores({ homeDishes: '++id, type', outRestaurants: '++id' })
  }
}

const db = new FoodDB()

const defaultMeatDishes = ['红烧肉','糖醋排骨','宫保鸡丁','鱼香肉丝','回锅肉','水煮肉片','红烧排骨','青椒肉丝','辣子鸡','啤酒鸭','红烧鸡块','可乐鸡翅','蒜蓉虾仁','红烧牛肉','葱爆羊肉','京酱肉丝','红烧带鱼','清蒸鲈鱼','剁椒鱼头','酸菜鱼','红烧狮子头','木须肉','孜然牛肉','黑椒牛柳','咖喱鸡','椒盐排骨','干锅肥肠','毛血旺','麻婆豆腐烧牛肉','蚝油牛肉','蒜香排骨','烤鸡腿','啤酒烧鸭','红烧鲫鱼','香煎带鱼','板栗烧鸡','黄豆焖猪蹄','土豆烧牛腩','金汤肥牛','蒜蓉粉丝蒸虾','菠萝咕咾肉','盐煎肉','泡椒牛肉','豆豉蒸排骨','酱爆鸡丁','糖醋鱼','葱油鸡','白切鸡','三杯鸡','红烧肥肠','泡椒牛蛙','黑鱼片','小酥肉','干煸牛肉丝','铁板牛肉','孜然羊肉','红烧肘子','粉蒸肉','梅菜扣肉','锅包肉','溜肉段','肉末蒸蛋','虾仁滑蛋']
const defaultVegDishes = ['番茄炒蛋','酸辣土豆丝','清炒时蔬','蒜蓉西兰花','地三鲜','干煸四季豆','麻婆豆腐','蚝油生菜','醋溜白菜','香菇青菜','红烧茄子','手撕包菜','韭菜鸡蛋','虎皮青椒','蒜苗炒蛋','凉拌黄瓜','西芹百合','白灼菜心','蒜蓉秋葵','清炒藕片','丝瓜炒蛋','红烧冬瓜','糖醋藕丁','清炒荷兰豆','青椒土豆片','蒜蓉菠菜','香干炒芹菜','油焖笋','炒合菜','葱烧豆腐','干锅花菜','蒜蓉空心菜','清炒山药','素炒平菇','西红柿烧豆腐','香辣海带丝','凉拌木耳','蒜蓉豆角','素炒茄子','青椒炒蛋','雪菜毛豆','五香素鸡','清炒茭白','蒜蓉芦笋','炒豆芽','素炒杏鲍菇','酸辣藕片','素烧腐竹','凉拌三丝','蒜蓉油麦菜']
const defaultSoupDishes = ['番茄蛋花汤','紫菜蛋花汤','冬瓜排骨汤','玉米排骨汤','萝卜牛肉汤','豆腐鲫鱼汤','酸辣汤','西湖牛肉羹','菌菇鸡汤','番茄牛腩汤','白菜豆腐汤','萝卜丝鸡蛋汤','山药排骨汤','海带排骨汤','莲藕排骨汤','豆腐虾滑汤','冬瓜花蛤汤','酸菜粉丝汤','鱼头豆腐汤','皮蛋瘦肉粥羹']
const defaultRestaurants: Omit<OutRestaurant,'id'>[] = [
  { name:'海底捞火锅',cuisine:'火锅',dishes:['毛肚','虾滑','捞派豆花','酥肉'],note:'服务超好，适合聚餐',tastes:['🥘火锅','🌶️辣','🍲清淡'] },
  { name:'兰州拉面',cuisine:'西北面食',dishes:['牛肉面','羊肉泡馍','大盘鸡','凉皮'],note:'面食爱好者的天堂',tastes:['🍜面食','🍲清淡'] },
  { name:'太二酸菜鱼',cuisine:'川菜',dishes:['老坛酸菜鱼','无骨鸡爪','红糖糍粑'],note:'酸菜比鱼好吃',tastes:['🌶️辣','🦞海鲜'] },
  { name:'肯德基',cuisine:'西式快餐',dishes:['吮指原味鸡','香辣鸡腿堡','葡式蛋挞'],note:'想吃炸鸡就选它',tastes:['🍗炸鸡','🍕西餐'] },
  { name:'木屋烧烤',cuisine:'烧烤',dishes:['烤羊肉串','烤茄子','烤生蚝'],note:'夜宵首选',tastes:['🍖烧烤','🌶️辣'] },
  { name:'萨莉亚',cuisine:'意式餐厅',dishes:['米兰风味肉酱面','奶油蘑菇汤','蒜香蜗牛'],note:'平价意餐',tastes:['🍕西餐'] },
  { name:'吉野家',cuisine:'日式快餐',dishes:['牛肉饭','鸡肉饭','味增汤'],note:'干净卫生',tastes:['🍣日料','🍲清淡'] },
  { name:'渝是乎',cuisine:'重庆江湖菜',dishes:['辣子鸡','水煮鱼','毛血旺'],note:'正宗麻辣风味',tastes:['🌶️辣','🦞海鲜'] },
  { name:'大鼓米线',cuisine:'云南米线',dishes:['过桥米线','酸汤肥牛米线'],note:'一碗米线暖到心里',tastes:['🍜面食','🍲清淡','🌶️辣'] },
  { name:'杨国福麻辣烫',cuisine:'麻辣烫',dishes:['自选麻辣烫'],note:'丰俭由人',tastes:['🌶️辣','🍲清淡'] },
]

const mode = ref<'home'|'out'>('home')
const dishCount = ref(3); const meatCount = ref(1); const includeSoup = ref(true)
const vegCount = computed(() => dishCount.value - meatCount.value)
const tastes = ref<string[]>([])
const tasteTags = ['🌶️辣','🍜面食','🍣日料','🍕西餐','🥘火锅','🍗炸鸡','🍲清淡','🍖烧烤','🦞海鲜','🥟饺子']
const toggleTaste = (t:string) => { const i=tastes.value.indexOf(t); if(i>=0)tastes.value.splice(i,1); else tastes.value.push(t) }

const result = reactive<{ home:{name:string;type:string}[]; soup:string; out:{name:string;cuisine:string;dishes:string[];note:string} }>({
  home:[], soup:'', out:{name:'',cuisine:'',dishes:[],note:''},
})

const homeMeatList=ref<HomeDish[]>([]); const homeVegList=ref<HomeDish[]>([]); const homeSoupList=ref<HomeDish[]>([])
const outRestaurantList=ref<OutRestaurant[]>([])

const currentHomeList = computed(() => { if(homeTab.value==='meat')return homeMeatList.value; if(homeTab.value==='veg')return homeVegList.value; return homeSoupList.value })

const showManageHome=ref(false); const showManageOut=ref(false); const homeTab=ref<'meat'|'veg'|'soup'>('meat'); const newHomeDish=ref('')
const showEditHome=ref(false); const editHomeId=ref(0); const editHomeName=ref('')
const newOutName=ref(''); const newOutCuisine=ref('')
const showEditOut=ref(false); const editOutId=ref(0); const editOutName=ref(''); const editOutCuisine=ref(''); const editOutDishes=ref(''); const editOutNote=ref(''); const editOutTastes=ref('')

async function initDB(){
  const mc=await db.homeDishes.where('type').equals('meat').count()
  if(mc===0){ await db.homeDishes.bulkAdd(defaultMeatDishes.map(n=>({name:n,type:'meat' as const}))); await db.homeDishes.bulkAdd(defaultVegDishes.map(n=>({name:n,type:'veg' as const}))); await db.homeDishes.bulkAdd(defaultSoupDishes.map(n=>({name:n,type:'soup' as const}))) }
  if(await db.outRestaurants.count()===0) await db.outRestaurants.bulkAdd(defaultRestaurants as OutRestaurant[])
  await loadHomeList(); await loadOutList()
}
async function loadHomeList(){ homeMeatList.value=await db.homeDishes.where('type').equals('meat').toArray(); homeVegList.value=await db.homeDishes.where('type').equals('veg').toArray(); homeSoupList.value=await db.homeDishes.where('type').equals('soup').toArray() }
async function loadOutList(){ outRestaurantList.value=await db.outRestaurants.toArray() }
async function addHomeDish(){ const n=newHomeDish.value.trim(); if(!n)return; await db.homeDishes.add({name:n,type:homeTab.value}); newHomeDish.value=''; await loadHomeList() }
async function deleteHomeDish(id:number){ await db.homeDishes.delete(id); await loadHomeList() }
function startEditHome(item:HomeDish){ editHomeId.value=item.id!; editHomeName.value=item.name; showEditHome.value=true }
async function saveEditHome(){ const n=editHomeName.value.trim(); if(!n)return; await db.homeDishes.update(editHomeId.value,{name:n}); showEditHome.value=false; await loadHomeList() }
async function addOutRestaurant(){ const n=newOutName.value.trim(); const c=newOutCuisine.value.trim(); if(!n)return; await db.outRestaurants.add({name:n,cuisine:c,dishes:[],note:'',tastes:[]}); newOutName.value=''; newOutCuisine.value=''; await loadOutList() }
async function deleteOutRestaurant(id:number){ await db.outRestaurants.delete(id); await loadOutList() }
function startEditOut(item:OutRestaurant){ editOutId.value=item.id!; editOutName.value=item.name; editOutCuisine.value=item.cuisine; editOutDishes.value=item.dishes.join(', '); editOutNote.value=item.note; editOutTastes.value=item.tastes.join(', '); showEditOut.value=true }
async function saveEditOut(){ const n=editOutName.value.trim(); if(!n)return; await db.outRestaurants.update(editOutId.value,{name:n,cuisine:editOutCuisine.value.trim(),dishes:editOutDishes.value.split(/[,，]/).map(s=>s.trim()).filter(Boolean),note:editOutNote.value.trim(),tastes:editOutTastes.value.split(/[,，]/).map(s=>s.trim()).filter(Boolean)}); showEditOut.value=false; await loadOutList() }

const shuffle=<T>(arr:T[]):T[]=>{ const a=[...arr]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]] } return a }
const pickRandom=<T>(arr:T[],n:number):T[]=>shuffle(arr).slice(0,n)

const generateHome=()=>{ const meats=pickRandom(homeMeatList.value.map(d=>d.name),meatCount.value); const vegs=pickRandom(homeVegList.value.map(d=>d.name),vegCount.value); const dishes:{name:string;type:string}[]=[]; const max=Math.max(meats.length,vegs.length); for(let i=0;i<max;i++){ if(i<meats.length)dishes.push({name:meats[i],type:'meat'}); if(i<vegs.length)dishes.push({name:vegs[i],type:'veg'}) } result.home=dishes; result.soup=includeSoup.value&&homeSoupList.value.length?homeSoupList.value[Math.floor(Math.random()*homeSoupList.value.length)].name:'' }
const generateOut=()=>{ let pool=outRestaurantList.value; if(tastes.value.length){ pool=pool.filter(r=>r.tastes.some(t=>tastes.value.includes(t))); if(!pool.length)pool=outRestaurantList.value } result.out=pool[Math.floor(Math.random()*pool.length)]||{name:'',cuisine:'',dishes:[],note:''} }

onMounted(initDB)
</script>

<style scoped>
.food-container { max-width: 100%; margin: 0 auto; padding: 10px 0; }

/* ===== 毛玻璃基类 ===== */
.ios-glass {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

/* ===== 模式切换 ===== */
.mode-bar {
  display: flex; gap: 4px; margin-bottom: 14px; padding: 4px;
  border-radius: 14px; box-shadow: 0 4px 16px rgba(0,0,0,0.05);
}
.mode-bar button {
  flex: 1; padding: 10px 0; border: none; border-radius: 11px; background: transparent;
  color: rgba(60,60,67,0.5); font-size: 14px; cursor: pointer; font-weight: 500; transition: all 0.25s;
}
.mode-bar button.active { background: #fff; color: #1d1d1f; font-weight: 700; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }

/* ===== 设置卡片 ===== */
.settings-card {
  border-radius: 16px; padding: 16px; margin-bottom: 14px;
  box-shadow: 0 2px 16px rgba(0,0,0,0.04);
}
.setting-row { display: flex; align-items: center; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(0,0,0,0.04); }
.setting-row:last-of-type { border-bottom: none; }
.setting-label { font-size: 14px; color: #1d1d1f; font-weight: 500; }
.setting-val-auto { font-size: 13px; color: rgba(60,60,67,0.4); }

.stepper { display: flex; align-items: center; gap: 14px; }
.stepper button {
  width: 32px; height: 32px; border-radius: 50%; border: 1.5px solid rgba(0,0,0,0.12);
  background: rgba(255,255,255,0.7); font-size: 18px; color: #007aff; cursor: pointer;
  display: flex; align-items: center; justify-content: center; transition: all 0.15s;
}
.stepper button:hover { border-color: #007aff; background: rgba(0,122,255,0.06); }
.stepper-val { font-size: 18px; font-weight: 700; color: #1d1d1f; min-width: 24px; text-align: center; }

.checkbox-label { display: flex; align-items: center; gap: 8px; font-size: 14px; color: #1d1d1f; cursor: pointer; }
.checkbox-label input { display: none; }
.check-box {
  width: 18px; height: 18px; border-radius: 4px; border: 1.5px solid rgba(120,120,128,0.3);
  display: flex; align-items: center; justify-content: center; transition: all 0.2s;
}
.checkbox-label input:checked + .check-box { background: #007aff; border-color: #007aff; }
.checkbox-label input:checked + .check-box::after { content:''; width:6px; height:10px; border:solid #fff; border-width:0 2px 2px 0; transform:rotate(45deg) translateY(-1px); }

/* ===== 按钮 ===== */
.btn-row { display: flex; gap: 10px; margin-top: 14px; }
.btn-manage {
  flex: 0 0 auto; padding: 12px 16px; border: none; border-radius: 12px;
  background: rgba(120,120,128,0.08); color: rgba(60,60,67,0.55);
  font-size: 14px; font-weight: 500; cursor: pointer; transition: all 0.2s; white-space: nowrap;
}
.btn-manage:hover { background: rgba(120,120,128,0.14); }
.action-btn {
  flex: 1; padding: 12px; border: none; border-radius: 14px;
  background: linear-gradient(180deg, #4da3ff, #007aff); color: #fff;
  font-size: 16px; font-weight: 600; cursor: pointer;
  box-shadow: 0 6px 20px rgba(0,122,255,0.3); transition: all 0.25s;
}
.action-btn:hover { transform: translateY(-2px); box-shadow: 0 10px 28px rgba(0,122,255,0.4); }
.action-btn:active { transform: scale(0.97); }

/* ===== 结果卡片 ===== */
.result-card {
  border-radius: 16px; padding: 16px; box-shadow: 0 2px 16px rgba(0,0,0,0.04);
}
.result-title { font-size: 16px; font-weight: 700; color: #1d1d1f; margin-bottom: 12px; }
.result-pop-enter-active { animation: popIn 0.4s cubic-bezier(0.22,0.61,0.36,1); }
.result-pop-leave-active { animation: popOut 0.18s ease; }
@keyframes popIn  { 0%{opacity:0;transform:scale(0.9) translateY(8px)} 100%{opacity:1;transform:scale(1) translateY(0)} }
@keyframes popOut { 0%{opacity:1;transform:scale(1)} 100%{opacity:0;transform:scale(0.92)} }

.dish-item { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid rgba(0,0,0,0.04); }
.dish-item:last-of-type { border-bottom: none; }
.dish-type { font-size: 12px; padding: 2px 8px; border-radius: 6px; font-weight: 600; min-width: 44px; text-align: center; }
.dish-item.meat .dish-type { background: rgba(231,76,60,0.1); color: #e74c3c; }
.dish-item.veg .dish-type { background: rgba(52,199,89,0.1); color: #27ae60; }
.dish-item.soup .dish-type { background: rgba(243,156,18,0.1); color: #f39c12; }
.dish-name { font-size: 15px; color: #1d1d1f; font-weight: 500; }

.result-actions { margin-top: 14px; text-align: center; }
.btn-secondary {
  padding: 8px 24px; border: 1px solid rgba(0,0,0,0.1); border-radius: 999px;
  background: rgba(255,255,255,0.6); color: #007aff; font-size: 13px; cursor: pointer; transition: all 0.15s;
}
.btn-secondary:hover { border-color: #007aff; background: rgba(0,122,255,0.06); }

/* ===== 口味标签 ===== */
.tastes-row { flex-wrap: wrap; gap: 8px; }
.tag-row { display: flex; flex-wrap: wrap; gap: 6px; max-width: 230px; justify-content: flex-end; }
.tag-btn {
  padding: 4px 10px; border: 1px solid rgba(0,0,0,0.1); border-radius: 999px;
  background: rgba(255,255,255,0.6); font-size: 12px; cursor: pointer; transition: all 0.15s; color: rgba(60,60,67,0.5);
}
.tag-btn:hover { border-color: #007aff; color: #007aff; }
.tag-btn.active { background: #007aff; color: #fff; border-color: #007aff; }

/* ===== 餐厅卡片 ===== */
.restaurant-card { padding: 12px 0; }
.restaurant-header { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.restaurant-cuisine { font-size: 12px; padding: 3px 10px; border-radius: 6px; background: rgba(0,122,255,0.08); color: #007aff; font-weight: 600; }
.restaurant-name { font-size: 18px; font-weight: 700; color: #1d1d1f; }
.restaurant-dishes { margin-bottom: 8px; }
.dishes-label { font-size: 13px; color: rgba(60,60,67,0.5); }
.dish-tag { display: inline-block; margin: 2px 4px; padding: 2px 10px; border-radius: 10px; background: rgba(231,76,60,0.06); color: #e74c3c; font-size: 12px; }
.restaurant-note { font-size: 13px; color: rgba(60,60,67,0.4); font-style: italic; }

/* ===== 管理面板 ===== */
.manage-panel { padding: 4px 0; }
.manage-tabs { display: flex; gap: 6px; margin-bottom: 12px; overflow-x: auto; scrollbar-width: none; }
.manage-tabs::-webkit-scrollbar { display: none; }
.manage-tabs button {
  padding: 6px 14px; border-radius: 8px; border: 1px solid rgba(0,0,0,0.08);
  background: rgba(255,255,255,0.7); font-size: 12px; color: rgba(60,60,67,0.5); cursor: pointer; transition: all 0.15s; white-space: nowrap; flex-shrink: 0;
}
.manage-tabs button.active { background: rgba(0,122,255,0.08); color: #007aff; border-color: rgba(0,122,255,0.2); }
.manage-add-row { display: flex; gap: 8px; margin-bottom: 12px; }
.manage-input {
  flex: 1; padding: 8px 12px; border: 1px solid rgba(0,0,0,0.08); border-radius: 8px;
  font-size: 13px; outline: none; background: rgba(255,255,255,0.7); box-sizing: border-box; transition: all 0.15s;
}
.manage-input:focus { border-color: rgba(0,122,255,0.3); box-shadow: 0 0 0 3px rgba(0,122,255,0.08); }
.manage-input.small { flex: 0 0 100px; }
.manage-add-btn {
  padding: 8px 16px; border: none; border-radius: 8px;
  background: #007aff; color: #fff; font-size: 13px; font-weight: 500; cursor: pointer; transition: all 0.15s; white-space: nowrap;
}
.manage-add-btn:hover { background: #0069e0; }
.manage-list { max-height: 360px; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(180,180,180,0.35) transparent; }
.manage-list::-webkit-scrollbar { width: 6px; }
.manage-list::-webkit-scrollbar-track { background: transparent; border-radius: 3px; }
.manage-list::-webkit-scrollbar-thumb { background: rgba(180,180,180,0.35); border-radius: 3px; }
.manage-item { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: 8px; transition: background 0.15s; }
.manage-item:hover { background: rgba(0,0,0,0.03); }
.manage-item-name { font-size: 13px; color: #1d1d1f; font-weight: 500; }
.manage-item-out { gap: 8px; }
.manage-item-info { display: flex; align-items: center; gap: 8px; min-width: 0; }
.manage-item-cuisine { font-size: 11px; padding: 1px 8px; border-radius: 6px; background: rgba(0,122,255,0.08); color: #007aff; white-space: nowrap; }
.manage-item-actions { display: flex; gap: 4px; flex-shrink: 0; }
.manage-edit-btn { padding: 3px 8px; border: none; border-radius: 6px; background: transparent; color: #007aff; font-size: 11px; cursor: pointer; transition: all 0.15s; }
.manage-edit-btn:hover { background: rgba(0,122,255,0.08); }
.manage-del-btn { padding: 3px 8px; border: none; border-radius: 6px; background: transparent; color: #e74c3c; font-size: 11px; cursor: pointer; transition: all 0.15s; }
.manage-del-btn:hover { background: rgba(231,76,60,0.08); }
.manage-empty { text-align: center; color: rgba(60,60,67,0.3); font-size: 13px; padding: 30px 0; }

.edit-form { display: flex; flex-direction: column; gap: 12px; padding: 4px 0; }
.edit-field label { display: block; font-size: 12px; color: rgba(60,60,67,0.4); margin-bottom: 4px; font-weight: 500; }
.edit-input { width: 100%; padding: 8px 12px; border: 1px solid rgba(0,0,0,0.08); border-radius: 8px; font-size: 13px; outline: none; background: rgba(255,255,255,0.7); box-sizing: border-box; transition: all 0.15s; }
.edit-input:focus { border-color: rgba(0,122,255,0.3); box-shadow: 0 0 0 3px rgba(0,122,255,0.08); }

.list-enter-active { transition: all 0.25s ease; }
.list-leave-active { transition: all 0.2s ease; }
.list-enter-from { opacity: 0; transform: translateY(-8px); }
.list-leave-to { opacity: 0; transform: translateX(10px); }
</style>
