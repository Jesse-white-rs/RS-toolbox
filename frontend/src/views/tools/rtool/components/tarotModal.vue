<template>
  <div class="tarot-container">
    <!-- ====== 阶段 0：选择牌阵 ====== -->
    <div v-if="phase === 'select'" class="phase-select">
      <div class="tarot-title-area">
        <div class="tarot-icon">🃏</div>
        <h2 class="tarot-title">塔罗牌占卜</h2>
        <p class="tarot-subtitle">静心凝神，默想你的问题，然后选择一种牌阵</p>
      </div>

      <div class="spread-options">
        <div
          v-for="sp in spreads"
          :key="sp.id"
          class="spread-card ios-glass"
          :class="{ active: selectedSpread === sp.id }"
          @click="selectedSpread = sp.id"
        >
          <div class="spread-icon">{{ sp.icon }}</div>
          <div class="spread-name">{{ sp.name }}</div>
          <div class="spread-desc">{{ sp.desc }}</div>
          <div class="spread-count">{{ sp.count }} 张牌</div>
        </div>
      </div>

      <button class="start-btn" :disabled="!selectedSpread" @click="startDivination">
        ✨ 开始占卜
      </button>
    </div>

    <!-- ====== 阶段 1：洗牌发牌 ====== -->
    <div v-else-if="phase === 'dealing'" class="phase-dealing">
      <div class="dealing-animation">
        <div class="shuffle-icon">🔮</div>
        <p class="shuffle-text">正在为你洗牌...</p>
        <div class="shuffle-bar">
          <div class="shuffle-fill" :style="{ width: shuffleProgress + '%' }"></div>
        </div>
      </div>
    </div>

    <!-- ====== 阶段 2：牌阵展示 & 翻牌 ====== -->
    <div v-else-if="phase === 'reading'" class="phase-reading">
      <div v-if="currentSpread" class="spread-layout" :class="'layout-' + currentSpread.id">
        <div v-for="(pos, idx) in currentSpread.positions" :key="idx" class="card-slot" :style="getSlotStyle(idx, currentSpread.id)">
          <div class="tarot-card" :class="{ flipped: revealed.has(idx), reversed: revealed.has(idx) && dealtCards[idx].isReversed }" @click="revealCard(idx)">
            <div class="card-inner">
              <div class="card-back">
                <div class="back-pattern"><span class="back-star">★</span></div>
              </div>
              <div class="card-face">
                <div class="card-rank">{{ dealtCards[idx].card.name }}</div>
                <div class="card-position-label">{{ pos.label }}</div>
              </div>
            </div>
          </div>
          <div class="slot-label">{{ pos.cnLabel }}</div>
        </div>
      </div>

      <div class="reveal-info" v-if="revealed.size < dealtCards.length">
        <p>点击卡牌翻开查看解读（{{ revealed.size }}/{{ dealtCards.length }}）</p>
      </div>

      <button v-if="revealed.size === dealtCards.length && !showReading" class="start-btn reading-btn" @click="showReading = true">
        📖 查看完整解读
      </button>

      <!-- ====== 阶段 3：解读结果 ====== -->
      <Transition name="reading-enter">
        <div v-if="showReading" class="phase-result">
          <div v-for="(pos, idx) in currentSpread!.positions" :key="idx" class="reading-item ios-glass">
            <div class="reading-header">
              <span class="reading-pos">{{ pos.cnLabel }}</span>
              <span class="reading-card-name">{{ dealtCards[idx].isReversed ? '逆位' : '正位' }} {{ dealtCards[idx].card.name }}</span>
            </div>
            <p class="reading-meaning">{{ getInterpretation(pos, dealtCards[idx]) }}</p>
          </div>

          <div class="reading-summary ios-glass">
            <div class="summary-title">✨ 综合启示</div>
            <p class="summary-text">{{ summaryText }}</p>
          </div>

          <button class="start-btn" @click="resetDivination">🔮 重新占卜</button>
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";

interface TarotCard {
  id: number; name: string; nameCn: string; type: "major" | "minor"; suit?: string; suitCn?: string;
  upright: string; reversed: string;
}
interface DealtCard { card: TarotCard; isReversed: boolean }
interface SpreadPosition { label: string; cnLabel: string }
interface Spread { id: string; name: string; desc: string; icon: string; count: number; positions: SpreadPosition[] }

