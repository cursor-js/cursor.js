import { useCallback, useState } from 'react';

export interface Todo {
  id: number;
  text: string;
  isDone: boolean;
}

const FIRST_TODOS: Todo[] = [
  { id: 1, text: 'Learn cursor.js', isDone: false },
  { id: 2, text: 'Star it on GitHub', isDone: false },
];

/** The state of the example app that the cursor uses. */
export function useTodos() {
  const [todos, setTodos] = useState(FIRST_TODOS);
  const [draft, setDraft] = useState('');

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    setTodos((all) => [
      ...all,
      { id: Math.max(0, ...all.map((todo) => todo.id)) + 1, text, isDone: false },
    ]);
    setDraft('');
  };

  const toggle = (id: number) =>
    setTodos((all) =>
      all.map((todo) => (todo.id === id ? { ...todo, isDone: !todo.isDone } : todo)),
    );

  const remove = (id: number) => setTodos((all) => all.filter((todo) => todo.id !== id));

  /** Goes back to the first tasks, and returns them. */
  const reset = useCallback(() => {
    setTodos(FIRST_TODOS);
    setDraft('');
    return FIRST_TODOS;
  }, []);

  return { todos, draft, setDraft, add, toggle, remove, reset };
}
