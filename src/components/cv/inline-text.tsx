import { parseInlineFormatting } from "@/lib/cv/render-text";

export interface CvInlineTextProps {
  text: string;
  accentLinks?: boolean;
}

export function CvInlineText({
  text,
  accentLinks = false,
}: CvInlineTextProps) {
  const segments = parseInlineFormatting(text);

  return (
    <>
      {segments.map((seg, index) => {
        switch (seg.kind) {
          case "text":
            return <span key={index}>{seg.text}</span>;
          case "bold":
            return (
              <strong key={index} className="font-semibold">
                {seg.text}
              </strong>
            );
          case "italic":
            return (
              <em key={index} className="italic">
                {seg.text}
              </em>
            );
          case "link":
            return (
              <a
                key={index}
                href={seg.href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-current/40 underline-offset-2"
                style={accentLinks ? { color: "var(--cv-accent)" } : undefined}
              >
                {seg.text}
              </a>
            );
        }
      })}
    </>
  );
}