const majorArcana: TarotCard[] = [
  { id:0,name:"The Fool",nameCn:"愚者",type:"major",upright:"新的开始、冒险、天真、 spontaneity。你正站在人生新旅程的起点，保持开放的心态，勇敢迈出第一步。",reversed:"鲁莽、犹豫不决、缺乏方向。你可能过于轻率地做出决定，或者因为害怕而停滞不前。重新审视你的计划。" },
  { id:1,name:"The Magician",nameCn:"魔术师",type:"major",upright:"创造力、技能、意志力、 manifest。你拥有实现目标所需的一切资源和能力，现在是行动的最佳时机。",reversed:"操纵、能力未发挥、欺骗。你可能正在滥用你的才能，或者对自己的能力缺乏信心。警惕表面现象。" },
  { id:2,name:"The High Priestess",nameCn:"女祭司",type:"major",upright:"直觉、潜意识、神秘智慧。相信你内心的声音，答案就在你的内心深处。保持耐心，静待时机。",reversed:"忽视直觉、隐藏的秘密、情感封闭。你可能忽略了内心深处的重要信息，或者有不愿面对的事实。" },
  { id:3,name:"The Empress",nameCn:"女皇",type:"major",upright:"丰饶、母性、自然、创造力。这是一个充满生命力和创造力的时期，滋养你周围的一切，收获即将到来。",reversed:"依赖、创造力枯竭、情感窒息。你可能过度依赖他人，或者在给予和接受之间失去了平衡。" },
  { id:4,name:"The Emperor",nameCn:"皇帝",type:"major",upright:"权威、结构、纪律、领导力。建立秩序和规则，用理性的力量掌控局面。这是巩固基础的时候。",reversed:"专制、滥用权力、混乱。你可能过于控制欲强，或者缺乏自律导致局面失控。学会灵活变通。" },
  { id:5,name:"The Hierophant",nameCn:"教皇",type:"major",upright:"传统、信仰、教育、精神指引。遵循既定的规则和传统智慧，寻求导师或机构的指导。",reversed:"反传统、质疑权威、教条主义。你可能需要打破常规，寻找自己的信仰之路，而非盲目追随。" },
  { id:6,name:"The Lovers",nameCn:"恋人",type:"major",upright:"爱、和谐、选择、价值观一致。面临重要的关系抉择，倾听内心真实的声音，做出忠于自我的决定。",reversed:"失衡、分离、价值观冲突。关系中可能出现分歧或沟通障碍，需要坦诚面对问题。" },
  { id:7,name:"The Chariot",nameCn:"战车",type:"major",upright:"胜利、决心、掌控、前进。通过意志力和自律克服困难，你将取得显著的进展和胜利。",reversed:"失控、挫折、方向错误。你可能用力过猛或方向有误，停下来重新校准你的目标。" },
  { id:8,name:"Strength",nameCn:"力量",type:"major",upright:"勇气、内在力量、耐心、温柔。真正的力量来自于内心的坚韧和对他人的同情，用温柔征服一切。",reversed:"软弱、自我怀疑、冲动。你可能感到力不从心，或被负面情绪压垮。找回你的内在平静。" },
  { id:9,name:"The Hermit",nameCn:"隐士",type:"major",upright:"内省、独处、寻求真理。暂时远离喧嚣，深入探索自己的内心世界，智慧将在静默中显现。",reversed:"孤独、逃避、过度隔离。你可能陷入了自我封闭，别忘了与人连接的重要性。" },
  { id:10,name:"Wheel of Fortune",nameCn:"命运之轮",type:"major",upright:"命运转折、机遇、循环。幸运之轮正向你转动，抓住眼前的机遇，顺应变化的方向。",reversed:"厄运、阻力、失控。你可能正经历一段低谷期，但请记住，轮子终将再次转动。保持信念。" },
  { id:11,name:"Justice",nameCn:"正义",type:"major",upright:"公正、真理、因果、平衡。你种下的因将收获相应的果，公平的裁决即将到来。诚实面对一切。",reversed:"不公、偏见、逃避责任。你可能面临不公平的对待，或者自己正在逃避应承担的责任。" },
  { id:12,name:"The Hanged Man",nameCn:"倒吊人",type:"major",upright:"牺牲、换位思考、暂停、放手。换个角度看问题，暂时的停顿能带来深刻的领悟。放手即是获得。",reversed:"固执、拖延、无意义的牺牲。你可能拒绝改变，或者做出了不值得的妥协。重新评估你的选择。" },
  { id:13,name:"Death",nameCn:"死神",type:"major",upright:"结束、转变、新生、放手。一个阶段即将结束，为新的开始腾出空间。拥抱变化，不要抗拒。",reversed:"抗拒改变、停滞、恐惧。你可能死死抓住过去不放，拒绝必要的结束。接受离别才能迎来新生。" },
  { id:14,name:"Temperance",nameCn:"节制",type:"major",upright:"平衡、调和、耐心、中庸。寻找生活的平衡点，不急不躁，循序渐进地达成目标。",reversed:"失衡、过度、缺乏耐心。你可能在某个方面走得太远，需要回到中间地带重新调整节奏。" },
  { id:15,name:"The Devil",nameCn:"恶魔",type:"major",upright:"束缚、欲望、物质主义、阴影。你可能被某种执念或不良关系所困，认识到束缚的存在是解脱的第一步。",reversed:"觉醒、挣脱束缚、重获自由。你意识到了自己的枷锁，正在或即将摆脱负面的影响。" },
  { id:16,name:"The Tower",nameCn:"高塔",type:"major",upright:"突变、崩塌、觉醒、真相大白。看似坚固的结构瞬间瓦解，这是必要的震荡，为真实的重建铺路。",reversed:"避免灾难、勉强维持、恐惧改变。你可能在逃避不可避免的改变，拖延只会让最后的冲击更大。" },
  { id:17,name:"The Star",nameCn:"星星",type:"major",upright:"希望、灵感、疗愈、宁静。经历了风暴后，希望之光照耀着你。保持信心，美好的事物正在到来。",reversed:"绝望、缺乏信心、迷失。你暂时看不到希望的光芒，但请记住，星星一直都在，只是暂时被云遮住了。" },
  { id:18,name:"The Moon",nameCn:"月亮",type:"major",upright:"幻觉、恐惧、潜意识、迷茫。前路模糊不清，但你的直觉将成为向导。相信你的潜意识传递的信息。",reversed:"真相浮现、恐惧消散、清晰。迷雾正在散去，隐藏的真相即将显露。勇敢面对现实。" },
  { id:19,name:"The Sun",nameCn:"太阳",type:"major",upright:"喜悦、成功、活力、光明。这是一切最明亮的时刻，享受你的成就和幸福，分享你的温暖。",reversed:"暂时的阴霾、快乐受阻、信心不足。美好依然存在，只是暂时被遮蔽。保持积极的心态。" },
  { id:20,name:"Judgement",nameCn:"审判",type:"major",upright:"觉醒、重生、召唤、清算。你被召唤去回应更高的使命，审视过往，做出最终的决定。",reversed:"逃避审判、无法释怀、自我怀疑。你可能在逃避重要的反思和决定，或者对自己过于严苛。" },
  { id:21,name:"The World",nameCn:"世界",type:"major",upright:"完成、圆满、成就、旅程终点。一个重要的周期圆满结束，你已达成目标，享受这一刻的满足。",reversed:"未完成、延迟、缺乏完结。还有一些未了之事需要处理，循环尚未完全闭合。继续努力。" },
];

