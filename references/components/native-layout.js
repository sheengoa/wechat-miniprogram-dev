// 胶囊避让变量计算（与 references/components/capsule-navbar.vue 配套使用）。
// 读取微信胶囊位置，让自定义导航与原生胶囊保持同一行；产出 5 个 CSS 变量，
// 由页面传入组件的 nativeStyle。来源：industry-showroom 经真实渲染验证的实现。
// 变量清单：
//   --native-top-space         导航行顶部起点（状态栏高度 + 胶囊上边距，与胶囊顶对齐）
//   --native-menu-height       导航行高（= 胶囊高度，与胶囊同一水平中心线）
//   --native-title-right-space 标题右侧让位（避让右上角胶囊区域）
//   --native-right-space       右侧胶囊避让（含 8px 间距）
//   --native-bottom-space      底部安全区高度（固定操作栏使用）
export function getNativeLayoutStyle() {
  const style = {
    "--native-top-space": "44px",
    "--native-right-space": "0px",
    "--native-title-right-space": "64px",
    "--native-menu-height": "34px",
    "--native-bottom-space": "0px",
  }
  let systemInfo = {}
  // #ifdef MP-WEIXIN
  if (typeof wx !== "undefined" && wx.getWindowInfo) {
    const windowInfo = wx.getWindowInfo()
    systemInfo = {
      screenWidth: windowInfo.screenWidth || windowInfo.windowWidth,
      screenHeight: windowInfo.screenHeight || windowInfo.windowHeight,
      statusBarHeight: windowInfo.statusBarHeight,
      safeArea: windowInfo.safeArea,
      safeAreaInsets: windowInfo.safeAreaInsets,
    }
  }
  // #endif
  // #ifndef MP-WEIXIN
  systemInfo = typeof uni !== "undefined" && uni.getSystemInfoSync
    ? uni.getSystemInfoSync()
    : {}
  // #endif
  const screenWidth = systemInfo.screenWidth || 375
  const screenHeight = systemInfo.screenHeight || systemInfo.windowHeight || 0
  const safeAreaBottom = systemInfo.safeArea?.bottom || screenHeight
  const bottomInset = systemInfo.safeAreaInsets?.bottom ?? Math.max(0, screenHeight - safeAreaBottom)
  style["--native-top-space"] = `${Math.max((systemInfo.statusBarHeight || 20) + 9, 44)}px`
  style["--native-bottom-space"] = `${Math.max(0, Math.ceil(bottomInset || 0))}px`

  // #ifdef MP-WEIXIN
  if (typeof wx !== "undefined" && wx.getMenuButtonBoundingClientRect) {
    const menuButton = wx.getMenuButtonBoundingClientRect()
    if (menuButton) {
      const navigationTop = Math.max(menuButton.top, systemInfo.statusBarHeight || 0)
      style["--native-top-space"] = `${Math.ceil(navigationTop)}px`
      style["--native-right-space"] = `${Math.ceil(screenWidth - menuButton.left + 8)}px`
      style["--native-title-right-space"] = style["--native-right-space"]
      style["--native-menu-height"] = `${Math.ceil(menuButton.height || 34)}px`
    }
  }
  // #endif

  return style
}
