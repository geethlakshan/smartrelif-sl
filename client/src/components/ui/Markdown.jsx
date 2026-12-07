import ReactMarkdown from 'react-markdown';

/**
 * Safe Markdown renderer for AI-generated text (SRSL-73).
 *
 * Why not dangerouslySetInnerHTML? The text comes from an AI model, so it must
 * be treated as untrusted. react-markdown builds React elements instead of an
 * HTML string, `skipHtml` drops any raw HTML tags (so a <script> or <img onerror>
 * in the response is never rendered), and only the simple elements below are
 * allowed. Anything else is unwrapped to plain text.
 */
const ALLOWED = ['p', 'strong', 'em', 'ul', 'ol', 'li', 'a', 'code', 'h3', 'h4', 'br', 'blockquote'];

const COMPONENTS = {
  p: (props) => <p className="leading-relaxed" {...props} />,
  ul: (props) => <ul className="list-disc space-y-1 pl-5" {...props} />,
  ol: (props) => <ol className="list-decimal space-y-1 pl-5" {...props} />,
  strong: (props) => <strong className="font-semibold text-slate-900" {...props} />,
  h3: (props) => <h3 className="font-semibold text-slate-900" {...props} />,
  h4: (props) => <h4 className="font-semibold text-slate-900" {...props} />,
  code: (props) => <code className="rounded bg-slate-100 px-1 py-0.5 text-[0.85em]" {...props} />,
  blockquote: (props) => <blockquote className="border-l-2 border-primary-200 pl-3 text-slate-600" {...props} />,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-600 underline">
      {children}
    </a>
  ),
};

// Only allow web and mail links (blocks javascript: and data: URLs).
const safeUrl = (url) => (/^(https?:|mailto:)/i.test(url) ? url : '');

export default function Markdown({ children, className = '' }) {
  return (
    <div className={`space-y-2 text-sm text-slate-700 ${className}`}>
      <ReactMarkdown
        skipHtml
        allowedElements={ALLOWED}
        unwrapDisallowed
        urlTransform={safeUrl}
        components={COMPONENTS}
      >
        {children ?? ''}
      </ReactMarkdown>
    </div>
  );
}
