export function periodOfDay(date = new Date()) {
  const hour = date.getHours()

  if (hour >= 5 && hour < 11) return '上午'
  if (hour >= 11 && hour < 13) return '中午'
  if (hour >= 13 && hour < 18) return '下午'
  return '晚上'
}

export function greetingFor(name, date = new Date()) {
  return `${name}，${periodOfDay(date)}好`
}
