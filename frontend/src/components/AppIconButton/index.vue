<template>
  <div class="card" @click="onClick">
    <h3 class="card__title">{{ label }}</h3>
    <p class="card__content">{{ desc }}</p>
    <div class="card__date">updated 2026-2-5</div>
    <div class="card__arrow">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        height="15"
        width="15"
      >
        <path
          fill="#fff"
          d="M13.4697 17.9697C13.1768 18.2626 13.1768 18.7374 13.4697 19.0303C13.7626 19.3232 14.2374 19.3232 14.5303 19.0303L20.3232 13.2374C21.0066 12.554 21.0066 11.446 20.3232 10.7626L14.5303 4.96967C14.2374 4.67678 13.7626 4.67678 13.4697 4.96967C13.1768 5.26256 13.1768 5.73744 13.4697 6.03033L18.6893 11.25H4C3.58579 11.25 3.25 11.5858 3.25 12C3.25 12.4142 3.58579 12.75 4 12.75H18.6893L13.4697 17.9697Z"
        ></path>
      </svg>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  label: string;
  onClick?: () => void;
  desc?: string;
}>();
</script>

<style scoped>
.card {
  --radius: 10px;
  --accent: #1f6feb;
  --bg-color: #ffffff;
  --border-color: #ececec;

  width: 25vh;
  padding: 0.55rem 0.7rem;
  margin-bottom: 2vh;

  font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial;
  cursor: pointer;
  position: relative;
  overflow: hidden;

  border-radius: var(--radius);
  background: var(--bg-color);
  border: 1px solid var(--border-color);

  transition: border-color 0.2s ease, background 0.2s ease;
}

/* hover 扁平反馈 */
.card:hover {
  border-color: var(--accent);
  background: #f7f9fe;
}

/* 内容间距 */
.card > * + * {
  margin-top: 0.4em;
}

/* 标题 */
.card .card__title {
  font-size: 0.95rem;
  font-weight: 600;
  font-family: 黑体;
  color: #2b2b2b;
  letter-spacing: 0.2px;
}

/* 描述 */
.card .card__content {
  font-size: 0.8rem;
  color: #6b6b6b;
  line-height: 1.35;
}

/* 日期 */
.card .card__date {
  font-size: 0.68rem;
  color: #9a9a9a;
}

/* 右下角箭头容器 */
.card .card__arrow {
  position: absolute;
  right: 0;
  bottom: 0;

  padding: 0.45rem;
  border-top-left-radius: var(--radius);
  border-bottom-right-radius: var(--radius);

  background: var(--accent);

  transition: background 0.2s ease;

  display: flex;
  justify-content: center;
  align-items: center;
}

/* hover：箭头加深 */
.card:hover .card__arrow {
  background: #1a5fd0;
}

.card .card__arrow svg {
  transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.card:hover .card__arrow svg {
  transform: translateX(4px) rotate(0deg);
}
</style>
