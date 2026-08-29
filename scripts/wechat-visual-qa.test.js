const test = require('node:test');
const assert = require('node:assert/strict');

const {
  parseWxml,
  findWxmlTarget,
  resolveTapBinding,
  changedTopLevelKeys,
  evaluateInteractionChecks,
  normalizeRoute
} = require('./wechat-visual-qa.js');

test('解析普通节点的 tap 绑定和静态文本', () => {
  const wxml = '<view class="tabs"><button bindtap="{{a}}">聊天</button><button bindtap="{{b}}">系统通知</button></view>';
  const binding = resolveTapBinding(wxml, '.tabs button:nth-child(2)');

  assert.equal(binding.tag, 'button');
  assert.equal(binding.text, '系统通知');
  assert.equal(binding.eventExpression, 'b');
  assert.equal(binding.loopIndex, null);
});

test('解析 wx:for 中指定序号节点的事件和 dataset', () => {
  const wxml = '<view class="tabs"><button wx:for="{{a}}" wx:for-item="tab" bindtap="{{tab.e}}" data-id="{{tab.id}}">{{tab.name}}</button></view>';
  const binding = resolveTapBinding(wxml, '.tabs > button:nth-child(3)');

  assert.equal(binding.eventExpression, 'tab.e');
  assert.equal(binding.loopExpression, 'a');
  assert.equal(binding.loopItem, 'tab');
  assert.equal(binding.loopIndex, 2);
  assert.deepEqual(binding.dataset, [{ name: 'id', expression: 'tab.id', literal: '' }]);
});

test('动态 class 中的静态类名可用于定位', () => {
  const root = parseWxml('<button class="{{[\'primary\', active && \'active\']}}" bindtap="{{a}}"/>');
  const target = findWxmlTarget(root, 'button.primary');

  assert.equal(target.node.tag, 'button');
});

test('选择器不唯一时拒绝猜测目标节点', () => {
  const wxml = '<view class="tabs"><button bindtap="{{a}}"/><button bindtap="{{b}}"/></view>';

  assert.throws(() => resolveTapBinding(wxml, '.tabs button'), /匹配到 2 个节点/);
});

test('只报告实际变化的组件顶层数据键', () => {
  assert.deepEqual(changedTopLevelKeys({ a: 1, b: [1] }, { a: 1, b: [2], c: true }), ['b', 'c']);
});

test('交互断言未满足时不得报告通过', () => {
  const result = evaluateInteractionChecks(
    { expect: { componentDataChanged: true, screenshotChanged: true } },
    { handlerInvoked: true, componentDataChanged: false, screenshotChanged: true }
  );

  assert.equal(result.passed, false);
  assert.deepEqual(result.checks, {
    handlerInvoked: true,
    componentDataChanged: false,
    screenshotChanged: true
  });
});

test('路由断言兼容前导斜杠和查询参数', () => {
  assert.equal(normalizeRoute('/pages/detail/detail?id=1'), 'pages/detail/detail');
  const result = evaluateInteractionChecks(
    { expect: { route: '/pages/detail/detail?id=2' } },
    { handlerInvoked: true, routeAfter: 'pages/detail/detail' }
  );
  assert.equal(result.passed, true);
});
