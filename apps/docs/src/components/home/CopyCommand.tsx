import { Check, Copy } from 'lucide-react';
import { Fragment, useState } from 'react';

export function CopyCommand({ command }: { command: string }) {
  // Where the command wraps, an option stays together with its value.
  const parts = command.split(/(?= --)/);

  return (
    <div className="home-command">
      <code className="flex-1 overflow-x-auto text-sm whitespace-nowrap">
        {parts.map((part) => (
          <Fragment key={part}>
            {part.startsWith(' ') && ' '}
            <span className="whitespace-nowrap">{part.trim()}</span>
          </Fragment>
        ))}
      </code>
      <CopyButton text={command} label="Copy the command" />
    </div>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [isCopied, setIsCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={isCopied ? 'Copied' : label}
      className="grid size-10 shrink-0 cursor-pointer place-items-center hover:bg-accent"
    >
      {isCopied ? <Check className="size-4 text-primary" /> : <Copy className="size-4" />}
    </button>
  );
}
