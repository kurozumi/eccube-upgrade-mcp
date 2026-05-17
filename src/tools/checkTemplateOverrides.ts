import fs from "fs";
import path from "path";

interface Knowledge {
  changed_templates: string[];
}

export function checkTemplateOverrides(
  eccubePath: string,
  knowledge: Knowledge
): string[] {
  const issues: string[] = [];
  const appTemplateDir = path.join(eccubePath, "app", "template");

  if (!fs.existsSync(appTemplateDir)) {
    return ["app/template/ ディレクトリが存在しません。テンプレートの上書きはありません。"];
  }

  // app/template/ 以下のすべての .twig ファイルを列挙
  const overridden = walkTwigFiles(appTemplateDir).map((f) =>
    path.relative(appTemplateDir, f)
  );

  if (overridden.length === 0) {
    return ["テンプレートの上書きはありません。"];
  }

  for (const tpl of overridden) {
    const isChanged = knowledge.changed_templates.some((changed) =>
      tpl.endsWith(changed) || tpl === changed
    );

    if (isChanged) {
      issues.push(
        `[要確認] app/template/${tpl} — コア側でこのテンプレートが変更されています。差分を確認してマージしてください。`
      );
    } else {
      issues.push(
        `[上書き中] app/template/${tpl} — 今回のバージョンアップでコア側の変更なし（確認推奨）。`
      );
    }
  }

  return issues;
}

function walkTwigFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTwigFiles(full));
    } else if (entry.name.endsWith(".twig")) {
      results.push(full);
    }
  }
  return results;
}
