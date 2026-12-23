import { Trash2 } from 'lucide-react';
import type { useTodos } from './use-todos';

/** A small real app. The jobs of the workshop and the narrated tour use its ids. */
export function TodoApp({ app }: { app: ReturnType<typeof useTodos> }) {
  return (
    <div>
      <h3 id="example-app-title" className="w-fit text-2xl font-bold">
        Todo list
      </h3>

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
          className="home-input h-13 min-w-0 flex-1 px-4 text-lg"
        />
        <button id="todo-add" type="submit" className="home-button h-13 px-7 text-lg">
          Add
        </button>
      </form>

      <ul className="mt-4 min-h-56">
        {app.todos.map((todo) => (
          <li
            key={todo.id}
            className={`todo-item-${todo.id} home-todo flex h-14 items-center gap-4 text-lg`}
          >
            <input
              id={`todo-check-${todo.id}`}
              type="checkbox"
              checked={todo.isDone}
              onChange={() => app.toggle(todo.id)}
              className="size-6 shrink-0 cursor-pointer accent-primary"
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
              className="grid size-10 cursor-pointer place-items-center text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Trash2 className="size-5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
