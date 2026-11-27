import { create } from 'zustand';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_EXPENSES, ExpenseBook, normalizeExpenses } from '../lib/expenses';

interface ExpensesState {
  book: ExpenseBook;
  ready: boolean;
  init: () => () => void;
  save: (book: ExpenseBook) => Promise<void>;
}

export const useExpensesStore = create<ExpensesState>((set) => ({
  book: DEFAULT_EXPENSES,
  ready: false,

  init: () => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'expenses'),
      (snap) => set({ book: snap.exists() ? normalizeExpenses(snap.data()) : DEFAULT_EXPENSES, ready: true }),
      () => set({ ready: true }),
    );
    return unsub;
  },

  save: async (book) => {
    const next = normalizeExpenses(book);
    set({ book: next });
    await setDoc(doc(db, 'settings', 'expenses'), next);
  },
}));
