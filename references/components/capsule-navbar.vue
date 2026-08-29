<!--
  内置默认自定义导航栏 + 返回键（uni-app / Vue3，编译到 mp-weixin）
  来源：industry-showroom 经真实渲染验证的 experience-navbar 组件（视觉与行为逐字保留）。
  设计语言与微信原生胶囊统一：浅色半透明胶囊底（白 60%）+ 深色墨色箭头。
  配套：references/components/native-layout.js 计算胶囊避让变量（--native-*），
  页面以 :native-style 传入本组件。接入方式与纪律见 references/design.md
  「内置默认导航栏与返回键组件」一节。
  可用 CSS 变量覆盖主题：--navbar-surface / --navbar-ink / --navbar-line（容器），
  --navbar-back-surface / --navbar-back-ink / --navbar-back-line（返回键胶囊，
  默认值即推荐值，改动需经 ③ 基线流程）。
-->
<template>
  <view v-if="cover" class="capsule-navbar capsule-navbar-fallback" :style="nativeStyle">
    <view class="navbar-row">
      <button class="navbar-back" aria-label="返回" hover-class="none" @tap="$emit('back')">
        <view class="navbar-back-pill">
          <view class="back-icon-box" aria-hidden="true">
            <view class="back-icon-line back-icon-line-top" />
            <view class="back-icon-line back-icon-line-bottom" />
          </view>
        </view>
      </button>
      <view v-if="title" class="navbar-heading">
        <text class="navbar-title">{{ title }}</text>
      </view>
    </view>
  </view>
  <cover-view v-if="cover" class="capsule-navbar capsule-navbar-cover" :style="nativeStyle">
    <cover-view class="navbar-row">
      <cover-view class="navbar-back" aria-label="返回" @tap="$emit('back')">
        <cover-view class="navbar-back-pill">
          <cover-view class="back-icon-box" aria-hidden="true">
            <cover-view class="back-icon-line back-icon-line-top" />
            <cover-view class="back-icon-line back-icon-line-bottom" />
          </cover-view>
        </cover-view>
      </cover-view>
      <cover-view v-if="title" class="navbar-heading"><cover-view class="navbar-title">{{ title }}</cover-view></cover-view>
    </cover-view>
  </cover-view>
  <view v-else class="capsule-navbar" :style="nativeStyle">
    <view class="navbar-row">
      <button class="navbar-back" aria-label="返回" hover-class="none" @tap="$emit('back')">
        <view class="navbar-back-pill">
          <view class="back-icon-box" aria-hidden="true">
            <view class="back-icon-line back-icon-line-top" />
            <view class="back-icon-line back-icon-line-bottom" />
          </view>
        </view>
      </button>
      <view v-if="title" class="navbar-heading">
        <text class="navbar-title">{{ title }}</text>
      </view>
    </view>
  </view>
</template>

<script setup>
defineProps({
  title: { type: String, default: "" },
  nativeStyle: { type: [String, Object], default: "" },
  cover: { type: Boolean, default: false },
})

defineEmits(["back"])
</script>

<style scoped>
.capsule-navbar {
  flex: 0 0 auto;
  padding: var(--native-top-space) 18rpx 0;
  border-bottom: 1rpx solid var(--navbar-line, rgba(0, 0, 0, 0.08));
  background: var(--navbar-surface, rgba(255, 255, 255, 0.96));
}

.capsule-navbar-cover,
.capsule-navbar-fallback {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  box-sizing: border-box;
}

.capsule-navbar-cover {
  z-index: 2;
}

.capsule-navbar-fallback {
  z-index: 1;
}

.navbar-row {
  position: relative;
  display: flex;
  align-items: center;
  min-height: var(--native-menu-height);
}

.navbar-back {
  position: absolute;
  top: 50%;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  width: 76px;
  height: 44px;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  transform: translateY(-50%);
}

.navbar-back-pill {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 32px;
  border: 1rpx solid var(--navbar-back-line, rgba(0, 0, 0, 0.12));
  border-radius: 999px;
  color: var(--navbar-back-ink, #1f1f1f);
  background: var(--navbar-back-surface, rgba(255, 255, 255, 0.6));
}

.back-icon-box {
  position: relative;
  display: grid;
  width: 28rpx;
  height: 28rpx;
  flex: 0 0 28rpx;
  place-items: center;
}

.back-icon-line {
  position: absolute;
  top: 50%;
  left: 5rpx;
  width: 16rpx;
  height: 4rpx;
  border-radius: 999px;
  background: currentColor;
  transform-origin: left center;
}

.back-icon-line-top {
  transform: translateY(1rpx) rotate(-45deg);
}

.back-icon-line-bottom {
  transform: translateY(-1rpx) rotate(45deg);
}

.navbar-heading {
  position: absolute;
  right: var(--native-title-right-space);
  left: 76px;
  top: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  flex-direction: column;
  text-align: center;
  pointer-events: none;
}

.navbar-title {
  display: block;
  max-width: 100%;
  overflow: hidden;
  color: var(--navbar-ink, #1f1f1f);
  font-size: 28rpx;
  font-weight: 900;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.navbar-back:active {
  opacity: 0.72;
}

@media (max-width: 360px) {
  .navbar-heading {
    left: 72px;
  }

  .navbar-back {
    width: 72px;
  }

  .navbar-back-pill {
    width: 40px;
  }

  .navbar-title {
    font-size: 27rpx;
  }
}
</style>
