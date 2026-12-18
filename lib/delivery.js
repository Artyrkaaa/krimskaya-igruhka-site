// Способы и сроки доставки по России. Используется при оформлении заказа и на странице «Доставка и оплата».
const ZONES = [
  { id: 'crimea', name: 'Республика Крым и Севастополь' },
  { id: 'krasnodar', name: 'Краснодарский край' },
  { id: 'center', name: 'Москва, Санкт-Петербург, Центральная Россия' },
  { id: 'south', name: 'Юг России и Поволжье' },
  { id: 'ural', name: 'Урал и Сибирь' },
  { id: 'far', name: 'Дальний Восток и Крайний Север' },
];

// price — стоимость по зонам, days — [мин, макс] рабочих дней
const METHODS = [
  {
    id: 'pickup', name: 'Самовывоз со склада в Евпатории', needAddress: false,
    note: 'пр-т Красноярский, 8а, пн–пт 08:00–17:00. Заказ готов к выдаче на следующий рабочий день.',
    price: { crimea: 0 }, days: { crimea: [1, 1] },
  },
  {
    id: 'courier_crimea', name: 'Курьер по Крыму', needAddress: true, freeFrom: 3000,
    note: 'Бесплатно при заказе от 3 000 ₽.',
    price: { crimea: 300 }, days: { crimea: [1, 2] },
  },
  {
    id: 'own_transport', name: 'Наш автотранспорт (опт от 10 шт.)', needAddress: true, minQty: 10,
    note: 'Бесплатная доставка мелкооптовых и оптовых партий по Крыму и Краснодарскому краю.',
    price: { crimea: 0, krasnodar: 0 }, days: { crimea: [1, 3], krasnodar: [2, 4] },
  },
  {
    id: 'cdek_pvz', name: 'СДЭК — пункт выдачи', needAddress: true, addressLabel: 'Адрес пункта выдачи СДЭК',
    note: 'Выберите удобный пункт на сайте cdek.ru и укажите его адрес.',
    price: { crimea: 250, krasnodar: 290, center: 390, south: 350, ural: 490, far: 690 },
    days: { crimea: [1, 3], krasnodar: [2, 4], center: [3, 6], south: [3, 6], ural: [5, 9], far: [8, 14] },
  },
  {
    id: 'cdek_courier', name: 'СДЭК — курьер до двери', needAddress: true,
    price: { crimea: 400, krasnodar: 450, center: 550, south: 500, ural: 650, far: 890 },
    days: { crimea: [1, 3], krasnodar: [2, 5], center: [3, 7], south: [3, 7], ural: [5, 10], far: [9, 16] },
  },
  {
    id: 'post', name: 'Почта России', needAddress: true, addressLabel: 'Почтовый адрес с индексом',
    price: { crimea: 300, krasnodar: 350, center: 390, south: 370, ural: 450, far: 590 },
    days: { crimea: [2, 5], krasnodar: [4, 8], center: [5, 10], south: [5, 10], ural: [7, 14], far: [10, 21] },
  },
  {
    id: 'tk', name: 'Транспортная компания «Энергия» или «КИТ»', needAddress: true, minQty: 10, payOnDelivery: true,
    note: 'Для оптовых заказов. Стоимость по тарифу ТК оплачивается при получении.',
    price: { crimea: 0, krasnodar: 0, center: 0, south: 0, ural: 0, far: 0 },
    days: { crimea: [2, 4], krasnodar: [3, 5], center: [4, 8], south: [4, 8], ural: [6, 12], far: [10, 20] },
  },
];

const daysText = ([a, b]) => (a === b ? `${a} ${plural(a)}` : `${a}–${b} ${plural(b)}`);
function plural(n) { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? 'день' : m >= 2 && m <= 4 && (h < 12 || h > 14) ? 'дня' : 'дней'; }

// Возвращает доступные способы для зоны с итоговой ценой
function quote(zone, { qty = 1, subtotal = 0 } = {}) {
  return METHODS.filter(m => m.price[zone] !== undefined).map(m => {
    const available = !m.minQty || qty >= m.minQty;
    let price = m.price[zone];
    if (m.freeFrom && subtotal >= m.freeFrom) price = 0;
    return {
      id: m.id, name: m.name, note: m.note || '', needAddress: m.needAddress, addressLabel: m.addressLabel || 'Адрес доставки',
      price, priceText: m.payOnDelivery ? 'по тарифу ТК' : price === 0 ? 'бесплатно' : `${price} ₽`,
      days: m.days[zone], daysText: daysText(m.days[zone]), available,
      reason: available ? '' : `Доступно при заказе от ${m.minQty} шт.`,
    };
  });
}

module.exports = { ZONES, METHODS, quote, daysText };
