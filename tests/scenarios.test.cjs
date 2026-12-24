const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dist = path.resolve(__dirname, '../dist');
const code = ['data.js', 'scenarios.js'].map(file => fs.readFileSync(path.join(dist, file), 'utf8')).join('\n');
const { order, getScenario, demoStates } = vm.runInNewContext(code + '\n;({ order, getScenario, demoStates })');
const statuses = ['pending', 'matched', 'alternative', 'partial', 'clarify', 'unavailable'];

test('Учебная заявка: 10 позиций, 9 подобрано, 131786 рублей', () => {
  assert.equal(order.number, '853933');
  assert.equal(order.items.length, 10);
  assert.equal(order.items.filter(x => x.status === 'matched').length, 9);
  assert.equal(order.totalKopecks, 13178600);
  for (const x of order.items.filter(x => x.status === 'matched')) {
    assert.equal(x.quantity * x.unitPriceKopecks, x.lineTotalKopecks);
  }
  assert.equal(getScenario('matching', 'pending', order).total, 13178600);
});

for (const stage of Object.keys(demoStates)) {
  for (const item of statuses) {
    test(stage + ' / ' + item, () => {
      const result = getScenario(stage, item, order);
      const expectedCount = stage === 'received' ? 0 : item === 'matched' ? 10 : 9;
      assert.equal(result.count, expectedCount);
      assert.equal(result.matched.length, expectedCount);
      assert.equal(result.total, [0, 13178600, 13578600][expectedCount === 0 ? 0 : expectedCount === 9 ? 1 : 2]);
      assert.equal(result.total, result.matched.reduce((sum, x) => sum + x.quantity * x.unitPriceKopecks, 0));
      assert.equal(result.outstanding.length, 10 - expectedCount);
      if (expectedCount === 0) {
        assert.equal(result.invoice, null);
      } else {
        const expectedInvoice = item === 'matched' ? 'invoice-demo-v2.pdf' : ['matching', 'review'].includes(stage) && item === 'pending' ? 'invoice-demo.pdf' : 'invoice-demo-current-9.pdf';
        assert.equal(result.invoice, expectedInvoice);
        assert.equal(fs.readFileSync(path.join(dist, 'materials', result.invoice)).subarray(0, 5).toString(), '%PDF-');
      }
      if (!['received', 'matching', 'review'].includes(stage) && item !== 'matched') {
        assert.equal(result.tenth, 'excluded');
      }
    });
  }
}

test('Демонстрационные ответы по теме сообщения', () => {
  const reply = vm.runInNewContext(code + '\n;getDemoReply');
  assert.match(reply('Где счёт?'), /счёту и оплате/);
  assert.match(reply('Когда доставка?'), /отгрузке/);
  assert.match(reply('Есть ли товар в наличии?'), /наличие/);
  assert.match(reply('Привет'), /Сообщение получили/);
});