type SuitName = "Wands"|"Cups"|"Swords"|"Pentacles";
const suitInfo:{name:SuitName;cn:string}[]=[{name:"Wands",cn:"权杖"},{name:"Cups",cn:"圣杯"},{name:"Swords",cn:"宝剑"},{name:"Pentacles",cn:"星币"}];
const ranks:{name:string;cn:string}[]=[{name:"Ace",cn:"王牌"},{name:"Two",cn:"二"},{name:"Three",cn:"三"},{name:"Four",cn:"四"},{name:"Five",cn:"五"},{name:"Six",cn:"六"},{name:"Seven",cn:"七"},{name:"Eight",cn:"八"},{name:"Nine",cn:"九"},{name:"Ten",cn:"十"},{name:"Page",cn:"侍从"},{name:"Knight",cn:"骑士"},{name:"Queen",cn:"王后"},{name:"King",cn:"国王"}];

function buildMinorArcana():TarotCard[]{
  const cards:TarotCard[]=[];
  const meanings:Record<SuitName,Record<string,{up:string;rev:string}>>={
    Wands:{ Ace:{up:"新的创意、灵感迸发、行动的开始。一个充满激情的新项目或机会正在召唤你。",rev:"延迟的开始、缺乏方向、创意枯竭。你可能感到有心无力，需要重新找到你的热情所在。"},Two:{up:"规划、展望未来、决策时刻。你已经有了方向，现在需要制定具体的行动计划。",rev:"犹豫不决、计划受阻、对未来恐惧。过多的选择让你举棋不定，先迈出一小步。"},Three:{up:"扩展、探索、远见。你的努力开始看到成果，现在是扩展视野的好时机。",rev:"挫折、计划受阻、失望。期望的结果有所延迟，但不要放弃长远目标。"},Four:{up:"稳定、庆祝、和谐。一段努力后的宁静时光，享受你的成就和身边的美好。",rev:"不稳定、焦虑、过渡期。看似安稳的局面下暗藏波动，保持警觉但不必过度担忧。"},Five:{up:"竞争、冲突、挑战。激烈的竞争激发你的斗志，将冲突转化为成长的动力。",rev:"避免冲突、和解、内心挣扎。你可能在逃避必要的对抗，或者正在寻求内心的和解。"},Six:{up:"胜利、认可、进步。你的努力获得了应有的认可和回报，继续勇往直前。",rev:"失败、不被认可、傲慢。可能因为骄傲自满而错失良机，保持谦逊。"},Seven:{up:"坚持、防御、立场坚定。面对挑战，坚定你的立场和信念，勇敢捍卫你的成果。",rev:"放弃、自我怀疑、被压倒。你可能感到难以支撑，考虑是否需要调整策略而非硬撑。"},Eight:{up:"快速行动、进展、消息。事情正在加速发展，好消息即将到来，抓住时机。",rev:"延迟、停滞、混乱。进展被意外阻碍，耐心等待时机，不要强行推进。"},Nine:{up:"坚持、韧劲、最后的考验。你已接近终点，虽然疲惫但不要放弃，胜利就在前方。",rev:"放弃、精疲力竭、固执。你可能快到极限了，问问自己是否值得继续，或者该调整方向。"},Ten:{up:"负担、责任、压力。你承担了太多，是时候分清主次，卸下不必要的负担。",rev:"释放、分担、减轻压力。你开始学会说不，或者终于放下了沉重的包袱。"},Page:{up:"探索、新消息、热情。一个充满好奇心和热情的年轻能量出现在你的生活中。",rev:"方向不定、坏消息、缺乏计划。热情有余但方向不足，先明确你的目标再行动。"},Knight:{up:"冒险、激情、行动力。充满活力和勇气地追求目标，大胆前行。",rev:"鲁莽、冲动、缺乏耐心。激情来得快去得也快，放慢速度确保方向正确。"},Queen:{up:"自信、温暖、独立。以自信和魅力感染身边的人，独立而充满吸引力。",rev:"嫉妒、缺乏自信、控制欲。你可能不自觉地在掌控他人，或者对自己的价值产生怀疑。"},King:{up:"领导力、远见、创业精神。展现你的领导才能，以宏大的视野引领方向。",rev:"专制、缺乏方向、滥用权力。你可能过于独断专行，或者缺乏真正的领导远见。"} },
    Cups:{ Ace:{up:"新感情、直觉、情感充盈。一种新的情感体验即将开启，敞开心扉迎接爱的流动。",rev:"情感空虚、爱被拒绝、压抑。你可能关闭了心门，或者一段情感未能如愿展开。"},Two:{up:"伴侣关系、和谐、相互吸引。一段美好的情感连接正在建立，双方心意相通。",rev:"分手、不平衡、信任破裂。关系中出现了裂痕，需要坦诚沟通来修复。"},Three:{up:"庆祝、友谊、团聚。与朋友或爱人共享欢乐时光，感恩身边的美好关系。",rev:"过度放纵、流言、孤立。欢聚可能变味，或者你感到被群体排斥。"},Four:{up:"厌倦、沉思、不满。你对现状感到无聊或不满，需要重新审视内心真正的渴望。",rev:"新动力、觉醒、抓住机遇。从停滞中苏醒，新的可能性正在向你招手。"},Five:{up:"失落、遗憾、哀伤。你可能经历了一段失望或失去，但请关注手中仍然拥有的。",rev:"接受、释怀、新的希望。你开始从失落中走出来，向前看，新的可能性正在出现。"},Six:{up:"回忆、怀旧、纯真。一段温馨的过去浮上心头，感受那份纯真的美好。",rev:"活在过去、无法前行、忘却。不要被过去束缚，是时候活在当下，创造新的回忆。"},Seven:{up:"幻想、选择、白日梦。面对多个诱人的选择，区分现实与幻想是关键。",rev:"清醒、现实、做出决定。你终于看清了真相，做出了务实的选择。"},Eight:{up:"离开、寻求更高、放下。勇敢地离开不再滋养你的环境，走向更有意义的方向。",rev:"恐惧离开、徘徊、缺乏勇气。你明知该走却迟迟不动，是什么在阻止你？"},Nine:{up:"愿望实现、满足、幸福。你的心愿正在或即将实现，享受这份深深的满足感。",rev:"愿望落空、不满足、贪婪。期望过高导致失望，珍惜你已经拥有的。"},Ten:{up:"家庭幸福、和谐、圆满。家庭和情感生活达到顶峰，享受这份温馨和充实。",rev:"家庭不和、失去和谐、破碎的梦。家庭或亲密关系中出现了裂痕，需要时间和沟通来修复。"},Page:{up:"创意灵感、直觉信息、浪漫。一个温柔灵性的消息或人物即将出现，保持开放。",rev:"情感不成熟、创意受阻、幻想破灭。你的期待可能不切实际，脚踏实地一些。"},Knight:{up:"浪漫追求、邀请、理想主义。追求梦想和爱情的骑士精神，怀着美好的理想前行。",rev:"情绪化、不切实际、幻灭。浪漫幻想可能破灭，需要面对现实。"},Queen:{up:"同理心、直觉、温柔关怀。以无限的包容和理解对待他人，你的情感智慧是强大的力量。",rev:"情感依赖、过度敏感、缺乏边界。你可能过于在意他人的感受而忽略了自己。"},King:{up:"情感成熟、宽容、外交手腕。以智慧和同理心处理情感事务，沉稳而深沉。",rev:"情感操控、冷漠、压抑。你可能在压抑真实情感，或者用情感控制他人。"} },
    Swords:{ Ace:{up:"清晰的思维、真理、突破。一个全新的认知或洞察帮助你突破迷雾，做出正确判断。",rev:"混乱、错误信息、思维受阻。你可能被错误的信息或偏见所困，重新审视事实。"},Two:{up:"两难选择、僵局、平衡。你面临一个难以取舍的选择，需要冷静权衡各方利弊。",rev:"信息过载、延迟决定、逃避。你可能在逃避做出选择，但拖延只会让情况更复杂。"},Three:{up:"心碎、分离、痛苦。一段痛苦但必要的经历，接受悲伤是愈合的开始。",rev:"恢复、释怀、走出阴影。痛苦正在消退，你开始慢慢恢复和重建。"},Four:{up:"休息、反思、恢复。经历了一段紧张后，你需要停下来休整和反思。",rev:"不安、被迫休息、躁动。你无法真正放松，内心的焦虑让你难以安眠。"},Five:{up:"冲突、失败、羞辱。一场争斗中你可能是输家，但真正的失败是拒绝从中学习。",rev:"和解、放下、走出。冲突趋于平息，你选择了超越仇恨的更高道路。"},Six:{up:"过渡、离开、走向平静。你正在离开一段困难时期，向着更平静的水域前行。",rev:"无法离开、停滞、未解决的。你似乎无法走出当前的困境，可能需要寻求帮助。"},Seven:{up:"策略、狡猾、隐秘行动。有时正面的攻击不如迂回的策略有效，灵活运用你的智慧。",rev:"暴露、计划失败、不诚实。你的策略被识破了，或者你在用错误的方式获取利益。"},Eight:{up:"自我限制、被困、无助感。你或许被自己的想法所困，但限制往往来自于内心。",rev:"解放、新的视角、突破束缚。你开始看到出路，思维的限制正在被打破。"},Nine:{up:"焦虑、噩梦、担忧。深夜的忧虑萦绕心头，但大多数恐惧只是想象。阳光总会到来。",rev:"释怀、希望、走出焦虑。最黑暗的时刻已经过去，希望的曙光正在降临。"},Ten:{up:"终结、崩溃、谷底。一段痛苦的结束，但没有更低的谷底，这意味着重生即将开始。",rev:"恢复、转机、避免灾难。你正在从谷底爬升，最坏的已经过去了。"},Page:{up:"好奇心、新想法、警觉。保持敏锐的思维，新知识或信息即将到来。",rev:"冷嘲热讽、智力傲慢、缺乏准备。你可能自以为是，或者没有做好充分准备就行动。"},Knight:{up:"迅速行动、决断力、追求真理。以果断和理性迅速出击，为真理而战。",rev:"冲动、好斗、缺乏策略。你行动太快了，停下来思考一下你的真实动机。"},Queen:{up:"独立的思维、清晰的界限、经验智慧。凭借丰富的阅历和清晰的判断力指引方向。",rev:"冷酷、狭隘、怨恨。你可能因过去的伤痛变得冷漠，不忘初心。"},King:{up:"理性权威、公正判断、智慧领导。以逻辑和公正的思维做出权威判断。",rev:"独裁、操纵、滥用智力。你或许在用聪明才智为自己谋利，而非追求公正。"} },
    Pentacles:{ Ace:{up:"财富机会、新事业、物质开端。一个有利可图的物质机会正在浮现，脚踏实地去把握它。",rev:"错失机会、财务问题、贪婪。你可能错过了一个好机会，或者过于追求物质。"},Two:{up:"平衡、多任务、适应。同时处理多项事务，保持灵活和平衡是关键。",rev:"失衡、过度扩张、混乱。你可能揽了太多事情，导致力不从心。"},Three:{up:"团队合作、协作、技能提升。通过与他人的协作，你的能力和成果将得到倍增。",rev:"缺乏合作、各自为政、技能不足。单打独斗效果不佳，寻求团队的帮助。"},Four:{up:"安全感、保守、守住财富。你倾向于保护已有的财富和资源，谨慎行事是明智的。",rev:"贪婪、物质主义、害怕失去。过度保守可能导致错过机会，开放一些是安全的。"},Five:{up:"困难、贫困、孤立。你可能正经历物质或精神上的困难时期，但记住你并不孤单。",rev:"恢复、找到出路、援助。走出困境的希望正在显现，接受他人的帮助。"},Six:{up:"慷慨、分享、接受帮助。给予和接受的平衡，慷慨会让你获得更多。",rev:"吝啬、拒绝帮助、权力不平等。你可能在拒绝他人的好意，或者利用资源控制他人。"},Seven:{up:"耐心、评估、长期投资。你的努力正在缓慢生长，给它们时间成熟和结果。",rev:"不耐烦、无效投入、焦虑。你可能觉得回报来得太慢，但不要因为焦虑而拔苗助长。"},Eight:{up:"勤奋、技能提升、专注。通过专注的努力和持续的练习，你正在打磨自己的技艺。",rev:"单调、缺乏动力、工作狂。你可能陷入了机械的重复中，失去了工作的热情和意义。"},Nine:{up:"丰收、满足、独立。你凭借自己的努力获得了物质和精神上的富足，享受这一刻。",rev:"失去、依赖、不满足。你可能过于依赖外物来定义自己的价值，找回内心的满足感。"},Ten:{up:"财富、传承、家族繁荣。物质和家庭的丰盛达到高峰，这是一个圆满的收成时刻。",rev:"家族纷争、财务损失、不稳定。家庭或财务上可能出现问题，需要沟通和妥善处理。"},Page:{up:"学习、新技能、务实规划。脚踏实地学习新事物，为未来的成功打下坚实基础。",rev:"缺乏动力、浪费机会、不切实际。你可能在挥霍自己的潜力或资源，重新找到你的目标。"},Knight:{up:"勤奋、可靠、稳步前进。以稳健的步伐和负责的态度完成任务，值得信赖。",rev:"懒惰、停滞、缺乏进取。你可能陷入了舒适区，失去了前进的动力。"},Queen:{up:"务实、慷慨、持家有道。以务实和温暖的方式管理资源，创造舒适稳定的环境。",rev:"过度关注物质、忽视情感、吝啬。不要为了追求物质而牺牲了真正重要的东西。"},King:{up:"财富稳固、务实领袖、成功。凭借务实经验和稳健策略取得成功，你是可靠的支柱。",rev:"贪婪、物质主义、腐败。过度追求财富可能导致道德上的迷失，不忘初心。"} },
  };
  let id=22;
  for(const suit of suitInfo){ for(const rank of ranks){ const m=meanings[suit.name]?.[rank.name]??{up:"需要结合牌阵位置解读。",rev:"需要结合牌阵位置解读。"}; cards.push({id:id++,name:`${rank.cn}${suit.cn}`,nameCn:`${suit.cn}${rank.cn}`,type:"minor",suit:suit.name,suitCn:suit.cn,upright:m.up,reversed:m.rev}) } }
  return cards;
}
const allCards:TarotCard[]=[...majorArcana,...buildMinorArcana()];

