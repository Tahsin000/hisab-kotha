import {
  ArrowDownLeft, ArrowUpRight, Banknote, Bus, CookingPot, HandCoins, HeartPulse, ReceiptText, Shapes, ShoppingBag, ShoppingBasket, Store, Undo2,
} from 'lucide-react'
import type { Category, EntryDraft, EntryType } from '../domain/types'

export const CATEGORY_ICONS: Record<Category, typeof Bus> = {
  food: CookingPot, groceries: ShoppingBasket, transport: Bus, bills: ReceiptText, shopping: ShoppingBag, health: HeartPulse, other: Shapes,
}
const TYPE_ICONS: Record<Exclude<EntryType, 'expense'>, typeof Bus> = {
  credit_purchase: Store, credit_payment: Undo2, borrow: ArrowDownLeft, borrow_repay: Undo2, lend: ArrowUpRight, lend_collect: HandCoins, income: Banknote,
}
export const iconFor = (e: EntryDraft) => (e.type === 'expense' ? CATEGORY_ICONS[e.category] : TYPE_ICONS[e.type])
