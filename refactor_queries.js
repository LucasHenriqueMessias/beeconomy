const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

function findFiles(dir, files = []) {
    fs.readdirSync(dir).forEach(file => {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory()) {
            findFiles(fullPath, files);
        } else if (fullPath.endsWith('.tsx') || fullPath.endsWith('.ts')) {
            files.push(fullPath);
        }
    });
    return files;
}

const allFiles = findFiles(srcDir);

allFiles.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let originalContent = content;

    // Only process if it imports firebase firestore and queries users
    if (content.includes("collection(db") && (content.includes("'users'") || content.includes('"users"') || content.includes('`users/'))) {

        // 1. Add import if not exists
        if (!content.includes("useWorkspace")) {
            content = content.replace(/(import .* from 'react';?)/, "$1\nimport { useWorkspace } from '@/contexts/WorkspaceContext';");
            // Fallback if no React import
            if (!content.includes("import { useWorkspace }")) {
                content = "import { useWorkspace } from '@/contexts/WorkspaceContext';\n" + content;
            }
        }

        // 2. Add activeWorkspace destructuring inside component.
        // This is tricky using regex, we'll place it right after useAuth()
        if (content.includes("useAuth()") && !content.includes("activeWorkspace")) {
            content = content.replace(/(const {.*?user.*?}.*?= useAuth\(\);?)/, "$1\n  const { activeWorkspace } = useWorkspace();");
        } else if (!content.includes("useAuth()") && !content.includes("activeWorkspace")) {
            // Find the main component function and insert
            content = content.replace(/(export default function \w+\(.*\) {)/, "$1\n  const { activeWorkspace } = useWorkspace();");
            content = content.replace(/(export function \w+\(.*\) {)/, "$1\n  const { activeWorkspace } = useWorkspace();");
            content = content.replace(/(const \w+ = \(.*\) => {)/, "$1\n  const { activeWorkspace } = useWorkspace();");
        }

        // 3. Replace collection queries
        // Pattern 1: collection(db, 'users', user.uid, 'categorias')
        content = content.replace(/collection\(\s*db\s*,\s*['"]users['"]\s*,\s*user\.uid\s*,\s*(['"]\w+['"])\s*\)/g, "collection(db, 'workspaces', activeWorkspace?.id || 'null', $1)");

        // Pattern 2: collection(db, `users/${user.uid}/lancamentos`)
        content = content.replace(/collection\(\s*db\s*,\s*`users\/\$\{user\.uid\}\/(\w+)`\s*\)/g, "collection(db, `workspaces/${activeWorkspace?.id || 'null'}/$1`)");

        // 4. Handle creation (userId -> workspaceId)
        // Be careful with new objects being pushed
        content = content.replace(/userId:\s*user\.?\w*/g, "workspaceId: activeWorkspace?.id || ''");

        // Exception for createdBy in AddLancamento / NovoLancamento
        if (file.includes("AddLancamento") || file.includes("NovoLancamento") || file.includes("EditLancamento")) {
            content = content.replace(/workspaceId:\s*activeWorkspace\?\.id \|\| '',/g, "workspaceId: activeWorkspace?.id || '',\n        createdBy: user?.uid || '',");
        }

        // Exception for function files (categorias-iniciais.ts, financeiro.ts)
        if (file.includes("categorias-iniciais.ts") || file.includes("financeiro.ts")) {
            // Revert since these are pure functions not hooks
            // We'll fix these manually or adapt the function signature
        } else {
            if (content !== originalContent) {
                fs.writeFileSync(file, content, 'utf8');
                console.log(`Updated ${file}`);
            }
        }
    }
});
