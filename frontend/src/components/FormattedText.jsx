export default function FormattedText({ text, dir = 'ltr' }) {
  if (!text) return null;

  // Split into lines to handle markdown line-by-line
  const lines = text.split('\n');

  return (
    <div className="whitespace-pre-wrap leading-relaxed text-gray-800" dir={dir}>
      {lines.map((line, i) => {
        // Ignore empty lines
        if (!line.trim()) return <div key={i} className="h-2"></div>;

        // Ignore markdown table dividers (e.g. |---|---|)
        if (line.includes('---') && line.includes('|')) return null;

        // Check if the line is a bullet point
        const isBullet = line.trim().startsWith('-') || line.trim().startsWith('*');
        // Clean the text if it is a bullet
        const cleanLine = isBullet ? line.replace(/^[-*]\s/, '') : line;

        // This regex finds anything wrapped in ** and turns it into bold
        const parts = cleanLine.split(/(\*\*.*?\*\*)/g);
        const formattedParts = parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={j} className="font-bold text-gray-900">{part.slice(2, -2)}</strong>;
          }
          return <span key={j}>{part}</span>;
        });

        // If it's a bullet point, render it inside an <li>
        if (isBullet) {
          return (
            <li key={i} className={`ml-6 mb-2 list-disc ${dir === 'rtl' ? 'text-right mr-6 ml-0 list-none' : 'text-left'}`}>
              {formattedParts}
            </li>
          );
        }

        // If it's a heading (e.g., "Key Concepts")
        if (line.trim().length < 40 && !line.endsWith('.')) {
          return (
            <h4 key={i} className={`font-bold text-lg mt-6 mb-2 text-blue-900 ${dir === 'rtl' ? 'text-right' : 'text-left'}`}>
              {formattedParts}
            </h4>
          );
        }

        // Regular paragraph
        return (
          <p key={i} className={`mb-3 ${dir === 'rtl' ? 'text-right' : 'text-left'}`}>
            {formattedParts}
          </p>
        );
      })}
    </div>
  );
}