const spreads:Spread[]=[
  {id:"single",name:"单张指引",desc:"快速获得一个问题的核心指引，适合日常简单的困惑",icon:"🃏",count:1,positions:[{label:"Core",cnLabel:"核心指引"}]},
  {id:"three",name:"三张时光",desc:"经典的时间之箭牌阵，揭示过去、现在与未来的脉络",icon:"🏹",count:3,positions:[{label:"Past",cnLabel:"过去 · 根源"},{label:"Present",cnLabel:"现在 · 核心"},{label:"Future",cnLabel:"未来 · 趋势"}]},
  {id:"celtic",name:"凯尔特十字",desc:"最经典的深度占卜牌阵，全面解析问题的各个维度",icon:"✝️",count:10,positions:[{label:"Present",cnLabel:"① 现状核心"},{label:"Challenge",cnLabel:"② 阻碍/助力"},{label:"Past",cnLabel:"③ 过去根源"},{label:"Future",cnLabel:"④ 近期未来"},{label:"Above",cnLabel:"⑤ 目标/意识"},{label:"Below",cnLabel:"⑥ 潜意识/基础"},{label:"Advice",cnLabel:"⑦ 建议/自我"},{label:"External",cnLabel:"⑧ 外部环境"},{label:"Hopes",cnLabel:"⑨ 希望/恐惧"},{label:"Outcome",cnLabel:"⑩ 最终结果"}]},
];

