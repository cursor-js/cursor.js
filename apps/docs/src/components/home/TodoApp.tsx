import { Trash2 } from 'lucide-react';
import type { useTodos } from './use-todos';

/** A small real app. The hero script and the narrated tour both use its ids. */
export function TodoApp({ app }: { app: ReturnType<typeof useTodos> }) {
  return (
    <div className="home-window">
      <h2 id="example-app-title" className="w-fit text-xl font-bold">
        Todo list
      </h2>

      <form
        className="mt-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          app.add();
        }}
      >
        <input
          id="todo-input"
          aria-label="New task"
          placeholder="What needs to be done?"
          autoComplete="off"
          value={app.draft}
          onChange={(event) => app.setDraft(event.target.value)}
          className="h-11 min-w-0 flex-1 rounded-lg border bg-background px-3 text-base outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20"
        />
        <button id="todo-add" type="submit" className="home-button h-11 px-5">
          Add
        </button>
      </form>

      <ul className="mt-3 min-h-36">
        {app.todos.map((todo) => (
          <li
            key={todo.id}
            className={`todo-item-${todo.id} home-todo flex h-12 items-center gap-3 border-b`}
          >
            <input
              id={`todo-check-${todo.id}`}
              type="checkbox"
              checked={todo.isDone}
              onChange={() => app.toggle(todo.id)}
              className="size-5 shrink-0 cursor-pointer accent-primary"
            />
            <label
              htmlFor={`todo-check-${todo.id}`}
              className={`flex-1 truncate ${todo.isDone ? 'text-muted-foreground line-through' : ''}`}
            >
              {todo.text}
            </label>
            <button
              id={`todo-delete-${todo.id}`}
              type="button"
              aria-label={`Delete ${todo.text}`}
              onClick={() => app.remove(todo.id)}
              className="grid size-9 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
