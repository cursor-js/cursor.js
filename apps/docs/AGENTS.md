<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

## Documentation Guidelines

- **MDX Options Display**: When documenting configuration options, properties, or APIs in MDX files, never manually write out markdown tables. Instead, use the `<auto-type-table>` component to automatically pull types from source code. Example: `<auto-type-table path="../../../packages/core/src/..." name="OptionsInterface" />`.