const phase=ref<"select"|"dealing"|"reading">("select"); const selectedSpread=ref(""); const currentSpread=computed(()=>spreads.find(s=>s.id===selectedSpread.value));
const dealtCards=ref<DealtCard[]>([]); const revealed=ref(new Set<number>()); const showReading=ref(false); const shuffleProgress=ref(0);

function fisherYatesShuffle<T>(arr:T[]):T[]{ const a=[...arr]; const n=a.length; const rv=new Uint32Array(n); if(typeof crypto!=="undefined"&&crypto.getRandomValues)crypto.getRandomValues(rv); else for(let i=0;i<n;i++)rv[i]=Math.floor(Math.random()*4294967296); for(let i=n-1;i>0;i--){ const j=rv[i]%(i+1);[a[i],a[j]]=[a[j],a[i]] } return a }
function dealCards(count:number):DealtCard[]{ return fisherYatesShuffle(allCards).slice(0,count).map(card=>({card,isReversed:Math.random()<0.5})) }

async function startDivination(){ if(!selectedSpread.value)return; phase.value="dealing"; shuffleProgress.value=0; showReading.value=false; revealed.value=new Set(); const total=20; for(let i=0;i<=total;i++){ shuffleProgress.value=Math.round((i/total)*100); await new Promise(r=>setTimeout(r,60+Math.random()*40)) } dealtCards.value=dealCards(currentSpread.value!.count); await new Promise(r=>setTimeout(r,400)); phase.value="reading" }
function revealCard(index:number){ if(revealed.value.has(index))return; revealed.value=new Set([...revealed.value,index]) }

