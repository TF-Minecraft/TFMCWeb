import { arrangeNote, SECTION_LABELS, type PublicBullet, type PublishedPost } from "@/lib/patchnotes/notes";
import { parseInline, parsePost, type ListItem } from "@/lib/patchnotes/post";

const detailsClass =
  "rounded-md border border-[color-mix(in_srgb,var(--tfmc-cream)_14%,transparent)] bg-[color-mix(in_srgb,var(--tfmc-forest-deep)_35%,transparent)]";

function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((segment, index) => {
        if (segment.type === "bold") {
          return (
            <strong key={index} className="font-semibold text-[var(--tfmc-cream)]">
              {segment.text}
            </strong>
          );
        }
        if (segment.type === "italic") {
          return <em key={index}>{segment.text}</em>;
        }
        if (segment.type === "code") {
          return (
            <code
              key={index}
              className="rounded bg-[color-mix(in_srgb,var(--tfmc-cream)_10%,transparent)] px-1.5 py-0.5 font-mono text-[0.9em] text-[var(--tfmc-cream)]"
            >
              {segment.text}
            </code>
          );
        }
        if (segment.type === "link") {
          return (
            <a
              key={index}
              href={segment.href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[color-mix(in_srgb,var(--tfmc-cream)_45%,transparent)] underline-offset-2 hover:text-[var(--tfmc-cream)]"
            >
              {segment.text}
            </a>
          );
        }
        return <span key={index}>{segment.text}</span>;
      })}
    </>
  );
}

function PostList({ items, nested = false }: { items: readonly ListItem[]; nested?: boolean }) {
  return (
    <ul className={nested ? "mt-2 list-[circle] space-y-2 pl-5" : "list-disc space-y-2 pl-5 leading-relaxed"}>
      {items.map((item, index) => (
        <li key={index}>
          <InlineText text={item.text} />
          {item.children.length > 0 ? <PostList items={item.children} nested /> : null}
        </li>
      ))}
    </ul>
  );
}

export function PostArticle({
  post,
  fallbackBullets = [],
}: {
  post: PublishedPost;
  fallbackBullets?: readonly PublicBullet[];
}) {
  const parsed = parsePost(post.messages);
  const hasH1 = parsed.blocks.some((block) => block.type === "h1");
  const extras =
    post.webExtras.length > 0
      ? post.webExtras
      : fallbackBullets.filter((bullet) => bullet.section === "technical").map((bullet) => bullet.body);
  return (
    <article className="mt-6 space-y-4 text-[var(--tfmc-stone)]">
      {parsed.blocks.map((block, index) => {
        if (block.type === "h1" || (!hasH1 && block.type === "h2")) {
          return (
            <h2 key={index} className="pt-6 font-[family-name:var(--font-fraunces)] text-2xl text-[var(--tfmc-cream)]">
              <InlineText text={block.text} />
            </h2>
          );
        }
        if (block.type === "h2" || (!hasH1 && block.type === "h3")) {
          return (
            <h3 key={index} className="pt-3 font-[family-name:var(--font-fraunces)] text-xl text-[var(--tfmc-cream)]">
              <InlineText text={block.text} />
            </h3>
          );
        }
        if (block.type === "h3") {
          return (
            <h4
              key={index}
              className="pt-2 font-[family-name:var(--font-fraunces)] text-base font-semibold text-[var(--tfmc-cream)]"
            >
              <InlineText text={block.text} />
            </h4>
          );
        }
        if (block.type === "note") {
          return (
            <p key={index} className="text-sm text-[color-mix(in_srgb,var(--tfmc-stone)_80%,transparent)]">
              <InlineText text={block.text} />
            </p>
          );
        }
        if (block.type === "ul") {
          return <PostList key={index} items={block.items} />;
        }
        return (
          <p key={index} className="leading-relaxed">
            <InlineText text={block.text} />
          </p>
        );
      })}

      {extras.length > 0 ? (
        <details className={`${detailsClass} mt-8`}>
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-[var(--tfmc-cream)]">
            Smaller &amp; technical changes ({extras.length})
          </summary>
          <div className="border-t border-[color-mix(in_srgb,var(--tfmc-cream)_10%,transparent)] px-4 py-3">
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--tfmc-stone)]">
              {extras.map((extra, index) => (
                <li key={index}>
                  <InlineText text={extra} />
                </li>
              ))}
            </ul>
          </div>
        </details>
      ) : null}
    </article>
  );
}

function BulletList({ bullets }: { bullets: readonly PublicBullet[] }) {
  return (
    <ul className="mt-2 list-disc space-y-1 pl-5 text-[var(--tfmc-stone)]">
      {bullets.map((bullet) => (
        <li key={bullet.id}>{bullet.body}</li>
      ))}
    </ul>
  );
}

function VisibleSection({ title, bullets }: { title: string; bullets: readonly PublicBullet[] }) {
  if (bullets.length === 0) return null;
  return (
    <section className="mt-6">
      <h3 className="font-[family-name:var(--font-fraunces)] text-lg text-[var(--tfmc-cream)]">{title}</h3>
      <BulletList bullets={bullets} />
    </section>
  );
}

export function TechnicalSection({ bullets }: { bullets: readonly PublicBullet[] }) {
  if (bullets.length === 0) return null;
  return (
    <details className={`${detailsClass} mt-6`}>
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-[var(--tfmc-cream)]">
        {SECTION_LABELS.technical} ({bullets.length})
      </summary>
      <div className="border-t border-[color-mix(in_srgb,var(--tfmc-cream)_10%,transparent)] px-4 py-3">
        <BulletList bullets={bullets} />
      </div>
    </details>
  );
}

export function WeekSections({ bullets }: { bullets: readonly PublicBullet[] }) {
  const note = arrangeNote(bullets);
  return (
    <>
      <VisibleSection title="Highlights" bullets={note.highlights} />
      {note.topics.map((topic) => (
        <VisibleSection key={topic.id} title={topic.label} bullets={topic.bullets} />
      ))}
      <VisibleSection title="Bug fixes" bullets={note.fixes} />
      <TechnicalSection bullets={note.technical} />
    </>
  );
}
