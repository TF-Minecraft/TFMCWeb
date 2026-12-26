import { richHtml } from "@/lib/admin/redditFormatting";

export default function RedditPreview({ body }: { body: string }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer">Preview rich text</summary>
      <p className="my-2 text-xs">
        Use Copy Markdown for Reddit-specific formatting like spoilers and superscript. Add images separately on Reddit.
      </p>
      <div
        className="mt-2 break-words [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ol]:list-decimal [&_li]:ml-5 [&_a]:underline"
        dangerouslySetInnerHTML={{ __html: richHtml(body) }}
      />
    </details>
  );
}