function getInterpretation(pos:SpreadPosition,dealt:DealtCard):string{ const card=dealt.card; const direction=dealt.isReversed?"逆位":"正位"; const meaning=dealt.isReversed?card.reversed:card.upright; let prefix=""; if(pos.label==="Past")prefix="回顾过去，"; else if(pos.label==="Present")prefix="聚焦当下，"; else if(pos.label==="Future")prefix="展望未来，"; else if(pos.label==="Challenge")prefix="你面临的挑战是："; else if(pos.label==="Advice")prefix="给你的建议是："; else if(pos.label==="Outcome")prefix="可能的结果是："; else if(pos.label==="Above")prefix="你的意识层面："; else if(pos.label==="Below")prefix="你的潜意识："; else if(pos.label==="External")prefix="外部环境影响："; else if(pos.label==="Hopes")prefix="内心的期盼："; return `${prefix}（${direction}·${card.nameCn}）${meaning}` }

const summaryText=computed(()=>{ if(dealtCards.value.length===0)return ""; const cards=dealtCards.value; const uc=cards.filter(c=>!c.isReversed).length; const rc=cards.length-uc; const mc=cards.filter(c=>c.card.type==="major").length; let b=""; if(mc>=cards.length*0.5)b+="本次占卜中大阿尔卡纳牌占据了主导，这意味着你关注的问题涉及到人生的重要课题和深层转变。"; else b+="小阿尔卡纳牌较多，说明问题更偏向日常事务和具体的行动层面。"; if(rc>uc)b+="逆位牌多于正位，提示目前可能存在较多的内在阻力或未解决的内在冲突，需要更多的反思和内省。"; else if(rc===0)b+="全部为正位，能量流动顺畅，这是一个积极的信号。"; else b+="正逆位分布均衡，既有挑战也有机遇，保持平衡的心态去面对。"; return b });

