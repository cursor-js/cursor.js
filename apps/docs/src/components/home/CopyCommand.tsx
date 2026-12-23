import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

export function CopyCommand({ command }: { command: string }) {
  const [isCopied, setIsCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(command);
    setIsCopied(true);
    window.setTimeout(() => setIsCopied(false), 1500);
  };

  return (
    <div className="home-command">
      <code className="flex-1 overflow-x-auto text-sm whitespace-nowrap">{command}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={isCopied ? 'Copied' : 'Copy the command'}
        className="grid size-10 shrink-0 cursor-pointer place-items-center hover:bg-accent"
      >
        {isCopied ? <Check className="size-4 text-primary" /> : <Copy className="size-4" />}
      </button>
    </div>
  );
}
