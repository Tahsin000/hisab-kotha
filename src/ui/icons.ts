import {
  ArrowDownLeft, ArrowUpRight, Banknote, Bus, CookingPot, HandCoins, HeartPulse, ReceiptText, Shapes, ShoppingBag, ShoppingBasket, Store, Tag, Undo2,
} from 'lucide-react'
import type { BuiltInCategory, Category, EntryDraft, EntryType } from '../domain/types'

const CATEGORY_ICONS: Record<BuiltInCategory, typeof Bus> = {
  food: CookingPot, groceries: ShoppingBasket, transport: Bus, bills: ReceiptText, shopping: ShoppingBag, health: HeartPulse, other: Shapes,
}
const TYPE_ICONS: Record<Exclude<EntryType, 'expense'>, typeof Bus> = {
  credit_purchase: Store, credit_payment: Undo2, borrow: ArrowDownLeft, borrow_repay: Undo2, lend: ArrowUpRight, lend_collect: HandCoins, income: Banknote,
}
/** A category the person added gets a plain tag. */
export const categoryIcon = (id: Category) => CATEGORY_ICONS[id as BuiltInCategory] ?? Tag
export const iconFor = (e: EntryDraft) => (e.type === 'expense' ? categoryIcon(e.category) : TYPE_ICONS[e.type])
