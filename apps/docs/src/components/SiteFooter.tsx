import { Link } from '@tanstack/react-router';

export function SiteFooter() {
  return (
    <footer className="mt-auto w-full border-t bg-background py-6">
      <div className="container mx-auto flex flex-col gap-3 px-4 text-center text-sm text-muted-foreground md:flex-row md:items-center md:justify-between md:text-left">
        <p>
          &copy; {new Date().getFullYear()} cursor.js contributors. Released under the{' '}
          <a
            href="https://github.com/cursor-js/cursor.js/blob/main/LICENSE"
            className="hover:text-foreground underline"
          >
            MIT License
          </a>
          .
        </p>
        <div className="flex flex-col items-center gap-2 md:flex-row md:gap-4">
          <Link to="/terms" className="hover:text-foreground">
            Terms of Service
          </Link>
          <Link to="/privacy" className="hover:text-foreground">
            Privacy Policy
          </Link>
          <a
            href="https://github.com/cursor-js/cursor.js/discussions"
            className="hover:text-foreground"
          >
            GitHub Discussions
          </a>
        </div>
      </div>
    </footer>
  );
}
