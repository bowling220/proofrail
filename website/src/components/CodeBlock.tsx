import { CopyButton } from './CopyButton';

interface CodeBlockProps {
  title?: string;
  code: string;
}

export function CodeBlock({ title = 'terminal', code }: CodeBlockProps) {
  return (
    <div className="code-block">
      <div className="code-block-header">
        <span>{title}</span>
        <CopyButton text={code} />
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