function resetDivination(){ phase.value="select"; selectedSpread.value=""; dealtCards.value=[]; revealed.value=new Set(); showReading.value=false }

function getSlotStyle(idx:number,spreadId:string):Record<string,string>{ if(spreadId==="celtic")return getCelticStyle(idx); return {} }
function getCelticStyle(idx:number):Record<string,string>{ const p:Record<number,Record<string,string>>={0:{gridColumn:"1/2",gridRow:"2/3"},1:{gridColumn:"2/3",gridRow:"3/4"},2:{gridColumn:"1/2",gridRow:"1/2"},3:{gridColumn:"2/3",gridRow:"2/3"},4:{gridColumn:"2/3",gridRow:"1/2"},5:{gridColumn:"1/2",gridRow:"4/5"},6:{gridColumn:"3/4",gridRow:"1/2"},7:{gridColumn:"3/4",gridRow:"2/3"},8:{gridColumn:"3/4",gridRow:"3/4"},9:{gridColumn:"3/4",gridRow:"4/5"}}; return p[idx]||{} }
</script>

<style scoped>
.tarot-container { padding: 16px 20px; min-height: 420px; }

/* ===== 毛玻璃基类 ===== */
.ios-glass {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

/* ===== 选择牌阵 ===== */
.phase-select { text-align: center; }
.tarot-title-area { margin-bottom: 24px; }
.tarot-icon { font-size: 48px; margin-bottom: 8px; }
.tarot-title { font-size: 22px; font-weight: 700; color: #1d1d1f; margin: 0 0 6px; }
.tarot-subtitle { font-size: 13px; color: rgba(60,60,67,0.45); margin: 0; line-height: 1.6; }

.spread-options { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; margin-bottom: 24px; }
.spread-card {
  width: 140px; padding: 16px 12px; border-radius: 14px; cursor: pointer;
  box-shadow: 0 4px 16px rgba(0,0,0,0.05); transition: all 0.25s;
}
.spread-card:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(0,0,0,0.08); }
.spread-card.active { border-color: #007aff; background: rgba(0,122,255,0.06); box-shadow: 0 4px 18px rgba(0,122,255,0.2); }
.spread-icon { font-size: 30px; margin-bottom: 6px; }
.spread-name { font-size: 15px; font-weight: 700; color: #1d1d1f; margin-bottom: 4px; }
.spread-desc { font-size: 12px; color: rgba(60,60,67,0.5); line-height: 1.5; margin-bottom: 6px; }
.spread-count { font-size: 11px; color: #007aff; font-weight: 600; }

.start-btn {
  padding: 12px 48px; border-radius: 14px; border: none; cursor: pointer;
  font-size: 16px; font-weight: 600; color: #fff;
  background: linear-gradient(180deg, #4da3ff, #007aff);
  box-shadow: 0 6px 20px rgba(0,122,255,0.3); transition: all 0.25s;
}
.start-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 24px rgba(0,122,255,0.45); }
.start-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.reading-btn { margin: 16px auto; display: block; }

/* ===== 洗牌动画 ===== */
.phase-dealing { display: flex; align-items: center; justify-content: center; min-height: 300px; }
.dealing-animation { text-align: center; }
.shuffle-icon { font-size: 56px; animation: float 1.2s ease-in-out infinite; }
@keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-10px)} }
.shuffle-text { font-size: 15px; color: rgba(60,60,67,0.5); margin: 12px 0 20px; }
.shuffle-bar { width: 200px; height: 6px; border-radius: 3px; background: rgba(0,122,255,0.12); margin: 0 auto; overflow: hidden; }
.shuffle-fill { height: 100%; border-radius: 3px; background: linear-gradient(90deg, #4da3ff, #007aff); transition: width 0.15s ease; }

/* ===== 牌阵 ===== */
.phase-reading { text-align: center; }
.spread-layout { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-bottom: 16px; }
.layout-celtic { display: grid; grid-template-columns: 90px 90px 90px; grid-template-rows: repeat(5,auto); gap: 8px 14px; justify-content: center; justify-items: center; }

.card-slot { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.slot-label { font-size: 11px; color: rgba(60,60,67,0.4); }

.tarot-card { width: 76px; height: 114px; perspective: 600px; cursor: pointer; }
.card-inner { width: 100%; height: 100%; position: relative; transition: transform 0.6s cubic-bezier(0.4,0,0.2,1); transform-style: preserve-3d; }
.tarot-card.flipped .card-inner { transform: rotateY(180deg); }
.tarot-card.reversed .card-inner { transform: rotateY(180deg) rotateZ(180deg); }
.reversed .card-rank { transform: rotate(180deg); }

.card-back, .card-face { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 8px; display: flex; align-items: center; justify-content: center; }
.card-back { background: linear-gradient(135deg, #1a1a2e, #16213e); border: 2px solid #3a3a5c; }
.back-pattern { width: 46px; height: 46px; border-radius: 50%; background: radial-gradient(circle, rgba(0,122,255,0.4), transparent 70%); border: 1.5px solid rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; }
.back-star { font-size: 18px; color: rgba(255,255,255,0.5); }
.card-face { background: linear-gradient(135deg, #f0f4ff, #e6edfe); border: 2px solid #b0c4f0; transform: rotateY(180deg); flex-direction: column; gap: 4px; padding: 8px 4px; }
.card-rank { font-size: 13px; font-weight: 700; color: #0047cc; text-align: center; line-height: 1.3; }
.card-position-label { font-size: 11px; color: #007aff; }

.reveal-info { margin-top: 12px; }
.reveal-info p { font-size: 13px; color: rgba(60,60,67,0.45); }

/* ===== 解读 ===== */
.phase-result { margin-top: 20px; text-align: left; max-width: 560px; margin-left: auto; margin-right: auto; }
.reading-item { padding: 14px 16px; margin-bottom: 10px; border-radius: 14px; box-shadow: 0 2px 10px rgba(0,0,0,0.03); }
.reading-header { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.reading-pos { font-size: 12px; font-weight: 700; color: #007aff; background: rgba(0,122,255,0.08); padding: 2px 10px; border-radius: 999px; }
.reading-card-name { font-size: 14px; font-weight: 600; color: #1d1d1f; }
.reading-meaning { font-size: 13px; color: rgba(60,60,67,0.65); line-height: 1.7; margin: 0; }

.reading-summary { margin-top: 20px; padding: 18px; border-radius: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.04); }
.summary-title { font-size: 15px; font-weight: 700; color: #007aff; margin-bottom: 8px; }
.summary-text { font-size: 13px; color: rgba(60,60,67,0.6); line-height: 1.7; margin: 0; }

.reading-enter-enter-active { transition: all 0.45s cubic-bezier(0.22,0.61,0.36,1); }
.reading-enter-enter-from { opacity: 0; transform: translateY(16px); }
</style>
