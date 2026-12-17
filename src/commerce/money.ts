import type { Order, Person, Product } from '../state/types'

/** The one definition of an order's value. Every screen that shows money calls this. */
export function orderSubtotal(order: Order, products: Product[]): number {
  return order.items.reduce((a, it) => {
    const unit = it.unitPrice || products.find((p) => p.id === it.productId)?.price || 0
    return a + unit * it.qty
  }, 0)
}

export function orderTotal(order: Order, products: Product[]): number {
  return Math.max(0, orderSubtotal(order, products) + order.shippingFee - order.discount)
}

/**
 * A customer's order count and lifetime spend, DERIVED from the order list.
 *
 * These were previously also stored on the person, which meant the table and the drawer
 * could disagree the moment a new order was created. One source now: the orders.
 */
export function customerStats(person: Person, orders: Order[], products: Product[]): { orderCount: number; totalSpend: number } {
  const mine = orders.filter((o) => o.personId === person.id && o.status !== 'cancelled')
  return {
    orderCount: mine.length,
    totalSpend: mine.reduce((a, o) => a + orderTotal(o, products), 0),
  }
}
