import TurndownService from "turndown";

export function htmlToMarkdown(title: string, contentHtml: string): string {
  const td = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
  });
  td.addRule("underline", {
    filter: "u",
    replacement: (content) => `<u>${content}</u>`,
  });
  const body = td.turndown(contentHtml || "");
  if (body.trimStart().startsWith("# ")) {
    return body;
  }
  return `# ${title}\n\n${body}`;
}
